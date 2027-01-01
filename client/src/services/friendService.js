import api from './api';

export async function searchStudents(q = '') {
  const params = q.trim() ? { q: q.trim() } : {};
  const response = await api.get('/friends/search', { params });
  return response.data;
}

export async function fetchFriendsOverview() {
  const response = await api.get('/friends');
  return response.data;
}

export async function sendFriendRequest(targetUserId) {
  const response = await api.post('/friends/request', { targetUserId });
  return response.data;
}

export async function respondFriendRequest(requestId, action) {
  const response = await api.post(`/friends/requests/${requestId}/respond`, {
    action,
  });
  return response.data;
}

export async function removeFriendOrCancel(friendUserId) {
  const response = await api.delete(`/friends/${friendUserId}`);
  return response.data;
}
