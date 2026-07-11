const { Pool } = require('pg');
const crypto = require('crypto');

// Database cluster configuration
const DB_CLUSTER = {
  master: {
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'election',
    password: process.env.DB_PASSWORD || 'password',
    port: process.env.DB_PORT || 5432,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  },
  slaves: [
    {
      user: process.env.DB_USER || 'postgres',
      host: process.env.DB_HOST || 'localhost',
      database: process.env.DB_NAME || 'election',
      password: process.env.DB_PASSWORD || 'password',
      port: process.env.DB_SLAVE1_PORT || 5433,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    },
    {
      user: process.env.DB_USER || 'postgres',
      host: process.env.DB_HOST || 'localhost',
      database: process.env.DB_NAME || 'election',
      password: process.env.DB_PASSWORD || 'password',
      port: process.env.DB_SLAVE2_PORT || 5434,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    }
  ]
};

// Connection pools for each database instance
const masterPool = new Pool(DB_CLUSTER.master);
const slavePools = DB_CLUSTER.slaves.map(config => new Pool(config));

// Health check function
async function checkDatabaseHealth(pool, name) {
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    return { healthy: true, name };
  } catch (error) {
    console.log(`Database ${name} health check failed:`, error.message);
    return { healthy: false, name, error: error.message };
  }
}

// Database cluster manager
class DatabaseCluster {
  constructor() {
    this.currentMaster = masterPool;
    this.currentSlaves = slavePools;
    this.healthStatus = {
      master: { healthy: true, lastCheck: Date.now() },
      slaves: slavePools.map((_, index) => ({ healthy: true, lastCheck: Date.now() }))
    };
    
    // Start health monitoring
    this.startHealthMonitoring();
  }

  // Health monitoring every 30 seconds
  startHealthMonitoring() {
    setInterval(async () => {
      await this.performHealthChecks();
    }, 30000);
  }

  async performHealthChecks() {
    // Check master
    const masterHealth = await checkDatabaseHealth(this.currentMaster, 'master');
    this.healthStatus.master = {
      ...masterHealth,
      lastCheck: Date.now()
    };

    // Check slaves
    const slaveHealthChecks = await Promise.all(
      this.currentSlaves.map((pool, index) => 
        checkDatabaseHealth(pool, `slave-${index + 1}`)
      )
    );

    this.healthStatus.slaves = slaveHealthChecks.map(health => ({
      ...health,
      lastCheck: Date.now()
    }));

    // Log health status
    console.log('Database Cluster Health Status:', {
      master: this.healthStatus.master.healthy ? '✅' : '❌',
      slaves: this.healthStatus.slaves.map(s => s.healthy ? '✅' : '❌')
    });
  }

  // Get a healthy database connection for reads
  async getReadConnection() {
    // Try slaves first (for read scaling)
    for (let i = 0; i < this.currentSlaves.length; i++) {
      if (this.healthStatus.slaves[i].healthy) {
        try {
          return await this.currentSlaves[i].connect();
        } catch (error) {
          console.log(`Slave ${i + 1} connection failed, trying next...`);
          this.healthStatus.slaves[i].healthy = false;
        }
      }
    }

    // Fallback to master if all slaves are down
    if (this.healthStatus.master.healthy) {
      try {
        return await this.currentMaster.connect();
      } catch (error) {
        console.log('Master connection failed');
        this.healthStatus.master.healthy = false;
        throw new Error('All database connections failed');
      }
    }

    throw new Error('No healthy database connections available');
  }

  // Get master connection for writes
  async getWriteConnection() {
    if (this.healthStatus.master.healthy) {
      try {
        return await this.currentMaster.connect();
      } catch (error) {
        console.log('Master write connection failed');
        this.healthStatus.master.healthy = false;
        throw new Error('Master database unavailable for writes');
      }
    }

    throw new Error('Master database is not healthy');
  }

  // Execute read query with automatic failover
  async queryRead(query, params = []) {
    const client = await this.getReadConnection();
    try {
      const result = await client.query(query, params);
      return result;
    } finally {
      client.release();
    }
  }

  // Execute write query on master
  async queryWrite(query, params = []) {
    const client = await this.getWriteConnection();
    try {
      const result = await client.query(query, params);
      return result;
    } finally {
      client.release();
    }
  }

  // Get cluster status
  getClusterStatus() {
    return {
      master: this.healthStatus.master,
      slaves: this.healthStatus.slaves,
      timestamp: new Date().toISOString()
    };
  }
}

// Create cluster instance
const dbCluster = new DatabaseCluster();

// Initialize database tables (run on master)
async function initializeDatabase() {
  try {
    console.log('Initializing database cluster...');
    
    const createTablesQuery = `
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
      );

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
      );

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
      );

      CREATE TABLE IF NOT EXISTS votes (
        id SERIAL PRIMARY KEY,
        vote_id VARCHAR(50) UNIQUE NOT NULL,
        voter_id VARCHAR(50) NOT NULL,
        candidate_id VARCHAR(50) NOT NULL,
        constituency VARCHAR(100) NOT NULL,
        election_id VARCHAR(50) NOT NULL,
        election_name VARCHAR(255) NOT NULL,
        vote_hash VARCHAR(255) NOT NULL,
        digital_signature TEXT NOT NULL,
        verification_hash VARCHAR(255) NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(voter_id, election_id)
      );

      CREATE TABLE IF NOT EXISTS otp_store (
        id SERIAL PRIMARY KEY,
        voter_id VARCHAR(50) UNIQUE NOT NULL,
        otp VARCHAR(10) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;

    await dbCluster.queryWrite(createTablesQuery);
    console.log('✅ Database tables created successfully');
    
    // Check cluster health
    await dbCluster.performHealthChecks();
    console.log('✅ Database cluster health check completed');
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
    throw error;
  }
}

// Cryptographic functions for vote security
function generateKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  return { publicKey, privateKey };
}

function signVote(voteData, privateKey) {
  const voteString = JSON.stringify(voteData);
  const signature = crypto.sign('sha256', Buffer.from(voteString), privateKey);
  return signature.toString('base64');
}

function verifyVote(voteData, signature, publicKey) {
  try {
    const voteString = JSON.stringify(voteData);
    const signatureBuffer = Buffer.from(signature, 'base64');
    return crypto.verify('sha256', Buffer.from(voteString), publicKey, signatureBuffer);
  } catch (error) {
    return false;
  }
}

function generateVoteHash(voteData) {
  const voteString = JSON.stringify(voteData);
  return crypto.createHash('sha256').update(voteString).digest('hex');
}

module.exports = {
  dbCluster,
  initializeDatabase,
  generateKeyPair,
  signVote,
  verifyVote,
  generateVoteHash,
  // Legacy exports for backward compatibility
  pool: dbCluster,
  query: (query, params) => dbCluster.queryWrite(query, params)
};
