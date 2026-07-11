#requires -Version 5.1
# Script to start React app with proper network access configuration

Write-Host "=== Starting React App with Network Access ===" -ForegroundColor Cyan
Write-Host ""

# Get the network IP address (prefer Wi-Fi, then Ethernet)
Write-Host "Detecting your network IP address..." -ForegroundColor Yellow
$networkIP = $null

# Try Wi-Fi first
$wifiIP = Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Wi-Fi*','WiFi*' -ErrorAction SilentlyContinue | 
    Where-Object { $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -notlike '127.*' } | 
    Select-Object -First 1 -ExpandProperty IPAddress

# Try Ethernet
$ethernetIP = Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Ethernet*' -ErrorAction SilentlyContinue | 
    Where-Object { $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -notlike '127.*' } | 
    Select-Object -First 1 -ExpandProperty IPAddress

# Prefer Wi-Fi, fallback to Ethernet
if ($wifiIP) {
    $networkIP = $wifiIP
    Write-Host "Using Wi-Fi IP: $networkIP" -ForegroundColor Green
} elseif ($ethernetIP) {
    $networkIP = $ethernetIP
    Write-Host "Using Ethernet IP: $networkIP" -ForegroundColor Green
} else {
    Write-Host "[ERROR] Could not detect network IP address!" -ForegroundColor Red
    Write-Host "Please check your network connection." -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "=== Configuration ===" -ForegroundColor Cyan
Write-Host "Network IP: $networkIP" -ForegroundColor White
$frontendUrl = "http://$($networkIP):3000"
$apiUrl = "http://$($networkIP):8080"
Write-Host "Frontend URL: $frontendUrl" -ForegroundColor Green
Write-Host "API URL: $apiUrl" -ForegroundColor Green
Write-Host ""

# Check if port 3000 is already in use
$port3000 = netstat -an | Select-String "0.0.0.0:3000.*LISTENING"
if ($port3000) {
    Write-Host "[WARNING] Port 3000 is already in use!" -ForegroundColor Yellow
    Write-Host "You may need to stop the existing React app first." -ForegroundColor Yellow
    Write-Host ""
    $response = Read-Host "Continue anyway? (y/n)"
    if ($response -ne 'y' -and $response -ne 'Y') {
        exit 0
    }
}

Write-Host ""
Write-Host "=== Starting React App ===" -ForegroundColor Cyan
Write-Host "Setting environment variables..." -ForegroundColor Yellow

# Set environment variables
$env:REACT_APP_API_URL = "http://$($networkIP):8080"
$env:HOST = "0.0.0.0"
$env:PORT = "3000"

Write-Host "REACT_APP_API_URL = $($env:REACT_APP_API_URL)" -ForegroundColor Cyan
Write-Host "HOST = $($env:HOST)" -ForegroundColor Cyan
Write-Host ""

Write-Host "Starting npm start..." -ForegroundColor Yellow
Write-Host ""
Write-Host "=== IMPORTANT ===" -ForegroundColor Yellow
Write-Host "On other devices, use this URL:" -ForegroundColor White
Write-Host "  $frontendUrl" -ForegroundColor Green
Write-Host ""
Write-Host "Make sure:" -ForegroundColor Yellow
Write-Host "  1. All devices are on the same Wi-Fi/hotspot" -ForegroundColor White
Write-Host "  2. Windows Firewall allows port 3000 (run add-firewall-rule-admin.ps1 if needed)" -ForegroundColor White
Write-Host "  3. Your backend server (port 8080) is also accessible from the network" -ForegroundColor White
Write-Host ""

# Start the React app
npm start

