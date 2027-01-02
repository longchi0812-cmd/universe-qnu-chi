import api from './api';

export async function getAdminOverview(query = '') {
  const response = await api.get('/admin/overview', {
    params: query ? { q: query } : undefined,
  });
  return response.data;
}

export async function createUserByAdmin(payload) {
  const response = await api.post('/admin/users', payload);
  return response.data;
}

export async function updateUserRole(userId, role) {
  const response = await api.patch(`/admin/users/${userId}/role`, { role });
  return response.data;
}

export async function deleteUserAccount(userId) {
  const response = await api.delete(`/admin/users/${userId}`);
  return response.data;
}

export async function getAdminSchedule() {
  const response = await api.get('/admin/schedule');
  return response.data;
}

export async function autoScheduleClasses() {
  const response = await api.post('/admin/schedule/auto');
  return response.data;
}
