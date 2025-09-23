// Utility functions for the election system

export const createPageUrl = (pageName) => {
  const routes = {
    'Home': '/',
    'Vote': '/vote',
    'Results': '/results',
    'Voters': '/voters',
    'Admin': '/admin'
  };
  return routes[pageName] || '/';
};

export const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const validateVoterId = (voterId) => {
  // Basic validation for voter ID format
  return /^[A-Z]{3}[0-9]{7}$/.test(voterId);
};

export const validateEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

export const validatePhone = (phone) => {
  return /^[6-9]\d{9}$/.test(phone);
};

