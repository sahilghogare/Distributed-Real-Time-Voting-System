import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './Layout';
import Home from './Pages/Home';
import Vote from './Pages/Vote';
import Results from './Pages/Results';
import Voters from './Pages/Voters';
import Admin from './Pages/Admin';
import Login from './Pages/Login';
import AdminLogin from './Pages/AdminLogin';

function AdminRoute({ element }) {
  const userData = localStorage.getItem('currentUser');
  const user = userData ? JSON.parse(userData) : null;
  if (user && user.role === 'admin') {
    return element;
  }
  window.location.href = '/admin-login';
  return null;
}

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin-login" element={<AdminLogin />} />
        <Route path="/vote" element={<Vote />} />
        <Route path="/results" element={<Results />} />
        <Route path="/voters" element={<Voters />} />
        <Route path="/admin" element={<AdminRoute element={<Admin />} />} />
      </Routes>
    </Layout>
  );
}

export default App;

