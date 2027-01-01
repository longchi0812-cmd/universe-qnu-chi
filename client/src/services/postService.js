import api, { API_BASE_URL } from './api';

export function resolveMediaUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const serverOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${serverOrigin}${path}`;
}

export async function fetchFeedPosts() {
  const response = await api.get('/posts');
  return response.data;
}

export async function createPost({ content, imageFile }) {
  const formData = new FormData();
  formData.append('content', content || '');
  if (imageFile) {
    formData.append('image', imageFile);
  }
  const response = await api.post('/posts', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export async function reactToPost(postId, type) {
  const response = await api.post(`/posts/${postId}/react`, { type });
  return response.data;
}

export async function addPostComment(postId, { content, parentId = null }) {
  const response = await api.post(`/posts/${postId}/comments`, {
    content,
    parentId,
  });
  return response.data;
}

export async function toggleCommentLike(commentId) {
  const response = await api.post(`/posts/comments/${commentId}/like`);
  return response.data;
}

export async function hidePost(postId) {
  const response = await api.post(`/posts/${postId}/hide`);
  return response.data;
}

export async function reportPost(postId, reason) {
  const response = await api.post(`/posts/${postId}/report`, { reason });
  return response.data;
}

export async function deletePost(postId) {
  const response = await api.delete(`/posts/${postId}`);
  return response.data;
}
