@echo off
echo Starting PostgreSQL Slave Databases...
echo.

echo Starting Slave 1 on port 5433...
start "PostgreSQL Slave 1" "C:\Program Files\PostgreSQL\17\bin\postgres.exe" -D "C:\PostgreSQL\17\data_slave1" -p 5433

echo Starting Slave 2 on port 5434...
start "PostgreSQL Slave 2" "C:\Program Files\PostgreSQL\17\bin\postgres.exe" -D "C:\PostgreSQL\17\data_slave2" -p 5434

echo.
echo Slave databases started!
echo Master: localhost:5432
echo Slave 1: localhost:5433  
echo Slave 2: localhost:5434
echo.
echo Press any key to continue...
pause
