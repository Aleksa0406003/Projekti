import axios from 'axios';

// Promijeni ovo u IP adresu tvog računara (ne localhost) kad testiraš na fizičkom uredjaju
// Npr. "http://192.168.1.100:5000"
export const API_BASE_URL = 'http://192.168.100.43:5000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Automatski dodaj JWT token na sve zahtjeve
api.interceptors.request.use((config) => {
  if (config.headers['Authorization']) return config;
  return config;
});

export interface LoginResponse {
  token: string;
  deviceLabel: string;
}

export interface Measurement {
  id: number;
  value: number;
  unit: string;
  topic: string;
  timestamp: string;
}

export const authApi = {
  login: async (username: string, password: string): Promise<LoginResponse> => {
    const res = await api.post('/api/auth/login', { username, password });
    return res.data;
  },
};

export const measurementsApi = {
  getHistory: async (token: string, limit = 50): Promise<Measurement[]> => {
    const res = await api.get('/api/measurements', {
      headers: { Authorization: `Bearer ${token}` },
      params: { limit },
    });
    return res.data;
  },

  getLatest: async (token: string): Promise<Measurement[]> => {
    const res = await api.get('/api/measurements/latest', {
      headers: { Authorization: `Bearer ${token}` },
      params: { count: 1 },
    });
    return res.data;
  },
};
