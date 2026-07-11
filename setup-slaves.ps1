# Setup Slave Databases Script
$env:PGPASSWORD = "replication_password"

Write-Host "Creating base backup for Slave 1..." -ForegroundColor Yellow
& "C:\Program Files\PostgreSQL\17\bin\pg_basebackup.exe" -h localhost -p 5432 -U replicator -D "C:\PostgreSQL\17\data_slave1" -v -P -R -S election_replica_slot

Write-Host "Creating base backup for Slave 2..." -ForegroundColor Yellow  
& "C:\Program Files\PostgreSQL\17\bin\pg_basebackup.exe" -h localhost -p 5432 -U replicator -D "C:\PostgreSQL\17\data_slave2" -v -P -R -S election_replica_slot

Write-Host "Copying configuration files..." -ForegroundColor Yellow
Copy-Item "setup-slave1.conf" "C:\PostgreSQL\17\data_slave1\postgresql.conf" -Force
Copy-Item "setup-slave2.conf" "C:\PostgreSQL\17\data_slave2\postgresql.conf" -Force
Copy-Item "recovery-slave1.conf" "C:\PostgreSQL\17\data_slave1\recovery.conf" -Force
Copy-Item "recovery-slave2.conf" "C:\PostgreSQL\17\data_slave2\recovery.conf" -Force

Write-Host "Creating Windows services..." -ForegroundColor Yellow
& "C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe" register -N "postgresql_slave1" -D "C:\PostgreSQL\17\data_slave1" -S auto
& "C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe" register -N "postgresql_slave2" -D "C:\PostgreSQL\17\data_slave2" -S auto

Write-Host "Starting slave services..." -ForegroundColor Yellow
Start-Service "postgresql_slave1"
Start-Service "postgresql_slave2"

Write-Host "Slave setup completed!" -ForegroundColor Green
