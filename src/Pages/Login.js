import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User } from '../entities/User';

export default function Login() {
  const navigate = useNavigate();
  const [voterId, setVoterId] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [info, setInfo] = useState('');

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    try {
      const res = await User.requestOtp(voterId);
      setOtpSent(true);
      setInfo(`OTP sent to ${res.mobile}. Check console in demo.`);
    } catch (err) {
      setError(err.message || 'Failed to send OTP');
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await User.login({ voter_id: voterId, otp });
      navigate('/vote');
    } catch (err) {
      setError(err.message || 'Invalid OTP');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-8">
      <div className="bg-white rounded-lg shadow-md p-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">User Login</h2>
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-md p-3 mb-4">
            {error}
          </div>
        )}
        {info && (
          <div className="bg-blue-50 border border-blue-200 text-blue-700 rounded-md p-3 mb-4">
            {info}
          </div>
        )}
        <form onSubmit={otpSent ? handleVerify : handleRequestOtp}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">Voter ID</label>
            <input
              type="text"
              value={voterId}
              onChange={(e) => setVoterId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
              placeholder="Enter your Voter ID"
              required
            />
          </div>
          {otpSent && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">OTP</label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Enter the 6-digit OTP"
                required
              />
            </div>
          )}
          <button
            type="submit"
            className="w-full bg-orange-500 text-white py-2 px-4 rounded-md hover:bg-orange-600 transition-colors"
          >
            {otpSent ? 'Verify OTP & Login' : 'Send OTP'}
          </button>
        </form>
      </div>
    </div>
  );
}


