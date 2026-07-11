import React, { useEffect, useState } from 'react';
import { CheckCircle, AlertCircle } from 'lucide-react';
import { User } from '../entities/User';
import { io } from 'socket.io-client';
import { getPartyLogo, getPartyColor } from '../utils/partyLogos';

export default function Vote() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentElectionId, setCurrentElectionId] = useState(null);

  // Listen for new election activations and clear voting status
  useEffect(() => {
    const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
    const socket = io(baseUrl);

    const handleElectionUpdate = (eventData) => {
      if (eventData?.type === 'election_activated' && eventData?.data?.election_id) {
        const newElectionId = eventData.data.election_id;
        
        // If this is a different election than the current one, clear voting status
        if (currentElectionId && currentElectionId !== newElectionId) {
          console.log('New election detected, clearing voting status for all voters');
          // Clear voting status for all voters in localStorage
          Object.keys(localStorage).forEach(key => {
            if (key.startsWith('voted_')) {
              localStorage.removeItem(key);
            }
          });
          setAlreadyVoted(false);
          setHasVoted(false);
        }
        
        setCurrentElectionId(newElectionId);
      }
    };

    socket.on('election_update', handleElectionUpdate);

    return () => {
      socket.off('election_update', handleElectionUpdate);
      socket.disconnect();
    };
  }, [currentElectionId]);

  useEffect(() => {
    const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
    
    User.me()
      .then(async (u) => {
        setCurrentUser(u);
        setIsLoggedIn(true);
        const votedKey = `voted_${u.voter_id}`;
        const voted = localStorage.getItem(votedKey) === 'true';
        setAlreadyVoted(voted);
        
        // Reset voting status for testing (remove this in production)
        localStorage.removeItem(votedKey);
        setAlreadyVoted(false);
        
        // Fetch current election ID to track election changes
        try {
          const electionResponse = await fetch(`${baseUrl}/elections/active`);
          const electionData = await electionResponse.json();
          if (electionData?.active?.election_id) {
            setCurrentElectionId(electionData.active.election_id);
          }
        } catch (error) {
          console.error('Failed to fetch current election:', error);
        }
        
        // Fetch candidates for user's constituency
        try {
          const response = await fetch(`${baseUrl}/candidates?constituency=${encodeURIComponent(u.constituency)}`);
          const data = await response.json();
          const raw = Array.isArray(data) ? data : (Array.isArray(data?.candidates) ? data.candidates : []);
          const normalized = raw.map((c) => ({
            id: String(c?.candidate_id ?? c?.id ?? ''),
            name: c?.name ?? '',
            party: c?.party ?? '',
            party_symbol: c?.party_symbol ?? '',
            age: c?.age ?? '',
            experience: c?.experience ?? '',
            manifesto: c?.manifesto ?? ''
          }));
          setCandidates(normalized);
        } catch (error) {
          console.error('Failed to fetch candidates:', error);
        } finally {
          setLoading(false);
        }
      })
      .catch(() => {
        setIsLoggedIn(false);
        setLoading(false);
      });
  }, []);

  const handleVote = async () => {
    if (!selectedCandidate || !currentUser) return;
    
    try {
      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
      // Fetch active election; if none, block vote
      const a = await fetch(`${baseUrl}/elections/active`).then(r=>r.json()).catch(()=>({}));
      if (!a?.active?.name || a?.phase === 'pending') {
        alert('Election is not yet started');
        return;
      }
      if (a?.phase === 'ended') {
        alert('Election is completed');
        return;
      }
      const response = await fetch(`${baseUrl}/votes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          voter_id: currentUser.voter_id,
          candidate_id: selectedCandidate.id,
          constituency: currentUser.constituency,
          election_id: a.active.election_id || a.active.id,
          election_name: a.active.name
        })
      });

      const data = await response.json();
      
      if (data.ok) {
        // Also set localStorage for backward compatibility
        const votedKey = `voted_${currentUser.voter_id}`;
        localStorage.setItem(votedKey, 'true');
        setHasVoted(true);
      } else {
        alert(data.error || 'Failed to submit vote');
      }
    } catch (error) {
      console.error('Error submitting vote:', error);
      alert('Failed to submit vote. Please try again.');
    }
  };

  if (alreadyVoted && !hasVoted) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-8 text-center">
          <h2 className="text-2xl font-bold text-yellow-800 mb-2">You have already voted</h2>
          <p className="text-yellow-700">Each voter can vote only once.</p>
        </div>
      </div>
    );
  }

  if (hasVoted) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="bg-green-50 border border-green-200 rounded-lg p-8 text-center">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-green-800 mb-2">Thank You</h2>
          <p className="text-green-700">You voted successfully.</p>
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="max-w-md mx-auto px-4 py-8">
        <div className="bg-white rounded-lg shadow-md p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4 text-center">Login Required</h2>
          <p className="text-gray-700 text-center">Please login from the Login page to cast your vote.</p>
          <div className="mt-6 text-center">
            <a
              href="/login"
              className="inline-block bg-orange-500 text-white py-2 px-4 rounded-md hover:bg-orange-600 transition-colors"
            >
              Go to Login
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading candidates...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h2 className="text-3xl font-bold text-gray-900 mb-8 text-center">Cast Your Vote</h2>
      
      {currentUser && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-8">
          <div className="flex items-center">
            <AlertCircle className="w-5 h-5 text-blue-600 mr-2" />
            <p className="text-blue-800">
              <strong>Your Constituency:</strong> {currentUser.constituency} | 
              <strong> Voter ID:</strong> {currentUser.voter_id}
            </p>
          </div>
        </div>
      )}
      
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-8">
        <div className="flex items-center">
          <AlertCircle className="w-5 h-5 text-yellow-600 mr-2" />
          <p className="text-yellow-800">
            Please select your preferred candidate and click "Cast Vote" to submit your choice.
          </p>
        </div>
      </div>

      {candidates.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-gray-600">No candidates found for your constituency.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {candidates.map((candidate) => {
              const isNota = typeof candidate.id === 'string' && candidate.id.startsWith('NOTA_');
              return (
                <div
                  key={candidate.id}
                  className={`rounded-lg shadow-md p-6 cursor-pointer transition-all relative overflow-hidden ${
                    isNota 
                      ? 'bg-red-50 border-2 border-red-200' 
                      : 'bg-white'
                  } ${
                    selectedCandidate?.id === candidate.id
                      ? isNota 
                        ? 'ring-2 ring-red-500 bg-red-100' 
                        : 'ring-2 ring-orange-500 bg-orange-50'
                      : 'hover:shadow-lg'
                  }`}
                  onClick={() => setSelectedCandidate(candidate)}
                >
                  {/* Background logo with low opacity */}
                  <div 
                    className="absolute inset-0 bg-no-repeat bg-right bg-contain opacity-80 pointer-events-none"
                    style={{
                      backgroundImage: `url("${getPartyLogo(candidate.party)}")`,
                      backgroundSize: '96px 96px',
                      backgroundPosition: 'right 8px center'
                    }}
                  ></div>
                  
                  {/* Content with higher z-index */}
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className={`text-xl font-semibold ${
                        isNota ? 'text-red-800' : 'text-gray-900'
                      }`}>
                        {candidate.name}
                      </h3>
                      {selectedCandidate?.id === candidate.id && (
                        <CheckCircle className={`w-6 h-6 ${
                          isNota ? 'text-red-500' : 'text-orange-500'
                        }`} />
                      )}
                    </div>
                    <div className="space-y-2">
                      <p className={isNota ? 'text-red-700' : 'text-gray-600'}>
                        <span className="font-medium">Party:</span> {candidate.party}
                      </p>
                      <p className={isNota ? 'text-red-700' : 'text-gray-600'}>
                        <span className="font-medium">Symbol:</span> {candidate.party_symbol}
                      </p>
                      {!isNota && (
                        <>
                          <p className="text-sm text-gray-500">
                            <span className="font-medium">Age:</span> {candidate.age} | 
                            <span className="font-medium"> Experience:</span> {candidate.experience}
                          </p>
                          <p className="text-sm text-gray-500">
                            <span className="font-medium">Manifesto:</span> {candidate.manifesto}
                          </p>
                        </>
                      )}
                      {isNota && (
                        <p className="text-sm text-red-600">
                          <span className="font-medium">Purpose:</span> {candidate.experience}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-center">
            <button
              onClick={handleVote}
              disabled={!selectedCandidate}
              className={`px-8 py-3 rounded-md font-medium transition-colors ${
                selectedCandidate
                  ? 'bg-green-500 text-white hover:bg-green-600'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              Cast Vote
            </button>
          </div>
        </>
      )}
    </div>
  );
}

