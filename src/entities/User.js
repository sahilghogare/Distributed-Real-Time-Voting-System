// User entity for authentication and user management
import axios from 'axios';

class User {
  constructor(data) {
    this.id = data.id;
    this.full_name = data.full_name;
    this.email = data.email;
    this.role = data.role || 'voter';
    this.voter_id = data.voter_id;
    this.constituency = data.constituency;
    this.dob = data.dob;
    this.age = data.age;
    this.mobile = data.mobile;
    this.gender = data.gender || null;
  }

  static async me() {
    try {
      // In a real application, this would make an API call
      // For demo purposes, we'll simulate with localStorage
      const userData = localStorage.getItem('currentUser');
      if (userData) {
        return new User(JSON.parse(userData));
      }
      throw new Error('No user logged in');
    } catch (error) {
      throw error;
    }
  }

  static async requestOtp(voter_id) {
    try {
      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
      const { data } = await axios.post(`${baseUrl}/otp/request`, { voter_id });
      return { mobile: data.mobile, email: data.email };
    } catch (error) {
      throw error;
    }
  }

  static async login(credentials) {
    try {
      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4001';
      const { voter_id, otp } = credentials;
      const { data } = await axios.post(`${baseUrl}/otp/verify`, { voter_id, otp });
      let authUser = new User(data.user);
      try {
        // Immediately refresh from server canonical record to sync DOB formatting
        const r = await fetch(`${baseUrl}/voters/${encodeURIComponent(authUser.voter_id)}`, { cache: 'no-store' });
        const fres = await r.json().catch(()=>({}));
        if (r.ok && fres?.ok && fres?.voter) {
          authUser = new User({ ...authUser, ...fres.voter });
        }
      } catch (_) {}
      localStorage.setItem('currentUser', JSON.stringify(authUser));
      try { window.dispatchEvent(new Event('user:login')); } catch (_) {}
      return authUser;
    } catch (error) {
      throw error;
    }
  }

  static async logout() {
    localStorage.removeItem('currentUser');
    try { window.dispatchEvent(new Event('user:logout')); } catch (_) {}
  }

  static async register(userData) {
    try {
      // Simulate registration - in real app, this would be an API call
      const newUser = {
        id: Date.now(),
        ...userData,
        role: 'voter'
      };
      
      // In real app, save to backend
      return new User(newUser);
    } catch (error) {
      throw error;
    }
  }
}

export { User };

