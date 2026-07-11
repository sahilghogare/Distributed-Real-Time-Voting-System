-- PostgreSQL Master-Slave Replication Setup
-- Run this script on the MASTER database (port 5432)

-- 1. Create replication user
CREATE USER replicator WITH REPLICATION ENCRYPTED PASSWORD 'replication_password';

-- 2. Grant necessary permissions
GRANT CONNECT ON DATABASE election TO replicator;
GRANT USAGE ON SCHEMA public TO replicator;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO replicator;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO replicator;

-- 3. Create replication slot (for streaming replication)
SELECT pg_create_physical_replication_slot('election_replica_slot');

-- 4. Show current WAL position (needed for initial slave setup)
SELECT pg_current_wal_lsn();

-- 5. Create backup for initial slave setup
-- Note: Run this command in terminal:
-- pg_basebackup -h localhost -D /path/to/slave/data -U replicator -v -P -W -R -S election_replica_slot
