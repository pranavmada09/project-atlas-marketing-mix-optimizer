import axios from 'axios';
import { API_BASE_URL, API_TIMEOUT_MS } from '@/config/api';

/**
 * Centralised Axios instance for all FastAPI backend calls.
 *
 * Configuration is driven by config/api.ts.
 * Set VITE_API_BASE_URL in your .env file to point at your FastAPI server.
 *
 * Example:
 *   VITE_API_BASE_URL=http://127.0.0.1:8000
 */
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: API_TIMEOUT_MS,
});

// ─── Request interceptor ──────────────────────────────────────────────────────
// Attach auth headers or trace IDs here when needed.

apiClient.interceptors.request.use(
  (config) => config,
  (error) => Promise.reject(error),
);

// ─── Response interceptor ─────────────────────────────────────────────────────
// Normalise all error shapes to a single Error with a human-readable message.

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.detail ??
      error.response?.data?.message ??
      error.message ??
      'An unexpected error occurred';

    return Promise.reject(new Error(message));
  },
);

export default apiClient;
