import api from './api';

export async function fetchConductHistory({ academicYear, semester } = {}) {
  const params = {};
  if (academicYear && academicYear !== 'ALL') params.academicYear = academicYear;
  if (semester && semester !== 'ALL') params.semester = semester;
  const response = await api.get('/conduct', { params });
  return response.data;
}

export async function seedSampleConduct() {
  const response = await api.post('/conduct/seed-sample');
  return response.data;
}
