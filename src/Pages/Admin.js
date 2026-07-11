import React, { useEffect, useMemo, useState } from 'react';
import { usersDb as fallbackUsersDb } from '../entities/usersDb';
import { Settings, Users, BarChart3, Calendar, Plus, Trophy } from 'lucide-react';
import Results from '../components/admin/Results';
import { getPartyLogo, getPartyColor } from '../utils/partyLogos';

export default function Admin() {
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState({ voters: 0, candidates: 0, activeElections: 1 });
  const [activeElection, setActiveElection] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [votesCount, setVotesCount] = useState(0);
  const [elections, setElections] = useState([
    { name: 'General Election 2024', start: '2024-01-15', end: '2024-01-20', status: 'Active' }
  ]);
  const [showCreateElection, setShowCreateElection] = useState(false);
  const [createForm, setCreateForm] = useState({
    type: 'Lok Sabha',
    date: '',
    duration: 5,
  });
  const [showConstituencyModal, setShowConstituencyModal] = useState(false);
  const [selectedConstituency, setSelectedConstituency] = useState('');
  const [showVotersModal, setShowVotersModal] = useState(false);
  const [allowAddVoter, setAllowAddVoter] = useState(true);
  const [voters, setVoters] = useState([]);
  const [voterSearch, setVoterSearch] = useState('');
  const [showVotesCastModal, setShowVotesCastModal] = useState(false);
  const [showActiveElectionModal, setShowActiveElectionModal] = useState(false);
  const [showResultsLockedModal, setShowResultsLockedModal] = useState(false);
  const [votedSearch, setVotedSearch] = useState('');
  const [showAddVoterModal, setShowAddVoterModal] = useState(false);
  const [showAddCandidateModal, setShowAddCandidateModal] = useState(false);
  const [showVoterDetailModal, setShowVoterDetailModal] = useState(false);
  const [selectedVoter, setSelectedVoter] = useState(null);
  const [voterDraft, setVoterDraft] = useState(null);
  const [editingField, setEditingField] = useState(null);
  // Missing candidate state initializations (fix runtime ReferenceError on /admin)
  const [showCandidateDetailModal, setShowCandidateDetailModal] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [candidateDraftView, setCandidateDraftView] = useState(null);
  const [editingCandidateField, setEditingCandidateField] = useState(null);

  const toDateInput = (val) => {
    if (!val) return '';
    if (typeof val === 'string') {
      // If it already looks like yyyy-mm-dd, use as-is
      if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
      // If it includes time (e.g., 2005-07-05T18:30:00.000Z), normalize to local date
      if (/^\d{4}-\d{2}-\d{2}T/.test(val)) {
        return val.slice(0, 10);
      }
      // If dd-mm-yyyy, convert
      if (/^\d{2}-\d{2}-\d{4}$/.test(val)) {
        const [dd, mm, yyyy] = val.split('-');
        return `${yyyy}-${mm}-${dd}`;
      }
      // Unknown string format → don't try to coerce; let display handle gracefully
      return '';
    }
    try {
      const d = new Date(val);
      // Adjust to UTC to avoid timezone shifting the date
      const utc = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
      return utc.toISOString().slice(0, 10);
    } catch (_) { return ''; }
  };

  const formatDobDisplay = (val) => {
    const iso = toDateInput(val);
    if (!iso) return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      return iso; // already human text; show as-is
    }
    // yyyy-mm-dd -> dd-mm-yyyy
    const [y, m, d] = iso.split('-');
    return `${d}-${m}-${y}`;
  };

  const computeAgeFromIso = (iso) => {
    try {
      if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
      const [y, m, d] = iso.split('-').map((x) => parseInt(x, 10));
      const today = new Date();
      let age = today.getFullYear() - y;
      const mDiff = today.getMonth() + 1 - m;
      if (mDiff < 0 || (mDiff === 0 && today.getDate() < d)) age -= 1;
      return String(age);
    } catch (_) { return ''; }
  };
  const [candidateForm, setCandidateForm] = useState({
    name: '',
    party: '',
    constituency: '',
    age: '',
    experience: '',
    manifesto: ''
  });
  const [form, setForm] = useState({
    full_name: '',
    voter_id: '',
    dob: '',
    age: '',
    gender: 'Male',
    constituency: '',
    mobile: ''
  });
  const [eligibilityMsg, setEligibilityMsg] = useState('');

  const computeAge = (dobStr) => {
    try {
      const d = new Date(dobStr);
      if (Number.isNaN(d.getTime())) return '';
      const today = new Date();
      let age = today.getFullYear() - d.getFullYear();
      const m = today.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age -= 1;
      return String(age);
    } catch (_) {
      return '';
    }
  };

  const loadExtraVoters = () => {
    try {
      const raw = localStorage.getItem('custom_voters');
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  };

  const saveExtraVoters = (list) => {
    try { localStorage.setItem('custom_voters', JSON.stringify(list)); } catch (_) {}
  };

  useEffect(() => {
    const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
    // Load health (voters/candidates) and candidates list
    fetch(`${baseUrl}/health`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok) {
          setStats((prev) => ({ ...prev, voters: data.users || 0, candidates: data.candidates || 0 }));
        }
      })
      .catch(() => {});
    // Load votes count from backend to avoid stale localStorage
    const loadVotesCount = () => {
      fetch(`${baseUrl}/votes`)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((data) => {
          const count = Array.isArray(data?.votes) ? data.votes.length : 0;
          setVotesCount(count);
        })
        .catch(() => { setVotesCount(0); });
    };
    loadVotesCount();

    // Load active election status and details
    const loadActiveElection = async () => {
      try {
        const r = await fetch(`${baseUrl}/elections/active`, { cache: 'no-store' });
        const data = await r.json();

        // Derive phase locally from timestamps to avoid timezone/caching mismatches
        let isActive = false;
        if (data?.active) {
          const start = data.start || data.active.start_time;
          const end = data.end || data.active.end_time;
          const nowMs = Date.now();
          const startMs = start ? new Date(start).getTime() : 0;
          const endMs = end ? new Date(end).getTime() : 0;
          isActive = !!(startMs && endMs && nowMs >= startMs && nowMs <= endMs);
        }

        setStats((prev) => ({ ...prev, activeElections: isActive ? 1 : 0 }));
        setActiveElection(isActive ? data.active : null);
      } catch (_) {
        setStats((prev) => ({ ...prev, activeElections: 0 }));
        setActiveElection(null);
      }
    };
    loadActiveElection();
    fetch(`${baseUrl}/candidates`)
      .then((r) => r.json())
      .then((data) => {
        // DB backend returns an array directly; JSON backend returns { ok, candidates }
        const list = Array.isArray(data) ? data : (Array.isArray(data?.candidates) ? data.candidates : []);
        setCandidates(list);
      })
      .catch(() => { setCandidates([]); });

    const intervalVotes = setInterval(loadVotesCount, 5000);
    const intervalActive = setInterval(loadActiveElection, 5000);
    return () => { clearInterval(intervalVotes); clearInterval(intervalActive); };
  }, []);

  const votesCast = votesCount;

  const tabs = [
    { id: 'overview', name: 'Overview', icon: BarChart3 },
    { id: 'results', name: 'Results', icon: Trophy },
    { id: 'elections', name: 'Elections', icon: Calendar },
    { id: 'candidates', name: 'Candidates', icon: Users },
    { id: 'settings', name: 'Settings', icon: Settings }
  ];

  const renderOverview = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <button
          type="button"
          onClick={() => {
            const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
            fetch(`${baseUrl}/voters`)
              .then(r=> r.ok ? r.json() : Promise.reject(r.status))
              .then(data=>{ 
                // API returns voters array directly, not wrapped in {voters: [...]}
                const serverList = Array.isArray(data) ? data : fallbackUsersDb;
                // Use only database voters, no localStorage combination to avoid duplicates
                setVoters(serverList || []); 
                setAllowAddVoter(true);
                setShowVotersModal(true);
              })
              .catch(() => {
                // Fallback to local users DB if server not reachable
                setVoters([...fallbackUsersDb, ...loadExtraVoters()]);
                setAllowAddVoter(true);
                setShowVotersModal(true);
              });
          }}
          className="bg-white rounded-lg shadow-md p-6 text-left hover:shadow-md transition"
        >
          <div className="flex items-center">
            <Users className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm text-gray-600">Total Voters</p>
              <p className="text-2xl font-bold text-gray-900">{stats.voters}</p>
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setShowVotesCastModal(true)}
          className="bg-white rounded-lg shadow-md p-6 text-left hover:shadow-md transition"
        >
          <div className="flex items-center">
            <BarChart3 className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm text-gray-600">Votes Cast</p>
              <p className="text-2xl font-bold text-gray-900">{votesCast}</p>
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => { if (stats.activeElections > 0 && activeElection) setShowActiveElectionModal(true); }}
          className="bg-white rounded-lg shadow-md p-6 text-left hover:shadow-md transition"
        >
          <div className="flex items-center">
            <Calendar className="w-8 h-8 text-orange-500 mr-3" />
            <div>
              <p className="text-sm text-gray-600">Active Elections</p>
              <p className="text-2xl font-bold text-gray-900">{stats.activeElections}</p>
            </div>
          </div>
        </button>
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <Settings className="w-8 h-8 text-purple-500 mr-3" />
            <div>
              <p className="text-sm text-gray-600">Candidates</p>
              <p className="text-2xl font-bold text-gray-900">{stats.candidates}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Constituency Summary</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from(
            candidates.reduce((m, c) => {
              const key = c.constituency;
              const current = m.get(key) || 0;
              // exclude NOTA from candidate counts
              const add = String(c.id || '').startsWith('NOTA_') ? 0 : 1;
              m.set(key, current + add);
              return m;
            }, new Map())
          ).map(([constituency, count]) => (
            <button
              type="button"
              onClick={() => { setSelectedConstituency(constituency); setShowConstituencyModal(true); }}
              key={constituency}
              className="border rounded-lg p-4 text-left hover:shadow-md transition"
            >
              <p className="text-sm text-gray-600">{constituency}</p>
              <p className="text-xl font-semibold text-gray-900">{count} candidates</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderElections = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-gray-900">Election Management</h3>
        <button className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600 transition-colors flex items-center" onClick={() => setShowCreateElection(true)}>
          <Plus className="w-5 h-5 mr-2" />
          Create Election
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Election Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Start Date
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                End Date
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {elections.map((e) => (
              <tr key={`${e.name}-${e.start}`}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{e.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{e.start}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{e.end}</td>
              <td className="px-6 py-4 whitespace-nowrap">
                  <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">{e.status}</span>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <button
                    className="text-green-600 hover:text-green-800 mr-3"
                    onClick={async () => {
                      try {
                        const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
                        // Activate with duration from created election (minutes)
                        const duration = Number(e.duration || createForm.duration || 5) || 5;
                        const payload = { name: e.name, type: 'Lok Sabha', durationMinutes: duration };
                        const r = await fetch(`${baseUrl}/elections/active`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                        const data = await r.json().catch(()=>({}));
                        if (!r.ok || !data?.ok) throw new Error(data?.error || 'Failed to activate election');
                        alert(`Activated: ${data.active?.name}`);
                      } catch (err) {
                        alert(err.message || 'Failed to activate election');
                      }
                    }}
                  >Activate</button>
                <button className="text-blue-600 hover:text-blue-900 mr-3">Edit</button>
                  <button className="text-red-600 hover:text-red-900" onClick={()=> setElections(prev => prev.filter(x => x !== e))}>Delete</button>
              </td>
            </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderCandidates = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-gray-900">Candidate Management</h3>
        <button className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600 transition-colors flex items-center" onClick={() => { setCandidateForm({ name:'', party:'', constituency:'', age:'', experience:'', manifesto:'' }); setShowAddCandidateModal(true); }}>
          <Plus className="w-5 h-5 mr-2" />
          Add Candidate
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {candidates
          .filter((c) => !(String(c.id || '').startsWith('NOTA_')))
          .map((candidate) => (
            <div 
              key={candidate.id} 
              className="bg-white rounded-lg shadow-md p-6 relative overflow-hidden cursor-pointer"
              onClick={() => { setSelectedCandidate(candidate); setCandidateDraftView({ id: candidate.id || candidate.candidate_id, name: candidate.name || '', party: candidate.party || '', party_symbol: candidate.party_symbol || '', constituency: candidate.constituency || '', age: candidate.age || '', experience: candidate.experience || '', manifesto: candidate.manifesto || '' }); setEditingCandidateField(null); setShowCandidateDetailModal(true); }}
              style={{
                backgroundImage: `url("${getPartyLogo(candidate.party)}")`,
                backgroundSize: '96px 96px',
                backgroundPosition: 'right 8px center',
                backgroundRepeat: 'no-repeat',
                backgroundOpacity: '0.15'
              }}
            >
              {/* Logo overlay with low opacity */}
              <div 
                className="absolute inset-0 bg-no-repeat bg-right bg-contain opacity-30 pointer-events-none"
                style={{
                  backgroundImage: `url("${getPartyLogo(candidate.party)}")`,
                  backgroundSize: '96px 96px',
                  backgroundPosition: 'right 8px center'
                }}
              ></div>
              
              {/* Content with higher z-index */}
              <div className="relative z-10">
                <h4 className="text-lg font-semibold text-gray-900 mb-2">{candidate.name}</h4>
                <p className="text-gray-600 mb-2 font-medium">{candidate.party}</p>
                <p className="text-sm text-gray-500 mb-2">Symbol: {candidate.party_symbol}</p>
                <p className="text-sm text-gray-500 mb-4">Age: {candidate.age} | Experience: {candidate.experience}</p>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 font-medium">Constituency: {candidate.constituency}</span>
                </div>
              </div>
            </div>
        ))}
      </div>
    </div>
  );

  /* Candidate Detail Modal */
  const CandidateField = ({ label, field, type='text' }) => (
    <div>
      <span className="text-gray-500 text-sm">{label}</span>
      {editingCandidateField === field ? (
        <input
          type={type}
          className="font-medium w-full border rounded px-2 py-1 mt-1"
          value={candidateDraftView?.[field] || ''}
          onChange={(e)=> setCandidateDraftView({ ...candidateDraftView, [field]: type==='number' ? Number(e.target.value) : e.target.value })}
          onBlur={()=> setEditingCandidateField(null)}
          autoFocus
        />
      ) : (
        <div className="font-medium cursor-text" onClick={()=> setEditingCandidateField(field)}>{String(candidateDraftView?.[field] || '—')}</div>
      )}
    </div>
  );

  const renderSettings = () => (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold text-gray-900">System Settings</h3>
      
      <div className="bg-white rounded-lg shadow-md p-6">
        <h4 className="text-md font-semibold text-gray-900 mb-4">Election Configuration</h4>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Default Election Duration (days)
            </label>
            <input
              type="number"
              defaultValue="5"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Maximum Candidates per Election
            </label>
            <input
              type="number"
              defaultValue="10"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              System Timezone
            </label>
            <select className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500">
              <option value="IST">India Standard Time (IST)</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
        </div>
        <div className="mt-6">
          <button className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600 transition-colors">
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return renderOverview();
      case 'results':
        return <Results />;
      case 'elections':
        return renderElections();
      case 'candidates':
        return renderCandidates();
      case 'settings':
        return renderSettings();
      default:
        return renderOverview();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Administration Panel</h1>
        <p className="text-gray-600">Manage elections, candidates, and system settings</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-8">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => {
            const isResults = tab.id === 'results';
            const resultsDisabled = isResults && stats.activeElections > 0;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (resultsDisabled) {
                    setShowResultsLockedModal(true);
                    return;
                  }
                  setActiveTab(tab.id);
                }}
                className={`flex items-center py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-orange-500 text-orange-600'
                    : resultsDisabled
                    ? 'border-transparent text-gray-400 cursor-not-allowed'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
                disabled={resultsDisabled}
                title={resultsDisabled ? 'Results will be available after the election ends' : ''}
              >
                <tab.icon className={`w-5 h-5 mr-2 ${resultsDisabled ? 'opacity-50' : ''}`} />
                {tab.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Content */}
      {renderContent()}

      {/* Create Election Modal */}
      {showCreateElection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">Create Election</h3>
              <button className="text-gray-500 hover:text-gray-800" onClick={() => setShowCreateElection(false)}>✕</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Election Type</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500" value={createForm.type} onChange={(e)=> setCreateForm({ ...createForm, type: e.target.value })}>
                  <option>Lok Sabha</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date</label>
                <input type="date" className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500" value={createForm.date} onChange={(e)=> setCreateForm({ ...createForm, date: e.target.value })} />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Duration</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500" value={createForm.duration} onChange={(e)=> setCreateForm({ ...createForm, duration: parseInt(e.target.value,10) })}>
                  {Array.from({ length: 60 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>{m} min</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 text-right space-x-2">
              <button className="px-4 py-2 rounded-md border" onClick={()=> setShowCreateElection(false)}>Cancel</button>
              <button
                className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600"
                onClick={() => {
                  if (!createForm.date) { alert('Please select a date'); return; }
                  const start = createForm.date;
                  const endDate = new Date(start);
                  endDate.setMinutes(endDate.getMinutes() + (createForm.duration || 1));
                  const end = endDate.toISOString().slice(0,10);
                  const item = {
                    name: `${createForm.type} Election`,
                    start,
                    end,
                    status: 'Active'
                  };
                  setElections(prev => [item, ...prev]);
                  setShowCreateElection(false);
                }}
              >
                Save Election
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Candidate Modal */}
      {showAddCandidateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">Add Candidate</h3>
              <button className="text-gray-500 hover:text-gray-800" onClick={() => setShowAddCandidateModal(false)}>✕</button>
            </div>
            <div className="grid grid-cols-1 gap-4">
              <input className="border rounded px-3 py-2" placeholder="Candidate name" value={candidateForm.name} onChange={(e)=>setCandidateForm({...candidateForm, name:e.target.value})} />
              <input className="border rounded px-3 py-2" placeholder="Political party" value={candidateForm.party} onChange={(e)=>setCandidateForm({...candidateForm, party:e.target.value})} />
              <input className="border rounded px-3 py-2" placeholder="Constituency" value={candidateForm.constituency} onChange={(e)=>setCandidateForm({...candidateForm, constituency:e.target.value})} />
              <input type="number" className="border rounded px-3 py-2" placeholder="Age" value={candidateForm.age} onChange={(e)=>setCandidateForm({...candidateForm, age:e.target.value})} />
              <input className="border rounded px-3 py-2" placeholder="Experience" value={candidateForm.experience} onChange={(e)=>setCandidateForm({...candidateForm, experience:e.target.value})} />
              <textarea className="border rounded px-3 py-2" placeholder="Manifesto" value={candidateForm.manifesto} onChange={(e)=>setCandidateForm({...candidateForm, manifesto:e.target.value})} />
            </div>
            <div className="mt-6 text-right space-x-2">
              <button className="px-4 py-2 rounded-md border" onClick={()=>setShowAddCandidateModal(false)}>Cancel</button>
              <button
                className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600"
                onClick={async () => {
                  const payload = {
                    name: candidateForm.name.trim(),
                    party: candidateForm.party.trim(),
                    constituency: candidateForm.constituency.trim(),
                    age: candidateForm.age ? parseInt(candidateForm.age, 10) : undefined,
                    experience: candidateForm.experience || undefined,
                    manifesto: candidateForm.manifesto || undefined,
                  };
                  if (!payload.name || !payload.party || !payload.constituency) { alert('Please fill candidate name, political party and constituency'); return; }
                  const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
                  try {
                    const r = await fetch(`${baseUrl}/candidates`, { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(payload) });
                    const data = await r.json().catch(()=>({}));
                    if (!r.ok || !data?.ok) throw new Error(data?.error || 'Failed to add candidate');
                    setCandidates(prev => [...prev, data.candidate]);
                    setShowAddCandidateModal(false);
                  } catch (e) {
                    alert(e.message || 'Failed to add candidate');
                  }
                }}
              >
                Save Candidate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Detail Modal */}
      {showCandidateDetailModal && selectedCandidate && candidateDraftView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">Candidate Details</h3>
              <button className="text-gray-500 hover:text-gray-800" onClick={() => setShowCandidateDetailModal(false)}>✕</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <CandidateField label="Name" field="name" />
              <div><span className="text-gray-500 text-sm">ID</span><div className="font-medium">{candidateDraftView.id}</div></div>
              <CandidateField label="Party" field="party" />
              <CandidateField label="Symbol" field="party_symbol" />
              <CandidateField label="Constituency" field="constituency" />
              <CandidateField label="Age" field="age" type="number" />
              <CandidateField label="Experience" field="experience" />
              <CandidateField label="Manifesto" field="manifesto" />
            </div>
            <div className="mt-6 flex justify-between">
              <button
                className="text-red-600 hover:text-red-800"
                onClick={async () => {
                  if (!confirm('Remove this candidate?')) return;
                  try {
                    const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
                    const r = await fetch(`${baseUrl}/candidates/${encodeURIComponent(candidateDraftView.id)}`, { method: 'DELETE' });
                    const ok = r.ok ? (await r.json().catch(()=>({ ok:true }))).ok : false;
                    if (!ok) throw new Error('Failed to delete candidate');
                    setCandidates(prev => prev.filter(c => (c.id || c.candidate_id) !== candidateDraftView.id));
                    setShowCandidateDetailModal(false);
                  } catch (e) { alert(e.message || 'Failed to delete candidate'); }
                }}
              >Remove</button>
              <div className="space-x-2">
                <button className="px-4 py-2 rounded-md border" onClick={() => setShowCandidateDetailModal(false)}>Close</button>
                <button
                  className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600"
                  onClick={async () => {
                    try {
                      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
                      const payload = { name: candidateDraftView.name, party: candidateDraftView.party, party_symbol: candidateDraftView.party_symbol, constituency: candidateDraftView.constituency, age: candidateDraftView.age, experience: candidateDraftView.experience, manifesto: candidateDraftView.manifesto };
                      const r = await fetch(`${baseUrl}/candidates/${encodeURIComponent(candidateDraftView.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                      const data = await r.json().catch(()=>({}));
                      if (!r.ok || !data?.ok) throw new Error(data?.error || 'Failed to update candidate');
                      setCandidates(prev => prev.map(c => ((c.id || c.candidate_id) === candidateDraftView.id ? data.candidate : c)));
                      alert('Information Saved Successfully!!!');
                    } catch (e) { alert(e.message || 'Failed to update candidate'); }
                  }}
                >Save</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Constituency Modal */}
      {showConstituencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">{selectedConstituency} — Leading Candidates</h3>
              <button
                className="text-gray-500 hover:text-gray-800"
                onClick={() => setShowConstituencyModal(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="divide-y">
              {candidates
                .filter((c) => c.constituency === selectedConstituency)
                .filter((c) => !(String(c.id || '').startsWith('NOTA_')))
                .map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between">
                    <span className="font-medium text-gray-900">{c.name}</span>
                    <span className="text-gray-700">{c.party}</span>
                  </div>
                ))}
            </div>
            <div className="mt-6 text-right">
              <button
                className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600 transition"
                onClick={() => setShowConstituencyModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Voters Modal */}
      {showVotersModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">{allowAddVoter ? 'All Registered Voters' : 'Voters Who Cast Votes'}</h3>
              <div className="flex items-center space-x-2">
                {allowAddVoter && (
                  <button
                    className="bg-orange-500 text-white px-3 py-1 rounded-md hover:bg-orange-600"
                    onClick={() => { setForm({ full_name:'', voter_id:'', dob:'', age:'', gender:'Male', constituency:'', mobile:'' }); setEligibilityMsg(''); setShowAddVoterModal(true); }}
                  >
                    Add Voter
                  </button>
                )}
                <button className="text-gray-500 hover:text-gray-800" onClick={() => setShowVotersModal(false)}>✕</button>
              </div>
            </div>
            <div className="mb-3">
              {allowAddVoter && (
                <input
                  value={voterSearch}
                  onChange={(e) => setVoterSearch(e.target.value)}
                  placeholder="Search by name or voter ID..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              )}
            </div>
            <div className="max-h-[60vh] overflow-auto divide-y">
              {voters
                .filter((v) => {
                  const q = voterSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    String(v.full_name || '').toLowerCase().includes(q) ||
                    String(v.voter_id || '').toLowerCase().includes(q)
                  );
                })
                .map((v) => (
                <button
                  key={v.voter_id}
                  type="button"
                  className="w-full py-2 flex items-center justify-between text-left hover:bg-gray-50 px-2 rounded"
                  onClick={async () => {
                    try {
                      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
                      const refreshed = await fetch(`${baseUrl}/voters`).then(r=> r.ok ? r.json() : Promise.reject(r.status)).catch(()=>null);
                      const fresh = Array.isArray(refreshed) ? refreshed.find(u => String(u.voter_id) === String(v.voter_id)) : null;
                      const src = fresh || v;
                      setSelectedVoter(src);
                      setVoterDraft({
                        full_name: src.full_name || '',
                        voter_id: src.voter_id || '',
                        age: src.age || '',
                        gender: src.gender || 'Male',
                        constituency: src.constituency || '',
                        mobile: src.mobile || '',
                        dob: toDateInput(src.dob)
                      });
                    } catch(_) {
                      setSelectedVoter(v);
                      setVoterDraft({
                        full_name: v.full_name || '',
                        voter_id: v.voter_id || '',
                        age: v.age || '',
                        gender: v.gender || 'Male',
                        constituency: v.constituency || '',
                        mobile: v.mobile || '',
                        dob: toDateInput(v.dob)
                      });
                    }
                    setEditingField(null);
                    setShowVoterDetailModal(true);
                  }}
                >
                  <span className="font-medium text-gray-900">{v.full_name}</span>
                  <span className="text-gray-700">{v.voter_id} • {v.constituency}</span>
                </button>
              ))}
            </div>
            <div className="mt-6 text-right">
              <button className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600" onClick={() => setShowVotersModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Voter Modal */}
      {showAddVoterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">Add New Voter</h3>
              <button className="text-gray-500 hover:text-gray-800" onClick={() => setShowAddVoterModal(false)}>✕</button>
            </div>
            {eligibilityMsg && (
              <div className="mb-3 p-3 rounded border border-red-200 bg-red-50 text-red-700 text-sm">{eligibilityMsg}</div>
            )}
            <div className="grid grid-cols-1 gap-4">
              <input className="border rounded px-3 py-2" placeholder="Name" value={form.full_name} onChange={(e)=>setForm({...form, full_name:e.target.value})} />
              <input className="border rounded px-3 py-2" placeholder="Voter ID" value={form.voter_id} onChange={(e)=>setForm({...form, voter_id:e.target.value})} />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  className="border rounded px-3 py-2"
                  placeholder="DOB"
                  value={form.dob}
                  onChange={(e)=>{
                    const dob = e.target.value;
                    const autoAge = computeAge(dob);
                    setForm({...form, dob, age: autoAge});
                  }}
                />
                <input
                  type="number"
                  className="border rounded px-3 py-2"
                  placeholder="Age"
                  value={form.age}
                  onChange={(e)=>setForm({...form, age:e.target.value})}
                />
              </div>
              <select className="border rounded px-3 py-2" value={form.gender} onChange={(e)=>setForm({...form, gender:e.target.value})}>
                <option>Male</option>
                <option>Female</option>
                <option>Transgender</option>
              </select>
              <input className="border rounded px-3 py-2" placeholder="Constituency" value={form.constituency} onChange={(e)=>setForm({...form, constituency:e.target.value})} />
              <input className="border rounded px-3 py-2" placeholder="Mobile Number" value={form.mobile} onChange={(e)=>setForm({...form, mobile:e.target.value})} />
            </div>
            <div className="mt-6 text-right space-x-2">
              <button className="px-4 py-2 rounded-md border" onClick={()=>setShowAddVoterModal(false)}>Cancel</button>
              <button
                className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600"
                onClick={() => {
                  // compute age from dob if provided
                  const ageFromDob = form.dob ? parseInt(computeAge(form.dob),10) : null;
                  const numericAge = ageFromDob != null ? ageFromDob : (form.age ? parseInt(String(form.age),10) : NaN);
                  if (!numericAge || numericAge < 18) {
                    setEligibilityMsg(`${form.full_name || 'This voter'} is not eligible for voting since his/her age is below 18.`);
                    return;
                  }
                  const newVoter = {
                    voter_id: String(form.voter_id || '').trim(),
                    full_name: String(form.full_name || '').trim(),
                    dob: form.dob || '',
                    age: numericAge,
                    gender: form.gender,
                    constituency: String(form.constituency || '').trim(),
                    mobile: String(form.mobile || '').trim()
                  };
                  if (!newVoter.voter_id || !newVoter.full_name || !newVoter.constituency || !newVoter.mobile) {
                    setEligibilityMsg('Please fill all required fields (name, voter id, constituency, mobile).');
                    return;
                  }
                  // Persist to backend first
                  const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
                  fetch(`${baseUrl}/voters`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newVoter)
                  })
                    .then(async (r) => {
                      const data = await r.json().catch(()=>({}));
                      if (!r.ok || !data?.ok) {
                        throw new Error(data?.error || 'Failed to save voter');
                      }
                      // Update UI with server response
                      const saved = data.voter || newVoter;
                      const updated = [...voters, saved];
                      setVoters(updated);
                      setStats((s)=> ({ ...s, voters: data.total || updated.length }));
                      setShowAddVoterModal(false);
                    })
                    .catch(() => {
                      // Fallback: store locally
                      const updated = [...voters, newVoter];
                      setVoters(updated);
                      const extras = loadExtraVoters();
                      saveExtraVoters([...extras, newVoter]);
                      setStats((s)=> ({ ...s, voters: (s.voters || 0) + 1 }));
                      setShowAddVoterModal(false);
                    });
                }}
              >
                Save Voter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Voter Detail Modal */}
      {showVoterDetailModal && selectedVoter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">Voter Details</h3>
              <button className="text-gray-500 hover:text-gray-800" onClick={() => setShowVoterDetailModal(false)}>✕</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-gray-500 text-sm">Name</span>
                {editingField === 'full_name' ? (
                  <input type="text" className="font-medium w-full border rounded px-2 py-1 mt-1" value={voterDraft?.full_name || ''} onChange={(e)=> setVoterDraft({ ...voterDraft, full_name: e.target.value })} onBlur={()=> setEditingField(null)} autoFocus />
                ) : (
                  <div className="font-medium cursor-text" onClick={()=> setEditingField('full_name')}>{voterDraft?.full_name || '—'}</div>
                )}
              </div>
              <div><span className="text-gray-500 text-sm">Voter ID</span><div className="font-medium">{voterDraft?.voter_id}</div></div>
              <div>
                <span className="text-gray-500 text-sm">Age</span>
                {editingField === 'age' ? (
                  <input type="number" className="font-medium w-full border rounded px-2 py-1 mt-1" value={voterDraft?.age || ''} onChange={(e)=> setVoterDraft({ ...voterDraft, age: Number(e.target.value) })} onBlur={()=> setEditingField(null)} autoFocus />
                ) : (
                  <div className="font-medium cursor-text" onClick={()=> setEditingField('age')}>{voterDraft?.age || '—'}</div>
                )}
              </div>
              <div>
                <span className="text-gray-500 text-sm">Gender</span>
                {editingField === 'gender' ? (
                  <input type="text" className="font-medium w-full border rounded px-2 py-1 mt-1" value={voterDraft?.gender || ''} onChange={(e)=> setVoterDraft({ ...voterDraft, gender: e.target.value })} onBlur={()=> setEditingField(null)} autoFocus />
                ) : (
                  <div className="font-medium cursor-text" onClick={()=> setEditingField('gender')}>{voterDraft?.gender || '—'}</div>
                )}
              </div>
              <div>
                <span className="text-gray-500 text-sm">Constituency</span>
                {editingField === 'constituency' ? (
                  <input type="text" className="font-medium w-full border rounded px-2 py-1 mt-1" value={voterDraft?.constituency || ''} onChange={(e)=> setVoterDraft({ ...voterDraft, constituency: e.target.value })} onBlur={()=> setEditingField(null)} autoFocus />
                ) : (
                  <div className="font-medium cursor-text" onClick={()=> setEditingField('constituency')}>{voterDraft?.constituency || '—'}</div>
                )}
              </div>
              <div>
                <span className="text-gray-500 text-sm">Mobile</span>
                {editingField === 'mobile' ? (
                  <input type="text" className="font-medium w-full border rounded px-2 py-1 mt-1" value={voterDraft?.mobile || ''} onChange={(e)=> setVoterDraft({ ...voterDraft, mobile: e.target.value })} onBlur={()=> setEditingField(null)} autoFocus />
                ) : (
                  <div className="font-medium cursor-text" onClick={()=> setEditingField('mobile')}>{voterDraft?.mobile || '—'}</div>
                )}
              </div>
              <div>
                <span className="text-gray-500 text-sm">DOB</span>
                {editingField === 'dob' ? (
                  <input
                    type="date"
                    className="font-medium w-full border rounded px-2 py-1 mt-1"
                    value={toDateInput(voterDraft?.dob)}
                    onChange={(e)=> {
                      const iso = e.target.value;
                      const ageStr = computeAgeFromIso(iso);
                      setVoterDraft({ ...voterDraft, dob: iso, age: ageStr || voterDraft.age });
                    }}
                    onBlur={()=> setEditingField(null)}
                    autoFocus
                  />
                ) : (
                  <div className="font-medium cursor-text" onClick={()=> setEditingField('dob')}>{formatDobDisplay(voterDraft?.dob) || '—'}</div>
                )}
              </div>
            </div>
            <div className="mt-6 flex justify-between">
              <button
                className="text-red-600 hover:text-red-800"
                onClick={async () => {
                  try {
                    const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
                    const r = await fetch(`${baseUrl}/voters/${encodeURIComponent(selectedVoter.voter_id)}`, { method: 'DELETE' });
                    if (!r.ok) throw new Error('Failed to delete');
                    setVoters(prev => prev.filter(v => v.voter_id !== selectedVoter.voter_id));
                    setShowVoterDetailModal(false);
                  } catch (e) { alert(e.message || 'Delete failed'); }
                }}
              >Delete</button>
              <div className="space-x-2">
                <button className="px-4 py-2 rounded-md border" onClick={() => setShowVoterDetailModal(false)}>Close</button>
                <button
                  className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600"
                  onClick={async () => {
                    try {
                      const raw = { full_name: voterDraft.full_name, mobile: voterDraft.mobile, constituency: voterDraft.constituency, age: voterDraft.age, gender: voterDraft.gender, dob: voterDraft.dob };
                      // Remove empty strings so DB types (int/date) aren't set to ''
                      const payload = Object.fromEntries(Object.entries(raw).filter(([,v]) => v !== undefined && v !== ''));
                      if (typeof payload.age === 'string') {
                        const n = parseInt(payload.age, 10);
                        if (!Number.isNaN(n)) payload.age = n; else delete payload.age;
                      }
                      // Eligibility check: compute age from DOB if provided
                      const isoDob = toDateInput(voterDraft.dob);
                      const computedAgeStr = computeAgeFromIso(isoDob);
                      const computedAge = computedAgeStr ? parseInt(computedAgeStr, 10) : NaN;
                      const finalAge = Number.isFinite(computedAge) ? computedAge : (Number.isFinite(payload.age) ? payload.age : NaN);
                      if (!Number.isNaN(finalAge) && finalAge < 18) {
                        alert(`${voterDraft.full_name || 'This voter'} is not eligible to add in voters list since his age is less than 18`);
                        return;
                      }
                      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
                      const r = await fetch(`${baseUrl}/voters/${encodeURIComponent(selectedVoter.voter_id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                      const data = await r.json().catch(()=>({}));
                      if (!r.ok || !data?.ok) throw new Error(data?.error || 'Failed to update voter');
                      setVoters(prev => prev.map(v => v.voter_id === selectedVoter.voter_id ? data.voter : v));
                      setSelectedVoter(data.voter);
                      setVoterDraft({ ...data.voter, dob: toDateInput(data.voter?.dob) });
                      // If this voter is the logged‑in user, sync cached profile immediately
                      try {
                        const currentUserRaw = localStorage.getItem('currentUser');
                        if (currentUserRaw) {
                          const curr = JSON.parse(currentUserRaw);
                          if (String(curr.voter_id) === String(selectedVoter.voter_id)) {
                            const updatedUser = { ...curr, ...data.voter, dob: toDateInput(data.voter?.dob) };
                            localStorage.setItem('currentUser', JSON.stringify(updatedUser));
                            window.dispatchEvent(new Event('user:login'));
                          }
                        }
                      } catch (_) {}
                      alert('Information Saved Successfully!!!');
                    } catch (e) { alert(e.message || 'Failed to update voter'); }
                  }}
                >Save</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Votes Cast Modal (by constituency) */}
      {showVotesCastModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">Voters Who Cast Votes</h3>
              <button className="text-gray-500 hover:text-gray-800" onClick={() => setShowVotesCastModal(false)}>✕</button>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {Array.from(new Set(candidates.map((c) => c.constituency))).map((constituency) => (
                <button
                  key={constituency}
                  className="border rounded-lg p-3 text-left hover:shadow"
                  onClick={() => {
                    // Show voters who have actually cast votes (from backend votes), joined with voters
                    const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
                    Promise.all([
                      fetch(`${baseUrl}/votes`).then(r => r.ok ? r.json() : Promise.reject(r.status)).catch(() => ({ votes: [] })),
                      fetch(`${baseUrl}/voters`).then(r => r.ok ? r.json() : Promise.reject(r.status)).catch(() => ([])),
                    ]).then(([votesRes, votersRes]) => {
                      const votes = Array.isArray(votesRes?.votes) ? votesRes.votes : [];
                      // DB backend returns voters array directly; JSON backend may return { voters }
                      const allVoters = Array.isArray(votersRes) ? votersRes : (Array.isArray(votersRes?.voters) ? votersRes.voters : fallbackUsersDb);
                      const voterIds = new Set(
                        votes.filter(v => v.constituency === constituency).map(v => String(v.voter_id))
                      );
                      const list = allVoters.filter(u => voterIds.has(String(u.voter_id)));
                      setVoters(list);
                      setSelectedConstituency(constituency);
                      setVoterSearch('');
                      setAllowAddVoter(false);
                      setShowVotersModal(true);
                    }).catch(() => {
                      setVoters([]);
                      setSelectedConstituency(constituency);
                      setVoterSearch('');
                      setAllowAddVoter(false);
                      setShowVotersModal(true);
                    });
                    setShowVotesCastModal(false);
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-900">{constituency}</span>
                    <span className="text-gray-600">View voters</span>
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-6 text-right">
              <button className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600" onClick={() => setShowVotesCastModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Active Election Details Modal */}
      {showActiveElectionModal && activeElection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">Active Election</h3>
              <button className="text-gray-500 hover:text-gray-800" onClick={() => setShowActiveElectionModal(false)}>✕</button>
            </div>
            <div className="space-y-3">
              <div className="text-gray-800"><span className="font-semibold">Name:</span> {activeElection.name}</div>
              <div className="text-gray-800">
                <span className="font-semibold">Date:</span> {new Date(activeElection.start_time || activeElection.start).toLocaleString()}
              </div>
              <div className="text-gray-600 text-sm">Ends at {new Date(activeElection.end_time || activeElection.end).toLocaleString()}</div>
            </div>
            <div className="mt-6 text-right">
              <button className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600" onClick={() => setShowActiveElectionModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Results Locked Modal */}
      {showResultsLockedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">Results Not Available</h3>
              <button className="text-gray-500 hover:text-gray-800" onClick={() => setShowResultsLockedModal(false)}>✕</button>
            </div>
            <div className="space-y-2 text-gray-800">
              <div>
                {activeElection?.name ? (
                  <>
                    <div><span className="font-semibold">{activeElection.name}</span> is Active</div>
                    <div className="mt-1">Result will be declared once Election gets over.</div>
                  </>
                ) : (
                  <>
                    <div>Election is Active</div>
                    <div className="mt-1">Result will be declared once Election gets over.</div>
                  </>
                )}
              </div>
            </div>
            <div className="mt-6 text-right">
              <button className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600" onClick={() => setShowResultsLockedModal(false)}>OK</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

