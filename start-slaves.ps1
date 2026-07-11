# Start PostgreSQL Slave Databases
Write-Host "Starting PostgreSQL Slave Databases..." -ForegroundColor Green
Write-Host ""

# Start Slave 1
Write-Host "Starting Slave 1 on port 5433..." -ForegroundColor Yellow
Start-Process -FilePath "C:\Program Files\PostgreSQL\17\bin\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave1", "-p", "5433" -WindowStyle Normal

# Start Slave 2  
Write-Host "Starting Slave 2 on port 5434..." -ForegroundColor Yellow
Start-Process -FilePath "C:\Program Files\PostgreSQL\17\bin\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave2", "-p", "5434" -WindowStyle Normal

Write-Host ""
Write-Host "Slave databases started!" -ForegroundColor Green
Write-Host "Master: localhost:5432" -ForegroundColor Cyan
Write-Host "Slave 1: localhost:5433" -ForegroundColor Cyan
Write-Host "Slave 2: localhost:5434" -ForegroundColor Cyan
Write-Host ""
Write-Host "Waiting 10 seconds for databases to start..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

# Test connections
Write-Host "Testing connections..." -ForegroundColor Yellow
$env:PGPASSWORD = "Sahil@sg6"

try {
    $masterTest = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -t -c "SELECT 'Master OK';"
    Write-Host "Master Database: $($masterTest.Trim())" -ForegroundColor Green
} catch {
    Write-Host "Master Database: FAILED" -ForegroundColor Red
}

try {
    $slave1Test = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5433 -U postgres -d election -t -c "SELECT 'Slave1 OK';"
    Write-Host "Slave 1 Database: $($slave1Test.Trim())" -ForegroundColor Green
} catch {
    Write-Host "Slave 1 Database: FAILED" -ForegroundColor Red
}

try {
    $slave2Test = & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5434 -U postgres -d election -t -c "SELECT 'Slave2 OK';"
    Write-Host "Slave 2 Database: $($slave2Test.Trim())" -ForegroundColor Green
} catch {
    Write-Host "Slave 2 Database: FAILED" -ForegroundColor Red
}

Write-Host ""
Write-Host "Database replication setup complete!" -ForegroundColor Green
