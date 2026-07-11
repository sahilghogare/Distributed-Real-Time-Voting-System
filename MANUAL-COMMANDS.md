# Complete Election System - Manual Commands

## 🚀 Quick Start (Recommended)
```bash
# Option 1: Run the complete script
.\complete-project-startup.ps1

# Option 2: Run the batch file
start-election-system.bat
```

## 📋 Manual Step-by-Step Commands

### Step 1: Start Master Database
```powershell
# Start PostgreSQL service
Start-Service postgresql-x64-17

# Verify master database
$env:PGPASSWORD="Sahil@sg6"
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT 'Master OK' as status;"
```

### Step 2: Create Replication Slots
```powershell
# Create replication slots
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT pg_create_physical_replication_slot('election_replica_slot_slave1', true);"
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT pg_create_physical_replication_slot('election_replica_slot_slave2', true);"
```

### Step 3: Start Slave Databases
```powershell
# Start Slave 1 (Port 5433)
Start-Process -FilePath "C:\Program Files\PostgreSQL\17\bin\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave1", "-p", "5433" -WindowStyle Hidden

# Start Slave 2 (Port 5434)
Start-Process -FilePath "C:\Program Files\PostgreSQL\17\bin\postgres.exe" -ArgumentList "-D", "C:\PostgreSQL\17\data_slave2", "-p", "5434" -WindowStyle Hidden

# Wait for slaves to start
Start-Sleep -Seconds 5
```

### Step 4: Verify Replication
```powershell
# Check replication status
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -c "SELECT client_addr, application_name, state, sync_state FROM pg_stat_replication;"

# Check database counts
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5432 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5433 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h localhost -p 5434 -U postgres -d election -t -c "SELECT COUNT(*) FROM users;"
```

### Step 5: Start Backend Server
```powershell
# Kill any existing node processes
taskkill /F /IM node.exe 2>$null
Start-Sleep -Seconds 2

# Start database-enabled server with OTP logging
Start-Process -FilePath "node" -ArgumentList "server/index-with-db.js" -WindowStyle Normal
Start-Sleep -Seconds 3

# Test server
Invoke-WebRequest -Uri "http://localhost:4001/health" -UseBasicParsing
```

### Step 6: Start React Frontend
```powershell
# Start React frontend
Start-Process -FilePath "npm" -ArgumentList "start" -WindowStyle Normal
Start-Sleep -Seconds 2
```

## 🧪 Testing OTP Functionality

### Test OTP Generation
```powershell
# Test OTP via API
$otpRequest = @{ voter_id = "Voter001" } | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://localhost:4001/otp/request" -Method POST -Body $otpRequest -ContentType "application/json" -UseBasicParsing
Write-Host $response.Content
```

### Test via Web Interface
1. Go to: http://localhost:3000/login
2. Enter voter ID: `Voter001`
3. Click "Send OTP"
4. Check server terminal for: `[OTP] Voter001 → MobileNumber | code=XXXXXX`

## 🌐 Application URLs

- **Main Website:** http://localhost:3000
- **Admin Panel:** http://localhost:3000/admin
- **Voters Page:** http://localhost:3000/voters
- **Login Page:** http://localhost:3000/login
- **Backend API:** http://localhost:4001

## 📱 Available Voter IDs for Testing

- `Voter001` (Rajesh Kumar)
- `Voter002` (Priya Sharma)
- `Voter003` (Amit Patel)
- `Voter004` (Sneha Desai)
- `Voter005` (Vikram Singh)
- `Voter007` (Ravi Verma)
- `Voter0010` (Suresh Reddy)

## 🛑 Stop Everything

```powershell
# Stop all Node.js processes
taskkill /F /IM node.exe

# Stop all PostgreSQL processes
taskkill /F /IM postgres.exe

# Stop PostgreSQL service
Stop-Service postgresql-x64-17
```

## ✅ Features Included

- ✅ PostgreSQL Master-Slave Replication
- ✅ Real-time Data Synchronization
- ✅ OTP Authentication System
- ✅ Admin Panel with Voter Management
- ✅ Voters Registration and Display
- ✅ Database Health Monitoring
- ✅ Console OTP Logging
- ✅ React Frontend
- ✅ Database-enabled Backend
- ✅ Multi-database Support
