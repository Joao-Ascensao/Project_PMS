import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Endereço do backend C#.
 * 1. Se existir EXPO_PUBLIC_API_URL no ficheiro .env, usa esse.
 * 2. Senão, assume que o backend corre no mesmo PC que o "npx expo start", na porta 5080.
 *    No telemóvel isso é o IP do PC na rede Wi-Fi (o mesmo que o Expo Go usa).
 */
function guessApiUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `http://${window.location.hostname}:5080`;
  }
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:5080` : 'http://localhost:5080';
}

const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_URL = (fromEnv ? fromEnv : guessApiUrl()).replace(/\/+$/, '');
