# 🗳️ Distributed Election System

A robust, fault-tolerant election system using PostgreSQL replication, Nginx load balancing, a Node.js/Express API, and a React frontend.

## 🔥 Highlights
- PostgreSQL master–slave replication (primary datastore; JSON mode deprecated)
- Nginx load balancer with least_conn, passive health checks, and vote-safe routing
- React app (Create React App) with real-time updates via Socket.IO
- Multi-node backend (ports 4001–4003) with health/status monitoring

## 🧰 Tech Stack
- Backend: Node.js, Express, Socket.IO, JWT (optional)
- Database: PostgreSQL (master + 2 replicas), streaming replication
- Load Balancer: Nginx
- Frontend: React, React Router
- Optional: Redis (cross-node events) — can be disabled with `REDIS_DISABLED=1`

## 🏗️ Architecture

### Basic (single DB, multi-node API)
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Load Balancer │    │   Backend       │
│   (React)       │◄──►│   (Nginx)       │◄──►│   Servers       │
│   Port: 3000    │    │   Port: 8080    │    │   4001–4003     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Advanced (PostgreSQL replication)
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Load Balancer │    │   Backend       │
│   (React)       │◄──►│   (Nginx)       │◄──►│   Servers       │
│   Port: 3000    │    │   Port: 8080    │    │   4001–4003     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                                       │
                      ┌────────────────────────────────┼───────────────────────────────┐
                      │                                │                               │
               ┌─────────────┐                  ┌─────────────┐                  ┌─────────────┐
               │   Master    │                  │   Replica 1 │                  │   Replica 2 │
               │ PostgreSQL  │◄────────────────►│ PostgreSQL  │◄────────────────►│ PostgreSQL  │
               │ Port: 5432  │  Streaming repl. │ Port: 5433  │  Streaming repl. │ Port: 5434  │
               └─────────────┘                  └─────────────┘                  └─────────────┘
```

## ✅ Requirements
- Node.js 16+
- PostgreSQL (server + CLI `psql` in PATH)
- Nginx (Windows build)
- PowerShell (Windows)
- Optional: Redis, OpenSSL, Docker Desktop

Quick checks (PowerShell):
```powershell
node -v; npm -v
psql --version
"C:\tools\nginx-1.29.1\nginx.exe" -v
redis-cli --version  # optional
docker --version     # optional
```

## 🔐 Environment Variables
- Server uses `.env`. For replication, start from `env.replication`:
```powershell
Copy-Item env.replication .env
```
Common vars:
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `DB_SLAVE1_PORT`, `DB_SLAVE2_PORT` (replication mode)
- `PORT` (per-node override)
- `REDIS_DISABLED=1` to run without Redis
- Frontend: set `REACT_APP_API_URL` to Nginx URL (e.g. `http://localhost:8080`)

## 🚀 Setup & Start

### 1) Install
```bash
npm install
```

### 2) Database
- Single DB: ensure PostgreSQL is running; create DB `election`
- Replication: automated scripts provided
```powershell
./setup-db-replication.ps1
Copy-Item env.replication .env
./test-db-replication.ps1
```

### 3) Run
Basic (single DB):
```powershell
# First, set your actual PostgreSQL password
$env:DB_PASSWORD='YOUR_PASSWORD_HERE'

# Then run the commands
$env:DB_HOST='localhost'; $env:DB_PORT='5432'; $env:DB_NAME='election'; $env:DB_USER='postgres'; $env:REDIS_DISABLED='1'; npm run multi-node
"C:\tools\nginx-1.29.1\nginx.exe" -c nginx.conf
$env:REACT_APP_API_URL='http://localhost:8080'; $env:HOST='0.0.0.0'; npm start
```

Advanced (replication):
```powershell
# First, set your actual PostgreSQL password
$env:DB_PASSWORD='YOUR_PASSWORD_HERE'

# Then run the commands
$env:DB_HOST='localhost'; $env:DB_PORT='5432'; $env:DB_NAME='election'; $env:DB_USER='postgres'; $env:DB_SLAVE1_PORT='5433'; $env:DB_SLAVE2_PORT='5434'; $env:REDIS_DISABLED='1'; node start-nodes.js
"C:\tools\nginx-1.29.1\nginx.exe" -c nginx.conf
$env:REACT_APP_API_URL='http://localhost:8080'; $env:HOST='0.0.0.0'; npm start
```

**Note:** See `SETUP.md` for detailed setup instructions including how to configure credentials securely.

Scripts (one-shot):
```powershell
# IMPORTANT: Before running, edit these scripts to add your actual password
# See POWERSHELL-SCRIPTS-WARNING.md for details
./complete-election-system.ps1
# or
start-election.bat
```

## 🌐 URLs
- App: `http://localhost:3000`
- Admin: `http://localhost:3000/admin`
- Voters: `http://localhost:3000/voters`
- API via Nginx: `http://localhost:8080`

Access from phone on same network:
```powershell
ipconfig | findstr IPv4
# Use: http://<YourIPv4Address>:3000
```

## ⚖️ Nginx Load Balancing
- Algorithm: `least_conn`
- Passive health checks: `max_fails=2 fail_timeout=5s`
- Vote safety: `/votes` has rate limiting and retries disabled
- WebSockets (`/socket.io/`): long timeouts, limited retries

Example from `nginx.conf`:
```
upstream api_cluster {
    least_conn;
    server 127.0.0.1:4001 max_fails=2 fail_timeout=5s;
    server 127.0.0.1:4002 max_fails=2 fail_timeout=5s;
    server 127.0.0.1:4003 max_fails=2 fail_timeout=5s;
    keepalive 64;
}
```

## 🗄️ PostgreSQL Replication
- Master handles all writes; replicas serve reads where applicable
- Created by `setup-db-replication.ps1`; validated by `test-db-replication.ps1`
- Backend variant with DB: `server/index-with-db.js` and `server/database-cluster.js`

## 🔌 API Endpoints
- Health: `GET /health`
- Voters: `GET /voters`, `POST /voters`
- Candidates: `GET /candidates`, `POST /candidates`
- Votes: `GET /votes`, `POST /votes`
- Elections: `GET /elections/active`, `POST /elections/active`
- OTP: `POST /otp/request`, `POST /otp/verify`

## 🖼️ UI Notes
- Party logos integrated in Admin, Results, and Voter views
- Adjustable opacity/size via React styles; assets in `public/images/party-logos`

## 🧪 Verify & Demo
Health and distribution:
```powershell
Invoke-RestMethod http://localhost:8080/health
1..10 | % { Invoke-RestMethod http://localhost:8080/health | Select-Object ok }
```

Automated failover (PowerShell):
```powershell
Write-Host "=== AUTOMATIC FAILOVER DEMONSTRATION ===" -ForegroundColor Magenta; Write-Host "This will show: Initial State → Server Failure → Automatic Takeover" -ForegroundColor Yellow; Write-Host "`n=== PHASE 1: INITIAL STATE (All 3 Servers Working) ===" -ForegroundColor Green; Write-Host "Active servers:" -ForegroundColor White; Get-NetTCPConnection -LocalPort 4001,4002,4003 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, State; Write-Host "`nMaking requests to show load distribution:" -ForegroundColor Cyan; 1..3 | ForEach-Object { Write-Host "Request $_ - Time: $(Get-Date -Format 'HH:mm:ss.fff')" -ForegroundColor White; Invoke-RestMethod http://localhost:8080/health | Select-Object ok, users, candidates }; Write-Host "`n=== PHASE 2: SIMULATING SERVER FAILURE ===" -ForegroundColor Red; Write-Host "Stopping server on port 4001..." -ForegroundColor Yellow; $pid4001 = (netstat -ano | findstr ":4001" | Select-Object -First 1).Split()[-1]; Stop-Process -Id $pid4001 -Force; Write-Host "Server 4001 stopped! Load balancer detecting failure..." -ForegroundColor Red; Start-Sleep 3; Write-Host "`n=== PHASE 3: AUTOMATIC FAILOVER (Remaining Servers Take Over) ===" -ForegroundColor Green; Write-Host "Active servers after failure:" -ForegroundColor White; Get-NetTCPConnection -LocalPort 4001,4002,4003 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, State; Write-Host "`nMaking requests to show automatic takeover:" -ForegroundColor Cyan; 1..5 | ForEach-Object { Write-Host "Request $_ - Time: $(Get-Date -Format 'HH:mm:ss.fff')" -ForegroundColor White; Invoke-RestMethod http://localhost:8080/health | Select-Object ok, users, candidates }; Write-Host "`n=== PHASE 4: FINAL VERIFICATION ===" -ForegroundColor Magenta; Write-Host "System status after failover:" -ForegroundColor White; Invoke-RestMethod http://localhost:8080/health | Select-Object ok, users, candidates, activeElection; Write-Host "`n=== DEMONSTRATION COMPLETE ===" -ForegroundColor Green; Write-Host "✅ Initial State: 3 servers working" -ForegroundColor Green; Write-Host "❌ Server Failure: 1 server down" -ForegroundColor Red; Write-Host "✅ Automatic Takeover: Remaining servers handling all requests" -ForegroundColor Green; Write-Host "🎉 Zero Downtime: System continued working seamlessly!" -ForegroundColor Cyan
```

## 🔒 Security & Hardening
- Nginx `/votes` rate limit and `proxy_next_upstream off` (prevent duplicate POST)
- Per‑IP connection limits; tuned timeouts; upstream logging with origin IP
- JWT available (see `server/auth.js`)

## 📦 Docker (optional)
- See `docker-compose.yml` for Postgres, Redis, Nginx, and API instances

## 🗺️ Project Structure
```
DS_NEW_PROJECT/
├── server/
│   ├── index.js / index-with-db.js
│   ├── database.js / database-cluster.js
│   ├── usersDb.js, candidatesDb.js, auth.js, redis.js
│   └── data/ (JSON for simple mode)
├── src/ (React app)
├── nginx.conf
├── docker-compose.yml
└── scripts (*.ps1, *.bat)
```

## 🧯 Troubleshooting (quick)
- 502 Bad Gateway: ensure nodes 4001–4003 are listening; restart Nginx
- EADDRINUSE 400x: kill stale Node processes occupying ports
- psql not found: add PostgreSQL `bin` to PATH
- `Cannot GET /`: use `/health` endpoint

## 🤝 Contributing
PRs welcome. Please add tests where feasible and update docs for user-facing changes.

## 📄 License
MIT

— Built to demonstrate distributed, highly-available election workflows.
