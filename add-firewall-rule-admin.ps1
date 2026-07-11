# Run this script as Administrator to add firewall rule
# Right-click PowerShell and select "Run as Administrator", then run: .\add-firewall-rule-admin.ps1

Write-Host "Adding Windows Firewall rule for React Dev Server (Port 3000)..." -ForegroundColor Cyan

try {
    # Remove existing rule if it exists
    $existing = Get-NetFirewallRule -DisplayName "React Dev Server Port 3000" -ErrorAction SilentlyContinue
    if ($existing) {
        Remove-NetFirewallRule -DisplayName "React Dev Server Port 3000" -ErrorAction SilentlyContinue
        Write-Host "Removed existing rule..." -ForegroundColor Yellow
    }
    
    # Add new rule
    New-NetFirewallRule -DisplayName "React Dev Server Port 3000" `
        -Direction Inbound `
        -LocalPort 3000 `
        -Protocol TCP `
        -Action Allow `
        -Profile Private, Domain
    
    Write-Host "[SUCCESS] Firewall rule added! Port 3000 is now accessible from other devices." -ForegroundColor Green
} catch {
    Write-Host "[ERROR] Failed to add firewall rule: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Make sure you're running PowerShell as Administrator!" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Press any key to close..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

