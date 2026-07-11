# 🚀 Complete Election System - Quick Start Guide

## 📋 **One-Command Startup**

### **Option 1: PowerShell Script (Recommended)**
```powershell
.\complete-election-system.ps1
```

### **Option 2: Batch File (Easiest)**
```bash
start-election.bat
```

## 🎯 **What the Script Does**

1. **Cleans up existing processes** (fixes port conflicts)
2. **Starts Master Database** (PostgreSQL on port 5432)
3. **Creates replication slots** for slave databases
4. **Starts Slave Database 1** (port 5433)
5. **Starts Slave Database 2** (port 5434)
6. **Verifies replication status** (ensures data sync)
7. **Starts Backend Server** (with OTP logging on port 4001)
8. **Resolves port conflicts** (frees up port 3000)
9. **Starts React Frontend** (on port 3000)
10. **Tests OTP functionality** (verifies everything works)

## 🌐 **Application URLs**

- **Main Website:** http://localhost:3000
- **Admin Panel:** http://localhost:3000/admin
- **Voters Page:** http://localhost:3000/voters
- **Login Page:** http://localhost:3000/login

## 📱 **OTP Testing**

1. **Go to:** http://localhost:3000/login
2. **Enter voter ID:** `Voter001`, `Voter002`, etc.
3. **Click "Send OTP"**
4. **Check server terminal** for: `[OTP] VoterID → MobileNumber | code=XXXXXX`

## 📋 **Available Voter IDs**

- `Voter001` (Rajesh Kumar)
- `Voter002` (Priya Sharma)
- `Voter003` (Amit Patel)
- `Voter004` (Sneha Desai)
- `Voter005` (Vikram Singh)
- `Voter007` (Ravi Verma)
- `Voter0010` (Suresh Reddy)

## ✅ **Features Included**

- ✅ PostgreSQL Master-Slave Replication
- ✅ Real-time Data Synchronization
- ✅ OTP Authentication System
- ✅ Admin Panel with Voter Management
- ✅ Voters Registration and Display
- ✅ Database Health Monitoring
- ✅ Console OTP Logging
- ✅ Port Conflict Resolution
- ✅ Automatic Process Cleanup

## 🛑 **To Stop Everything**

```powershell
# Stop all processes
taskkill /F /IM node.exe
taskkill /F /IM postgres.exe

# Or stop PostgreSQL service
Stop-Service postgresql-x64-17
```

## 🔧 **Troubleshooting**

### **React Takes Too Long to Start**
- **Cause:** Port 3000 conflict
- **Solution:** Script automatically resolves this

### **OTP Not Appearing**
- **Cause:** Server not running or not logging
- **Solution:** Check server terminal window

### **Database Connection Failed**
- **Cause:** PostgreSQL service not running
- **Solution:** Start PostgreSQL service manually

### **Server Not Responding**
- **Cause:** Compilation errors or port conflicts
- **Solution:** Check terminal for error messages

## 📊 **System Architecture**

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Frontend│    │  Backend Server │    │ Master Database │
│   Port: 3000    │◄──►│   Port: 4001    │◄──►│   Port: 5432    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                                       │
                                                       ▼
                                              ┌─────────────────┐
                                              │ Slave Database 1│
                                              │   Port: 5433    │
                                              └─────────────────┘
                                                       │
                                                       ▼
                                              ┌─────────────────┐
                                              │ Slave Database 2│
                                              │   Port: 5434    │
                                              └─────────────────┘
```

## 🎉 **Success Indicators**

- ✅ All databases show "RUNNING" status
- ✅ Replication shows 2 active connections
- ✅ Backend server responds to health check
- ✅ React frontend loads on port 3000
- ✅ OTP generation works and logs to console

**Just run `.\complete-election-system.ps1` and everything will start automatically!** 🚀
