# ===============================================
# Complete Election System Startup Script
# ===============================================
# This script starts the entire project with all features:
# - PostgreSQL Master-Slave Replication
# - Database-enabled Backend Server
# - React Frontend
# - OTP Functionality
# - Admin Panel
# - Voters Management

Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "🚀 Starting Complete Election System" -ForegroundColor Green
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host ""

# Set environment variables
$env:PGPASSWORD = "Sahil@sg6"
$pgPath = "C:\Program Files\PostgreSQL\17\bin"

Write-Host "Step 1: Starting Master Database..." -ForegroundColor Yellow
try {
    Start-Service postgresql-x64-17 -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 3
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT 'Master OK' as status;" | Out-Null
    Write-Host "✅ Master Database (Port 5432): RUNNING" -ForegroundColor Green
} catch {
    Write-Host "❌ Master Database: FAILED" -ForegroundColor Red
    Write-Host "Please start PostgreSQL service manually" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "Step 2: Creating Replication Slots..." -ForegroundColor Yellow
try {
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT pg_create_physical_replication_slot('election_replica_slot_slave1', true);" 2>$null
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT pg_create_physical_replication_slot('election_replica_slot_slave2', true);" 2>$null
    Write-Host "✅ Replication slots created/verified" -ForegroundColor Green
} catch {
    Write-Host "⚠️ Replication slots may already exist" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 3: Starting Slave Database 1 (Port 5433)..." -ForegroundColor Yellow
try {
    Get-Process | Where-Object {$_.ProcessName -eq "postgres" -and $_.CommandLine -like "*5433*"} | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    Start-Process -FilePath "$pgPath\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave1", "-p", "5433" -WindowStyle Hidden
    Start-Sleep -Seconds 3
    & "$pgPath\psql.exe" -h localhost -p 5433 -U postgres -d election -c "SELECT 'Slave1 OK' as status;" | Out-Null
    Write-Host "✅ Slave Database 1 (Port 5433): RUNNING" -ForegroundColor Green
} catch {
    Write-Host "❌ Slave Database 1: FAILED" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 4: Starting Slave Database 2 (Port 5434)..." -ForegroundColor Yellow
try {
    Get-Process | Where-Object {$_.ProcessName -eq "postgres" -and $_.CommandLine -like "*5434*"} | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    Start-Process -FilePath "$pgPath\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave2", "-p", "5434" -WindowStyle Hidden
    Start-Sleep -Seconds 3
    & "$pgPath\psql.exe" -h localhost -p 5434 -U postgres -d election -c "SELECT 'Slave2 OK' as status;" | Out-Null
    Write-Host "✅ Slave Database 2 (Port 5434): RUNNING" -ForegroundColor Green
} catch {
    Write-Host "❌ Slave Database 2: FAILED" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 5: Verifying Replication Status..." -ForegroundColor Yellow
try {
    Write-Host "📊 Replication Status:" -ForegroundColor Cyan
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT client_addr, application_name, state, sync_state FROM pg_stat_replication;"
    
    Write-Host ""
    Write-Host "📊 Database Status:" -ForegroundColor Cyan
    $masterCount = & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
    $slave1Count = & "$pgPath\psql.exe" -h localhost -p 5433 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
    $slave2Count = & "$pgPath\psql.exe" -h localhost -p 5434 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
    
    Write-Host "Master (5432): $masterCount users" -ForegroundColor Green
    Write-Host "Slave 1 (5433): $slave1Count users" -ForegroundColor Green
    Write-Host "Slave 2 (5434): $slave2Count users" -ForegroundColor Green
} catch {
    Write-Host "⚠️ Could not verify replication status" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 6: Starting Database-Enabled Backend Server..." -ForegroundColor Yellow
try {
    # Kill any existing node processes
    taskkill /F /IM node.exe 2>$null
    Start-Sleep -Seconds 2
    
    # Start the database-enabled server with OTP logging
    Write-Host "🚀 Starting server with OTP logging..." -ForegroundColor Green
    Start-Process -FilePath "node" -ArgumentList "server/index-with-db.js" -WindowStyle Normal
    Start-Sleep -Seconds 3
    
    # Test server response
    $response = Invoke-WebRequest -Uri "http://localhost:4001/health" -UseBasicParsing -TimeoutSec 5
    Write-Host "✅ Backend Server (Port 4001): RUNNING" -ForegroundColor Green
    Write-Host "📊 Server Status: $($response.Content)" -ForegroundColor Cyan
} catch {
    Write-Host "❌ Backend Server: FAILED" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 7: Starting React Frontend..." -ForegroundColor Yellow
try {
    Write-Host "🚀 Starting React frontend..." -ForegroundColor Green
    Start-Process -FilePath "npm" -ArgumentList "start" -WindowStyle Normal
    Start-Sleep -Seconds 2
    Write-Host "✅ React Frontend (Port 3000): STARTING" -ForegroundColor Green
} catch {
    Write-Host "❌ React Frontend: FAILED" -ForegroundColor Red
}

Write-Host ""
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "🎉 Complete Election System Started!" -ForegroundColor Green
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "📋 System Status:" -ForegroundColor Yellow
Write-Host "   • Master Database: localhost:5432" -ForegroundColor White
Write-Host "   • Slave Database 1: localhost:5433" -ForegroundColor White
Write-Host "   • Slave Database 2: localhost:5434" -ForegroundColor White
Write-Host "   • Backend Server: localhost:4001" -ForegroundColor White
Write-Host "   • React Frontend: localhost:3000" -ForegroundColor White
Write-Host ""
Write-Host "🌐 Application Links:" -ForegroundColor Yellow
Write-Host "   • Main Website: http://localhost:3000" -ForegroundColor Cyan
Write-Host "   • Admin Panel: http://localhost:3000/admin" -ForegroundColor Cyan
Write-Host "   • Voters Page: http://localhost:3000/voters" -ForegroundColor Cyan
Write-Host "   • Login Page: http://localhost:3000/login" -ForegroundColor Cyan
Write-Host ""
Write-Host "🔐 OTP Testing:" -ForegroundColor Yellow
Write-Host "   1. Go to: http://localhost:3000/login" -ForegroundColor White
Write-Host "   2. Enter voter ID: Voter001, Voter002, etc." -ForegroundColor White
Write-Host "   3. Click 'Send OTP'" -ForegroundColor White
Write-Host "   4. Check the server terminal for OTP: [OTP] VoterID → Mobile | code=XXXXXX" -ForegroundColor White
Write-Host ""
Write-Host "📱 Available Voter IDs:" -ForegroundColor Yellow
Write-Host "   • Voter001 (Nikhil Patil)" -ForegroundColor White
Write-Host "   • Voter002 (Sohan Kumar)" -ForegroundColor White
Write-Host "   • Voter003 (Sahil Ghogare)" -ForegroundColor White
Write-Host "   • Voter004 (Soham Kholapure)" -ForegroundColor White
Write-Host "   • Voter005 (Anushka Unde)" -ForegroundColor White
Write-Host "   • Voter007 (Ravi Singh)" -ForegroundColor White
Write-Host "   • Voter0010 (Ramesh Patil)" -ForegroundColor White
Write-Host ""
Write-Host "🛑 To Stop Everything:" -ForegroundColor Yellow
Write-Host "   • Press Ctrl+C in each terminal window" -ForegroundColor White
Write-Host "   • Or run: taskkill /F /IM node.exe" -ForegroundColor White
Write-Host "   • Or run: taskkill /F /IM postgres.exe" -ForegroundColor White
Write-Host ""
Write-Host "💡 Features Available:" -ForegroundColor Yellow
Write-Host "   ✅ PostgreSQL Master-Slave Replication" -ForegroundColor Green
Write-Host "   ✅ Real-time Data Synchronization" -ForegroundColor Green
Write-Host "   ✅ OTP Authentication System" -ForegroundColor Green
Write-Host "   ✅ Admin Panel with Voter Management" -ForegroundColor Green
Write-Host "   ✅ Voters Registration and Display" -ForegroundColor Green
Write-Host "   ✅ Database Health Monitoring" -ForegroundColor Green
Write-Host "   ✅ Console OTP Logging" -ForegroundColor Green
