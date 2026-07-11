#requires -Version 5.1

param(
    [int[]]$Ports,
    [switch]$UseReplication,
    [switch]$DisableRedis
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not $Ports -or $Ports.Count -eq 0) { $Ports = @(4001,4002,4003) }

Write-Host "=== Starting Backend in Multi-Node Mode ===" -ForegroundColor Cyan
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Push-Location $root
try {
    # Ensure node modules are installed
    if (-not (Test-Path "$root\node_modules")) {
        Write-Host "Installing npm dependencies..." -ForegroundColor Yellow
        npm install --silent | Write-Host
    }

    # Prepare environment variables
    $env:PORT = ''
    if ($UseReplication) {
        Write-Host "Enabling DB replication environment" -ForegroundColor Green
        if (Test-Path "$root\env.replication") {
            Copy-Item "$root\env.replication" "$root\.env" -Force
        }
        $env:DB_HOST = $env:DB_HOST -or 'localhost'
        $env:DB_PORT = $env:DB_PORT -or '5432'
        $env:DB_SLAVE1_PORT = $env:DB_SLAVE1_PORT -or '5433'
        $env:DB_SLAVE2_PORT = $env:DB_SLAVE2_PORT -or '5434'
    }

    if ($DisableRedis) { $env:REDIS_DISABLED = '1' }

    # Launch each node
    $nodePaths = @()
    foreach ($p in $Ports) {
        $cmd = "cmd /c set PORT=$p && node server/index.js"
        Write-Host "Starting node on port $p" -ForegroundColor Cyan
        $job = Start-Process -FilePath cmd.exe -ArgumentList "/c", $cmd -WorkingDirectory $root -PassThru -WindowStyle Minimized
        $nodePaths += [PSCustomObject]@{ Port = $p; Pid = $job.Id }
        Start-Sleep -Milliseconds 300
    }

    Write-Host "Nodes started:" -ForegroundColor Green
    $nodePaths | ForEach-Object { Write-Host " - Port $($_.Port) (PID=$($_.Pid))" }

    Write-Host "Tip: Stop nodes with: taskkill /F /PID <pid>" -ForegroundColor Yellow
    Write-Host "=== Backend multi-node startup complete ===" -ForegroundColor Green
}
finally {
    Pop-Location
}


