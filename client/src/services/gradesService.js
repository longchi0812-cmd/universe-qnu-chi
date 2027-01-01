import api from './api';

export async function fetchGradesReport(semester) {
  const params = semester && semester !== 'ALL' ? { semester } : {};
  const response = await api.get('/grades', { params });
  return response.data;
}

export async function seedSampleGrades() {
  const response = await api.post('/grades/seed-sample');
  return response.data;
}
