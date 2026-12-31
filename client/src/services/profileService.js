import api, { API_BASE_URL } from './api';

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const serverOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${serverOrigin}${url.startsWith('/') ? '' : '/'}${url}`;
}

export async function getMyProfile() {
  const response = await api.get('/profile/me');
  return response.data;
}

export async function updateMyProfile(payload) {
  const response = await api.put('/profile/me', payload);
  return response.data;
}

export async function uploadProfileMedia(type, blob) {
  const formData = new FormData();
  formData.append('type', type);
  formData.append('file', blob, `${type}.jpg`);

  const response = await api.post('/profile/me/media', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}
