import { Platform } from 'react-native';
import { api } from './client';
import type { ChatMessage, Dashboard, Health, Me, Period, RecordDto, SendMessageResponse, TokenResponse } from './types';

export const authApi = {
  login: (email: string, password: string) =>
    api<TokenResponse>('/api/auth/login', { method: 'POST', body: { email, password }, auth: false }),

  register: (data: { name: string; email: string; password: string; confirmPassword: string }) =>
    api<TokenResponse>('/api/auth/register', { method: 'POST', body: data, auth: false }),

  me: () => api<Me>('/api/auth/me'),
};

export const recordsApi = {
  create: (mood: number, stress: number) => api<RecordDto>('/api/records', { method: 'POST', body: { mood, stress } }),
};

export const dashboardApi = {
  get: (period: Period) => api<Dashboard>(`/api/dashboard?period=${period}`),
};

export const chatApi = {
  health: () => api<Health>('/api/health', { auth: false }),

  messages: () => api<ChatMessage[]>('/api/chat/messages'),

  send: (text: string, viaVoice: boolean) =>
    api<SendMessageResponse>('/api/chat/messages', { method: 'POST', body: { text, viaVoice } }),

  acceptConsent: () => api<void>('/api/chat/consent', { method: 'POST' }),

  clear: () => api<void>('/api/chat/messages', { method: 'DELETE' }),

  /** Envia a gravação para o backend, que a passa a texto. */
  transcribe: async (uri: string) => {
    const form = new FormData();
    if (Platform.OS === 'web') {
      const blob = await (await fetch(uri)).blob();
      form.append('audio', blob, 'mensagem.webm');
    } else {
      // Em React Native, um ficheiro local envia-se com { uri, name, type }.
      form.append('audio', { uri, name: 'mensagem.m4a', type: 'audio/m4a' } as unknown as Blob);
    }
    return api<{ text: string }>('/api/chat/transcribe', { method: 'POST', form });
  },
};
