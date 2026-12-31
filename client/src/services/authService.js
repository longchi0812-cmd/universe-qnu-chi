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

export async function requestPasswordOtp(email) {
  const response = await api.post('/auth/forgot-password', { email });
  return response.data;
}

export async function verifyResetOtp({ email, otp }) {
  const response = await api.post('/auth/verify-otp', { email, otp });
  return response.data;
}

export async function resetPasswordWithOtp({ email, otp, newPassword }) {
  const response = await api.post('/auth/reset-password', {
    email,
    otp,
    newPassword,
  });
  return response.data;
}
