import api from './api';

export async function fetchErrandsOverview(filter = 'ALL') {
  const response = await api.get('/errands', { params: { filter } });
  return response.data;
}

export async function createErrandOrder(payload) {
  const response = await api.post('/errands', payload);
  return response.data;
}

export async function acceptErrandOrder(orderId) {
  const response = await api.post(`/errands/${orderId}/accept`);
  return response.data;
}

export async function requestCancelErrand(orderId, reason) {
  const response = await api.post(`/errands/${orderId}/request-cancel`, { reason });
  return response.data;
}

export async function resolveCancelErrand(orderId, approve) {
  const response = await api.post(`/errands/${orderId}/resolve-cancel`, { approve });
  return response.data;
}

export async function completeErrandOrder(orderId) {
  const response = await api.post(`/errands/${orderId}/complete`);
  return response.data;
}
