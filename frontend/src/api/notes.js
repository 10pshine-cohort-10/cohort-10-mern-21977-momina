import { apiRequest } from './client';

export function getNotesApi(token) {
  return apiRequest('/api/notes', { token });
}

export function createNoteApi(token, payload) {
  return apiRequest('/api/notes', { method: 'POST', token, body: payload });
}

export function updateNoteApi(token, id, payload) {
  return apiRequest(`/api/notes/${id}`, { method: 'PATCH', token, body: payload });
}

export function deleteNoteApi(token, id) {
  return apiRequest(`/api/notes/${id}`, { method: 'DELETE', token });
}