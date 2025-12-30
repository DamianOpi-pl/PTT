/**
 * API Service Layer
 * Handles all backend communication
 */
import axios from 'axios';

// Use relative URL to work with nginx proxy in production
// In development, Vite proxy handles it (vite.config.js)
// In production, nginx proxy handles it (nginx.conf)
const API_BASE_URL = '/api';

// Create axios instance with default config
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If error is 401 and we haven't tried to refresh yet
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${API_BASE_URL}/token/refresh/`, {
            refresh: refreshToken,
          });

          const { access } = response.data;
          localStorage.setItem('accessToken', access);

          // Retry original request with new token
          originalRequest.headers.Authorization = `Bearer ${access}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, clear tokens and redirect to login
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: async (username, password) => {
    const response = await api.post('/token/', { username, password });
    return response.data;
  },

  register: async (userData) => {
    const response = await api.post('/users/register/', userData);
    return response.data;
  },

  getProfile: async () => {
    const response = await api.get('/users/profile/');
    return response.data;
  },

  updateProfile: async (userData) => {
    const response = await api.patch('/users/profile/', userData);
    return response.data;
  },
};

// Transform API
export const transformAPI = {
  getOperations: async () => {
    const response = await api.get('/transform/operations/');
    return response.data;
  },

  transform: async (text, operation, parameters = {}) => {
    const response = await api.post('/transform/transform/', {
      text,
      operation,
      parameters,
    });
    return response.data;
  },
};

// History API
export const historyAPI = {
  getAll: async () => {
    const response = await api.get('/history/');
    return response.data;
  },

  getOne: async (id) => {
    const response = await api.get(`/history/${id}/`);
    return response.data;
  },

  create: async (transformationData) => {
    const response = await api.post('/history/', transformationData);
    return response.data;
  },

  delete: async (id) => {
    await api.delete(`/history/${id}/`);
  },

  rerun: async (id) => {
    const response = await api.post(`/history/${id}/rerun/`);
    return response.data;
  },
};

export default api;
