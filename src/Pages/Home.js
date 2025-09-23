import React from 'react';
import { Link } from 'react-router-dom';
import { LogIn, Shield } from 'lucide-react';

export default function Home() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Welcome to Bharat Election System
        </h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          A secure and transparent digital voting platform for Indian elections. 
          Cast your vote, view results, and participate in the democratic process.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 mb-12">
        <Link
          to="/login"
          className="bg-white rounded-lg shadow-md p-8 hover:shadow-lg transition-shadow border-l-4 border-orange-500 flex items-center"
        >
          <LogIn className="w-8 h-8 text-orange-500 mr-4" />
          <div>
            <h3 className="text-xl font-semibold text-gray-900 mb-1">Voter Login</h3>
            <p className="text-gray-600">Login with Voter ID and OTP to vote</p>
          </div>
        </Link>
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-yellow-800">
        Use Voter Login here. Admins should login directly via URL `/admin-login`.
      </div>
    </div>
  );
}

