import api from './api';

export async function getQuizOverview(params = {}) {
  const response = await api.get('/quiz/overview', { params });
  return response.data;
}

export async function createQuizDeck(payload) {
  const response = await api.post('/quiz/decks', payload);
  return response.data;
}

export async function buyQuizDeck(deckId) {
  const response = await api.post(`/quiz/decks/${deckId}/buy`);
  return response.data;
}

export async function getQuizForTaking(deckId) {
  const response = await api.get(`/quiz/decks/${deckId}/take`);
  return response.data;
}

export async function submitQuizAttempt(deckId, payload) {
  const response = await api.post(`/quiz/decks/${deckId}/submit`, payload);
  return response.data;
}

export async function getQuizAttemptDetail(attemptId) {
  const response = await api.get(`/quiz/attempts/${attemptId}`);
  return response.data;
}
