import { fetch as expoFetch } from 'expo/fetch';
import { API_URL } from '../config';
import { clearSession, saveSession, type Session } from '../auth/sessionStorage';
import type { TokenResponse } from './types';

/** Erro devolvido pelo backend (ProblemDetails) ou falha de rede (status 0). */
export class ApiError extends Error {
  status: number;
  code?: string;
  /** Erros por campo, ex.: { email: 'Escreve um email válido.' } */
  fieldErrors: Record<string, string>;
  /** O backend detetou sinais de crise na mensagem: mostrar os contactos de ajuda. */
  crisis: boolean;

  constructor(status: number, message: string, extra?: { code?: string; fieldErrors?: Record<string, string>; crisis?: boolean }) {
    super(message);
    this.status = status;
    this.code = extra?.code;
    this.fieldErrors = extra?.fieldErrors ?? {};
    this.crisis = extra?.crisis ?? false;
  }
}

let session: Session | null = null;
let refreshing: Promise<boolean> | null = null;
let onSessionExpired: () => void = () => {};

export function setOnSessionExpired(handler: () => void) {
  onSessionExpired = handler;
}

export function hasSession() {
  return session !== null;
}

export async function setSession(next: Session | null) {
  session = next;
  if (next) await saveSession(next);
  else await clearSession();
}

export function sessionFromTokens(tokens: TokenResponse): Session {
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: Date.now() + tokens.expiresIn * 1000,
  };
}

/** Renova o token de acesso. Pedidos em simultâneo partilham a mesma renovação. */
async function refreshSession(): Promise<boolean> {
  if (!session) return false;
  refreshing ??= (async () => {
    try {
      const response = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: session?.refreshToken }),
      });
      if (!response.ok) return false;
      await setSession(sessionFromTokens((await response.json()) as TokenResponse));
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  form?: FormData;
  auth?: boolean;
};

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, form, auth = true } = options;

  if (auth && session && session.expiresAt - 60_000 < Date.now()) {
    await refreshSession();
  }

  const send = () => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth && session) headers.Authorization = `Bearer ${session.accessToken}`;
    const sendRequest = form ? expoFetch : fetch;
    return sendRequest(`${API_URL}${path}`, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  };

  let response: Response;
  try {
    response = await send();
    if (response.status === 401 && auth && session && (await refreshSession())) {
      response = await send();
    }
  } catch {
    throw new ApiError(
      0,
      `Sem ligação ao servidor (${API_URL}). Confirma que o backend está a correr e que o telemóvel está na mesma rede Wi-Fi.`,
    );
  }

  if (response.status === 401 && auth) {
    onSessionExpired();
    throw new ApiError(401, 'A tua sessão terminou. Inicia sessão outra vez.');
  }

  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function toApiError(response: Response): Promise<ApiError> {
  let problem: { title?: string; detail?: string; code?: string; crisis?: boolean; errors?: Record<string, string[]> } = {};
  try {
    problem = await response.json();
  } catch {
    // Resposta sem corpo.
  }

  const fieldErrors: Record<string, string> = {};
  for (const [field, messages] of Object.entries(problem.errors ?? {})) {
    const key = field.charAt(0).toLowerCase() + field.slice(1);
    if (messages?.length) fieldErrors[key] = messages[0];
  }

  const message =
    problem.title && !problem.title.startsWith('One or more')
      ? problem.title
      : `Algo correu mal (erro ${response.status}). Tenta outra vez.`;

  return new ApiError(response.status, message, { code: problem.code, fieldErrors, crisis: problem.crisis });
}
