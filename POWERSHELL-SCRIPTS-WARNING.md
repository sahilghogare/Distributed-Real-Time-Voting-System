# ⚠️ PowerShell Scripts Security Warning

## Important Notice

**ALL PowerShell scripts (`.ps1` files) in this repository contain placeholder passwords that MUST be replaced with your actual credentials before use.**

## Scripts That Require Password Updates

The following scripts contain hardcoded password placeholders:

### Primary Scripts:
- ✅ `complete-election-system.ps1` - Updated with placeholder
- ✅ `quick-start.ps1` - Updated with placeholder
- ✅ `init-slaves.ps1` - Updated with placeholder

### Other Scripts (Still contain old passwords):
- ⚠️ `verify-replicas.ps1`
- ⚠️ `start-slaves.ps1`
- ⚠️ `start-replication-system.ps1`
- ⚠️ `start-replication-simple.ps1`
- ⚠️ `start-election-system-fixed.ps1`
- ⚠️ `setup-db-replication.ps1`
- ⚠️ `setup-complete.ps1`
- ⚠️ `replication-demo-results.ps1`
- ⚠️ `live-replication-demo.ps1`
- ⚠️ `complete-project-startup.ps1`

## Before Running Any Script:

1. **Find the line** with `$env:PGPASSWORD = "..."` or similar
2. **Replace** the placeholder/old password with your actual PostgreSQL password
3. **DO NOT COMMIT** the script after adding your real password
4. **Consider using** environment variables instead (see below)

## Better Alternative: Use Environment Variables

Instead of hardcoding passwords in scripts, set them in your PowerShell session:

```powershell
# Set environment variables for current session
$env:PGPASSWORD = "your_actual_password"
$env:DB_PASSWORD = "your_actual_password"

# Then run your script
.\complete-election-system.ps1
```

Or add to your PowerShell profile for persistent use (for development only):

```powershell
# Edit your profile
notepad $PROFILE

# Add these lines:
$env:PGPASSWORD = "your_actual_password"
$env:DB_PASSWORD = "your_actual_password"
```

## Git Safety

These scripts have been modified to use placeholders, but if you've already committed your actual passwords:

1. **Change your database passwords immediately**
2. **Consider using** `.git-crypt` or similar for sensitive files
3. **Review git history** and consider using `git filter-branch` or `BFG Repo Cleaner` to remove sensitive data

## Recommended Approach

For production use, consider:
- Using a secrets manager (Azure Key Vault, AWS Secrets Manager, etc.)
- Using `.env` files (already configured in this project)
- Using Windows Credential Manager
- Implementing proper CI/CD with secret injection

---

**Remember: Never commit actual passwords, API keys, or other secrets to version control!**
