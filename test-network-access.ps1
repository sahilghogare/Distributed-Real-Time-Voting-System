# Test script to verify network access setup

Write-Host "=== Testing Network Access Setup ===" -ForegroundColor Cyan
Write-Host ""

# Check if port 3000 is listening
Write-Host "1. Checking if port 3000 is listening..." -ForegroundColor Yellow
$listening = netstat -an | Select-String "0.0.0.0:3000.*LISTENING"
if ($listening) {
    Write-Host "   [OK] Port 3000 is listening on 0.0.0.0" -ForegroundColor Green
} else {
    Write-Host "   [ERROR] Port 3000 is NOT listening on 0.0.0.0" -ForegroundColor Red
    Write-Host "   Make sure your React app is running with HOST=0.0.0.0" -ForegroundColor Yellow
}

Write-Host ""

# Check firewall rules
Write-Host "2. Checking Windows Firewall rules..." -ForegroundColor Yellow
$firewallRules = Get-NetFirewallRule | Where-Object { 
    $_.DisplayName -like "*3000*" -or 
    ($_.DisplayName -like "*Node*" -and $_.LocalPort -eq 3000)
} | Select-Object DisplayName, Enabled, Direction, Action

if ($firewallRules) {
    Write-Host "   Found firewall rules:" -ForegroundColor Cyan
    $firewallRules | Format-Table -AutoSize
} else {
    Write-Host "   [WARNING] No firewall rule found for port 3000!" -ForegroundColor Red
    Write-Host "   You need to add a firewall rule as Administrator." -ForegroundColor Yellow
    Write-Host "   Run: .\add-firewall-rule-admin.ps1 (as Administrator)" -ForegroundColor Cyan
}

Write-Host ""

# Get network IPs
Write-Host "3. Your network IP addresses:" -ForegroundColor Yellow
$ips = Get-NetIPAddress -AddressFamily IPv4 | Where-Object { 
    $_.IPAddress -notlike '127.*' -and 
    $_.IPAddress -notlike '169.254.*'
} | Select-Object IPAddress, InterfaceAlias

if ($ips) {
    $ips | Format-Table -AutoSize
    Write-Host "   Use one of these IPs on other devices: http://<IP>:3000" -ForegroundColor Green
} else {
    Write-Host "   [ERROR] Could not detect network IPs" -ForegroundColor Red
}

Write-Host ""

# Check if React app is running
Write-Host "4. Checking if React dev server is running..." -ForegroundColor Yellow
$nodeProcess = Get-Process -Name node -ErrorAction SilentlyContinue
if ($nodeProcess) {
    Write-Host "   [OK] Node.js processes are running" -ForegroundColor Green
    Write-Host "   Count: $($nodeProcess.Count)" -ForegroundColor Cyan
} else {
    Write-Host "   [WARNING] No Node.js processes found" -ForegroundColor Yellow
    Write-Host "   Make sure your React app is running!" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "=== Summary ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "To fix network access:" -ForegroundColor Yellow
Write-Host "  1. Run add-firewall-rule-admin.ps1 as Administrator" -ForegroundColor White
Write-Host "  2. Make sure HOST=0.0.0.0 is set (create .env file if needed)" -ForegroundColor White
Write-Host "  3. Restart your React app" -ForegroundColor White
Write-Host "  4. Use the network IP (not localhost) on other devices" -ForegroundColor White
Write-Host ""

