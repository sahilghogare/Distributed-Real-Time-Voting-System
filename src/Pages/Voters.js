import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2 } from 'lucide-react';

export default function Voters() {
  const [showRegistration, setShowRegistration] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  
  // Real voters data from database
  const [voters, setVoters] = useState([]);

  // Fetch voters from API
  useEffect(() => {
    const fetchVoters = async () => {
      try {
        const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
        const response = await fetch(`${baseUrl}/voters`);
        if (response.ok) {
          const data = await response.json();
          setVoters(Array.isArray(data) ? data : []);
        } else {
          console.error('Failed to fetch voters');
          setVoters([]);
        }
      } catch (error) {
        console.error('Error fetching voters:', error);
        setVoters([]);
      } finally {
        setLoading(false);
      }
    };

    fetchVoters();
  }, []);

  const [newVoter, setNewVoter] = useState({
    voter_id: '',
    full_name: '',
    age: '',
    email: '',
    mobile: '',
    dob: '',
    gender: 'Male',
    constituency: ''
  });

  const filteredVoters = voters.filter(voter =>
    voter.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    voter.voter_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    voter.constituency.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewVoter(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (newVoter.voter_id && newVoter.full_name && newVoter.age && newVoter.constituency) {
      const voter = {
        id: Date.now(),
        ...newVoter,
        age: parseInt(newVoter.age),
        has_voted: false
      };
      setVoters(prev => [...prev, voter]);
      setNewVoter({
        voter_id: '',
        full_name: '',
        age: '',
        address: '',
        constituency: '',
        phone: ''
      });
      setShowRegistration(false);
    }
  };

  const handleDelete = async (voter_id) => {
    try {
      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
      const r = await fetch(`${baseUrl}/voters/${encodeURIComponent(voter_id)}`, { method: 'DELETE' });
      if (!r.ok) throw new Error('Delete failed');
      setVoters(prev => prev.filter(v => v.voter_id !== voter_id));
    } catch (e) {
      // eslint-disable-next-line no-alert
      alert('Failed to delete voter');
    }
  };

  const handleEdit = async (voter) => {
    const full_name = prompt('Full name:', voter.full_name) || voter.full_name;
    const mobile = prompt('Mobile:', voter.mobile || '') || voter.mobile || '';
    const constituency = prompt('Constituency:', voter.constituency) || voter.constituency;
    const ageStr = prompt('Age:', String(voter.age)) || String(voter.age);
    const age = parseInt(ageStr, 10);
    try {
      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
      const r = await fetch(`${baseUrl}/voters/${encodeURIComponent(voter.voter_id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name, mobile, constituency, age })
      });
      if (!r.ok) throw new Error('Update failed');
      const data = await r.json();
      if (data?.ok && data?.voter) {
        setVoters(prev => prev.map(v => v.voter_id === voter.voter_id ? data.voter : v));
      }
    } catch (e) {
      // eslint-disable-next-line no-alert
      alert('Failed to update voter');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Voter Management</h1>
        <button
          onClick={() => setShowRegistration(!showRegistration)}
          className="bg-orange-500 text-white px-4 py-2 rounded-md hover:bg-orange-600 transition-colors flex items-center"
        >
          <Plus className="w-5 h-5 mr-2" />
          Add Voter
        </button>
      </div>

      {/* Registration Form */}
      {showRegistration && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Register New Voter</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Voter ID *
              </label>
              <input
                type="text"
                name="voter_id"
                value={newVoter.voter_id}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="ABC1234567"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                name="full_name"
                value={newVoter.full_name}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Enter full name"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Age *
              </label>
              <input
                type="number"
                name="age"
                value={newVoter.age}
                onChange={handleInputChange}
                min="18"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="18"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                name="phone"
                value={newVoter.phone}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="9876543210"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Address
              </label>
              <input
                type="text"
                name="address"
                value={newVoter.address}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Enter address"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Constituency *
              </label>
              <input
                type="text"
                name="constituency"
                value={newVoter.constituency}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Enter constituency"
                required
              />
            </div>
            <div className="md:col-span-2 flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowRegistration(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-orange-500 text-white rounded-md hover:bg-orange-600"
              >
                Register Voter
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search voters by name, ID, or constituency..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>
      </div>

      {/* Voters List */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="px-6 py-4 bg-gray-50 border-b">
          <h3 className="text-lg font-semibold text-gray-900">
            {loading ? 'Loading voters...' : `Voters (${filteredVoters.length})`}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Voter ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Age
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Constituency
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Mobile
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
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-4 text-center text-gray-500">
                    Loading voters...
                  </td>
                </tr>
              ) : filteredVoters.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-4 text-center text-gray-500">
                    No voters found
                  </td>
                </tr>
              ) : (
                filteredVoters.map((voter) => (
                  <tr key={voter.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {voter.voter_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {voter.full_name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {voter.age}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {voter.constituency}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {voter.mobile}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        voter.has_voted 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {voter.has_voted ? 'Voted' : 'Not Voted'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <button onClick={() => handleEdit(voter)} className="text-blue-600 hover:text-blue-900">
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDelete(voter.voter_id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

