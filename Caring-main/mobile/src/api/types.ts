/** Tipos das respostas do backend (ver backend/CuidarDeQuemCuida.Api/Contracts/Dtos.cs). */

export type TokenResponse = {
  tokenType: string;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
};

export type Me = {
  id: number;
  name: string;
  email: string;
  chatConsent: boolean;
};

export type RecordDto = {
  id: number;
  mood: number;
  stress: number;
  createdAt: string;
};

export type TodayRecord = {
  date: string;
  record: RecordDto | null;
};

export type Period = 'week' | 'month';

export type DashboardDay = {
  date: string; // AAAA-MM-DD
  mood: number | null;
  stress: number | null;
  count: number;
};

export type Dashboard = {
  period: Period;
  from: string;
  to: string;
  days: DashboardDay[];
  moodAverage: number | null;
  stressAverage: number | null;
  recordCount: number;
  hardestDay: { date: string; mood: number; stress: number } | null;
};

export type Suggestion = {
  id: string;
  title: string;
  description: string;
};

export type ChatMessage = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  suggestion: Suggestion | null;
  crisis: boolean;
  viaVoice: boolean;
  createdAt: string;
};

export type SendMessageResponse = {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
};

export type Health = {
  status: string;
  assistantConfigured: boolean;
  assistantProvider: string;
};
