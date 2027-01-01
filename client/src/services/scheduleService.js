import api from './api';

export async function fetchScheduleOverview() {
  const response = await api.get('/schedule');
  return response.data;
}

export async function addScheduleItem(payload) {
  const response = await api.post('/schedule', payload);
  return response.data;
}

export async function deleteScheduleItem(id) {
  const response = await api.delete(`/schedule/${id}`);
  return response.data;
}

export async function seedSampleSchedule() {
  const response = await api.post('/schedule/seed');
  return response.data;
}

export async function addExamSchedule(payload) {
  const response = await api.post('/schedule/exams', payload);
  return response.data;
}

export async function deleteExamSchedule(id) {
  const response = await api.delete(`/schedule/exams/${id}`);
  return response.data;
}
