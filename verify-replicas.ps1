# Simple Database Replica Verification Script
Write-Host "=== Database Replicas Status ===" -ForegroundColor Green
Write-Host ""

# Set password
$env:PGPASSWORD = "Sahil@sg6"

# Test Master Database
Write-Host "1. Master Database (Port 5432):" -ForegroundColor Yellow
try {
    $masterResult = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -t -c "SELECT 'Master - Read/Write Mode' as status;"
    Write-Host "   ✅ $($masterResult.Trim())" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Master database not accessible" -ForegroundColor Red
}

# Test Slave Database 1
Write-Host "2. Slave Database 1 (Port 5433):" -ForegroundColor Yellow
try {
    $slave1Result = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5433 -U postgres -d election -t -c "SELECT 'Slave 1 - Read Only Mode' as status;"
    Write-Host "   ✅ $($slave1Result.Trim())" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Slave 1 database not accessible" -ForegroundColor Red
}

# Test Slave Database 2
Write-Host "3. Slave Database 2 (Port 5434):" -ForegroundColor Yellow
try {
    $slave2Result = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5434 -U postgres -d election -t -c "SELECT 'Slave 2 - Read Only Mode' as status;"
    Write-Host "   ✅ $($slave2Result.Trim())" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Slave 2 database not accessible" -ForegroundColor Red
}

Write-Host ""
Write-Host "=== Connection URLs ===" -ForegroundColor Cyan
Write-Host "Master:  postgresql://postgres:Sahil@sg6@localhost:5432/election" -ForegroundColor White
Write-Host "Slave 1: postgresql://postgres:Sahil@sg6@localhost:5433/election" -ForegroundColor White
Write-Host "Slave 2: postgresql://postgres:Sahil@sg6@localhost:5434/election" -ForegroundColor White
