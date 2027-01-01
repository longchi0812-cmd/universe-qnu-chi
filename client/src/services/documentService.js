import api from './api';

export async function fetchSharedDocuments({ search, category } = {}) {
  const params = {};
  if (search && search.trim()) params.search = search.trim();
  if (category && category !== 'ALL') params.category = category;
  const response = await api.get('/documents', { params });
  return response.data;
}

export async function createSharedDocument(payload) {
  const response = await api.post('/documents', payload);
  return response.data;
}

export async function deleteSharedDocument(id) {
  const response = await api.delete(`/documents/${id}`);
  return response.data;
}
