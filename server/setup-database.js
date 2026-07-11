const { initializeDatabase, pool } = require('./database');
const { usersDb } = require('./usersDb');
const { candidatesDb } = require('./candidatesDb');

async function setupDatabase() {
  try {
    console.log('Setting up database...');
    
    // Initialize tables
    await initializeDatabase();
    
    // Migrate existing users from JSON to Postgres
    console.log('Migrating users...');
    for (const user of usersDb) {
      try {
        await pool.query(
          `INSERT INTO users (voter_id, full_name, email, mobile, dob, age, gender, constituency) 
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
           ON CONFLICT (voter_id) DO NOTHING`,
          [user.voter_id, user.full_name, user.email, user.mobile, user.dob, user.age, user.gender, user.constituency]
        );
      } catch (error) {
        console.log(`Skipping user ${user.voter_id}:`, error.message);
      }
    }
    
    // Migrate existing candidates from JSON to Postgres
    console.log('Migrating candidates...');
    for (const candidate of candidatesDb) {
      try {
        await pool.query(
          `INSERT INTO candidates (candidate_id, name, party, party_symbol, constituency, age, experience, manifesto) 
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
           ON CONFLICT (candidate_id) DO NOTHING`,
          [candidate.id, candidate.name, candidate.party, candidate.party_symbol, candidate.constituency, candidate.age, candidate.experience, candidate.manifesto]
        );
      } catch (error) {
        console.log(`Skipping candidate ${candidate.id}:`, error.message);
      }
    }
    
    console.log('Database setup completed successfully!');
    
    // Show summary
    const userCount = await pool.query('SELECT COUNT(*) FROM users');
    const candidateCount = await pool.query('SELECT COUNT(*) FROM candidates');
    
    console.log(`Users migrated: ${userCount.rows[0].count}`);
    console.log(`Candidates migrated: ${candidateCount.rows[0].count}`);
    
  } catch (error) {
    console.error('Error setting up database:', error);
  } finally {
    await pool.end();
  }
}

setupDatabase();
