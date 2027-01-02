import api from './api';

export async function getAiSessions() {
  const response = await api.get('/ai/sessions');
  return response.data;
}

export async function getAiSessionMessages(sessionId) {
  const response = await api.get(`/ai/sessions/${sessionId}`);
  return response.data;
}

export async function deleteAiSession(sessionId) {
  const response = await api.delete(`/ai/sessions/${sessionId}`);
  return response.data;
}

export async function sendAiChat({ sessionId, prompt, imageFile }) {
  const formData = new FormData();
  if (sessionId) {
    formData.append('sessionId', String(sessionId));
  }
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
