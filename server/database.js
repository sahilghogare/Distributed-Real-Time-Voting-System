const { Pool } = require('pg');
const crypto = require('crypto');

// Database connection pool
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'election',
  password: process.env.DB_PASSWORD || 'password',
  port: process.env.DB_PORT || 5432,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Initialize database tables
async function initializeDatabase() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        voter_id VARCHAR(50) UNIQUE NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255),
        mobile VARCHAR(20),
        dob DATE,
        age INTEGER,
        gender VARCHAR(20),
        constituency VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS candidates (
        id SERIAL PRIMARY KEY,
        candidate_id VARCHAR(50) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        party VARCHAR(100),
        party_symbol VARCHAR(100),
        constituency VARCHAR(100),
        age INTEGER,
        experience TEXT,
        manifesto TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS elections (
        id SERIAL PRIMARY KEY,
        election_id VARCHAR(50) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        type VARCHAR(100),
        start_time TIMESTAMP,
        end_time TIMESTAMP,
        duration_minutes INTEGER,
        is_active BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS votes (
        id SERIAL PRIMARY KEY,
        vote_id VARCHAR(50) UNIQUE NOT NULL,
        voter_id VARCHAR(50) NOT NULL,
        candidate_id VARCHAR(50) NOT NULL,
        constituency VARCHAR(100) NOT NULL,
        election_name VARCHAR(255) NOT NULL,
        vote_hash VARCHAR(255) NOT NULL,
        digital_signature TEXT NOT NULL,
        verification_hash VARCHAR(255) NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(voter_id, election_name)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS otp_store (
        id SERIAL PRIMARY KEY,
        voter_id VARCHAR(50) UNIQUE NOT NULL,
        otp VARCHAR(10) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('Database tables initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
}

// Vote signing and verification
function signVote(voteData, privateKey) {
  const voteString = JSON.stringify(voteData);
  const hash = crypto.createHash('sha256').update(voteString).digest('hex');
  const signature = crypto.createSign('RSA-SHA256').update(hash).sign(privateKey, 'hex');
  return { hash, signature };
}

function verifyVote(voteData, signature, publicKey) {
  const voteString = JSON.stringify(voteData);
  const hash = crypto.createHash('sha256').update(voteString).digest('hex');
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(hash);
  return verifier.verify(publicKey, signature, 'hex');
}

// Generate RSA key pair for vote signing
function generateKeyPair() {
  return crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
}

module.exports = {
  pool,
  initializeDatabase,
  signVote,
  verifyVote,
  generateKeyPair
};
