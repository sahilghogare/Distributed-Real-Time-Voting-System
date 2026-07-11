# ===============================================
# Stop PostgreSQL Replication System
# ===============================================

Write-Host "🛑 Stopping Replication System..." -ForegroundColor Red

# Stop Node.js processes (Application and Frontend)
Write-Host "Stopping Node.js processes..." -ForegroundColor Yellow
taskkill /F /IM node.exe 2>$null
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Node.js processes stopped" -ForegroundColor Green
} else {
    Write-Host "⚠️  No Node.js processes found" -ForegroundColor Yellow
}

# Stop PostgreSQL processes
Write-Host "Stopping PostgreSQL processes..." -ForegroundColor Yellow
taskkill /F /IM postgres.exe 2>$null
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ PostgreSQL processes stopped" -ForegroundColor Green
} else {
    Write-Host "⚠️  No PostgreSQL processes found" -ForegroundColor Yellow
}

# Stop PostgreSQL service (optional)
Write-Host "Stopping PostgreSQL service..." -ForegroundColor Yellow
Stop-Service postgresql-x64-17 -ErrorAction SilentlyContinue
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ PostgreSQL service stopped" -ForegroundColor Green
} else {
    Write-Host "⚠️  PostgreSQL service was not running" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "🛑 All systems stopped!" -ForegroundColor Green
Write-Host "To restart, run: .\start-replication-system.ps1" -ForegroundColor Cyan
