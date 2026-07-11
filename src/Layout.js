import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "./utils";
import { Vote, Users, BarChart3, Settings, Home, LogOut, User as UserIcon } from "lucide-react";
import ElectionTimer from './components/ElectionTimer';
import { User } from "./entities/User";

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = React.useState(null);

  // Format DOB safely as dd-mm-yyyy without timezone shifts
  const formatDob = (val) => {
    if (!val) return '';
    if (typeof val === 'string') {
      if (/^\d{4}-\d{2}-\d{2}/.test(val)) {
        const iso = val.slice(0, 10);
        const [y, m, d] = iso.split('-');
        return `${d}-${m}-${y}`;
      }
      if (/^\d{2}-\d{2}-\d{4}$/.test(val)) {
        const [dd, mm, yyyy] = val.split('-');
        return `${dd}-${mm}-${yyyy}`;
      }
      const d = new Date(val);
      if (!Number.isNaN(d.getTime())) {
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, '0');
        const da = String(d.getUTCDate()).padStart(2, '0');
        return `${da}-${m}-${y}`;
      }
      return '';
    }
    try {
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) return '';
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const da = String(d.getUTCDate()).padStart(2, '0');
      return `${da}-${m}-${y}`;
    } catch (_) { return ''; }
  };

  React.useEffect(() => {
    loadUser();
    const onLogin = () => loadUser();
    const onLogout = () => setUser(null);
    window.addEventListener('user:login', onLogin);
    window.addEventListener('user:logout', onLogout);
    return () => {
      window.removeEventListener('user:login', onLogin);
      window.removeEventListener('user:logout', onLogout);
    };
  }, []);

  // Also reload when route changes (e.g., after navigate('/vote'))
  React.useEffect(() => {
    loadUser();
    // Refresh from backend if cached user exists to sync DOB and other fields
    (async () => {
      try {
        const cached = localStorage.getItem('currentUser');
        if (!cached) return;
        const parsed = JSON.parse(cached);
        const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
        const r = await fetch(`${baseUrl}/voters/${encodeURIComponent(parsed.voter_id)}`, { cache: 'no-store' });
        if (!r.ok) return; 
        const data = await r.json().catch(()=>({}));
        if (data?.ok && data?.voter) {
          const updated = { ...parsed, ...data.voter };
          localStorage.setItem('currentUser', JSON.stringify(updated));
          setUser(updated);
        }
      } catch (_) {}
    })();
  }, [location.pathname]);

  const loadUser = async () => {
    try {
      const currentUser = await User.me();
      setUser(currentUser);
    } catch (error) {
      setUser(null);
    }
  };

  const handleLogout = async () => {
    await User.logout();
    setUser(null);
    navigate('/');
  };

  const navigationItems = [
    { name: "Home", url: createPageUrl("Home"), icon: Home },
  ];

  const isActive = (url) => location.pathname === url;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-green-50">
      <style>{`
        :root {
          --saffron: #FF9933;
          --green: #138808;
          --navy: #000080;
          --gold: #FFD700;
        }
        
        .tricolor-gradient {
          background: linear-gradient(90deg, var(--saffron) 0%, white 50%, var(--green) 100%);
        }
        
        .ashoka-wheel {
          width: 24px;
          height: 24px;
          border: 2px solid var(--navy);
          border-radius: 50%;
          position: relative;
        }
        
        .ashoka-wheel::before {
          content: '';
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 4px;
          height: 4px;
          background: var(--navy);
          border-radius: 50%;
        }
      `}</style>

      {/* Header */}
      <header className="bg-white shadow-lg border-b-4 tricolor-gradient">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-4">
              <div className="ashoka-wheel flex-shrink-0"></div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  भारत निर्वाचन प्रणाली
                </h1>
                <p className="text-sm text-gray-600">Bharat Election System</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <ElectionTimer compact={true} />
              {user && (
              <div className="relative">
                <details className="group">
                  <summary className="list-none flex items-center space-x-3 cursor-pointer select-none">
                    <UserIcon className="w-6 h-6 text-gray-700" />
                    <span className="font-medium text-gray-900">{user.full_name}</span>
                  </summary>
                  <div className="absolute right-0 mt-2 w-80 bg-white border rounded-lg shadow-xl p-4 z-50">
                    <h4 className="text-sm font-semibold text-gray-900 mb-3">Profile</h4>
                    <div className="space-y-1 text-sm text-gray-700">
                      <div className="flex justify-between"><span className="text-gray-500">Name</span><span>{user.full_name}</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">Voter ID</span><span>{user.voter_id}</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">DOB</span><span>{formatDob(user.dob)}</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">Age</span><span>{user.age}</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">Gender</span><span>{user.gender || '-'}</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">Constituency</span><span>{user.constituency}</span></div>
                      {/* Eligibility removed from DB */}
                    </div>
                    <div className="mt-4 text-right">
                      <button onClick={handleLogout} className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900">
                        <LogOut className="w-4 h-4 mr-1" /> Logout
                      </button>
                    </div>
                  </div>
                </details>
              </div>
            )}
            </div>
            {/* Login button removed as requested */}
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8 overflow-x-auto py-3">
            {navigationItems.map((item) => (
              <Link
                key={item.name}
                to={item.url}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-all duration-200 whitespace-nowrap ${
                  isActive(item.url)
                    ? "bg-orange-100 text-orange-800 shadow-md"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                <item.icon className="w-5 h-5" />
                <span>{item.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex justify-center items-center space-x-2 mb-4">
              <div className="ashoka-wheel" style={{borderColor: 'white'}}></div>
              <span className="text-xl font-bold">भारत निर्वाचन प्रणाली</span>
            </div>
            <p className="text-gray-400 mb-2">
              सत्यमेव जयते • Truth Alone Triumphs
            </p>
            {/* Disclaimer removed as requested */}
          </div>
        </div>
      </footer>
    </div>
  );
}


