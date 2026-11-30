import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * The rotating refresh token lives only in the OS keychain/keystore (TRD §5.3).
 * It is never written to AsyncStorage, MMKV, Zustand persistence, or logs.
 */
export const REFRESH_TOKEN_KEY = 'extroly.refreshToken';

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

// Expo SecureStore has no web implementation. Keep web sessions in memory for the lifetime of
// the page; native platforms continue to persist refresh tokens in the OS keychain/keystore.
let webRefreshToken: string | null = null;

/** Read the stored refresh token; keychain read failures are treated as "no session". */
export async function readRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') return webRefreshToken;
  try {
    const value = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, SECURE_STORE_OPTIONS);
    return value && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

/** Persist a rotated refresh token. Throws if the keychain write fails. */
export async function writeRefreshToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    webRefreshToken = token;
    return;
  }
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, SECURE_STORE_OPTIONS);
}

export async function deleteRefreshToken(): Promise<void> {
  if (Platform.OS === 'web') {
    webRefreshToken = null;
    return;
  }
  try {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, SECURE_STORE_OPTIONS);
  } catch {
    // Nothing stored or keychain unavailable; either way no token remains readable.
  }
}
