import api from './api';

export async function getMyCheckIns() {
  const response = await api.get('/reputation/checkins/me');
  return response.data;
}

export async function checkInCampus(payload) {
  const response = await api.post('/reputation/checkin', payload);
  return response.data;
}

export async function listMembers(query = '') {
  const response = await api.get('/reputation/members', {
    params: query ? { q: query } : undefined,
  });
  return response.data;
}

export async function getMemberReviews(memberId) {
  const response = await api.get(`/reputation/members/${memberId}/reviews`);
  return response.data;
}

export async function submitReputationReview(payload) {
  const response = await api.post('/reputation/reviews', payload);
  return response.data;
}
