@echo off
echo ===============================================
echo 🚀 Starting PostgreSQL Replication System
echo ===============================================
echo.

REM Set execution policy for PowerShell
powershell -Command "Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser -Force"

REM Run the PowerShell script
powershell -ExecutionPolicy Bypass -File "start-replication-system.ps1"

echo.
echo Press any key to exit...
pause >nul
