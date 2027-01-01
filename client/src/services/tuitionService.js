import api from './api';

export async function fetchTuitionOverview() {
  const response = await api.get('/tuition');
  return response.data;
}

export async function payTuitionWithUc({ invoiceId, ucAmount }) {
  const response = await api.post('/tuition/pay', { invoiceId, ucAmount });
  return response.data;
}
