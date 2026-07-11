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
// Optional email transport for OTP
let nodemailer = null;
try { nodemailer = require('nodemailer'); } catch (e) { nodemailer = null; }

const { usersDb, findUserByVoterId } = require('./usersDb');
const https = require('https');

function fetchJsonWithRedirects(targetUrl, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const visited = [];
    function step(url, depth) {
      if (depth > maxRedirects) return reject(new Error('Too many redirects'));
      try {
        const req = https.get(url, { headers: { 'User-Agent': 'ElectionSystem/1.0' } }, (resp) => {
          const { statusCode } = resp;
          const loc = resp.headers?.location;
          if (statusCode && [301,302,303,307,308].includes(statusCode) && loc) {
            visited.push(url);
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

// Fetch raw text with redirects (used to proxy third-party JS to bypass blockers)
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

// --- Simple JSON persistence for voters (so added voters survive restarts) ---
const dataDir = path.join(__dirname, 'data');
const usersFile = path.join(dataDir, 'users.json');

function ensureDataDir() {
  try { if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true }); } catch (e) {}
}

function loadUsersFromDisk() {
  try {
    ensureDataDir();
    if (fs.existsSync(usersFile)) {
      const raw = fs.readFileSync(usersFile, 'utf-8');
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        // Replace in-place to keep references intact
        usersDb.splice(0, usersDb.length, ...arr);
      }
    } else {
      // First run: write current in-memory users to disk
      fs.writeFileSync(usersFile, JSON.stringify(usersDb, null, 2));
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.log('Warning: failed to load users.json:', e.message);
  }
}

function saveUsersToDisk() {
  try {
    ensureDataDir();
    fs.writeFileSync(usersFile, JSON.stringify(usersDb, null, 2));
  } catch (e) {
    // eslint-disable-next-line no-console
    console.log('Warning: failed to save users.json:', e.message);
  }
}

// Load users from disk on server start
loadUsersFromDisk();
const { candidatesDb, findCandidatesByConstituency, findCandidateById } = require('./candidatesDb');
const candidatesFile = path.join(path.join(__dirname, 'data'), 'candidates.json');

function loadCandidatesFromDisk() {
  try {
    if (fs.existsSync(candidatesFile)) {
      const raw = fs.readFileSync(candidatesFile, 'utf-8');
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        candidatesDb.splice(0, candidatesDb.length, ...arr);
      }
    } else {
      fs.writeFileSync(candidatesFile, JSON.stringify(candidatesDb, null, 2));
    }
  } catch (e) {
    console.log('Warning: failed to load candidates.json:', e.message);
  }
}

function saveCandidatesToDisk() {
  try {
    fs.writeFileSync(candidatesFile, JSON.stringify(candidatesDb, null, 2));
  } catch (e) {
    console.log('Warning: failed to save candidates.json:', e.message);
  }
}

loadCandidatesFromDisk();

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
  // eslint-disable-next-line no-console
  console.log('Client connected:', socket.id);
  socket.on('disconnect', () => {
    // eslint-disable-next-line no-console
    console.log('Client disconnected:', socket.id);
  });
});

// Re-broadcast Redis events to connected clients (cross-node propagation)
subscribeToEvents((eventData) => {
  try {
    io.emit('election_update', eventData);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.log('Socket emit failed:', e.message);
  }
});

// In-memory OTP store: { [voter_id]: { otp, expiresAt } }
const otpStore = new Map();

// --- Simple active election persistence ---
const electionsFile = path.join(dataDir, 'elections.json');
let activeElection = null; // { name, type, start, end }

function loadActiveElectionFromDisk() {
  try {
    ensureDataDir();
    if (fs.existsSync(electionsFile)) {
      const raw = fs.readFileSync(electionsFile, 'utf-8');
      const obj = JSON.parse(raw);
      activeElection = obj?.active || null;
    } else {
      fs.writeFileSync(electionsFile, JSON.stringify({ active: null }, null, 2));
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.log('Warning: failed to load elections.json:', e.message);
  }
}

function saveActiveElectionToDisk() {
  try {
    fs.writeFileSync(electionsFile, JSON.stringify({ active: activeElection }, null, 2));
  } catch (e) {
    // eslint-disable-next-line no-console
    console.log('Warning: failed to save elections.json:', e.message);
  }
}

loadActiveElectionFromDisk();

function getElectionPhase(now = Date.now()) {
  if (!activeElection) return 'none';
  const startMs = activeElection.start ? new Date(activeElection.start).getTime() : null;
  const endMs = activeElection.end ? new Date(activeElection.end).getTime() : null;
  if (startMs != null && now < startMs) return 'pending';
  if (endMs != null && now > endMs) return 'ended';
  if (startMs != null && endMs != null && now >= startMs && now <= endMs) return 'active';
  return 'none';
}

// Optional Twilio setup via env vars
const twilioSid = process.env.TWILIO_ACCOUNT_SID;
const twilioToken = process.env.TWILIO_AUTH_TOKEN;
const twilioFrom = process.env.TWILIO_FROM_NUMBER; // E.164, e.g. +14155552671
const twilioWhatsappFrom = process.env.TWILIO_WHATSAPP_FROM; // whatsapp:+14155238886 (sandbox or approved number)
let twilioClient = null;
if (twilioSid && twilioToken) {
  try {
    // Lazy import to avoid error if package missing
    // eslint-disable-next-line global-require
    const Twilio = require('twilio');
    twilioClient = new Twilio(twilioSid, twilioToken);
  } catch (e) {
    twilioClient = null;
  }
}

app.get('/health', (req, res) => {
  res.json({ ok: true, users: usersDb.length, candidates: candidatesDb.length, activeElection: activeElection?.name || null });
});


// Return all voters
app.get('/voters', (req, res) => {
  try {
    res.json({ ok: true, voters: usersDb });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch voters' });
  }
});

// Return single voter by voter_id
app.get('/voters/:voter_id', (req, res) => {
  try {
    const { voter_id } = req.params;
    const user = usersDb.find(u => String(u.voter_id).toLowerCase() === String(voter_id).toLowerCase());
    if (!user) return res.status(404).json({ error: 'Voter not found' });
    return res.json({ ok: true, voter: user });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch voter' });
  }
});

// Helper to compute age from dob (yyyy-mm-dd)
function computeAgeFromDob(dobStr) {
  try {
    const d = new Date(dobStr);
    if (Number.isNaN(d.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - d.getFullYear();
    const m = today.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age -= 1;
    return age;
  } catch (e) {
    return null;
  }
}

// Create voter (in-memory demo persistence)
app.post('/voters', (req, res) => {
  try {
    const { full_name, voter_id, dob, age, gender, constituency, mobile } = req.body || {};
    if (!full_name || !voter_id || !constituency || !mobile) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    if (findUserByVoterId(voter_id)) {
      return res.status(409).json({ error: 'Voter ID already exists' });
    }
    const ageFromDob = dob ? computeAgeFromDob(dob) : null;
    const numericAge = ageFromDob != null ? ageFromDob : (Number.isFinite(Number(age)) ? Number(age) : null);
    if (numericAge == null || numericAge < 18) {
      return res.status(400).json({ error: `${full_name} is not eligible for voting since his/her age is below 18.` });
    }
    const newVoter = {
      voter_id: String(voter_id),
      full_name: String(full_name),
      dob: dob || '',
      age: numericAge,
      gender: gender || 'Male',
      constituency: String(constituency),
      mobile: String(mobile),
    };
    usersDb.push(newVoter);
    saveUsersToDisk();
    return res.json({ ok: true, voter: newVoter, total: usersDb.length });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to create voter' });
  }
});

// Update voter by voter_id
app.put('/voters/:voter_id', (req, res) => {
  try {
    const { voter_id } = req.params;
    const idx = usersDb.findIndex(u => String(u.voter_id).toLowerCase() === String(voter_id).toLowerCase());
    if (idx === -1) return res.status(404).json({ error: 'Voter not found' });

    const allowed = ['full_name','dob','age','gender','constituency','mobile'];
    const incoming = req.body || {};
    const updated = { ...usersDb[idx] };
    allowed.forEach((k) => {
      if (Object.prototype.hasOwnProperty.call(incoming, k) && incoming[k] !== undefined) {
        updated[k] = incoming[k];
      }
    });
    usersDb[idx] = updated;
    saveUsersToDisk();
    return res.json({ ok: true, voter: updated });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to update voter' });
  }
});

// Delete voter by voter_id
app.delete('/voters/:voter_id', (req, res) => {
  try {
    const { voter_id } = req.params;
    const before = usersDb.length;
    const next = usersDb.filter(u => String(u.voter_id).toLowerCase() !== String(voter_id).toLowerCase());
    if (next.length === before) return res.status(404).json({ error: 'Voter not found' });
    usersDb.splice(0, usersDb.length, ...next);
    saveUsersToDisk();
    return res.json({ ok: true, total: usersDb.length });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to delete voter' });
  }
});

// Get candidates by constituency
app.get('/candidates/:constituency', (req, res) => {
  try {
    const { constituency } = req.params;
    const candidates = findCandidatesByConstituency(constituency);
    res.json({ ok: true, candidates, constituency });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch candidates' });
  }
});

// Get all candidates (admin use)
app.get('/candidates', (req, res) => {
  try {
    res.json({ ok: true, candidates: candidatesDb });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch candidates' });
  }
});

app.post('/candidates', (req, res) => {
  try {
    const { name, party, constituency, age, experience, manifesto } = req.body || {};
    if (!name || !party || !constituency) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const newCandidate = {
      id: `C${Date.now()}`,
      name,
      party,
      constituency,
      age: age ? Number(age) : undefined,
      experience: experience || undefined,
      manifesto: manifesto || undefined,
    };
    candidatesDb.push(newCandidate);
    saveCandidatesToDisk();
    return res.json({ ok: true, candidate: newCandidate, total: candidatesDb.length });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to create candidate' });
  }
});

// Update candidate by id
app.put('/candidates/:candidate_id', (req, res) => {
  try {
    const { candidate_id } = req.params;
    const idx = candidatesDb.findIndex(c => String(c.id) === String(candidate_id));
    if (idx === -1) return res.status(404).json({ error: 'Candidate not found' });

    const allowed = ['name','party','party_symbol','constituency','age','experience','manifesto'];
    const incoming = req.body || {};
    const updated = { ...candidatesDb[idx] };
    allowed.forEach((k) => {
      if (Object.prototype.hasOwnProperty.call(incoming, k) && incoming[k] !== undefined) {
        updated[k] = k === 'age' ? (incoming[k] === '' ? undefined : Number(incoming[k])) : incoming[k];
      }
    });
    candidatesDb[idx] = updated;
    saveCandidatesToDisk();
    return res.json({ ok: true, candidate: updated });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to update candidate' });
  }
});

// Delete candidate by id
app.delete('/candidates/:candidate_id', (req, res) => {
  try {
    const { candidate_id } = req.params;
    const before = candidatesDb.length;
    const next = candidatesDb.filter(c => String(c.id) !== String(candidate_id));
    if (next.length === before) return res.status(404).json({ error: 'Candidate not found' });
    candidatesDb.splice(0, candidatesDb.length, ...next);
    saveCandidatesToDisk();
    return res.json({ ok: true, total: candidatesDb.length });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to delete candidate' });
  }
});

app.post('/otp/request', async (req, res) => {
  try {
    let { voter_id } = req.body || {};
    voter_id = typeof voter_id === 'string' ? voter_id.trim() : voter_id;
    if (!voter_id) return res.status(400).json({ error: 'voter_id is required' });
    const user = findUserByVoterId(voter_id);
    if (!user) return res.status(404).json({ error: 'Voter not found' });

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 5 * 60 * 1000;
    otpStore.set(user.voter_id.toLowerCase(), { otp, expiresAt });

    const message = `Your Bharat Election System OTP is ${otp}. It expires in 5 minutes.`;
    const provider = (process.env.OTP_PROVIDER || '').toLowerCase();
    // Only log OTP to terminal when provider is 'terminal' or unspecified
    if (!provider || provider === 'terminal') {
      // eslint-disable-next-line no-console
      console.log(`[OTP] ${voter_id} → +91${user.mobile} | code=${otp}`);
    }

    // Email OTP provider (for college/demo use)
    if (provider === 'email' && nodemailer && process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.EMAIL_HOST,
          port: Number(process.env.EMAIL_PORT) || 587,
          secure: String(process.env.EMAIL_SECURE || 'false').toLowerCase() === 'true',
          auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
        });
        const toEmail = user.email || process.env.OTP_DEMO_EMAIL;
        if (!toEmail) {
          // eslint-disable-next-line no-console
          console.log('Email OTP: no recipient email found. Set user.email or OTP_DEMO_EMAIL. Falling back to console.');
        } else {
          await transporter.sendMail({
            from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
            to: toEmail,
            subject: 'Your One-Time Password (OTP)',
            text: message,
          });
          // eslint-disable-next-line no-console
          console.log(`Email OTP sent to ${toEmail} for ${voter_id}`);
          return res.json({ ok: true, email: toEmail });
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.log('Email OTP send failed, falling back to other providers:', err.message);
      }
    }

    // Easiest path (India): 2Factor.in OTP API
    if (process.env.TWOFACTOR_API_KEY) {
      try {
        const mobile = `+91${user.mobile}`;
        const apiKey = process.env.TWOFACTOR_API_KEY;
        await axios.get(`https://2factor.in/API/V1/${apiKey}/SMS/${mobile}/${otp}`);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.log('2Factor send failed, falling back to console:', err.response?.data || err.message);
        // eslint-disable-next-line no-console
        console.log('Demo OTP for', voter_id, 'is', otp, 'sent to', user.mobile);
      }
    } else if (process.env.MSG91_API_KEY) {
      // Temporarily disabled MSG91 for frontend work - using console OTP
        // eslint-disable-next-line no-console
      console.log('MSG91 temporarily disabled - Demo OTP for', voter_id, 'is', otp, 'sent to', user.mobile);
    } else if (twilioClient && (twilioFrom || twilioWhatsappFrom)) {
      try {
        const from = isWhatsapp ? twilioWhatsappFrom : twilioFrom;
        const to = isWhatsapp ? `whatsapp:+91${user.mobile}` : `+91${user.mobile}`;
        await twilioClient.messages.create({ from, to, body: message });
      } catch (err) {
        // Fallback to console log if SMS fails
        // eslint-disable-next-line no-console
        console.log('Twilio send failed, falling back to console:', err.message);
        // eslint-disable-next-line no-console
        console.log('Demo OTP for', voter_id, 'is', otp, 'sent to', user.mobile);
      }
    } else {
      // Demo fallback
      // eslint-disable-next-line no-console
      console.log('Demo OTP for', voter_id, 'is', otp, 'sent to', user.mobile);
    }

    res.json({ ok: true, mobile: user.mobile });
  } catch (error) {
    res.status(500).json({ error: 'Failed to request OTP' });
  }
});

app.post('/otp/verify', (req, res) => {
  try {
    let { voter_id, otp } = req.body || {};
    voter_id = typeof voter_id === 'string' ? voter_id.trim() : voter_id;
    if (!voter_id || !otp) return res.status(400).json({ error: 'voter_id and otp are required' });

    const user = findUserByVoterId(voter_id);
    if (!user) return res.status(404).json({ error: 'Voter not found' });

    const record = otpStore.get(user.voter_id.toLowerCase());
    if (!record) return res.status(400).json({ error: 'No OTP requested' });
    if (Date.now() > record.expiresAt) return res.status(400).json({ error: 'OTP expired' });
    if (String(otp) !== String(record.otp)) return res.status(400).json({ error: 'Invalid OTP' });

    otpStore.delete(user.voter_id.toLowerCase());
    const authUser = {
      id: Date.now(),
      role: 'voter',
      email: `${user.voter_id}@example.com`,
      ...user,
    };
    res.json({ ok: true, user: authUser });
  } catch (error) {
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

// In-memory votes storage
const votesDb = [];
const votesFile = path.join(dataDir, 'votes.json');

function loadVotesFromDisk() {
  try {
    if (fs.existsSync(votesFile)) {
      const raw = fs.readFileSync(votesFile, 'utf-8');
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        votesDb.splice(0, votesDb.length, ...arr);
      }
    } else {
      fs.writeFileSync(votesFile, JSON.stringify(votesDb, null, 2));
    }
  } catch (e) {
    console.log('Warning: failed to load votes.json:', e.message);
  }
}

function saveVotesToDisk() {
  try {
    fs.writeFileSync(votesFile, JSON.stringify(votesDb, null, 2));
  } catch (e) {
    console.log('Warning: failed to save votes.json:', e.message);
  }
}

loadVotesFromDisk();

// Submit vote
app.post('/votes', (req, res) => {
  try {
    const { voter_id, candidate_id, constituency, election } = req.body || {};
    if (!voter_id || !candidate_id || !constituency) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Enforce election window
    const phase = getElectionPhase();
    if (phase === 'none' || phase === 'pending') {
      return res.status(403).json({ error: 'Election is not yet started' });
    }
    if (phase === 'ended') {
      return res.status(403).json({ error: 'Election is completed' });
    }

    // Check if voter already voted in this election
    const electionName = (activeElection?.name || election || null);
    const existingVote = votesDb.find(v => v.voter_id === voter_id && v.election === electionName);
    if (existingVote) {
      return res.status(409).json({ error: 'Voter has already cast their vote' });
    }

    const newVote = {
      id: `V${Date.now()}`,
      voter_id: String(voter_id),
      candidate_id: String(candidate_id),
      constituency: String(constituency),
      timestamp: new Date().toISOString(),
      verification_hash: `vote_${voter_id}_${candidate_id}_${Date.now()}`,
      election: electionName
    };

    votesDb.push(newVote);
    saveVotesToDisk();

    // Publish and broadcast real-time update
    try {
      publishVoteEvent({ type: 'new_vote', data: newVote });
      io.emit('election_update', { type: 'new_vote', data: newVote });
    } catch (e) {
      // eslint-disable-next-line no-console
      console.log('Real-time publish failed:', e.message);
    }

    return res.json({ ok: true, vote: newVote, total: votesDb.length });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to submit vote' });
  }
});

// Get all votes (admin use)
app.get('/votes', (req, res) => {
  try {
    res.json({ ok: true, votes: votesDb });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch votes' });
  }
});

// Active election endpoints
app.get('/elections/active', (req, res) => {
  try {
    res.json({ ok: true, active: activeElection, phase: getElectionPhase() });
  } catch (e) {
    res.status(500).json({ error: 'Failed to get active election' });
  }
});


app.post('/elections/active', (req, res) => {
  try {
    const { name, type, durationMinutes } = req.body || {};
    if (!name) return res.status(400).json({ error: 'name is required' });
    const start = new Date();
    const end = new Date(start.getTime() + (Number(durationMinutes) || 1) * 60 * 1000);
    activeElection = { id: `E${Date.now()}`, name, type: type || 'Lok Sabha', start: start.toISOString(), end: end.toISOString(), durationMinutes: Number(durationMinutes) || 1 };
    saveActiveElectionToDisk();
    // Reset previous election votes to start fresh
    votesDb.splice(0, votesDb.length);
    saveVotesToDisk();

    // Publish and broadcast election activation/reset
    try {
      const event = { type: 'election_reset', data: activeElection };
      publishElectionEvent(event);
      io.emit('election_update', event);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.log('Election event publish failed:', e.message);
    }

    res.json({ ok: true, active: activeElection, phase: getElectionPhase() });
  } catch (e) {
    res.status(500).json({ error: 'Failed to set active election' });
  }
});

// Get results by constituency
app.get('/results/constituency/:constituency', (req, res) => {
  try {
    const { constituency } = req.params;
    const constituencyVotes = votesDb.filter(v => v.constituency === constituency);
    
    // Count votes for each candidate
    const voteCounts = {};
    constituencyVotes.forEach(vote => {
      voteCounts[vote.candidate_id] = (voteCounts[vote.candidate_id] || 0) + 1;
    });

    // Get candidate details and sort by vote count
    const results = Object.entries(voteCounts).map(([candidateId, votes]) => {
      const candidate = findCandidateById(candidateId);
      const isNota = String(candidateId).startsWith('NOTA_') || /NOTA/i.test(candidate?.name || '');
      return {
        candidate_id: candidateId,
        candidate_name: candidate?.name || (isNota ? 'None of the Above (NOTA)' : 'Unknown'),
        party: isNota ? 'NOTA' : (candidate?.party || 'Unknown'),
        party_symbol: isNota ? 'NOTA' : (candidate?.party_symbol || ''),
        votes: votes
      };
    }).sort((a, b) => b.votes - a.votes);

    res.json({ 
      ok: true, 
      constituency, 
      results,
      total_votes: constituencyVotes.length
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch constituency results' });
  }
});

// Get overall results (all constituencies)
app.get('/results/overall', (req, res) => {
  try {
    // Count votes by party filtered to active election (if any)
    const partyVotes = {};
    const scoped = activeElection?.name ? votesDb.filter(v => v.election === activeElection.name) : votesDb;
    scoped.forEach(vote => {
      const candidate = findCandidateById(vote.candidate_id);
      const isNota = String(vote.candidate_id).startsWith('NOTA_') || /NOTA/i.test(candidate?.name || '');
      const party = isNota ? 'NOTA' : (candidate?.party || null);
      if (party) {
        partyVotes[party] = (partyVotes[party] || 0) + 1;
      }
    });

    // Sort parties by vote count
    const results = Object.entries(partyVotes)
      .map(([party, votes]) => ({ party, votes }))
      .sort((a, b) => b.votes - a.votes);

    res.json({ 
      ok: true, 
      results,
      total_votes: scoped.length,
      winner: results.length > 0 ? results[0] : null
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch overall results' });
  }
});

// Get all constituencies with their results
app.get('/results/constituencies', (req, res) => {
  try {
    const scoped = activeElection?.name ? votesDb.filter(v => v.election === activeElection.name) : votesDb;
    const constituencies = [...new Set(scoped.map(v => v.constituency))];
    const constituencyResults = constituencies.map(constituency => {
      const constituencyVotes = scoped.filter(v => v.constituency === constituency);
      const voteCounts = {};
      constituencyVotes.forEach(vote => {
        voteCounts[vote.candidate_id] = (voteCounts[vote.candidate_id] || 0) + 1;
      });

      const results = Object.entries(voteCounts).map(([candidateId, votes]) => {
        const candidate = findCandidateById(candidateId);
        return {
          candidate_id: candidateId,
          candidate_name: candidate?.name || 'Unknown',
          party: candidate?.party || 'Unknown',
          party_symbol: candidate?.party_symbol || '',
          votes: votes
        };
      }).sort((a, b) => b.votes - a.votes);

      return {
        constituency,
        results,
        total_votes: constituencyVotes.length,
        winner: results.length > 0 ? results[0] : null
      };
    });

    res.json({ ok: true, constituencies: constituencyResults });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch constituency results' });
  }
});

const PORT = process.env.PORT || 4001;
httpServer.listen(PORT, '0.0.0.0', () => {
  // eslint-disable-next-line no-console
  console.log(`Server with Socket.IO listening on http://0.0.0.0:${PORT}`);
  console.log(`Access from other devices: http://10.163.152.176:${PORT}`);
});


