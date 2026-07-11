# ✅ Pre-Push Security Checklist

Before pushing this project to GitHub, verify all items below:

## 🔍 Quick Security Scan

Run these commands to check for sensitive data:

```powershell
# 1. Check what files will be committed
git status

# 2. Verify .env files are NOT tracked
git status | findstr ".env"
# Expected: Should return nothing or "nothing to commit"

# 3. Verify pgpass.txt is NOT tracked
git status | findstr "pgpass.txt"
# Expected: Should return nothing

# 4. Verify logs are NOT tracked
git status | findstr "logs"
# Expected: Should return nothing

# 5. Search for password in tracked files (excluding node_modules)
git grep -i "Sahil@sg6" -- ':!node_modules'
# Expected: Should find only references in .ps1 files with "YOUR_PASSWORD_HERE" placeholder

# 6. Search for personal email
git grep -i "sahilghogaressg06@gmail.com" -- ':!node_modules'
# Expected: Should return nothing or only example.com references

# 7. Search for personal name
git grep -i "Sahil Ghogare" -- ':!node_modules'
# Expected: Should return nothing
```

## ✅ File-by-File Checklist

### Configuration Files
- [ ] `.env` is in .gitignore and NOT committed
- [ ] `env.replication` is in .gitignore and NOT committed
- [ ] `pgpass.txt` is in .gitignore and NOT committed
- [ ] `.env.example` exists with placeholders
- [ ] `pgpass.example.txt` exists with placeholders

### Data Files
- [ ] `server/usersDb.js` contains dummy data only
- [ ] `server/data/users.json` contains dummy data only
- [ ] `src/entities/usersDb.js` contains dummy data only
- [ ] No real phone numbers (913654..., 997089..., 965315..., 932215..., 932660...)
- [ ] No real email addresses (sahilghogaressg06@gmail.com)

### Script Files
- [ ] `complete-election-system.ps1` uses placeholder passwords
- [ ] `quick-start.ps1` uses placeholder passwords
- [ ] `init-slaves.ps1` uses placeholder passwords
- [ ] Other .ps1 files reviewed (see POWERSHELL-SCRIPTS-WARNING.md)

### Documentation Files
- [ ] `README.md` has no hardcoded passwords
- [ ] `QUICK-START-GUIDE.md` updated with dummy names
- [ ] `MANUAL-COMMANDS.md` updated with dummy names
- [ ] `SETUP.md` created
- [ ] `SECURITY-CHANGES.md` created
- [ ] `POWERSHELL-SCRIPTS-WARNING.md` created

### Log Files
- [ ] `logs/` directory is in .gitignore
- [ ] No log files tracked by git
- [ ] No Windows user paths (C:\Users\Sahil\...) will be committed

## 🎯 Final Verification Steps

### Step 1: Add files to git
```powershell
git add .
```

### Step 2: Check what will be committed
```powershell
git status
```

**Verify these files are NOT staged:**
- `.env`
- `env.replication`
- `pgpass.txt`
- `logs/` (any files inside)

**Verify these files ARE staged:**
- `.env.example`
- `pgpass.example.txt`
- `SETUP.md`
- `SECURITY-CHANGES.md`
- `POWERSHELL-SCRIPTS-WARNING.md`
- `PRE-PUSH-CHECKLIST.md`

### Step 3: Review the diff
```powershell
git diff --cached
```

Look for:
- ❌ Real passwords
- ❌ Personal names (Sahil Ghogare, Nikhil Patil, etc.)
- ❌ Real phone numbers
- ❌ Personal email addresses
- ✅ Placeholder text (YOUR_PASSWORD_HERE)
- ✅ Dummy names (Rajesh Kumar, Priya Sharma, etc.)
- ✅ Dummy phone numbers (987654320X)

### Step 4: Commit
```powershell
git commit -m "Initial commit - Removed sensitive information

- Added .env.example with placeholders
- Sanitized voter data with dummy information
- Updated PowerShell scripts with password placeholders
- Added security documentation
- Updated .gitignore to exclude sensitive files"
```

### Step 5: One last check before push
```powershell
# View the commit
git show HEAD

# Ensure no sensitive data in the commit
git show HEAD | findstr "Sahil@sg6"
# Expected: Should only show YOUR_PASSWORD_HERE placeholders

git show HEAD | findstr "sahilghogaressg06"
# Expected: Should return nothing or only example.com
```

### Step 6: Push to GitHub
```powershell
# Add remote (first time only)
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git

# Push
git push -u origin main
# or
git push -u origin master
```

## ⚠️ If You Find Sensitive Data After Pushing

If you accidentally pushed sensitive data:

1. **Change all passwords immediately**
   - Database password
   - Replication password
   - Any API keys

2. **Remove from git history**
   ```powershell
   # Option 1: Use BFG Repo Cleaner (recommended)
   # Download from: https://rtyley.github.io/bfg-repo-cleaner/
   
   # Option 2: Use git filter-branch (advanced)
   git filter-branch --force --index-filter \
     "git rm --cached --ignore-unmatch .env" \
     --prune-empty --tag-name-filter cat -- --all
   ```

3. **Force push** (WARNING: This rewrites history)
   ```powershell
   git push --force
   ```

4. **Contact GitHub** if repository was public
   - Request cache clearing: https://support.github.com/

## 📚 Additional Resources

- [GitHub: Removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
- [BFG Repo Cleaner](https://rtyley.github.io/bfg-repo-cleaner/)
- [git-secrets](https://github.com/awslabs/git-secrets)
- [gitleaks](https://github.com/gitleaks/gitleaks)

## ✅ All Clear?

Once all items are checked, you're ready to push! 🚀

---

**Remember:** It's better to double-check now than to expose sensitive data later!
