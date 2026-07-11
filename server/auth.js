const jwt = require('jsonwebtoken');
const { pool } = require('./database');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

// Generate JWT token
function generateToken(user) {
  const payload = {
    id: user.id,
    voter_id: user.voter_id,
    full_name: user.full_name,
    constituency: user.constituency,
    role: 'voter'
  };
  
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Verify JWT token
function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    throw new Error('Invalid or expired token');
  }
}

// Middleware to authenticate requests
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

// Get user by voter ID from database
async function getUserByVoterId(voterId) {
  try {
    const result = await pool.query(
      'SELECT * FROM users WHERE voter_id = $1',
      [voterId]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching user:', error);
    throw error;
  }
}

// Store OTP in database
async function storeOTP(voterId, otp, expiresAt) {
  try {
    await pool.query(
      'INSERT INTO otp_store (voter_id, otp, expires_at) VALUES ($1, $2, $3) ON CONFLICT (voter_id) DO UPDATE SET otp = $2, expires_at = $3',
      [voterId, otp, expiresAt]
    );
  } catch (error) {
    console.error('Error storing OTP:', error);
    throw error;
  }
}

// Verify OTP from database
async function verifyOTP(voterId, otp) {
  try {
    const result = await pool.query(
      'SELECT * FROM otp_store WHERE voter_id = $1 AND otp = $2 AND expires_at > NOW()',
      [voterId, otp]
    );
    
    if (result.rows.length === 0) {
      return false;
    }
    
    // Delete OTP after successful verification
    await pool.query('DELETE FROM otp_store WHERE voter_id = $1', [voterId]);
    return true;
  } catch (error) {
    console.error('Error verifying OTP:', error);
    throw error;
  }
}

module.exports = {
  generateToken,
  verifyToken,
  authenticateToken,
  getUserByVoterId,
  storeOTP,
  verifyOTP
};
