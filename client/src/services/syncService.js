import api from './api';

export async function fetchSyncOverview() {
  const response = await api.get('/sync/overview');
  return response.data;
}

export async function syncQnuPortal(payload) {
  const response = await api.post('/sync/qnu-portal', payload);
  return response.data;
}

export async function syncGoogleClassroom(payload) {
  const response = await api.post('/sync/classroom', payload);
  return response.data;
}

export async function triggerDailyReminders() {
  const response = await api.post('/sync/run-reminders');
  return response.data;
}
