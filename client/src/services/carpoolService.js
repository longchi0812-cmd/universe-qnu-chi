import api from './api';

export async function fetchCarpoolOverview(filter = 'ALL') {
  const response = await api.get('/carpool/requests', { params: { filter } });
  return response.data;
}

export async function createCarpoolRequest(payload) {
  const response = await api.post('/carpool/requests', payload);
  return response.data;
}

export async function submitCarpoolOffer(requestId, payload) {
  const response = await api.post(`/carpool/requests/${requestId}/offers`, payload);
  return response.data;
}

export async function acceptCarpoolOffer(offerId) {
  const response = await api.post(`/carpool/offers/${offerId}/accept`);
  return response.data;
}

export async function completeCarpoolTrip(requestId) {
  const response = await api.post(`/carpool/requests/${requestId}/complete`);
  return response.data;
}
