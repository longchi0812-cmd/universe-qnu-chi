import api from './api';

export async function fetchMarketOverview({ type = 'ALL', search = '' } = {}) {
  const params = {};
  if (type && type !== 'ALL') params.type = type;
  if (search && search.trim()) params.search = search.trim();
  const response = await api.get('/market/documents', { params });
  return response.data;
}

export async function createMarketDocument({
  type,
  title,
  courseCode,
  description,
  priceUc,
  pdfFile,
}) {
  const formData = new FormData();
  formData.append('type', type);
  formData.append('title', title);
  formData.append('courseCode', courseCode);
  formData.append('description', description || '');
  formData.append('priceUc', String(priceUc));
  if (pdfFile) {
    formData.append('pdfFile', pdfFile);
  }
  const response = await api.post('/market/documents', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export async function purchaseMarketDocument(documentId) {
  const response = await api.post(`/market/documents/${documentId}/purchase`);
  return response.data;
}

export async function confirmMarketHandover(orderId) {
  const response = await api.post(`/market/orders/${orderId}/confirm`);
  return response.data;
}
