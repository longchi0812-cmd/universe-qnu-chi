import api from './api';

export async function fetchCurriculumProgress(major) {
  const params = major ? { major } : {};
  const response = await api.get('/curriculum', { params });
  return response.data;
}
