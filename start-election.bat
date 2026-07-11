@echo off
echo ===============================================
echo Complete Election System Startup
echo ===============================================
echo.
echo Starting the complete election system with all features...
echo This includes:
echo - PostgreSQL Master-Slave Replication
echo - Database-enabled Backend Server  
echo - React Frontend
echo - OTP Functionality
echo - Admin Panel
echo - Port conflict resolution
echo.

powershell -ExecutionPolicy Bypass -File "complete-election-system.ps1"

echo.
echo ===============================================
echo Election System Started Successfully!
echo ===============================================
echo.
echo Your application is now running at:
echo   Website: http://localhost:3000
echo   Admin: http://localhost:3000/admin
echo   Login: http://localhost:3000/login
echo.
echo Check the server terminal for OTP codes!
echo.
pause
