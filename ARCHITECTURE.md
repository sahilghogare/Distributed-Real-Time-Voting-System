# 🏛️ Simple Voting System Architecture

## 🌟 System Overview

```mermaid
graph TD
    subgraph "Voter Experience"
        A[Voter] -->|1. Register/Login| B[Voting Portal]
        B -->|2. View Ballot| C[Election System]
        B -->|3. Cast Vote| D[Secure Vote Storage]
        B -->|4. Get Receipt| E[Verification System]
    end
    
    subgraph "Admin Panel"
        F[Admin] -->|1. Manage Elections| G[Election Manager]
        F -->|2. View Results| H[Results Dashboard]
        F -->|3. Manage Voters| I[Voter Management]
    end
    
    D -->|Secured Votes| H
    style D fill:#e1f5fe,stroke:#333
    style H fill:#e8f5e9,stroke:#333
```

## 👥 User Roles

### 1. Voter
- **Registration**: Create account with ID verification
- **Authentication**: Secure login with OTP/Password
- **Voting**: Simple ballot interface
- **Verification**: Check if vote was counted

### 2. Admin
- **Election Setup**: Create/manage elections
- **Voter Management**: Add/remove voters
- **Results**: View and publish results
- **Audit**: Monitor system activity

## 🔄 How It Works

### 1. Voting Process
```mermaid
sequenceDiagram
    participant V as Voter
    participant F as Frontend
    participant B as Backend
    participant D as Database
    
    V->>F: 1. Login
    F->>B: 2. Request Ballot
    B->>D: 3. Verify Voter
    D-->>B: 4. Voter Data
    B-->>F: 5. Show Ballot
    V->>F: 6. Select Candidate
    F->>B: 7. Submit Encrypted Vote
    B->>D: 8. Store Vote
    D-->>B: 9. Confirm Storage
    B-->>F: 10. Show Receipt
    F-->>V: 11. Voting Complete!
```

### 2. Admin Controls
```mermaid
flowchart LR
    A[Admin Login] --> B[Dashboard]
    B --> C[Create Election]
    B --> D[Manage Voters]
    B --> E[View Results]
    B --> F[System Settings]
    
    C --> C1[Set Election Dates]
    C --> C2[Add Candidates]
    C --> C3[Configure Ballot]
    
    D --> D1[Import Voters]
    D --> D2[Verify Voters]
    D --> D3[Send Credentials]
    
    E --> E1[Live Results]
    E --> E2[Generate Reports]
    E --> E3[Export Data]
```

## 🏗️ System Components

### 1. Frontend (React)
- **Voter Interface**: Clean, accessible voting interface
- **Admin Dashboard**: Intuitive controls for election management
- **Responsive Design**: Works on all devices

### 2. Backend (Node.js/Express)
- **API Endpoints**:
  - `/api/auth` - User authentication
  - `/api/votes` - Vote submission
  - `/api/elections` - Election management
  - `/api/results` - Results processing

### 3. Database (PostgreSQL)
```sql
-- Simplified Schema
CREATE TABLE voters (
    id SERIAL PRIMARY KEY,
    voter_id VARCHAR(50) UNIQUE,
    name VARCHAR(100),
    email VARCHAR(100),
    verified BOOLEAN DEFAULT false
);

CREATE TABLE elections (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200),
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    status VARCHAR(20)
);

CREATE TABLE votes (
    id SERIAL PRIMARY KEY,
    election_id INTEGER REFERENCES elections(id),
    encrypted_vote TEXT,
    voter_hash VARCHAR(64),
    cast_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## 🔒 Security Features

### For Voters
- End-to-end vote encryption
- Anonymous voting (no link between voter and vote)
- Vote verification via receipt
- Protection against multiple voting

### For Admins
- Role-based access control
- Audit logs for all actions
- Secure API authentication
- Data encryption at rest and in transit

## 🚀 Getting Started

### Prerequisites
- Node.js 14+
- PostgreSQL 12+
- npm or yarn

### Installation
```bash
# Clone repository
git clone [your-repo-url]
cd DS_NEW_PROJECT

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env

# Start development server
npm run dev
```

### Configuration
Create a `.env` file with:
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=voting_system
DB_USER=postgres
DB_PASSWORD=yourpassword
JWT_SECRET=your_jwt_secret
```

## 📊 Example Workflow

### Admin Creates Election
1. Log in to admin panel
2. Click "New Election"
3. Set election details (title, dates, candidates)
4. Import voter list
5. Activate election

### Voter Casts Ballot
1. Visit voting portal
2. Log in with credentials
3. View active elections
4. Select candidate and submit
5. Receive confirmation receipt

### View Results
1. Admin logs in
2. Navigates to Results
3. Views real-time vote counts
4. Can export results as PDF/CSV

## 📞 Support
For help, please contact [your-support-email] or open an issue in our repository.

---
*Last Updated: December 2025*
