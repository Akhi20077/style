import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

function getWebStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage;
}

export const storage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return getWebStorage()?.getItem(key) ?? null;
    }
    return AsyncStorage.getItem(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      getWebStorage()?.setItem(key, value);
      return;
    }
    await AsyncStorage.setItem(key, value);
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      getWebStorage()?.removeItem(key);
      return;
    }
    await AsyncStorage.removeItem(key);
  },
};
