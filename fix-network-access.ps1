#requires -Version 5.1
# Script to fix network access for React dev server

Write-Host "=== Fixing Network Access for React Dev Server ===" -ForegroundColor Cyan
Write-Host ""

# Get the network IP address
Write-Host "Detecting your network IP address..." -ForegroundColor Yellow
$networkIP = (Get-NetIPAddress -AddressFamily IPv4 -PrefixOrigin Dhcp -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -notlike '127.*' } | Select-Object -First 1 -ExpandProperty IPAddress)

if (-not $networkIP) {
    $networkIP = (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Ethernet*','Wi-Fi*','WiFi*' -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -notlike '127.*' } | Select-Object -First 1 -ExpandProperty IPAddress)
}

if (-not $networkIP) {
    Write-Host "Could not auto-detect network IP. Please check manually with: ipconfig" -ForegroundColor Red
    exit 1
}

Write-Host "Your network IP: $networkIP" -ForegroundColor Green
Write-Host ""

# Check if firewall rule exists
Write-Host "Checking Windows Firewall..." -ForegroundColor Yellow
$firewallRule = Get-NetFirewallRule -DisplayName "React Dev Server Port 3000" -ErrorAction SilentlyContinue

if ($firewallRule) {
    Write-Host "Firewall rule already exists. Updating..." -ForegroundColor Yellow
    Remove-NetFirewallRule -DisplayName "React Dev Server Port 3000" -ErrorAction SilentlyContinue
}

# Add firewall rule to allow port 3000
Write-Host "Adding Windows Firewall rule for port 3000..." -ForegroundColor Yellow
try {
    New-NetFirewallRule -DisplayName "React Dev Server Port 3000" `
        -Direction Inbound `
        -LocalPort 3000 `
        -Protocol TCP `
        -Action Allow `
        -Profile Private, Domain `
        -ErrorAction Stop
    
    Write-Host "[OK] Firewall rule added successfully!" -ForegroundColor Green
} catch {
    Write-Host "[ERROR] Failed to add firewall rule. You may need to run as Administrator." -ForegroundColor Red
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ""
    Write-Host "To add manually, run this command as Administrator:" -ForegroundColor Yellow
    Write-Host 'New-NetFirewallRule -DisplayName "React Dev Server Port 3000" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow' -ForegroundColor Cyan
    Write-Host ""
}

Write-Host ""
Write-Host "=== Setup Complete ===" -ForegroundColor Green
Write-Host ""
Write-Host "To start your React app with network access:" -ForegroundColor Cyan
$apiUrl = "http://$($networkIP):8080"
Write-Host "  `$env:REACT_APP_API_URL='$apiUrl'" -ForegroundColor White
Write-Host "  `$env:HOST='0.0.0.0'" -ForegroundColor White
Write-Host "  npm start" -ForegroundColor White
Write-Host ""
Write-Host "On other devices, use this URL:" -ForegroundColor Cyan
$networkUrl = "http://$($networkIP):3000"
Write-Host "  $networkUrl" -ForegroundColor Green
Write-Host ""
Write-Host "Make sure:" -ForegroundColor Yellow
Write-Host "  1. All devices are on the same Wi-Fi/hotspot" -ForegroundColor White
Write-Host "  2. Windows Firewall allows the connection (should be done above)" -ForegroundColor White
Write-Host "  3. Other devices use $networkUrl (NOT localhost)" -ForegroundColor White
Write-Host ""

