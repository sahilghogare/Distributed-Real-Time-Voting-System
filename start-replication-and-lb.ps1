#requires -Version 5.1
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Write-Host "=== Starting PostgreSQL Replication and Nginx Load Balancer ===" -ForegroundColor Cyan

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Push-Location $root
try {
    # Ensure replication env is present
    if ((Test-Path "$root\env.replication") -and -not (Test-Path "$root\.env")) {
        Write-Host "Copying env.replication to .env" -ForegroundColor Yellow
        Copy-Item "$root\env.replication" "$root\.env" -Force
    }

    # Initialize / verify PostgreSQL replication
    if (Test-Path "$root\setup-db-replication.ps1") {
        Write-Host "Running setup-db-replication.ps1" -ForegroundColor Green
        & powershell -NoProfile -ExecutionPolicy Bypass -File "$root\setup-db-replication.ps1"
    } else {
        Write-Warning "setup-db-replication.ps1 not found. Skipping replication setup."
    }

    if (Test-Path "$root\test-db-replication.ps1") {
        Write-Host "Running test-db-replication.ps1" -ForegroundColor Green
        & powershell -NoProfile -ExecutionPolicy Bypass -File "$root\test-db-replication.ps1"
    } else {
        Write-Warning "test-db-replication.ps1 not found. Skipping replication test."
    }

    # Start Nginx load balancer
    Write-Host "Starting Nginx load balancer" -ForegroundColor Cyan

    $nginxCandidates = @()
    if ($env:NGINX_PATH) { $nginxCandidates += $env:NGINX_PATH }
    $nginxCandidates += (Join-Path $root 'nginx.exe')
    $nginxCandidates += 'C:\\tools\\nginx-1.29.1\\nginx.exe'
    $nginxCandidates += 'C:\\nginx\\nginx.exe'
    $nginxCandidates = $nginxCandidates | Where-Object { $_ -and (Test-Path $_) }

    if (-not $nginxCandidates) {
        throw "Could not locate nginx.exe. Set NGINX_PATH environment variable to the full path of nginx.exe."
    }

    $nginxExe = $nginxCandidates | Select-Object -First 1
    $nginxConf = Join-Path $root 'nginx.conf'
    if (-not (Test-Path $nginxConf)) { throw "nginx.conf not found at $nginxConf" }

    # Test configuration first (set prefix to project root so nginx uses $root as base)
    & $nginxExe -t -p $root -c $nginxConf | Write-Host

    # Stop an existing instance if any (non-fatal)
    try { & $nginxExe -s stop | Out-Null } catch { }

    # Start Nginx with our config and explicit prefix
    & $nginxExe -p $root -c $nginxConf | Write-Host
    Write-Host "Nginx started. Listening on port 8080 (per nginx.conf)." -ForegroundColor Green

    Write-Host "=== Replication + Load Balancer startup complete ===" -ForegroundColor Green
}
finally {
    Pop-Location
}


