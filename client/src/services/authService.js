import api, { API_BASE_URL } from './api';

export const TOKEN_STORAGE_KEY = 'universe_token';

export async function registerStudent(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data;
}

export async function loginStudent(payload) {
  const response = await api.post('/auth/login', payload);
  return response.data;
}

export async function getCurrentUser() {
  const response = await api.get('/auth/me');
  return response.data;
}

export function getGoogleLoginUrl() {
  return `${API_BASE_URL}/auth/google`;
}
