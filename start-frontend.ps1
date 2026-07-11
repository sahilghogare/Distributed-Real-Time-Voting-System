#requires -Version 5.1
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

param(
    [ValidateSet('localhost','ip')]
    [string]$Mode = 'localhost',

    [string]$ApiHost = 'localhost',
    [int]$ApiPort = 8080,

    [string]$BindHost = '0.0.0.0'
)

Write-Host "=== Starting Frontend ===" -ForegroundColor Cyan
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Push-Location $root
try {
    # Ensure node modules are installed
    if (-not (Test-Path "$root\node_modules")) {
        Write-Host "Installing npm dependencies..." -ForegroundColor Yellow
        npm install --silent | Write-Host
    }

    switch ($Mode) {
        'localhost' {
            $env:REACT_APP_API_URL = "http://localhost:$ApiPort"
            $env:HOST = '0.0.0.0'
            Write-Host "API URL => $($env:REACT_APP_API_URL)" -ForegroundColor Green
        }
        'ip' {
            if (-not $ApiHost -or $ApiHost -eq 'localhost') {
                # Auto-detect primary IPv4
                $ip = (Get-NetIPAddress -AddressFamily IPv4 -PrefixOrigin Dhcp -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress)
                if (-not $ip) { $ip = (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Ethernet*','Wi-Fi*' -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty IPAddress) }
                if (-not $ip) { throw 'Could not auto-detect IPv4 address. Provide -ApiHost <IP>' }
                $ApiHost = $ip
            }
            $env:REACT_APP_API_URL = "http://$ApiHost:$ApiPort"
            $env:HOST = $BindHost
            Write-Host "API URL => $($env:REACT_APP_API_URL)" -ForegroundColor Green
            Write-Host "Bind Host => $($env:HOST)" -ForegroundColor Green
        }
    }

    Write-Host "Starting React dev server on http://localhost:3000" -ForegroundColor Cyan
    # Use cmd wrapper so env vars apply only to this process
    $cmd = "set REACT_APP_API_URL=$($env:REACT_APP_API_URL) && set HOST=$($env:HOST) && npm start"
    Start-Process -FilePath cmd.exe -ArgumentList "/c", $cmd -WorkingDirectory $root -WindowStyle Normal | Out-Null

    Write-Host "=== Frontend started ===" -ForegroundColor Green
    Write-Host "Open: http://localhost:3000" -ForegroundColor Green
}
finally {
    Pop-Location
}


