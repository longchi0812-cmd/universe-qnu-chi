import api from './api';

export async function getAcademicDashboard() {
  const response = await api.get('/academic/dashboard');
  return response.data;
}

export async function seedQnuAcademicData() {
  const response = await api.post('/academic/seed-qnu');
  return response.data;
}
