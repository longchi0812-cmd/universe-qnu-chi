import { io } from 'socket.io-client';
import api, { API_BASE_URL } from './api';

export function createChatSocket(token) {
  const serverOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
  return io(serverOrigin, {
    auth: { token },
    transports: ['websocket', 'polling'],
  });
}

export async function fetchConversations() {
  const response = await api.get('/chat/conversations');
  return response.data;
}

export async function fetchMessagesWithPartner(partnerId) {
  const response = await api.get(`/chat/messages/${partnerId}`);
  return response.data;
}

export async function sendDirectMessage({ receiverId, content, imageFile, marketContext }) {
  const formData = new FormData();
  formData.append('receiverId', String(receiverId));
  formData.append('content', content || '');
  if (imageFile) {
    formData.append('image', imageFile);
  }
  if (marketContext) {
    formData.append('marketContext', JSON.stringify(marketContext));
  }
  const response = await api.post('/chat/messages', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export async function reactToMessage(messageId, type) {
  const response = await api.post(`/chat/messages/${messageId}/react`, { type });
  return response.data;
}

export async function markConversationRead(partnerId) {
  const response = await api.post(`/chat/messages/${partnerId}/read`);
  return response.data;
}

export async function fetchNotifications() {
  const response = await api.get('/chat/notifications');
  return response.data;
}

export async function markAllNotificationsRead() {
  const response = await api.post('/chat/notifications/read-all');
  return response.data;
}
