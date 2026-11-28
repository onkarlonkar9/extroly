import * as SecureStore from 'expo-secure-store';

/**
 * The rotating refresh token lives only in the OS keychain/keystore (TRD §5.3).
 * It is never written to AsyncStorage, MMKV, Zustand persistence, or logs.
 */
export const REFRESH_TOKEN_KEY = 'extroly.refreshToken';

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/** Read the stored refresh token; keychain read failures are treated as "no session". */
export async function readRefreshToken(): Promise<string | null> {
  try {
    const value = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, SECURE_STORE_OPTIONS);
    return value && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

/** Persist a rotated refresh token. Throws if the keychain write fails. */
export async function writeRefreshToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, SECURE_STORE_OPTIONS);
}

export async function deleteRefreshToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, SECURE_STORE_OPTIONS);
  } catch {
    // Nothing stored or keychain unavailable; either way no token remains readable.
  }
}
