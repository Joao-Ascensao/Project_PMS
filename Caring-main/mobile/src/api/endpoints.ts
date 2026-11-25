import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { ApiError, api } from './client';
import type { ChatMessage, Dashboard, Health, Me, Period, RecordDto, SendMessageResponse, TodayRecord, TokenResponse } from './types';

export const authApi = {
  login: (email: string, password: string) =>
    api<TokenResponse>('/api/auth/login', { method: 'POST', body: { email, password }, auth: false }),

  register: (data: { name: string; email: string; password: string; confirmPassword: string }) =>
    api<TokenResponse>('/api/auth/register', { method: 'POST', body: data, auth: false }),

  me: () => api<Me>('/api/auth/me'),
};

export const recordsApi = {
  today: () => api<TodayRecord>('/api/records/today'),
  create: (mood: number, stress: number) => api<RecordDto>('/api/records', { method: 'POST', body: { mood, stress } }),
  update: (id: number, mood: number, stress: number) =>
    api<RecordDto>(`/api/records/${id}`, { method: 'PUT', body: { mood, stress } }),
};

export const dashboardApi = {
  get: (period: Period) => api<Dashboard>(`/api/dashboard?period=${period}`),
};

const audioExtensions: Record<string, string> = {
  'audio/webm': 'webm',
  'video/webm': 'webm',
  'audio/mp4': 'mp4',
  'video/mp4': 'mp4',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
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
      if (blob.size === 0) throw new ApiError(0, 'A gravação ficou vazia. Tenta outra vez.');
      const mimeType = blob.type.split(';')[0].trim().toLowerCase();
      const extension = audioExtensions[mimeType];
      if (!extension) throw new ApiError(0, 'O formato de gravação deste navegador não é suportado. Experimenta outro navegador.');
      form.append('audio', blob, `mensagem.${extension}`);
    } else {
      const file = new File(uri);
      if (!file.exists || file.size === 0) throw new ApiError(0, 'A gravação ficou vazia. Tenta outra vez.');
      form.append('audio', file);
    }
    return api<{ text: string }>('/api/chat/transcribe', { method: 'POST', form });
  },
};
