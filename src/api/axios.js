import axios from 'axios';
import { getLocalDateKey } from '../utils/dateUtils';

const defaultApiUrl = import.meta.env.PROD
  ? 'https://task-management-2rbz.onrender.com'
  : '';
const configuredApiUrl = (import.meta.env.VITE_API_URL || defaultApiUrl)
  .trim()
  .replace(/\/+$/, '');
const apiBaseUrl = configuredApiUrl
  ? /\/api$/i.test(configuredApiUrl)
    ? configuredApiUrl
    : `${configuredApiUrl}/api`
  : '/api';

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('taskflow_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['x-client-date'] = getLocalDateKey();
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register' && currentPath !== '/') {
        localStorage.removeItem('taskflow_token');
        window.dispatchEvent(new Event('taskflow:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
