import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Tokens de sessão. No telemóvel ficam no armazenamento seguro do sistema (Keychain / Keystore). */
export type Session = {
  accessToken: string;
  refreshToken: string;
  /** Instante (ms) em que o token de acesso expira. */
  expiresAt: number;
};

const KEY = 'cuidar.session';

export async function loadSession(): Promise<Session | null> {
  try {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    return parsed.accessToken && parsed.refreshToken ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveSession(session: Session): Promise<void> {
  const raw = JSON.stringify(session);
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, raw);
    else await SecureStore.setItemAsync(KEY, raw);
  } catch {
    // Sem armazenamento disponível: a sessão dura até fechar a app.
  }
}

export async function clearSession(): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(KEY);
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    // Nada a fazer.
  }
}
