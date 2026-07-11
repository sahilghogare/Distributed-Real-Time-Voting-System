# ===============================================
# Quick Start Script for Replication System
# ===============================================
# IMPORTANT: Before running, replace YOUR_PASSWORD_HERE on line 10 with your actual PostgreSQL password
# DO NOT commit the script after adding your password!
# ===============================================
# Simple script to start everything quickly

Write-Host "🚀 Quick Starting Replication System..." -ForegroundColor Green

# Set password - REPLACE THIS WITH YOUR ACTUAL PASSWORD
$env:PGPASSWORD = "YOUR_PASSWORD_HERE"
$pgPath = "C:\Program Files\PostgreSQL\17\bin"

# Start Master (if not running)
Write-Host "Starting Master Database..." -ForegroundColor Yellow
Start-Service postgresql-x64-17 -ErrorAction SilentlyContinue

# Start Slaves
Write-Host "Starting Slave Databases..." -ForegroundColor Yellow
Start-Process -FilePath "$pgPath\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave1", "-p", "5433" -WindowStyle Hidden
Start-Process -FilePath "$pgPath\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave2", "-p", "5434" -WindowStyle Hidden

# Wait a moment
Start-Sleep -Seconds 3

# Start Application
Write-Host "Starting Application..." -ForegroundColor Yellow
taskkill /F /IM node.exe 2>$null
Start-Sleep -Seconds 2
Start-Process -FilePath "node" -ArgumentList "server/index-with-db.js" -WindowStyle Normal

# Start Frontend
Write-Host "Starting Frontend..." -ForegroundColor Yellow
Start-Process -FilePath "npm" -ArgumentList "start" -WindowStyle Normal

Write-Host "✅ All systems started!" -ForegroundColor Green
Write-Host "🌐 Website: http://localhost:3000" -ForegroundColor Cyan
