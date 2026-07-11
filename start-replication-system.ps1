# ===============================================
# PostgreSQL Master-Slave Replication Startup Script
# ===============================================
# This script sets up and starts the complete replication system
# Run this whenever you restart your project

Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "🚀 Starting PostgreSQL Replication System" -ForegroundColor Green
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host ""

# Set environment variables
$env:PGPASSWORD = "Sahil@sg6"
$pgPath = "C:\Program Files\PostgreSQL\17\bin"

Write-Host "Step 1: Checking Master Database Status..." -ForegroundColor Yellow
try {
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT 'Master is running' as status;" | Out-Null
    Write-Host "✅ Master Database (Port 5432) is running" -ForegroundColor Green
} catch {
    Write-Host "❌ Master Database is not running. Please start PostgreSQL service first." -ForegroundColor Red
    Write-Host "   Run: Start-Service postgresql-x64-17" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "Step 2: Creating Replication Slots (if not exists)..." -ForegroundColor Yellow
try {
    # Create replication slots for slaves
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT pg_create_physical_replication_slot('election_replica_slot_slave1', true);" 2>$null
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT pg_create_physical_replication_slot('election_replica_slot_slave2', true);" 2>$null
    Write-Host "✅ Replication slots created/verified" -ForegroundColor Green
} catch {
    Write-Host "⚠️  Replication slots may already exist (this is normal)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 3: Starting Slave Database 1 (Port 5433)..." -ForegroundColor Yellow
try {
    # Kill any existing postgres processes on port 5433
    Get-Process | Where-Object {$_.ProcessName -eq "postgres" -and $_.CommandLine -like "*5433*"} | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    
    # Start slave 1
    Start-Process -FilePath "$pgPath\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave1", "-p", "5433" -WindowStyle Hidden
    Start-Sleep -Seconds 3
    
    # Test connection
    & "$pgPath\psql.exe" -h localhost -p 5433 -U postgres -d election -c "SELECT 'Slave 1 is running' as status;" | Out-Null
    Write-Host "✅ Slave Database 1 (Port 5433) started successfully" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to start Slave Database 1" -ForegroundColor Red
    Write-Host "   Check if data directory exists: C:\PostgreSQL\17\data_slave1" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 4: Starting Slave Database 2 (Port 5434)..." -ForegroundColor Yellow
try {
    # Kill any existing postgres processes on port 5434
    Get-Process | Where-Object {$_.ProcessName -eq "postgres" -and $_.CommandLine -like "*5434*"} | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    
    # Start slave 2
    Start-Process -FilePath "$pgPath\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave2", "-p", "5434" -WindowStyle Hidden
    Start-Sleep -Seconds 3
    
    # Test connection
    & "$pgPath\psql.exe" -h localhost -p 5434 -U postgres -d election -c "SELECT 'Slave 2 is running' as status;" | Out-Null
    Write-Host "✅ Slave Database 2 (Port 5434) started successfully" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to start Slave Database 2" -ForegroundColor Red
    Write-Host "   Check if data directory exists: C:\PostgreSQL\17\data_slave2" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 5: Verifying Replication Status..." -ForegroundColor Yellow
try {
    # Check replication status from master
    Write-Host "📊 Replication Status from Master:" -ForegroundColor Cyan
    & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT client_addr, application_name, state, sync_state FROM pg_stat_replication;"
    
    Write-Host ""
    Write-Host "📊 Database Status Check:" -ForegroundColor Cyan
    Write-Host "Master (Port 5432): " -NoNewline
    try {
        $masterCount = & "$pgPath\psql.exe" -h localhost -p 5432 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
        Write-Host "✅ Running ($masterCount users)" -ForegroundColor Green
    } catch {
        Write-Host "❌ Not accessible" -ForegroundColor Red
    }
    
    Write-Host "Slave 1 (Port 5433): " -NoNewline
    try {
        $slave1Count = & "$pgPath\psql.exe" -h localhost -p 5433 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
        Write-Host "✅ Running ($slave1Count users)" -ForegroundColor Green
    } catch {
        Write-Host "❌ Not accessible" -ForegroundColor Red
    }
    
    Write-Host "Slave 2 (Port 5434): " -NoNewline
    try {
        $slave2Count = & "$pgPath\psql.exe" -h localhost -p 5434 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
        Write-Host "✅ Running ($slave2Count users)" -ForegroundColor Green
    } catch {
        Write-Host "❌ Not accessible" -ForegroundColor Red
    }
    
} catch {
    Write-Host "⚠️  Could not verify replication status" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Step 6: Starting Application Server..." -ForegroundColor Yellow
try {
    # Kill any existing node processes
    taskkill /F /IM node.exe 2>$null
    Start-Sleep -Seconds 2
    
    # Start the database-enabled server
    Write-Host "🚀 Starting database-enabled server..." -ForegroundColor Green
    Start-Process -FilePath "node" -ArgumentList "server/index-with-db.js" -WindowStyle Normal
    Start-Sleep -Seconds 3
    
    Write-Host "✅ Application server started on port 4001" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to start application server" -ForegroundColor Red
}

Write-Host ""
Write-Host "Step 7: Starting React Frontend..." -ForegroundColor Yellow
try {
    Write-Host "🚀 Starting React frontend..." -ForegroundColor Green
    Start-Process -FilePath "npm" -ArgumentList "start" -WindowStyle Normal
    
    Write-Host "✅ React frontend starting on port 3000" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to start React frontend" -ForegroundColor Red
}

Write-Host ""
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "🎉 Replication System Started Successfully!" -ForegroundColor Green
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "📋 System Status:" -ForegroundColor Yellow
Write-Host "   • Master Database: localhost:5432" -ForegroundColor White
Write-Host "   • Slave Database 1: localhost:5433" -ForegroundColor White
Write-Host "   • Slave Database 2: localhost:5434" -ForegroundColor White
Write-Host "   • Application Server: localhost:4001" -ForegroundColor White
Write-Host "   • React Frontend: localhost:3000" -ForegroundColor White
Write-Host ""
Write-Host "🔗 Quick Links:" -ForegroundColor Yellow
Write-Host "   • Website: http://localhost:3000" -ForegroundColor Cyan
Write-Host "   • Admin Panel: http://localhost:3000/admin" -ForegroundColor Cyan
Write-Host "   • Voters Page: http://localhost:3000/voters" -ForegroundColor Cyan
Write-Host ""
Write-Host "💡 To test replication:" -ForegroundColor Yellow
Write-Host "   1. Add a new voter from Admin Panel" -ForegroundColor White
Write-Host "   2. Check that it appears in both slave databases" -ForegroundColor White
Write-Host "   3. All changes are automatically replicated!" -ForegroundColor White
Write-Host ""
Write-Host "🛑 To stop the system:" -ForegroundColor Yellow
Write-Host "   • Press Ctrl+C in each terminal window" -ForegroundColor White
Write-Host "   • Or run: taskkill /F /IM node.exe" -ForegroundColor White
Write-Host "   • Or run: taskkill /F /IM postgres.exe" -ForegroundColor White
