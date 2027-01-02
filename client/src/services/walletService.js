import api from './api';

export async function getWalletSummary(type = '') {
  const response = await api.get('/wallet', {
    params: type ? { type } : undefined,
  });
  return response.data;
}

export async function depositUc(payload) {
  const response = await api.post('/wallet/deposit', payload);
  return response.data;
}

export async function withdrawUc(payload) {
  const response = await api.post('/wallet/withdraw', payload);
  return response.data;
}

export async function transferUc(payload) {
  const response = await api.post('/wallet/transfer', payload);
  return response.data;
}

export async function getCryptoLedger() {
  const response = await api.get('/wallet/ledger');
  return response.data;
}
