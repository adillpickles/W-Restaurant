import axios from 'axios';

// Create the Axios instance
const api = axios.create({
  baseURL: 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attaches the JWT Token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Optional handling for expired tokens
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Auto-logout on 401 (Unauthorized) or 403 (Forbidden/Blacklisted)
    // EXCEPTION: Do not redirect if the error comes from the Login page itself (prevent loops)
    const isLoginRequest = error.config.url.includes('/login');
    
    if (error.response && (error.response.status === 401 || error.response.status === 403) && !isLoginRequest) {
      // Explicitly clear everything to prevent "Half-Login" state
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;