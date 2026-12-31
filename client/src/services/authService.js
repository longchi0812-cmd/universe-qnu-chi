import api from './api';

export async function registerStudent(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data;
}
