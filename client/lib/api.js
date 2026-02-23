import axios from 'axios';
import Cookies from 'js-cookie';

function resolveApiBaseUrl() {
  // Check for environment variable first
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }

  // In development mode, always use localhost:5000
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:5000/api';
  }

  // In production or when window is available, check the origin
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    const port = window.location.port;
    
    // If running on localhost (development), use port 5000
    if (hostname === 'localhost' || hostname === '127.0.0.1' || port === '3000') {
      return 'http://localhost:5000/api';
    }
    
    // In production, use same origin
    return `${window.location.origin.replace(/\/$/, '')}/api`;
  }

  // Default fallback - use localhost:5000
  return 'http://localhost:5000/api';
}

const apiBaseUrl = resolveApiBaseUrl();

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  // Try staff token first, then customer token
  const staffToken = Cookies.get('token');
  const customerToken = Cookies.get('customerToken');
  const token = staffToken || customerToken;
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle response errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      Cookies.remove('token');
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (username, password) =>
    api.post('/auth/login', { username, password }),
};

// Customer Auth API
export const customerAuthAPI = {
  register: (data) => api.post('/customer-auth/register', data),
  login: (phoneNumber, password) =>
    api.post('/customer-auth/login', { phoneNumber, password }),
  getCurrentCustomer: () => api.get('/customer-auth/me'),
};

// Patient API
export const patientAPI = {
  register: (data) => {
    const formData = new FormData();
    formData.append('firstName', data.firstName);
    formData.append('lastName', data.lastName);
    formData.append('phoneNumber', data.phoneNumber);
    formData.append('nationalId', data.nationalId);
    
    if (data.documents && data.documents.length > 0) {
      data.documents.forEach((file, index) => {
        formData.append('documents', file);
        if (data.documentTypes && data.documentTypes[index]) {
          formData.append('documentTypes', data.documentTypes[index]);
        }
      });
    }
    
    return api.post('/patients/register', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  getAll: (page = 1, limit = 10, search = '') =>
    api.get(`/patients?page=${page}&limit=${limit}&search=${search}`),
  getById: (id) => api.get(`/patients/${id}`),
  update: (id, data) => api.put(`/patients/${id}`, data),
  delete: (id) => api.delete(`/patients/${id}`),
};

// Document API
export const documentAPI = {
  get: (id) => api.get(`/documents/${id}`, { responseType: 'blob' }),
  upload: (patientId, files, documentType) => {
    const formData = new FormData();
    formData.append('patientId', patientId);
    formData.append('documentType', documentType);
    files.forEach((file) => {
      formData.append('documents', file);
    });
    return api.post('/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  delete: (id) => api.delete(`/documents/${id}`),
};

export default api;

