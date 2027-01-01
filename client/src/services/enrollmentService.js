import api from './api';

export async function fetchOpenClasses(search = '') {
  const params = search.trim() ? { search: search.trim() } : {};
  const response = await api.get('/enrollment/classes', { params });
  return response.data;
}

export async function registerCourseClass(classId) {
  const response = await api.post('/enrollment/register', { classId });
  return response.data;
}

export async function dropCourseClass(classId) {
  const response = await api.delete(`/enrollment/${classId}`);
  return response.data;
}
