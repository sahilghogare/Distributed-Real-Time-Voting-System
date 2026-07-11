import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { Trophy, Users, TrendingUp, Award, MapPin, BarChart3 } from 'lucide-react';
import { getPartyLogo, getPartyColor } from '../../utils/partyLogos';

export default function Results() {
  const [constituencyResults, setConstituencyResults] = useState([]);
  const [overallResults, setOverallResults] = useState(null);
  const [selectedConstituency, setSelectedConstituency] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadResults();
    // Real-time updates via Socket.IO
    try {
      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
      const socket = io(baseUrl, { transports: ['websocket', 'polling'] });
      const refreshGuard = { pending: false };
      const onUpdate = () => {
        if (refreshGuard.pending) return;
        refreshGuard.pending = true;
        setTimeout(async () => {
          await loadResults();
          refreshGuard.pending = false;
        }, 400);
      };
      socket.on('connect', () => {});
      socket.on('election_update', onUpdate);
      socket.on('disconnect', () => {});
      return () => {
        socket.off('election_update', onUpdate);
        socket.disconnect();
      };
    } catch (_) {}
    // Also check active election to lock results during active window
    (async () => {
      try {
        const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
        const res = await fetch(`${baseUrl}/elections/active`);
        const data = await res.json();
        if (data?.phase === 'active' || data?.phase === 'pending') {
          setError('Election is not yet completed. Result will be declared after the Election');
        }
      } catch (_) {}
    })();
  }, []);

  const loadResults = async () => {
    setLoading(true);
    setError('');
    try {
      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
      
      // Load constituency results
      const constituenciesResponse = await fetch(`${baseUrl}/results/constituencies`);
      const constituenciesData = await constituenciesResponse.json();
      
      // Load overall results
      const overallResponse = await fetch(`${baseUrl}/results/overall`);
      const overallData = await overallResponse.json();

      if (constituenciesData.ok) {
        setConstituencyResults(constituenciesData.constituencies || []);
      }
      
      if (overallData.ok) {
        setOverallResults(overallData);
      }
    } catch (err) {
      setError('Failed to load results. Please try again.');
      console.error('Error loading results:', err);
    }
    setLoading(false);
  };

  const handleConstituencyClick = (constituency) => {
    setSelectedConstituency(constituency);
  };

  const closeConstituencyModal = () => {
    setSelectedConstituency(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading results...</p>
        </div>
      </div>
    );
  }

  if (error) {
    const isLocked = error.includes('Election is not yet completed');
    return (
      <div className={`rounded-lg p-6 text-center ${isLocked ? 'bg-red-50 border border-red-200' : 'bg-red-50 border border-red-200'}`}>
        <p className="text-red-600">{error}</p>
        {!isLocked && (
          <div className="mt-4">
            <button 
              onClick={loadResults}
              className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-600 transition-colors"
            >
              Retry
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Election Results</h2>
        <p className="text-gray-600">Live results from all constituencies</p>
      </div>

      {/* Overall Results Section */}
      {overallResults && (
        <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-lg p-6 border border-green-200 max-w-5xl mx-auto">
          <div className="flex items-center justify-center mb-6">
            <Trophy className="w-8 h-8 text-yellow-500 mr-3" />
            <h3 className="text-2xl font-bold text-gray-900">Overall Results</h3>
          </div>
          
          {overallResults.winner && (
            <div className="bg-white rounded-lg p-6 mb-6 border-2 border-yellow-300 shadow-lg max-w-xl mx-auto text-center">
              <div className="text-center">
                <div className="flex items-center justify-center gap-3 mb-4">
                  <Award className="w-12 h-12 text-yellow-500" />
                  <div className="text-center">
                    <h4 className="text-2xl font-bold text-gray-900">Winner</h4>
                    <p className="text-lg text-gray-600">{overallResults.winner.party}</p>
                  </div>
                </div>
                <div className="text-3xl font-bold text-green-600 mb-2">
                  {overallResults.winner.votes} votes
                </div>
                <p className="text-gray-600">Total votes cast: {overallResults.total_votes}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {overallResults.results.map((result, index) => (
              <div 
                key={result.party}
                className={`bg-white rounded-lg p-4 border-2 transition-all relative overflow-hidden ${
                  index === 0 
                    ? 'border-yellow-300 shadow-lg' 
                    : index === 1 
                    ? 'border-gray-300 shadow-md' 
                    : index === 2 
                    ? 'border-orange-300 shadow-sm' 
                    : 'border-gray-200'
                }`}
              >
                {/* Background logo with low opacity */}
                <div 
                  className="absolute inset-0 bg-no-repeat bg-right bg-contain opacity-30 pointer-events-none"
                  style={{
                    backgroundImage: `url("${getPartyLogo(result.party)}")`,
                    backgroundSize: '72px 72px',
                    backgroundPosition: 'right 8px center'
                  }}
                ></div>
                
                {/* Content with higher z-index */}
                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center">
                        {index === 0 && <Trophy className="w-5 h-5 text-yellow-500 mr-2" />}
                        {index === 1 && <Award className="w-5 h-5 text-gray-500 mr-2" />}
                        {index === 2 && <Award className="w-5 h-5 text-orange-500 mr-2" />}
                        <span className="font-semibold text-gray-900">{result.party}</span>
                      </div>
                      <div className="text-2xl font-bold text-gray-800 mt-1">
                        {result.votes}
                      </div>
                      <div className="text-sm text-gray-600">
                        {((result.votes / overallResults.total_votes) * 100).toFixed(1)}%
                      </div>
                    </div>
                    <BarChart3 className="w-8 h-8 text-gray-400" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Constituency Results Section */}
      <div>
        <div className="flex items-center mb-6">
          <MapPin className="w-6 h-6 text-blue-500 mr-3" />
          <h3 className="text-2xl font-bold text-gray-900">Constituency Results</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {constituencyResults.map((constituency) => (
            <div 
              key={constituency.constituency}
              className="bg-white rounded-lg shadow-md p-6 border border-gray-200 hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => handleConstituencyClick(constituency)}
            >
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-gray-900">{constituency.constituency}</h4>
                <Users className="w-5 h-5 text-gray-400" />
              </div>
              
              {constituency.winner && (
                <div className="mb-4">
                  <div className="flex items-center mb-2">
                    <Trophy className="w-4 h-4 text-yellow-500 mr-2" />
                    <span className="text-sm font-medium text-gray-600">Winner:</span>
                  </div>
                  <div className="bg-yellow-50 rounded-lg p-3 border border-yellow-200">
                    <div className="font-semibold text-gray-900">{constituency.winner.candidate_name}</div>
                    <div className="text-sm text-gray-600">{constituency.winner.party}</div>
                    <div className="text-lg font-bold text-green-600 mt-1">
                      {constituency.winner.votes} votes
                    </div>
                  </div>
                </div>
              )}

              <div className="text-sm text-gray-600">
                Total votes: {constituency.total_votes}
              </div>
              
              <div className="mt-4 text-center">
                <span className="text-blue-600 font-medium">Click to view details →</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Constituency Details Modal */}
      {selectedConstituency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center">
                <MapPin className="w-6 h-6 text-blue-500 mr-3" />
                <h3 className="text-2xl font-bold text-gray-900">
                  {selectedConstituency.constituency} Results
                </h3>
              </div>
              <button 
                onClick={closeConstituencyModal}
                className="text-gray-500 hover:text-gray-800 text-2xl"
              >
                ×
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[70vh]">
              <div className="mb-6 text-center">
                <div className="text-lg text-gray-600 mb-2">
                  Total votes cast: <span className="font-semibold">{selectedConstituency.total_votes}</span>
                </div>
              </div>

              <div className="space-y-4">
                {selectedConstituency.results.map((result, index) => (
                  <div 
                    key={result.candidate_id}
                    className={`rounded-lg p-4 border-2 transition-all relative overflow-hidden ${
                      index === 0 
                        ? 'bg-yellow-50 border-yellow-300 shadow-lg' 
                        : index === 1 
                        ? 'bg-gray-50 border-gray-300 shadow-md' 
                        : index === 2 
                        ? 'bg-orange-50 border-orange-300 shadow-sm' 
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    {/* Background logo with low opacity */}
                    <div 
                      className="absolute inset-0 bg-no-repeat bg-right bg-contain opacity-30 pointer-events-none"
                      style={{
                        backgroundImage: `url("${getPartyLogo(result.party)}")`,
                        backgroundSize: '88px 88px',
                        backgroundPosition: 'right 8px center'
                      }}
                    ></div>
                    
                    {/* Content with higher z-index */}
                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gray-200 text-gray-700 font-bold mr-4">
                            {index + 1}
                          </div>
                          <div>
                            <div className="flex items-center mb-1">
                              {index === 0 && <Trophy className="w-5 h-5 text-yellow-500 mr-2" />}
                              <span className="font-semibold text-gray-900 text-lg">
                                {result.candidate_name}
                              </span>
                            </div>
                            <div className="text-gray-600 font-medium">{result.party}</div>
                            {result.party_symbol && (
                              <div className="text-sm text-gray-500">Symbol: {result.party_symbol}</div>
                            )}
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <div className="text-2xl font-bold text-gray-800">
                            {result.votes}
                          </div>
                          <div className="text-sm text-gray-600">
                            {((result.votes / selectedConstituency.total_votes) * 100).toFixed(1)}%
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="p-6 border-t border-gray-200 text-right">
              <button 
                onClick={closeConstituencyModal}
                className="bg-orange-500 text-white px-6 py-2 rounded-md hover:bg-orange-600 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
