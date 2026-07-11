const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const { publishVoteEvent, publishElectionEvent, subscribeToEvents } = require('./redis');
const https = require('https');
const { dbCluster, initializeDatabase, signVote, verifyVote, generateKeyPair, generateVoteHash } = require('./database-cluster');

// Optional email transport for OTP
let nodemailer = null;
try { nodemailer = require('nodemailer'); } catch (e) { nodemailer = null; }

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Wrap with HTTP server to enable Socket.IO
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Re-broadcast Redis events to connected clients (cross-node propagation)
subscribeToEvents((eventType, data) => {
  io.emit(eventType, data);
});

// Helper to fetch raw text with redirects (used to proxy third-party JS)
function fetchTextWithRedirects(targetUrl, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    function step(url, depth) {
      if (depth > maxRedirects) return reject(new Error('Too many redirects'));
      try {
        const req = https.get(url, { headers: { 'User-Agent': 'ElectionSystem/1.0' } }, (resp) => {
          const { statusCode } = resp;
          const loc = resp.headers?.location;
          if (statusCode && [301,302,303,307,308].includes(statusCode) && loc) {
            return step(loc, depth + 1);
          }
          if (statusCode && statusCode >= 400) {
            return reject(new Error(`Remote responded ${statusCode}`));
          }
          let data = '';
          resp.on('data', (chunk) => { data += String(chunk); });
          resp.on('end', () => resolve(data));
        });
        req.on('error', (err) => reject(err));
      } catch (e) {
        reject(e);
      }
    }
    step(targetUrl, 0);
  });
}

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const clusterStatus = dbCluster.getClusterStatus();
    
    // Get counts for frontend compatibility
    const [usersResult, candidatesResult] = await Promise.all([
      dbCluster.queryRead('SELECT COUNT(*) as count FROM users'),
      dbCluster.queryRead('SELECT COUNT(*) as count FROM candidates')
    ]);
    
    res.json({
      status: 'healthy',
      instance: process.env.INSTANCE_NAME || 'unknown',
      port: process.env.PORT || 4001,
      database: clusterStatus,
      ok: true,
      users: parseInt(usersResult.rows[0].count),
      candidates: parseInt(candidatesResult.rows[0].count),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});


// Helpers
function normalizeDobField(row) {
  try {
    if (row && row.dob != null) {
      const v = row.dob;
      if (v instanceof Date) {
        // Build yyyy-mm-dd using the calendar date parts to avoid TZ shifts
        const y = v.getFullYear();
        const m = String(v.getMonth() + 1).padStart(2, '0');
        const d = String(v.getDate()).padStart(2, '0');
        row.dob = `${y}-${m}-${d}`;
      } else if (typeof v === 'string') {
        if (/^\d{4}-\d{2}-\d{2}/.test(v)) {
          row.dob = v.slice(0, 10);
        } else if (/^\d{2}-\d{2}-\d{4}$/.test(v)) {
          const [dd, mm, yyyy] = v.split('-');
          row.dob = `${yyyy}-${mm}-${dd}`;
        } else {
          const d = new Date(v);
          if (!Number.isNaN(d.getTime())) {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const da = String(d.getDate()).padStart(2, '0');
            row.dob = `${y}-${m}-${da}`;
          } else {
            row.dob = '';
          }
        }
      } else {
        row.dob = '';
      }
    }
  } catch (_) {}
  return row;
}

// Voters endpoints
app.get('/voters', async (req, res) => {
  try {
    const result = await dbCluster.queryRead('SELECT * FROM users ORDER BY created_at DESC');
    const rows = Array.isArray(result.rows) ? result.rows.map(r => normalizeDobField(r)) : [];
    res.json(rows);
  } catch (error) {
    console.error('Error fetching voters:', error);
    res.status(500).json({ error: 'Failed to fetch voters' });
  }
});

// Single voter by voter_id
app.get('/voters/:voter_id', async (req, res) => {
  try {
    const { voter_id } = req.params;
    const result = await dbCluster.queryRead('SELECT * FROM users WHERE voter_id = $1 LIMIT 1', [voter_id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Voter not found' });
    return res.json({ ok: true, voter: normalizeDobField(result.rows[0]) });
  } catch (error) {
    console.error('Error fetching voter:', error);
    return res.status(500).json({ error: 'Failed to fetch voter' });
  }
});

app.post('/voters', async (req, res) => {
  try {
    const { voter_id, full_name, email, mobile, dob, age, gender, constituency } = req.body;
    
    const result = await dbCluster.queryWrite(
      `INSERT INTO users (voter_id, full_name, email, mobile, dob, age, gender, constituency) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
       RETURNING *`,
      [voter_id, full_name, email, mobile, dob, age, gender, constituency]
    );
    
    res.json(normalizeDobField(result.rows[0]));
  } catch (error) {
    console.error('Error creating voter:', error);
    if (error.code === '23505') { // Unique constraint violation
      res.status(400).json({ error: 'Voter ID already exists' });
    } else {
      res.status(500).json({ error: 'Failed to create voter' });
    }
  }
});

// Update voter (PostgreSQL)
app.put('/voters/:voter_id', async (req, res) => {
  try {
    const { voter_id } = req.params;
    let { full_name, email, mobile, dob, age, gender, constituency } = req.body || {};

    // Normalize
    if (typeof age === 'string') {
      const n = parseInt(age, 10);
      age = Number.isNaN(n) ? undefined : n;
    }
    if (typeof dob === 'string') {
      if (/^\d{2}-\d{2}-\d{4}$/.test(dob)) {
        const [dd, mm, yyyy] = dob.split('-');
        dob = `${yyyy}-${mm}-${dd}`;
      }
      if (/^\d{4}-\d{2}-\d{2}T/.test(dob)) {
        // Trim any time suffix (and treat as local date)
        dob = dob.slice(0, 10);
      }
      if (dob === '') dob = undefined;
    }

    // Build dynamic update set
    const fields = [];
    const values = [];
    function add(field, value, cast) {
      if (value !== undefined) {
        const idx = values.length + 1;
        if (cast === 'date') {
          fields.push(`${field} = $${idx}::date`);
        } else {
          fields.push(`${field} = $${idx}`);
        }
        values.push(value);
      }
    }
    add('full_name', full_name);
    add('email', email);
    add('mobile', mobile);
    add('dob', dob); // rely on TEXT/DATE implicit conversion; we provide yyyy-mm-dd
    add('age', age);
    add('gender', gender);
    add('constituency', constituency);

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    // Some schemas may not have updated_at; avoid referencing it
    const query = `UPDATE users SET ${fields.join(', ')} WHERE voter_id = $${fields.length + 1} RETURNING *`;
    values.push(voter_id);
    const result = await dbCluster.queryWrite(query, values);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Voter not found' });
    return res.json({ ok: true, voter: normalizeDobField(result.rows[0]) });
  } catch (error) {
    console.error('Update voter failed:', error);
    return res.status(500).json({ error: error?.message || 'Failed to update voter' });
  }
});

// Delete voter (PostgreSQL)
app.delete('/voters/:voter_id', async (req, res) => {
  try {
    const { voter_id } = req.params;
    const result = await dbCluster.queryWrite('DELETE FROM users WHERE voter_id = $1 RETURNING voter_id', [voter_id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Voter not found' });
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete voter' });
  }
});

// Candidates endpoints
app.get('/candidates', async (req, res) => {
  try {
    const { constituency } = req.query;
    let query = 'SELECT * FROM candidates';
    let params = [];
    
    if (constituency) {
      query += ' WHERE constituency = $1';
      params.push(constituency);
    }
    
    query += ' ORDER BY created_at DESC';
    
    const result = await dbCluster.queryRead(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching candidates:', error);
    res.status(500).json({ error: 'Failed to fetch candidates' });
  }
});

app.post('/candidates', async (req, res) => {
  try {
    let { candidate_id, name, party, party_symbol, constituency, age, experience, manifesto } = req.body || {};
    if (!name || !party || !constituency) {
      return res.status(400).json({ error: 'name, party and constituency are required' });
    }
    // Frontend may not send candidate_id or party_symbol; provide safe defaults
    const cid = candidate_id && String(candidate_id).trim() ? String(candidate_id).trim() : `C${Date.now()}`;
    const symbol = party_symbol != null ? String(party_symbol) : '';

    const result = await dbCluster.queryWrite(
      `INSERT INTO candidates (candidate_id, name, party, party_symbol, constituency, age, experience, manifesto) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
       RETURNING *`,
      [cid, name, party, symbol, constituency, age ?? null, experience ?? null, manifesto ?? null]
    );

    return res.json({ ok: true, candidate: result.rows[0] });
  } catch (error) {
    console.error('Error creating candidate:', error);
    if (error.code === '23505') { // Unique constraint violation
      return res.status(400).json({ error: 'Candidate ID already exists' });
    }
    return res.status(500).json({ error: 'Failed to create candidate' });
  }
});

// Update candidate (PostgreSQL)
app.put('/candidates/:candidate_id', async (req, res) => {
  try {
    const { candidate_id } = req.params;
    const { name, party, party_symbol, constituency, age, experience, manifesto } = req.body || {};

    const fields = [];
    const values = [];
    function add(field, value) { if (value !== undefined) { fields.push(`${field} = $${fields.length + 1}`); values.push(value); } }
    add('name', name);
    add('party', party);
    add('party_symbol', party_symbol);
    add('constituency', constituency);
    add('age', age);
    add('experience', experience);
    add('manifesto', manifesto);

    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    // Try by candidate_id first (text ids like C016). If not found and the
    // path value is numeric, fall back to internal numeric id column (id).
    let query = `UPDATE candidates SET ${fields.join(', ')} WHERE candidate_id = $${fields.length + 1} RETURNING *`;
    values.push(candidate_id);
    let result = await dbCluster.queryWrite(query, values);
    if (result.rows.length === 0 && /^\d+$/.test(String(candidate_id))) {
      const altValues = values.slice(0, -1).concat([Number(candidate_id)]);
      query = `UPDATE candidates SET ${fields.join(', ')} WHERE id = $${fields.length + 1} RETURNING *`;
      result = await dbCluster.queryWrite(query, altValues);
    }
    if (result.rows.length === 0) return res.status(404).json({ error: 'Candidate not found' });
    return res.json({ ok: true, candidate: result.rows[0] });
  } catch (error) {
    console.error('Update candidate failed:', error);
    return res.status(500).json({ error: 'Failed to update candidate' });
  }
});

// Delete candidate (PostgreSQL)
app.delete('/candidates/:candidate_id', async (req, res) => {
  try {
    const { candidate_id } = req.params;
    let result = await dbCluster.queryWrite('DELETE FROM candidates WHERE candidate_id = $1 RETURNING candidate_id', [candidate_id]);
    if (result.rowCount === 0 && /^\d+$/.test(String(candidate_id))) {
      result = await dbCluster.queryWrite('DELETE FROM candidates WHERE id = $1 RETURNING id', [Number(candidate_id)]);
    }
    if (result.rowCount === 0) return res.status(404).json({ error: 'Candidate not found' });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Delete candidate failed:', error);
    return res.status(500).json({ error: 'Failed to delete candidate' });
  }
});

// OTP endpoints
app.post('/otp/request', async (req, res) => {
  try {
    const { voter_id } = req.body;
    
    // Check if voter exists
    const voterResult = await dbCluster.queryRead('SELECT * FROM users WHERE voter_id = $1', [voter_id]);
    if (voterResult.rows.length === 0) {
      return res.status(404).json({ error: 'Voter not found' });
    }
    
    // Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
    
    // Store OTP in database
    await dbCluster.queryWrite(
      `INSERT INTO otp_store (voter_id, otp, expires_at) 
       VALUES ($1, $2, $3) 
       ON CONFLICT (voter_id) 
       DO UPDATE SET otp = $2, expires_at = $3, created_at = CURRENT_TIMESTAMP`,
      [voter_id, otp, expiresAt]
    );
    
    // Log OTP to console for development
    console.log(`[OTP] ${voter_id} → ${voterResult.rows[0].mobile} | code=${otp}`);
    
    // Send OTP via email if configured
    if (nodemailer && voterResult.rows[0].email) {
      try {
        const transporter = nodemailer.createTransporter({
          service: 'gmail',
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
          }
        });
        
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: voterResult.rows[0].email,
          subject: 'Your Voting OTP',
          text: `Your OTP for voting is: ${otp}. This OTP expires in 5 minutes.`
        });
      } catch (emailError) {
        console.log('Email sending failed:', emailError.message);
      }
    }
    
    res.json({ 
      message: 'OTP sent successfully',
      otp: process.env.NODE_ENV === 'development' ? otp : undefined // Only show OTP in development
    });
  } catch (error) {
    console.error('Error requesting OTP:', error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

app.post('/otp/verify', async (req, res) => {
  try {
    const { voter_id, otp } = req.body;
    
    // Verify OTP
    const otpResult = await dbCluster.queryRead(
      'SELECT * FROM otp_store WHERE voter_id = $1 AND otp = $2 AND expires_at > NOW()',
      [voter_id, otp]
    );
    
    if (otpResult.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }
    
    // Delete used OTP
    await dbCluster.queryWrite('DELETE FROM otp_store WHERE voter_id = $1', [voter_id]);
    
    // Fetch and return the authenticated user so the client can persist session
    const userResult = await dbCluster.queryRead(
      'SELECT * FROM users WHERE voter_id = $1 LIMIT 1',
      [voter_id]
    );
    const user = userResult.rows && userResult.rows[0] ? normalizeDobField(userResult.rows[0]) : null;
    
    if (!user) {
      return res.status(404).json({ error: 'User not found after OTP verification' });
    }
    
    // Ensure a role field exists for the frontend User model
    if (!user.role) {
      user.role = 'voter';
    }
    
    res.json({ message: 'OTP verified successfully', user });
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

// Vote endpoints
app.post('/votes', async (req, res) => {
  try {
    const { voter_id, candidate_id, constituency, election_name, election_id } = req.body;
    
    // Validate required fields
    if (!voter_id || !candidate_id || !constituency) {
      return res.status(400).json({ ok: false, error: 'Missing required fields' });
    }
    
    // Get active election if election_id not provided
    let activeElectionId = election_id;
    let activeElectionName = election_name;
    
    if (!activeElectionId) {
      const activeElection = await dbCluster.queryRead(
        'SELECT election_id, name FROM elections WHERE is_active = true ORDER BY created_at DESC LIMIT 1'
      );
      
      if (activeElection.rows.length === 0) {
        return res.status(400).json({ ok: false, error: 'No active election found' });
      }
      
      activeElectionId = activeElection.rows[0].election_id;
      activeElectionName = activeElection.rows[0].name;
    }
    
    // Check if voter has already voted in this specific election
    const existingVote = await dbCluster.queryRead(
      'SELECT * FROM votes WHERE voter_id = $1 AND election_id = $2',
      [voter_id, activeElectionId]
    );
    
    if (existingVote.rows.length > 0) {
      return res.status(400).json({ ok: false, error: 'Voter has already voted in this election' });
    }
    
    // Generate vote data and signature
    const voteData = {
      voter_id,
      candidate_id,
      constituency,
      election_id: activeElectionId,
      election_name: activeElectionName,
      timestamp: new Date().toISOString()
    };
    
    const { publicKey, privateKey } = generateKeyPair();
    const voteHash = generateVoteHash(voteData);
    const digitalSignature = signVote(voteData, privateKey);
    const verificationHash = generateVoteHash({ ...voteData, signature: digitalSignature });
    
    // Store vote in database
    const result = await dbCluster.queryWrite(
      `INSERT INTO votes (vote_id, voter_id, candidate_id, constituency, election_id, election_name, vote_hash, digital_signature, verification_hash) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) 
       RETURNING *`,
      [crypto.randomUUID(), voter_id, candidate_id, constituency, activeElectionId, activeElectionName, voteHash, digitalSignature, verificationHash]
    );
    
    // Publish vote event for real-time updates
    try {
      publishVoteEvent({
        vote: result.rows[0],
        timestamp: new Date().toISOString()
      });
    } catch (publishError) {
      console.warn('Failed to publish vote event:', publishError.message);
      // Don't fail the vote if publishing fails
    }
    
    // Return success response in expected format
    res.json({ 
      ok: true, 
      vote: result.rows[0],
      message: 'Vote cast successfully'
    });
  } catch (error) {
    console.error('Error casting vote:', error);
    
    // Check if it's a unique constraint violation (voter already voted)
    if (error.code === '23505' && error.constraint === 'votes_voter_id_election_id_key') {
      return res.status(400).json({ ok: false, error: 'Voter has already voted in this election' });
    }
    
    res.status(500).json({ ok: false, error: 'Failed to cast vote' });
  }
});

// Get all votes (admin use)
app.get('/votes', async (req, res) => {
  try {
    const result = await dbCluster.queryRead(`
      SELECT v.*, u.full_name as voter_name 
      FROM votes v 
      LEFT JOIN users u ON v.voter_id = u.voter_id 
      ORDER BY v.timestamp DESC
    `);
    res.json({ ok: true, votes: result.rows });
  } catch (error) {
    console.error('Error fetching votes:', error);
    res.status(500).json({ error: 'Failed to fetch votes' });
  }
});

// Elections endpoints
app.get('/elections/active', async (req, res) => {
  try {
    const result = await dbCluster.queryRead(
      'SELECT * FROM elections WHERE is_active = true ORDER BY created_at DESC LIMIT 1'
    );
    
    if (result.rows.length === 0) {
      return res.json({ active: null, phase: 'ended' });
    }
    
    const election = result.rows[0];
    const now = new Date(Date.now());
    const startTime = new Date(election.start_time);
    const endTime = new Date(election.end_time);
    
    // Debug logging
    console.log('Election phase calculation:', {
      now: now.toISOString(),
      start: startTime.toISOString(),
      end: endTime.toISOString(),
      nowMs: now.getTime(),
      startMs: startTime.getTime(),
      endMs: endTime.getTime()
    });
    
    let phase = 'ended';
    if (now < startTime) {
      phase = 'pending';
    } else if (now >= startTime && now <= endTime) {
      phase = 'active';
    }
    
    res.json({
      active: election,
      phase,
      start: election.start_time,
      end: election.end_time
    });
  } catch (error) {
    console.error('Error fetching active election:', error);
    res.status(500).json({ error: 'Failed to fetch active election' });
  }
});

// Phone.Email sign-in callback in DB-backed server as well
function fetchJsonWithRedirects(targetUrl, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    function step(url, depth) {
      if (depth > maxRedirects) return reject(new Error('Too many redirects'));
      try {
        const req = https.get(url, { headers: { 'User-Agent': 'ElectionSystem/1.0' } }, (resp) => {
          const { statusCode } = resp;
          const loc = resp.headers?.location;
          if (statusCode && [301,302,303,307,308].includes(statusCode) && loc) {
            return step(loc, depth + 1);
          }
          if (statusCode && statusCode >= 400) {
            return reject(new Error(`Remote responded ${statusCode}`));
          }
          let data = '';
          resp.on('data', (chunk) => { data += chunk; });
          resp.on('end', () => {
            try { resolve(JSON.parse(data)); }
            catch (e) { reject(new Error('Invalid JSON at final URL')); }
          });
        });
        req.on('error', (err) => reject(err));
      } catch (e) {
        reject(e);
      }
    }
    step(targetUrl, 0);
  });
}


// Activate/start a new election immediately for a given duration (in minutes)
app.post('/elections/active', async (req, res) => {
  try {
    const { name, type, durationMinutes } = req.body || {};
    const duration = parseInt(durationMinutes, 10);
    if (!name || !Number.isFinite(duration) || duration <= 0) {
      return res.status(400).json({ error: 'name and durationMinutes are required' });
    }

    // Force UTC time to avoid timezone issues
    // Let the database compute timestamps in its own timezone/UTC to avoid
    // client/server timezone skew. We'll still return the created row.
    
    // Debug logging for election creation (compute locally for log only)
    const __nowForLog = new Date();
    const __endForLog = new Date(Date.now() + duration * 60 * 1000);
    console.log('Creating election:', {
      now: __nowForLog.toISOString(),
      end: __endForLog.toISOString(),
      duration: duration,
      nowMs: __nowForLog.getTime(),
      endMs: __endForLog.getTime(),
      systemTime: new Date().toString()
    });

    // End any existing active elections
    await dbCluster.queryWrite('UPDATE elections SET is_active = false WHERE is_active = true');

    // Clear all previous voting records to allow fresh voting for the new election
    // This ensures every voter can vote in each new election regardless of election name
    await dbCluster.queryWrite('DELETE FROM votes');
    console.log('✅ Cleared all previous voting records for fresh election start');

    // Create new active election
    const result = await dbCluster.queryWrite(
      `INSERT INTO elections (election_id, name, type, start_time, end_time, duration_minutes, is_active)
       VALUES ($1, $2, $3, NOW(), NOW() + ($4 || ' minutes')::interval, $4::int, true)
       RETURNING *`,
      [crypto.randomUUID(), name, type || 'General', String(duration)]
    );

    const active = result.rows[0];
    
    // Emit real-time update for election activation
    io.emit('election_update', { 
      type: 'election_activated', 
      data: active,
      timestamp: new Date().toISOString()
    });
    
    return res.json({ ok: true, active });
  } catch (error) {
    console.error('Error activating election:', error);
    return res.status(500).json({ error: 'Failed to activate election' });
  }
});

app.post('/elections', async (req, res) => {
  try {
    const { election_id, name, type, start_time, end_time, duration_minutes, is_active } = req.body;
    
    const result = await dbCluster.queryWrite(
      `INSERT INTO elections (election_id, name, type, start_time, end_time, duration_minutes, is_active) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) 
       RETURNING *`,
      [election_id, name, type, start_time, end_time, duration_minutes, is_active]
    );
    
    // Publish election event
    publishElectionEvent({
      election: result.rows[0],
      timestamp: new Date().toISOString()
    });
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating election:', error);
    res.status(500).json({ error: 'Failed to create election' });
  }
});

// Results endpoint
app.get('/results', async (req, res) => {
  try {
    const { election_name, constituency } = req.query;
    
    let query = `
      SELECT 
        c.candidate_id,
        c.name,
        c.party,
        c.party_symbol,
        c.constituency,
        COUNT(v.id) as vote_count
      FROM candidates c
      LEFT JOIN votes v ON c.candidate_id = v.candidate_id
    `;
    
    let params = [];
    let conditions = [];
    
    if (election_name) {
      conditions.push('(v.election_name = $' + (params.length + 1) + ' OR v.election_name IS NULL)');
      params.push(election_name);
    }
    
    if (constituency) {
      conditions.push('c.constituency = $' + (params.length + 1));
      params.push(constituency);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' GROUP BY c.candidate_id, c.name, c.party, c.party_symbol, c.constituency ORDER BY vote_count DESC';
    
    const result = await dbCluster.queryRead(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching results:', error);
    res.status(500).json({ error: 'Failed to fetch results' });
  }
});

// Constituency-wise results for the latest/active election
app.get('/results/constituencies', async (req, res) => {
  try {
    // Find current election (active or latest by start_time)
    const active = await dbCluster.queryRead(
      'SELECT election_id, name FROM elections WHERE is_active = true ORDER BY created_at DESC LIMIT 1'
    );
    let electionId = active.rows[0]?.election_id || null;
    if (!electionId) {
      const latest = await dbCluster.queryRead(
        'SELECT election_id, name FROM elections ORDER BY start_time DESC LIMIT 1'
      );
      electionId = latest.rows[0]?.election_id || null;
    }

    if (!electionId) {
      return res.json({ ok: true, constituencies: [] });
    }

    // Aggregate results per constituency
    const rows = await dbCluster.queryRead(
      `SELECT 
         c.constituency,
         c.candidate_id,
         c.name AS candidate_name,
         c.party,
         c.party_symbol,
         COUNT(v.id) FILTER (WHERE v.election_id = $1) AS votes
       FROM candidates c
       LEFT JOIN votes v ON v.candidate_id = c.candidate_id AND v.election_id = $1
       GROUP BY c.constituency, c.candidate_id, c.name, c.party, c.party_symbol
       ORDER BY c.constituency ASC, votes DESC`,
      [electionId]
    );

    // Transform into constituency buckets
    const byConst = new Map();
    for (const r of rows.rows) {
      const list = byConst.get(r.constituency) || [];
      list.push({
        candidate_id: r.candidate_id,
        candidate_name: r.candidate_name,
        party: r.party,
        party_symbol: r.party_symbol,
        votes: Number(r.votes || 0)
      });
      byConst.set(r.constituency, list);
    }

    const constituencies = Array.from(byConst.entries()).map(([constituency, results]) => {
      const total_votes = results.reduce((s, x) => s + (x.votes || 0), 0);
      const winner = results[0]
        ? { candidate_name: results[0].candidate_name, party: results[0].party, votes: results[0].votes }
        : null;
      return { constituency, results, total_votes, winner };
    });

    return res.json({ ok: true, constituencies });
  } catch (error) {
    console.error('Error fetching constituency results:', error);
    return res.status(500).json({ error: 'Failed to fetch constituency results' });
  }
});

// Overall results for the latest/active election
app.get('/results/overall', async (req, res) => {
  try {
    const active = await dbCluster.queryRead(
      'SELECT election_id, name FROM elections WHERE is_active = true ORDER BY created_at DESC LIMIT 1'
    );
    let electionId = active.rows[0]?.election_id || null;
    if (!electionId) {
      const latest = await dbCluster.queryRead(
        'SELECT election_id, name FROM elections ORDER BY start_time DESC LIMIT 1'
      );
      electionId = latest.rows[0]?.election_id || null;
    }

    if (!electionId) {
      return res.json({ ok: true, results: [], total_votes: 0 });
    }

    const rows = await dbCluster.queryRead(
      `SELECT c.party, COUNT(v.id) AS votes
       FROM candidates c
       LEFT JOIN votes v ON v.candidate_id = c.candidate_id AND v.election_id = $1
       GROUP BY c.party
       ORDER BY votes DESC`,
      [electionId]
    );

    const results = rows.rows.map(r => ({ party: r.party, votes: Number(r.votes || 0) }));
    const total_votes = results.reduce((s, x) => s + (x.votes || 0), 0);
    const winner = results[0] ? { party: results[0].party, votes: results[0].votes } : null;

    return res.json({ ok: true, results, total_votes, winner });
  } catch (error) {
    console.error('Error fetching overall results:', error);
    return res.status(500).json({ error: 'Failed to fetch overall results' });
  }
});

// Database cluster status endpoint
app.get('/db-status', async (req, res) => {
  try {
    const status = dbCluster.getClusterStatus();
    res.json(status);
  } catch (error) {
    console.error('Error fetching database status:', error);
    res.status(500).json({ error: 'Failed to fetch database status' });
  }
});

// Initialize database and start server
async function startServer() {
  try {
    console.log('Initializing database cluster...');
    await initializeDatabase();
    console.log('✅ Database cluster initialized successfully');
    
    const port = process.env.PORT || 4001;
    const instanceName = process.env.INSTANCE_NAME || 'server-1';
    
    httpServer.listen(port, () => {
      console.log(`🚀 ${instanceName} running on port ${port}`);
      console.log(`📊 Database cluster status:`, dbCluster.getClusterStatus());
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down server...');
  httpServer.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

startServer();
