# Complete Setup Script for Distributed Election System
# This script sets up both basic and advanced (database replication) configurations

param(
    [Parameter(Mandatory=$false)]
    [ValidateSet("basic", "advanced")]
    [string]$Mode = "basic"
)

Write-Host "=== Distributed Election System Setup ===" -ForegroundColor Green
Write-Host "Mode: $Mode" -ForegroundColor Yellow

# Check prerequisites
Write-Host "`n=== Checking Prerequisites ===" -ForegroundColor Cyan

# Check Node.js
try {
    $nodeVersion = node --version
    Write-Host "✅ Node.js: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js not found. Please install Node.js first." -ForegroundColor Red
    exit 1
}

# Check PostgreSQL
try {
    $pgPath = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
    if (-not (Test-Path $pgPath)) {
        $pgPath = "C:\Program Files\PostgreSQL\15\bin\psql.exe"
    }
    if (-not (Test-Path $pgPath)) {
        throw "PostgreSQL not found"
    }
    Write-Host "✅ PostgreSQL found at: $pgPath" -ForegroundColor Green
} catch {
    Write-Host "❌ PostgreSQL not found. Please install PostgreSQL first." -ForegroundColor Red
    exit 1
}

# Check Nginx
try {
    $nginxPath = "C:\tools\nginx-1.29.1\nginx.exe"
    if (-not (Test-Path $nginxPath)) {
        throw "Nginx not found"
    }
    Write-Host "✅ Nginx found at: $nginxPath" -ForegroundColor Green
} catch {
    Write-Host "❌ Nginx not found. Please install Nginx first." -ForegroundColor Red
    Write-Host "Run: choco install nginx" -ForegroundColor Yellow
    exit 1
}

# Install dependencies
Write-Host "`n=== Installing Dependencies ===" -ForegroundColor Cyan
try {
    npm install
    Write-Host "✅ Dependencies installed successfully" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to install dependencies: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# Database setup
Write-Host "`n=== Database Setup ===" -ForegroundColor Cyan

if ($Mode -eq "advanced") {
    Write-Host "Setting up advanced database replication..." -ForegroundColor Yellow
    
    # Check if replication setup script exists
    if (Test-Path "setup-db-replication.ps1") {
        try {
            & ".\setup-db-replication.ps1"
            Write-Host "✅ Database replication setup completed" -ForegroundColor Green
        } catch {
            Write-Host "❌ Database replication setup failed: $($_.Exception.Message)" -ForegroundColor Red
            Write-Host "Continuing with basic setup..." -ForegroundColor Yellow
            $Mode = "basic"
        }
    } else {
        Write-Host "❌ Database replication setup script not found" -ForegroundColor Red
        Write-Host "Continuing with basic setup..." -ForegroundColor Yellow
        $Mode = "basic"
    }
}

if ($Mode -eq "basic") {
    Write-Host "Setting up basic database configuration..." -ForegroundColor Yellow
    
    # Create basic .env file
    $envContent = @"
DB_HOST=localhost
DB_PORT=5432
DB_NAME=election
DB_USER=postgres
DB_PASSWORD=Sahil@sg6
REDIS_DISABLED=1
REACT_APP_API_URL=http://localhost:8080
"@
    
    $envContent | Out-File -FilePath ".env" -Encoding UTF8
    Write-Host "✅ Basic environment configuration created" -ForegroundColor Green
}

# Create necessary directories
Write-Host "`n=== Creating Directories ===" -ForegroundColor Cyan

$directories = @("logs", "temp", "server/data")
foreach ($dir in $directories) {
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        Write-Host "✅ Created directory: $dir" -ForegroundColor Green
    }
}

# Copy mime.types if needed
if (-not (Test-Path "mime.types")) {
    try {
        Copy-Item "C:\tools\nginx-1.29.1\conf\mime.types" "mime.types"
        Write-Host "✅ Copied mime.types" -ForegroundColor Green
    } catch {
        Write-Host "⚠️ Could not copy mime.types. Nginx may not start properly." -ForegroundColor Yellow
    }
}

# Test database connection
Write-Host "`n=== Testing Database Connection ===" -ForegroundColor Cyan

$env:PGPASSWORD = "Sahil@sg6"
try {
    & $pgPath -h localhost -p 5432 -U postgres -d election -c "SELECT 1;" | Out-Null
    Write-Host "✅ Database connection successful" -ForegroundColor Green
} catch {
    Write-Host "❌ Database connection failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Please ensure PostgreSQL is running and the 'election' database exists." -ForegroundColor Yellow
}

# Setup complete
Write-Host "`n=== Setup Complete ===" -ForegroundColor Green
Write-Host "Configuration: $Mode" -ForegroundColor Yellow

if ($Mode -eq "advanced") {
    Write-Host "`nTo start the system with database replication:" -ForegroundColor Cyan
    Write-Host "1. Terminal 1: `$env:DB_HOST='localhost'; `$env:DB_PORT='5432'; `$env:DB_NAME='election'; `$env:DB_USER='postgres'; `$env:DB_PASSWORD='Sahil@sg6'; `$env:DB_SLAVE1_PORT='5433'; `$env:DB_SLAVE2_PORT='5434'; `$env:REDIS_DISABLED='1'; node start-nodes.js" -ForegroundColor White
    Write-Host "2. Terminal 2: C:\tools\nginx-1.29.1\nginx.exe -c nginx.conf" -ForegroundColor White
    Write-Host "3. Terminal 3: `$env:REACT_APP_API_URL='http://localhost:8080'; `$env:HOST='0.0.0.0'; npm start" -ForegroundColor White
    Write-Host "`nTo test database replication:" -ForegroundColor Cyan
    Write-Host ".\test-db-replication.ps1" -ForegroundColor White
} else {
    Write-Host "`nTo start the basic system:" -ForegroundColor Cyan
    Write-Host "1. Terminal 1: `$env:DB_HOST='localhost'; `$env:DB_PORT='5432'; `$env:DB_NAME='election'; `$env:DB_USER='postgres'; `$env:DB_PASSWORD='Sahil@sg6'; `$env:REDIS_DISABLED='1'; npm run multi-node" -ForegroundColor White
    Write-Host "2. Terminal 2: C:\tools\nginx-1.29.1\nginx.exe -c nginx.conf" -ForegroundColor White
    Write-Host "3. Terminal 3: `$env:REACT_APP_API_URL='http://localhost:8080'; `$env:HOST='0.0.0.0'; npm start" -ForegroundColor White
}

Write-Host "`nAccess the application at: http://localhost:3000" -ForegroundColor Green
Write-Host "Load balancer status: http://localhost:8080/health" -ForegroundColor Green
