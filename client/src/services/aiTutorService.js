import api from './api';

export async function getAiHistory() {
  const response = await api.get('/ai/history');
  return response.data;
}

export async function clearAiHistory() {
  const response = await api.delete('/ai/history');
  return response.data;
}

export async function sendAiChat({ prompt, imageFile }) {
  const formData = new FormData();
  if (prompt) {
    formData.append('prompt', prompt);
  }
  if (imageFile) {
    formData.append('image', imageFile);
  }

  const response = await api.post('/ai/chat', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}
