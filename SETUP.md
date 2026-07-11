# Project Setup Guide

## Prerequisites
- Node.js (v14 or higher)
- PostgreSQL 15 or higher
- npm or yarn

## Initial Setup

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd <project-directory>
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables

Copy the example environment file and configure it with your credentials:

```bash
cp .env.example .env
```

Edit `.env` and update the following values:
- `DB_PASSWORD`: Your PostgreSQL password
- `EMAIL_USER`: Your email address (if using email features)
- `EMAIL_PASS`: Your email app password

### 4. Configure PostgreSQL Password File

Copy the example pgpass file:

```bash
cp pgpass.example.txt pgpass.txt
```

Edit `pgpass.txt` and set your replication password.

### 5. Update PowerShell Scripts (Windows Only)

If you're using the PowerShell automation scripts, you'll need to:
1. Update the `$env:PGPASSWORD` variable in each script with your actual database password
2. Verify the PostgreSQL installation path matches your system

Scripts that need updating:
- `complete-election-system.ps1`
- `quick-start.ps1`
- `init-slaves.ps1`
- And other `.ps1` files that contain password references

**Important:** Never commit these scripts after adding your real passwords!

### 6. Database Setup

Follow the instructions in `QUICK-START-GUIDE.md` for database initialization.

## Security Notes

- **Never commit** `.env`, `env.replication`, or `pgpass.txt` files
- **Never commit** PowerShell scripts with real passwords
- **Never commit** log files
- Replace demo voter data with your own before production use
- Use strong passwords for database and replication users

## Development

Start the development server:
```bash
npm start
```

For more detailed instructions, see:
- `QUICK-START-GUIDE.md` - Quick start instructions
- `MANUAL-COMMANDS.md` - Manual setup commands
- `ARCHITECTURE.md` - System architecture documentation
