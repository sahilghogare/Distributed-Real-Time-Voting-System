#requires -Version 5.1
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Write-Host "=== Initializing PostgreSQL slave standbys (5433, 5434) ===" -ForegroundColor Cyan

$pgBin = "C:\\Program Files\\PostgreSQL\\17\\bin"
if (-not (Test-Path (Join-Path $pgBin 'pg_basebackup.exe'))) {
    throw "PostgreSQL 17 binaries not found at $pgBin. Update init-slaves.ps1 if installed elsewhere."
}

$slave1Dir = "C:\\PostgreSQL\\17\\data_slave1"
$slave2Dir = "C:\\PostgreSQL\\17\\data_slave2"

# Ensure base folder exists
New-Item -ItemType Directory -Force -Path (Split-Path $slave1Dir) | Out-Null

# 1) Ensure master reachable and replication user/slots exist
Write-Host "Checking master on localhost:5432..." -ForegroundColor Yellow
$env:PGPASSWORD = 'Sahil@sg6'
& (Join-Path $pgBin 'psql.exe') -h localhost -p 5432 -U postgres -d election -t -c "SELECT 1;" | Out-Null

Write-Host "Ensuring replication user and slots exist..." -ForegroundColor Yellow
$replicationSql = @"
DO `$`$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'replicator') THEN
        CREATE USER replicator WITH REPLICATION ENCRYPTED PASSWORD 'replication_password';
    END IF;
END
`$`$;
"@
& (Join-Path $pgBin 'psql.exe') -h localhost -p 5432 -U postgres -d election -v ON_ERROR_STOP=1 -c $replicationSql | Out-Null

# 2) Fresh base backups with -R (creates standby.signal)
Write-Host "Preparing fresh base backups for slaves..." -ForegroundColor Yellow
if (Test-Path $slave1Dir) { Remove-Item -Recurse -Force $slave1Dir }
if (Test-Path $slave2Dir) { Remove-Item -Recurse -Force $slave2Dir }

$env:PGPASSWORD = 'YOUR_REPLICATION_PASSWORD'  # <<< REPLACE WITH YOUR REPLICATION PASSWORD
& (Join-Path $pgBin 'pg_basebackup.exe') -h localhost -p 5432 -U replicator -D $slave1Dir -R -X stream -S election_replica_slot_slave1 -v -P
& (Join-Path $pgBin 'pg_basebackup.exe') -h localhost -p 5432 -U replicator -D $slave2Dir -R -X stream -S election_replica_slot_slave2 -v -P

# 3) Apply provided postgresql.conf for ports and logging
Copy-Item (Join-Path $PSScriptRoot 'setup-slave1.conf') (Join-Path $slave1Dir 'postgresql.conf') -Force
Copy-Item (Join-Path $PSScriptRoot 'setup-slave2.conf') (Join-Path $slave2Dir 'postgresql.conf') -Force

# 4) Start slaves on requested ports via pg_ctl
Write-Host "Starting slave 1 on port 5433..." -ForegroundColor Yellow
& (Join-Path $pgBin 'pg_ctl.exe') start -D $slave1Dir -o "-p 5433" -l (Join-Path $slave1Dir 'logfile') | Out-Null

Write-Host "Starting slave 2 on port 5434..." -ForegroundColor Yellow
& (Join-Path $pgBin 'pg_ctl.exe') start -D $slave2Dir -o "-p 5434" -l (Join-Path $slave2Dir 'logfile') | Out-Null

Start-Sleep -Seconds 3

# 5) Verify
$env:PGPASSWORD = 'YOUR_PASSWORD_HERE'  # <<< REPLACE WITH YOUR POSTGRES PASSWORD
try {
    $s1 = & (Join-Path $pgBin 'psql.exe') -h localhost -p 5433 -U postgres -d election -t -c "SELECT pg_is_in_recovery();"
    Write-Host ("Slave1 (5433) recovery: {0}" -f $s1.Trim()) -ForegroundColor Green
} catch { Write-Host "Slave1 check failed: $($_.Exception.Message)" -ForegroundColor Red }

try {
    $s2 = & (Join-Path $pgBin 'psql.exe') -h localhost -p 5434 -U postgres -d election -t -c "SELECT pg_is_in_recovery();"
    Write-Host ("Slave2 (5434) recovery: {0}" -f $s2.Trim()) -ForegroundColor Green
} catch { Write-Host "Slave2 check failed: $($_.Exception.Message)" -ForegroundColor Red }

Write-Host "=== Slave initialization complete ===" -ForegroundColor Green


