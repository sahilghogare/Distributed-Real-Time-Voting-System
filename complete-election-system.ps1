# ===============================================
# Complete Election System Startup Script
# ===============================================
# IMPORTANT: Before running this script, set your PostgreSQL password:
# Option 1: Set environment variable before running: $env:PGPASSWORD = "your_password"
# Option 2: Edit line 18 below with your actual password (DO NOT commit this change!)
# ===============================================
# This script starts the entire project with all features:
# - PostgreSQL Master-Slave Replication
# - Database-enabled Backend Server
# - React Frontend
# - OTP Functionality
# - Admin Panel
# - Voters Management
# - Port conflict resolution

Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "Starting Complete Election System" -ForegroundColor Green
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host ""

# Set environment variables
# Use existing PGPASSWORD if already set; otherwise default to the known value
if (-not $env:PGPASSWORD -or $env:PGPASSWORD -eq '') {
    $env:PGPASSWORD = "YOUR_PASSWORD_HERE"  # <<< REPLACE THIS WITH YOUR ACTUAL PASSWORD
}

# Prefer default PostgreSQL 17 path; if not found, auto-detect latest installed version
$pgPath = "C:\Program Files\PostgreSQL\17\bin"
if (-not (Test-Path (Join-Path $pgPath 'psql.exe'))) {
    try {
        $candidate = Get-ChildItem "C:\Program Files\PostgreSQL\*" -Directory -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTime -Descending |
            Select-Object -First 1
        if ($candidate) {
            $pgPath = Join-Path $candidate.FullName 'bin'
        }
    } catch {
        # ignore and validate below
    }
}

# Fail fast if psql.exe still not found
if (-not (Test-Path (Join-Path $pgPath 'psql.exe'))) {
    Write-Host "PostgreSQL psql.exe not found. Install PostgreSQL or update pgPath in complete-election-system.ps1" -ForegroundColor Red
    Write-Host "Tried path: $pgPath" -ForegroundColor Yellow
    exit 1
}

# Use pgpass.txt for non-interactive auth when available
try {
    $pgpass = Join-Path $PSScriptRoot 'pgpass.txt'
    if (Test-Path $pgpass) {
        $env:PGPASSFILE = $pgpass
    }
} catch { }

Write-Host "Step 1: Cleaning up existing processes..." -ForegroundColor Yellow
try {
    # Kill any existing Node.js processes
    taskkill /F /IM node.exe 2>$null
    taskkill /F /IM npm.exe 2>$null
    Start-Sleep -Seconds 2
    Write-Host "Existing processes cleaned up" -ForegroundColor Green
} catch {
    Write-Host "No existing processes to clean" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 2: Starting Master Database..." -ForegroundColor Yellow
try {
    Start-Service postgresql-x64-17 -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 3
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT 'Master OK' as status;" | Out-Null
    Write-Host "Master Database (Port 5432): RUNNING" -ForegroundColor Green
} catch {
    Write-Host "Master Database: FAILED" -ForegroundColor Red
    Write-Host "Please start PostgreSQL service manually" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "Step 3: Creating Replication Slots..." -ForegroundColor Yellow
try {
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT pg_create_physical_replication_slot('election_replica_slot_slave1', true);" 2>$null
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT pg_create_physical_replication_slot('election_replica_slot_slave2', true);" 2>$null
    Write-Host "Replication slots created/verified" -ForegroundColor Green
} catch {
    Write-Host "Replication slots may already exist" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 4: Starting Slave Database 1 (Port 5433)..." -ForegroundColor Yellow
try {
    Get-Process | Where-Object {$_.ProcessName -eq "postgres" -and $_.CommandLine -like "*5433*"} | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    Start-Process -FilePath "$pgPath\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave1", "-p", "5433" -WindowStyle Hidden
    Start-Sleep -Seconds 3
    & "$pgPath\psql.exe" -h localhost -p 5433 -U postgres -d election -c "SELECT 'Slave1 OK' as status;" | Out-Null
    Write-Host "Slave Database 1 (Port 5433): RUNNING" -ForegroundColor Green
} catch {
    Write-Host "Slave Database 1: FAILED" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 5: Starting Slave Database 2 (Port 5434)..." -ForegroundColor Yellow
try {
    Get-Process | Where-Object {$_.ProcessName -eq "postgres" -and $_.CommandLine -like "*5434*"} | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    Start-Process -FilePath "$pgPath\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave2", "-p", "5434" -WindowStyle Hidden
    Start-Sleep -Seconds 3
    & "$pgPath\psql.exe" -h localhost -p 5434 -U postgres -d election -c "SELECT 'Slave2 OK' as status;" | Out-Null
    Write-Host "Slave Database 2 (Port 5434): RUNNING" -ForegroundColor Green
} catch {
    Write-Host "Slave Database 2: FAILED" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 6: Verifying Replication Status..." -ForegroundColor Yellow
try {
    Write-Host "Replication Status:" -ForegroundColor Cyan
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT client_addr, application_name, state, sync_state FROM pg_stat_replication;"
    
    Write-Host ""
    Write-Host "Database Status:" -ForegroundColor Cyan
    $masterCount = & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
    $slave1Count = & "$pgPath\psql.exe" -h localhost -p 5433 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
    $slave2Count = & "$pgPath\psql.exe" -h localhost -p 5434 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
    
    Write-Host "Master (5432): $masterCount users" -ForegroundColor Green
    Write-Host "Slave 1 (5433): $slave1Count users" -ForegroundColor Green
    Write-Host "Slave 2 (5434): $slave2Count users" -ForegroundColor Green
} catch {
    Write-Host "Could not verify replication status" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 7: Starting Database-Enabled Backend Server..." -ForegroundColor Yellow
try {
    # Start the database-enabled server with OTP logging
    Write-Host "Starting server with OTP logging..." -ForegroundColor Green
    Start-Process -FilePath "node" -ArgumentList "server/index-with-db.js" -WindowStyle Normal
    Start-Sleep -Seconds 5
    
    # Test server response
    $response = Invoke-WebRequest -Uri "http://localhost:4001/health" -UseBasicParsing -TimeoutSec 10
    Write-Host "Backend Server (Port 4001): RUNNING" -ForegroundColor Green
    Write-Host "Server Status: $($response.Content)" -ForegroundColor Cyan
} catch {
    Write-Host "Backend Server: FAILED or still starting" -ForegroundColor Red
    Write-Host "Server may still be starting up..." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 8: Resolving Port Conflicts and Starting React Frontend..." -ForegroundColor Yellow
try {
    # Check if port 3000 is in use
    $port3000 = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue
    if ($port3000) {
        Write-Host "Port 3000 is in use, freeing it up..." -ForegroundColor Yellow
        try {
            $processes = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess
            foreach ($pid in $processes) {
                Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
            }
            Start-Sleep -Seconds 2
        } catch {
            Write-Host "Could not free port 3000, trying alternative..." -ForegroundColor Yellow
        }
    }
    
    Write-Host "Starting React frontend..." -ForegroundColor Green
    Start-Process -FilePath "npm" -ArgumentList "start" -WindowStyle Normal
    Start-Sleep -Seconds 10
    
    # Test React frontend
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:3000" -UseBasicParsing -TimeoutSec 5
        Write-Host "React Frontend (Port 3000): RUNNING" -ForegroundColor Green
    } catch {
        Write-Host "React Frontend: Still starting (this can take 2-5 minutes)" -ForegroundColor Yellow
        Write-Host "Please wait for compilation to complete..." -ForegroundColor White
    }
} catch {
    Write-Host "React Frontend: FAILED to start" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 9: Testing OTP Functionality..." -ForegroundColor Yellow
try {
    Start-Sleep -Seconds 3
    $otpRequest = @{ voter_id = "Voter001" } | ConvertTo-Json
    $otpResponse = Invoke-WebRequest -Uri "http://localhost:4001/otp/request" -Method POST -Body $otpRequest -ContentType "application/json" -UseBasicParsing -TimeoutSec 10
    Write-Host "OTP Test: SUCCESS" -ForegroundColor Green
    Write-Host "OTP Response: $($otpResponse.Content)" -ForegroundColor Cyan
    Write-Host "Check the server terminal for OTP log!" -ForegroundColor Yellow
} catch {
    Write-Host "OTP Test: FAILED (server may still be starting)" -ForegroundColor Red
}

Write-Host ""
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "Complete Election System Started!" -ForegroundColor Green
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "System Status:" -ForegroundColor Yellow
Write-Host "   Master Database: localhost:5432" -ForegroundColor White
Write-Host "   Slave Database 1: localhost:5433" -ForegroundColor White
Write-Host "   Slave Database 2: localhost:5434" -ForegroundColor White
Write-Host "   Backend Server: localhost:4001" -ForegroundColor White
Write-Host "   React Frontend: localhost:3000" -ForegroundColor White
Write-Host ""
Write-Host "Application Links:" -ForegroundColor Yellow
Write-Host "   Main Website: http://localhost:3000" -ForegroundColor Cyan
Write-Host "   Admin Panel: http://localhost:3000/admin" -ForegroundColor Cyan
Write-Host "   Voters Page: http://localhost:3000/voters" -ForegroundColor Cyan
Write-Host "   Login Page: http://localhost:3000/login" -ForegroundColor Cyan
Write-Host ""
Write-Host "OTP Testing Instructions:" -ForegroundColor Yellow
Write-Host "   1. Go to: http://localhost:3000/login" -ForegroundColor White
Write-Host "   2. Enter voter ID: Voter001, Voter002, etc." -ForegroundColor White
Write-Host "   3. Click 'Send OTP'" -ForegroundColor White
Write-Host "   4. Check the server terminal for OTP: [OTP] VoterID -> Mobile | code=XXXXXX" -ForegroundColor White
Write-Host ""
Write-Host "Available Voter IDs:" -ForegroundColor Yellow
Write-Host "   Voter001 (Rajesh Kumar)" -ForegroundColor White
Write-Host "   Voter002 (Priya Sharma)" -ForegroundColor White
Write-Host "   Voter003 (Amit Patel)" -ForegroundColor White
Write-Host "   Voter004 (Sneha Desai)" -ForegroundColor White
Write-Host "   Voter005 (Vikram Singh)" -ForegroundColor White
Write-Host "   Voter007 (Ravi Verma)" -ForegroundColor White
Write-Host "   Voter0010 (Suresh Reddy)" -ForegroundColor White
Write-Host ""
Write-Host "Features Available:" -ForegroundColor Yellow
Write-Host "   PostgreSQL Master-Slave Replication" -ForegroundColor Green
Write-Host "   Real-time Data Synchronization" -ForegroundColor Green
Write-Host "   OTP Authentication System" -ForegroundColor Green
Write-Host "   Admin Panel with Voter Management" -ForegroundColor Green
Write-Host "   Voters Registration and Display" -ForegroundColor Green
Write-Host "   Database Health Monitoring" -ForegroundColor Green
Write-Host "   Console OTP Logging" -ForegroundColor Green
Write-Host ""
Write-Host "To Stop Everything:" -ForegroundColor Yellow
Write-Host "   Press Ctrl+C in each terminal window" -ForegroundColor White
Write-Host "   Or run: taskkill /F /IM node.exe" -ForegroundColor White
Write-Host "   Or run: taskkill /F /IM postgres.exe" -ForegroundColor White
Write-Host ""
Write-Host "Troubleshooting:" -ForegroundColor Yellow
Write-Host "   - If React takes too long: Check for port conflicts" -ForegroundColor White
Write-Host "   - If OTP doesn't appear: Check server terminal window" -ForegroundColor White
Write-Host "   - If databases fail: Check PostgreSQL service" -ForegroundColor White
Write-Host "   - If server fails: Check for compilation errors" -ForegroundColor White
