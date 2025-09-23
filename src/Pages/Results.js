import React from 'react';
import { BarChart3, TrendingUp, Users } from 'lucide-react';

export default function Results() {
  // Mock results data
  const results = [
    { name: 'Rajesh Kumar', party: 'BJP', votes: 1250, percentage: 35.2 },
    { name: 'Priya Sharma', party: 'INC', votes: 980, percentage: 27.6 },
    { name: 'Amit Singh', party: 'AAP', votes: 750, percentage: 21.1 },
    { name: 'Sunita Devi', party: 'BSP', votes: 570, percentage: 16.1 }
  ];

  const totalVotes = results.reduce((sum, candidate) => sum + candidate.votes, 0);
  const winner = results.reduce((prev, current) => 
    prev.votes > current.votes ? prev : current
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Election Results</h1>
        <p className="text-gray-600">Live results from the current election</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <Users className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm text-gray-600">Total Votes</p>
              <p className="text-2xl font-bold text-gray-900">{totalVotes.toLocaleString()}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <TrendingUp className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm text-gray-600">Voter Turnout</p>
              <p className="text-2xl font-bold text-gray-900">68.5%</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <BarChart3 className="w-8 h-8 text-orange-500 mr-3" />
            <div>
              <p className="text-sm text-gray-600">Leading Candidate</p>
              <p className="text-lg font-bold text-gray-900">{winner.name}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Winner Announcement */}
      <div className="bg-gradient-to-r from-orange-50 to-green-50 border border-orange-200 rounded-lg p-6 mb-8">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">🏆 Winner</h2>
          <h3 className="text-3xl font-bold text-orange-600 mb-2">{winner.name}</h3>
          <p className="text-lg text-gray-700 mb-2">{winner.party}</p>
          <p className="text-2xl font-bold text-green-600">{winner.votes.toLocaleString()} votes ({winner.percentage}%)</p>
        </div>
      </div>

      {/* Detailed Results */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="px-6 py-4 bg-gray-50 border-b">
          <h3 className="text-lg font-semibold text-gray-900">Detailed Results</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Rank
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Candidate
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Party
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Votes
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Percentage
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Progress
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {results
                .sort((a, b) => b.votes - a.votes)
                .map((candidate, index) => (
                  <tr key={candidate.name} className={index === 0 ? 'bg-green-50' : ''}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {index + 1}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {candidate.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {candidate.party}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {candidate.votes.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {candidate.percentage}%
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${
                            index === 0 ? 'bg-green-500' : 'bg-orange-500'
                          }`}
                          style={{ width: `${candidate.percentage}%` }}
                        ></div>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-blue-800 text-sm">
          <strong>Note:</strong> These are demonstration results. In a real election system, 
          results would be calculated from actual vote data with proper security measures.
        </p>
      </div>
    </div>
  );
}

