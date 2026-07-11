@echo off
echo ===============================================
echo Starting Complete Election System
echo ===============================================
echo.

echo Starting the complete election system with all features...
echo.

powershell -ExecutionPolicy Bypass -File "complete-project-startup.ps1"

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
