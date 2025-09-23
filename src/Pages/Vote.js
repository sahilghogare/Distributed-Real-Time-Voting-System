import React, { useEffect, useState } from 'react';
import { CheckCircle, AlertCircle } from 'lucide-react';
import { candidatesDb } from '../entities/candidatesDb';
import { User } from '../entities/User';

export default function Vote() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [alreadyVoted, setAlreadyVoted] = useState(false);

  useEffect(() => {
    User.me()
      .then((u) => {
        setCurrentUser(u);
        setIsLoggedIn(true);
        const votedKey = `voted_${u.voter_id}`;
        const voted = localStorage.getItem(votedKey) === 'true';
        // Only mark as alreadyVoted on mount; do not set hasVoted here,
        // so returning users see the "already voted" message instead of success.
        setAlreadyVoted(voted);
      })
      .catch(() => setIsLoggedIn(false));
  }, []);

  const handleVote = () => {
    if (!selectedCandidate || !currentUser) return;
    const votedKey = `voted_${currentUser.voter_id}`;
    localStorage.setItem(votedKey, 'true');
    setHasVoted(true);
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
          <h2 className="text-2xl font-bold text-green-800 mb-2">Thank you</h2>
          <p className="text-green-700">You have voted successfully.</p>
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

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h2 className="text-3xl font-bold text-gray-900 mb-8 text-center">Cast Your Vote</h2>
      
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-8">
        <div className="flex items-center">
          <AlertCircle className="w-5 h-5 text-yellow-600 mr-2" />
          <p className="text-yellow-800">
            Please select your preferred candidate and click "Cast Vote" to submit your choice.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {candidatesDb.map((candidate) => (
          <div
            key={candidate.id}
            className={`bg-white rounded-lg shadow-md p-6 cursor-pointer transition-all ${
              selectedCandidate?.id === candidate.id
                ? 'ring-2 ring-orange-500 bg-orange-50'
                : 'hover:shadow-lg'
            }`}
            onClick={() => setSelectedCandidate(candidate)}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">{candidate.name}</h3>
              {selectedCandidate?.id === candidate.id && (
                <CheckCircle className="w-6 h-6 text-orange-500" />
              )}
            </div>
            <p className="text-gray-600 mb-2">Party: {candidate.party}</p>
            <p className="text-sm text-gray-500">Constituency: {candidate.constituency}</p>
          </div>
        ))}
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
    </div>
  );
}

