import { Injectable } from '@angular/core';

/**
 * LocalStoreService
 * Typed wrapper around localStorage and sessionStorage with JSON serialization and error handling.
 */
@Injectable({
  providedIn: 'root',
})
export class LocalStoreService {
  setItem<T>(key: string, value: T, useSession = false): void {
    try {
      const storage = useSession ? window.sessionStorage : window.localStorage;
      storage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.error(`[LocalStoreService] Error saving key "${key}":`, err);
    }
  }

  getItem<T>(key: string, defaultValue: T | null = null, useSession = false): T | null {
    try {
      const storage = useSession ? window.sessionStorage : window.localStorage;
      const raw = storage.getItem(key);
      if (raw === null) return defaultValue;
      return JSON.parse(raw) as T;
    } catch (err) {
      console.error(`[LocalStoreService] Error reading key "${key}":`, err);
      return defaultValue;
    }
  }

  removeItem(key: string, useSession = false): void {
    try {
      const storage = useSession ? window.sessionStorage : window.localStorage;
      storage.removeItem(key);
    } catch (err) {
      console.error(`[LocalStoreService] Error removing key "${key}":`, err);
    }
  }

  clear(useSession = false): void {
    try {
      const storage = useSession ? window.sessionStorage : window.localStorage;
      storage.clear();
    } catch (err) {
      console.error(`[LocalStoreService] Error clearing storage:`, err);
    }
  }
}
