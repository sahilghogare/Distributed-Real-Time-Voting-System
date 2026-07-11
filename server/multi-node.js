const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { Server } = require('socket.io');
const http = require('http');
require('dotenv').config();

const { initializeDatabase, pool, signVote, generateKeyPair } = require('./database');
const { publishVoteEvent, subscribeToEvents, setCache, getCache } = require('./redis');
const { generateToken, authenticateToken, getUserByVoterId, storeOTP, verifyOTP } = require('./auth');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(bodyParser.json());

// Instance identification
const INSTANCE_NAME = process.env.INSTANCE_NAME || `node-${process.pid}`;
const PORT = process.env.PORT || 4001;

// Generate key pair for vote signing (in production, use secure key management)
const { publicKey, privateKey } = generateKeyPair();

// Initialize database
initializeDatabase().catch(console.error);

// Socket.IO for real-time updates
io.on('connection', (socket) => {
  console.log(`Client connected to ${INSTANCE_NAME}: ${socket.id}`);
  
  socket.on('disconnect', () => {
    console.log(`Client disconnected from ${INSTANCE_NAME}: ${socket.id}`);
  });
});

// Subscribe to Redis events for real-time updates
subscribeToEvents((eventData) => {
  console.log(`${INSTANCE_NAME} received event:`, eventData.type);
  io.emit('election_update', eventData);
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const dbCheck = await pool.query('SELECT 1');
    res.json({ 
      ok: true, 
      instance: INSTANCE_NAME,
      port: PORT,
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      ok: false, 
      instance: INSTANCE_NAME,
      error: error.message 
    });
  }
});

// Get all voters
app.get('/voters', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM users ORDER BY created_at DESC');
    res.json({ ok: true, voters: result.rows });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch voters' });
  }
});

// Create voter
app.post('/voters', async (req, res) => {
  try {
    const { full_name, voter_id, dob, age, gender, constituency, mobile, email } = req.body;
    
    if (!full_name || !voter_id || !constituency || !mobile) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if voter already exists
    const existingUser = await getUserByVoterId(voter_id);
    if (existingUser) {
      return res.status(409).json({ error: 'Voter ID already exists' });
    }

    // Calculate age from DOB if not provided
    let calculatedAge = age;
    if (dob && !age) {
      const birthDate = new Date(dob);
      const today = new Date();
      calculatedAge = today.getFullYear() - birthDate.getFullYear();
    }

    if (calculatedAge < 18) {
      return res.status(400).json({ 
        error: `${full_name} is not eligible for voting since his/her age is below 18.` 
      });
    }

    const result = await pool.query(
      `INSERT INTO users (voter_id, full_name, email, mobile, dob, age, gender, constituency) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [voter_id, full_name, email, mobile, dob, calculatedAge, gender, constituency]
    );

    res.json({ ok: true, voter: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create voter' });
  }
});

// OTP request
app.post('/otp/request', async (req, res) => {
  try {
    const { voter_id } = req.body;
    if (!voter_id) return res.status(400).json({ error: 'voter_id is required' });

    const user = await getUserByVoterId(voter_id);
    if (!user) return res.status(404).json({ error: 'Voter not found' });

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    await storeOTP(voter_id, otp, expiresAt);

    // For demo purposes, log OTP to console
    console.log(`[${INSTANCE_NAME}] OTP for ${voter_id}: ${otp}`);

    res.json({ ok: true, mobile: user.mobile, email: user.email });
  } catch (error) {
    res.status(500).json({ error: 'Failed to request OTP' });
  }
});

// OTP verify and login
app.post('/otp/verify', async (req, res) => {
  try {
    const { voter_id, otp } = req.body;
    if (!voter_id || !otp) {
      return res.status(400).json({ error: 'voter_id and otp are required' });
    }

    const user = await getUserByVoterId(voter_id);
    if (!user) return res.status(404).json({ error: 'Voter not found' });

    const isValid = await verifyOTP(voter_id, otp);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    const token = generateToken(user);
    res.json({ ok: true, user, token });
  } catch (error) {
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

// Submit vote (with digital signature)
app.post('/votes', authenticateToken, async (req, res) => {
  try {
    const { candidate_id, constituency, election_name } = req.body;
    const voter_id = req.user.voter_id;

    if (!candidate_id || !constituency || !election_name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if voter already voted in this election
    const existingVote = await pool.query(
      'SELECT * FROM votes WHERE voter_id = $1 AND election_name = $2',
      [voter_id, election_name]
    );

    if (existingVote.rows.length > 0) {
      return res.status(409).json({ error: 'Voter has already cast their vote in this election' });
    }

    // Create vote data for signing
    const voteData = {
      voter_id,
      candidate_id,
      constituency,
      election_name,
      timestamp: new Date().toISOString()
    };

    // Sign the vote
    const { hash, signature } = signVote(voteData, privateKey);
    const verification_hash = `vote_${voter_id}_${candidate_id}_${Date.now()}`;

    // Store vote in database
    const result = await pool.query(
      `INSERT INTO votes (vote_id, voter_id, candidate_id, constituency, election_name, vote_hash, digital_signature, verification_hash) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [verification_hash, voter_id, candidate_id, constituency, election_name, hash, signature, verification_hash]
    );

    // Publish vote event for real-time updates
    await publishVoteEvent({
      vote_id: verification_hash,
      voter_id,
      candidate_id,
      constituency,
      election_name,
      instance: INSTANCE_NAME
    });

    res.json({ ok: true, vote: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: 'Failed to submit vote' });
  }
});

// Get all votes
app.get('/votes', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM votes ORDER BY timestamp DESC');
    res.json({ ok: true, votes: result.rows });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch votes' });
  }
});

// Get results by constituency
app.get('/results/constituency/:constituency', async (req, res) => {
  try {
    const { constituency } = req.params;
    const result = await pool.query(
      `SELECT candidate_id, COUNT(*) as votes 
       FROM votes 
       WHERE constituency = $1 
       GROUP BY candidate_id 
       ORDER BY votes DESC`,
      [constituency]
    );

    res.json({ 
      ok: true, 
      constituency, 
      results: result.rows,
      total_votes: result.rows.reduce((sum, row) => sum + parseInt(row.votes), 0)
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch constituency results' });
  }
});

// Get overall results
app.get('/results/overall', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT candidate_id, COUNT(*) as votes 
       FROM votes 
       GROUP BY candidate_id 
       ORDER BY votes DESC`
    );

    const totalVotes = result.rows.reduce((sum, row) => sum + parseInt(row.votes), 0);
    const winner = result.rows.length > 0 ? result.rows[0] : null;

    res.json({ 
      ok: true, 
      results: result.rows,
      total_votes: totalVotes,
      winner: winner
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch overall results' });
  }
});

// Start server
server.listen(PORT, () => {
  console.log(`${INSTANCE_NAME} listening on http://localhost:${PORT}`);
  console.log(`Socket.IO server running on ${INSTANCE_NAME}`);
});

module.exports = { app, server, io };
