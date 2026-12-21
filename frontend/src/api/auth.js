import { apiRequest } from './client';

export function signupApi(payload) {
  return apiRequest('/api/auth/signup', { method: 'POST', body: payload });
}

export function loginApi(payload) {
  return apiRequest('/api/auth/login', { method: 'POST', body: payload });
}

export function meApi(token) {
  return apiRequest('/api/auth/me', { token });
}