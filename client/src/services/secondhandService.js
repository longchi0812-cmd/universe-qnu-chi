import api from './api';

export async function fetchSecondhandOverview({ type = 'ALL', search = '' } = {}) {
  const params = {};
  if (type && type !== 'ALL') params.type = type;
  if (search && search.trim()) params.search = search.trim();
  const response = await api.get('/secondhand/items', { params });
  return response.data;
}

export async function createSecondhandItem({
  type,
  title,
  category,
  condition,
  description,
  priceUc,
  desiredItem,
  imageFile,
}) {
  const formData = new FormData();
  formData.append('type', type);
  formData.append('title', title);
  formData.append('category', category);
  formData.append('condition', condition);
  formData.append('description', description || '');
  formData.append('priceUc', String(priceUc || 0));
  formData.append('desiredItem', desiredItem || '');
  if (imageFile) {
    formData.append('image', imageFile);
  }
  const response = await api.post('/secondhand/items', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export async function buySecondhandItem(itemId) {
  const response = await api.post(`/secondhand/items/${itemId}/buy`);
  return response.data;
}

export async function createTradeProposal(itemId, payload) {
  const response = await api.post(`/secondhand/items/${itemId}/proposals`, payload);
  return response.data;
}

export async function respondTradeProposal(proposalId, action) {
  const response = await api.post(`/secondhand/proposals/${proposalId}/respond`, {
    action,
  });
  return response.data;
}
