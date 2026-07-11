@echo off
echo Starting PostgreSQL Slave 1 on port 5433...
"C:\Program Files\PostgreSQL\17\bin\postgres.exe" -D "C:\PostgreSQL\17\data_slave1" -p 5433
pause
