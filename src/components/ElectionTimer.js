import React from 'react';
import { io } from 'socket.io-client';

export default function ElectionTimer({ compact = true }) {
  const [phase, setPhase] = React.useState('idle'); // pending | active | ended | idle
  const [name, setName] = React.useState('');
  const [endAt, setEndAt] = React.useState(null);
  const [startAt, setStartAt] = React.useState(null);
  const [now, setNow] = React.useState(Date.now());

  const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';

  const fetchActive = React.useCallback(async () => {
    try {
      const res = await fetch(`${baseUrl}/elections/active`, { cache: 'no-store' });
      const data = await res.json();
      if (localStorage.getItem('DEBUG_TIMER') === '1') {
        // Debug log to verify API source and payload
        // eslint-disable-next-line no-console
        console.log('ElectionTimer.fetchActive baseUrl=', baseUrl, 'payload=', data);
      }
      if (data?.active) {
        const start = data.start || data.active.start_time;
        const end = data.end || data.active.end_time;
        const nowMs = Date.now();
        const startMs = start ? new Date(start).getTime() : 0;
        const endMs = end ? new Date(end).getTime() : 0;

        // Derive phase locally to avoid any timezone/header caching mismatches
        let derivedPhase = 'ended';
        if (startMs && nowMs < startMs) {
          derivedPhase = 'pending';
        } else if (endMs && nowMs <= endMs) {
          derivedPhase = 'active';
        }

        setName(data.active.name || 'Election');
        setPhase(derivedPhase);
        setStartAt(start);
        setEndAt(end);
      } else {
        setPhase('ended');
        setName('');
        setStartAt(null);
        setEndAt(null);
      }
    } catch (_) {
      // keep last state
    }
  }, [baseUrl]);

  React.useEffect(() => {
    fetchActive();
    
    // Set up real-time updates via Socket.IO
    const socket = io(baseUrl, { transports: ['websocket', 'polling'] });
    
    const handleElectionUpdate = (eventData) => {
      // Refresh election data when any election update occurs
      if (eventData?.type === 'election_activated' || eventData?.type === 'election_created') {
        fetchActive();
      }
    };
    
    socket.on('connect', () => {
      console.log('ElectionTimer: Connected to socket for real-time updates');
    });
    
    socket.on('election_update', handleElectionUpdate);
    
    socket.on('disconnect', () => {
      console.log('ElectionTimer: Disconnected from socket');
    });
    
    // Timer updates
    const t = setInterval(() => setNow(Date.now()), 1000);
    // Reduced polling frequency since we have real-time updates
    const p = setInterval(fetchActive, 60000);
    
    return () => {
      clearInterval(t);
      clearInterval(p);
      socket.off('election_update', handleElectionUpdate);
      socket.disconnect();
    };
  }, [fetchActive]);

  const fmt = (ms) => {
    if (ms <= 0) return '00:00:00';
    const total = Math.floor(ms / 1000);
    const h = String(Math.floor(total / 3600)).padStart(2, '0');
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
    const s = String(total % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  let label = '';
  let remaining = '';
  if (phase === 'pending' && startAt) {
    label = 'Starts in';
    remaining = fmt(new Date(startAt).getTime() - now);
  } else if (phase === 'active' && endAt) {
    label = 'Time left';
    remaining = fmt(new Date(endAt).getTime() - now);
  } else if (phase === 'ended') {
    label = 'Election';
    remaining = 'Ended';
  }

  const containerClass = compact
    ? 'flex items-center space-x-2 px-3 py-1 rounded-full bg-orange-100 text-orange-800 border border-orange-200'
    : 'flex items-center space-x-3 px-4 py-2 rounded-lg bg-orange-50 text-orange-900 border border-orange-200 shadow-sm';

  if (!label) return null;

  return (
    <div className={containerClass} title={name || 'Active Election'}>
      <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>
      <span className="font-mono font-bold">{remaining}</span>
      {name ? <span className="text-xs text-orange-700">{name}</span> : null}
    </div>
  );
}


