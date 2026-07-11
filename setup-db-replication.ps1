# PostgreSQL Master-Slave Replication Setup Script
# Run this script as Administrator

Write-Host "=== PostgreSQL Database Replication Setup ===" -ForegroundColor Green
Write-Host "This script will set up Master-Slave replication for fault tolerance" -ForegroundColor Yellow

# Check if PostgreSQL is installed
$pgPath = "C:\Program Files\PostgreSQL\17\bin"
if (-not (Test-Path $pgPath)) {
    Write-Host "❌ PostgreSQL not found at $pgPath" -ForegroundColor Red
    Write-Host "Please install PostgreSQL 17 or update the path in this script" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ PostgreSQL found at $pgPath" -ForegroundColor Green

# Set environment variables
$env:PGPASSWORD = "Sahil@sg6"

# Step 1: Create replication user and setup master
Write-Host "`n=== Step 1: Setting up Master Database ===" -ForegroundColor Cyan
Write-Host "Creating replication user and permissions..." -ForegroundColor Yellow

$setupMasterQuery = @"
-- Create replication user
DO `$`$ 
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'replicator') THEN
        CREATE USER replicator WITH REPLICATION ENCRYPTED PASSWORD 'replication_password';
    END IF;
END
`$`$;

-- Grant permissions
GRANT CONNECT ON DATABASE election TO replicator;
GRANT USAGE ON SCHEMA public TO replicator;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO replicator;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO replicator;

-- Create replication slot
SELECT pg_create_physical_replication_slot('election_replica_slot', true);
"@

try {
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c $setupMasterQuery
    Write-Host "✅ Master database setup completed" -ForegroundColor Green
} catch {
    Write-Host "❌ Master database setup failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# Step 2: Create slave data directories
Write-Host "`n=== Step 2: Creating Slave Data Directories ===" -ForegroundColor Cyan

$slave1DataDir = "C:\PostgreSQL\17\data_slave1"
$slave2DataDir = "C:\PostgreSQL\17\data_slave2"

if (-not (Test-Path $slave1DataDir)) {
    New-Item -ItemType Directory -Path $slave1DataDir -Force
    Write-Host "✅ Created slave1 data directory: $slave1DataDir" -ForegroundColor Green
}

if (-not (Test-Path $slave2DataDir)) {
    New-Item -ItemType Directory -Path $slave2DataDir -Force
    Write-Host "✅ Created slave2 data directory: $slave2DataDir" -ForegroundColor Green
}

# Step 3: Create base backup for slaves
Write-Host "`n=== Step 3: Creating Base Backup for Slaves ===" -ForegroundColor Cyan
Write-Host "This may take a few minutes..." -ForegroundColor Yellow

try {
    # Create backup for slave 1
    & "$pgPath\pg_basebackup.exe" -h localhost -p 5432 -U replicator -D $slave1DataDir -v -P -W -R -S election_replica_slot
    Write-Host "✅ Base backup for slave1 completed" -ForegroundColor Green
    
    # Create backup for slave 2
    & "$pgPath\pg_basebackup.exe" -h localhost -p 5432 -U replicator -D $slave2DataDir -v -P -W -R -S election_replica_slot
    Write-Host "✅ Base backup for slave2 completed" -ForegroundColor Green
} catch {
    Write-Host "❌ Base backup failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Make sure the replication user password is correct" -ForegroundColor Yellow
    exit 1
}

# Step 4: Configure slave instances
Write-Host "`n=== Step 4: Configuring Slave Instances ===" -ForegroundColor Cyan

# Copy configuration files
Copy-Item "setup-slave1.conf" "$slave1DataDir\postgresql.conf" -Force
Copy-Item "setup-slave2.conf" "$slave2DataDir\postgresql.conf" -Force
Copy-Item "recovery-slave1.conf" "$slave1DataDir\recovery.conf" -Force
Copy-Item "recovery-slave2.conf" "$slave2DataDir\recovery.conf" -Force

Write-Host "✅ Slave configuration files copied" -ForegroundColor Green

# Step 5: Create Windows services for slaves
Write-Host "`n=== Step 5: Creating Windows Services ===" -ForegroundColor Cyan

try {
    # Create service for slave 1
    & "$pgPath\pg_ctl.exe" register -N "postgresql_slave1" -D $slave1DataDir -S auto
    Write-Host "✅ PostgreSQL Slave1 service created" -ForegroundColor Green
    
    # Create service for slave 2
    & "$pgPath\pg_ctl.exe" register -N "postgresql_slave2" -D $slave2DataDir -S auto
    Write-Host "✅ PostgreSQL Slave2 service created" -ForegroundColor Green
} catch {
    Write-Host "❌ Service creation failed: $($_.Exception.Message)" -ForegroundColor Red
}

# Step 6: Start slave services
Write-Host "`n=== Step 6: Starting Slave Services ===" -ForegroundColor Cyan

try {
    Start-Service "postgresql_slave1"
    Start-Service "postgresql_slave2"
    Write-Host "✅ Slave services started" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to start slave services: $($_.Exception.Message)" -ForegroundColor Red
}

# Step 7: Verify replication
Write-Host "`n=== Step 7: Verifying Replication ===" -ForegroundColor Cyan
Start-Sleep -Seconds 5

try {
    # Check master replication status
    $masterStatus = & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -t -c "SELECT client_addr, state FROM pg_stat_replication;"
    Write-Host "Master replication status:" -ForegroundColor Yellow
    Write-Host $masterStatus -ForegroundColor White
    
    # Check slave 1 status
    $slave1Status = & "$pgPath\psql.exe" -h localhost -p 5433 -U postgres -d election -t -c "SELECT pg_is_in_recovery();"
    Write-Host "Slave1 in recovery mode: $slave1Status" -ForegroundColor White
    
    # Check slave 2 status
    $slave2Status = & "$pgPath\psql.exe" -h localhost -p 5434 -U postgres -d election -t -c "SELECT pg_is_in_recovery();"
    Write-Host "Slave2 in recovery mode: $slave2Status" -ForegroundColor White
    
    Write-Host "✅ Replication verification completed" -ForegroundColor Green
} catch {
    Write-Host "❌ Replication verification failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "`n=== Database Replication Setup Complete ===" -ForegroundColor Green
Write-Host "Master Database: localhost:5432" -ForegroundColor Cyan
Write-Host "Slave 1 Database: localhost:5433" -ForegroundColor Cyan
Write-Host "Slave 2 Database: localhost:5434" -ForegroundColor Cyan
Write-Host "`nYou can now run your application with database replication!" -ForegroundColor Yellow
