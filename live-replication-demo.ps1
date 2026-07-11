# Live Database Replication Demonstration
Write-Host "=== LIVE REPLICATION DEMONSTRATION ===" -ForegroundColor Green
Write-Host ""

# Set password
$env:PGPASSWORD = "Sahil@sg6"

Write-Host "Step 1: Current state of all databases" -ForegroundColor Yellow
Write-Host ""

# Check Master Database
Write-Host "Master Database (Port 5432):" -ForegroundColor Cyan
try {
    $masterVoters = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -t -c "SELECT COUNT(*) FROM users WHERE voter_id LIKE 'DEMO_%';"
    Write-Host "   Demo voters count: $($masterVoters.Trim())" -ForegroundColor White
} catch {
    Write-Host "   ❌ Master database not accessible" -ForegroundColor Red
}

# Check Slave Database 1
Write-Host "Slave Database 1 (Port 5433):" -ForegroundColor Cyan
try {
    $slave1Voters = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5433 -U postgres -d election -t -c "SELECT COUNT(*) FROM users WHERE voter_id LIKE 'DEMO_%';"
    Write-Host "   Demo voters count: $($slave1Voters.Trim())" -ForegroundColor White
} catch {
    Write-Host "   ❌ Slave 1 database not accessible" -ForegroundColor Red
}

# Check Slave Database 2
Write-Host "Slave Database 2 (Port 5434):" -ForegroundColor Cyan
try {
    $slave2Voters = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5434 -U postgres -d election -t -c "SELECT COUNT(*) FROM users WHERE voter_id LIKE 'DEMO_%';"
    Write-Host "   Demo voters count: $($slave2Voters.Trim())" -ForegroundColor White
} catch {
    Write-Host "   ❌ Slave 2 database not accessible" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 2: Adding a new voter to Master Database..." -ForegroundColor Yellow
Write-Host "   Adding: Sarah Live Demo (sarah.live@example.com)" -ForegroundColor White

# Add new voter to master
try {
    $timestamp = Get-Date -Format "yyyyMMddHHmmss"
    $newVoterId = "DEMO_LIVE_$timestamp"
    & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -c "INSERT INTO users (voter_id, full_name, email, mobile, dob, age) VALUES ('$newVoterId', 'Sarah Live Demo', 'sarah.live@example.com', '9876543213', '1988-12-25', 35);"
    Write-Host "   ✅ New voter added to Master Database" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Failed to add voter to Master Database" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 3: Checking if replication worked..." -ForegroundColor Yellow
Start-Sleep -Seconds 2

# Check all databases again
Write-Host ""
Write-Host "Master Database (Port 5432):" -ForegroundColor Cyan
try {
    $masterVoters = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -t -c "SELECT COUNT(*) FROM users WHERE voter_id LIKE 'DEMO_%';"
    Write-Host "   Demo voters count: $($masterVoters.Trim())" -ForegroundColor White
} catch {
    Write-Host "   ❌ Master database not accessible" -ForegroundColor Red
}

Write-Host "Slave Database 1 (Port 5433):" -ForegroundColor Cyan
try {
    $slave1Voters = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5433 -U postgres -d election -t -c "SELECT COUNT(*) FROM users WHERE voter_id LIKE 'DEMO_%';"
    Write-Host "   Demo voters count: $($slave1Voters.Trim())" -ForegroundColor White
} catch {
    Write-Host "   ❌ Slave 1 database not accessible" -ForegroundColor Red
}

Write-Host "Slave Database 2 (Port 5434):" -ForegroundColor Cyan
try {
    $slave2Voters = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5434 -U postgres -d election -t -c "SELECT COUNT(*) FROM users WHERE voter_id LIKE 'DEMO_%';"
    Write-Host "   Demo voters count: $($slave2Voters.Trim())" -ForegroundColor White
} catch {
    Write-Host "   ❌ Slave 2 database not accessible" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 4: Showing the new voter in all databases..." -ForegroundColor Yellow
Write-Host ""

# Show the new voter in all databases
Write-Host "Master Database - New Voter:" -ForegroundColor Cyan
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT voter_id, full_name, email FROM users WHERE voter_id LIKE 'DEMO_LIVE_%';"

Write-Host "Slave Database 1 - New Voter:" -ForegroundColor Cyan
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5433 -U postgres -d election -c "SELECT voter_id, full_name, email FROM users WHERE voter_id LIKE 'DEMO_LIVE_%';"

Write-Host "Slave Database 2 - New Voter:" -ForegroundColor Cyan
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5434 -U postgres -d election -c "SELECT voter_id, full_name, email FROM users WHERE voter_id LIKE 'DEMO_LIVE_%';"

Write-Host ""
Write-Host "🎉 REPLICATION DEMONSTRATION COMPLETE!" -ForegroundColor Green
Write-Host "If all databases show the same voter count and the new voter appears in all three databases," -ForegroundColor White
Write-Host "then your real-time replication is working perfectly!" -ForegroundColor White
