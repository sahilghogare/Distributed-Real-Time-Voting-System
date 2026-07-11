# Network Access Guide

## Problem
When trying to access your React app from other devices on the same network, it doesn't work even though devices are connected to the same hotspot.

## Root Causes
1. **Windows Firewall** blocking port 3000
2. **API URL Configuration** - The `REACT_APP_API_URL` is baked into the React bundle. If it's set to `localhost`, other devices will try to call `localhost` which fails.
3. **Backend Server** - The backend server (port 8080) also needs to be accessible from the network.

## Solution

### Step 1: Add Firewall Rule (Run as Administrator)
```powershell
# Right-click PowerShell → Run as Administrator
.\add-firewall-rule-admin.ps1
```

Or manually:
```powershell
New-NetFirewallRule -DisplayName "React Dev Server Port 3000" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
```

### Step 2: Start React App with Network IP
**Use the provided script:**
```powershell
.\start-with-network-access.ps1
```

**Or manually:**
```powershell
# First, get your network IP
ipconfig | findstr IPv4

# Then set environment variables (replace 192.168.56.1 with YOUR network IP)
$env:REACT_APP_API_URL='http://192.168.56.1:8080'  # Use YOUR network IP, not localhost!
$env:HOST='0.0.0.0'
npm start
```

### Step 3: Verify Backend is Accessible
Make sure your backend server (Nginx on port 8080) is also binding to `0.0.0.0` and accessible from the network.

Check if port 8080 is listening:
```powershell
netstat -an | findstr ":8080"
```

It should show `0.0.0.0:8080` (not just `127.0.0.1:8080`).

### Step 4: Access from Other Devices
On other devices connected to the same network, use:
```
http://<YOUR_NETWORK_IP>:3000
```

**NOT** `http://localhost:3000` (that only works on your computer)

## Finding Your Network IP

### Method 1: Using the Script
```powershell
.\fix-network-access.ps1
```

### Method 2: Manual
```powershell
ipconfig | findstr IPv4
```

Look for the IP that matches your network (usually starts with `192.168.x.x` or `172.x.x.x` for hotspots).

## Troubleshooting

### Still Not Working?

1. **Check Firewall Rules:**
   ```powershell
   Get-NetFirewallRule | Where-Object { $_.DisplayName -like "*3000*" }
   ```

2. **Verify Port is Listening:**
   ```powershell
   netstat -an | findstr ":3000"
   ```
   Should show `0.0.0.0:3000` in LISTENING state.

3. **Test Connection from Another Device:**
   - Open browser on another device
   - Try: `http://<YOUR_IP>:3000`
   - Check browser console for errors (F12)

4. **Check API Calls:**
   - Open browser DevTools (F12) → Network tab
   - Look for failed API requests
   - If API calls fail, make sure `REACT_APP_API_URL` uses your network IP, not `localhost`

5. **Verify All Devices on Same Network:**
   - All devices must be on the same Wi-Fi/hotspot
   - Check IP ranges match (e.g., all `192.168.56.x`)

6. **Windows Firewall Advanced:**
   - Windows Security → Firewall & network protection
   - Advanced settings → Inbound Rules
   - Check if port 3000 is allowed

## Quick Test Script
```powershell
.\test-network-access.ps1
```

This will check:
- ✅ Port 3000 is listening
- ✅ Firewall rules exist
- ✅ Network IPs detected
- ✅ Node.js processes running

## Common Mistakes

❌ **Wrong:** Setting `REACT_APP_API_URL='http://localhost:8080'`  
✅ **Correct:** Setting `REACT_APP_API_URL='http://192.168.56.1:8080'` (use your network IP)

❌ **Wrong:** Using `http://localhost:3000` on other devices  
✅ **Correct:** Using `http://192.168.56.1:3000` on other devices

❌ **Wrong:** Not adding firewall rule  
✅ **Correct:** Add firewall rule as Administrator

❌ **Wrong:** Backend only binding to `127.0.0.1`  
✅ **Correct:** Backend should bind to `0.0.0.0`

