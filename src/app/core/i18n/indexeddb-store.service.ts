import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { LanguageDictionary } from './default-language';

interface LanguageRecord {
  code: string;
  data: LanguageDictionary;
  updatedAt: number;
}

interface LanguageMenuRecord {
  code: string;
  menu: unknown[];
  updatedAt: number;
}

interface MetaRecord {
  key: string;
  value: string;
}

interface TableSettingRecord {
  key: string;
  data: unknown;
  updatedAt: number;
}

const DB_NAME = 'clsrc_db';
const DB_VERSION = 3;
const LANGUAGE_STORE = 'languages';
const MENU_STORE = 'language_menus';
const META_STORE = 'meta';
const TABLE_SETTINGS_STORE = 'table_settings';
const ACTIVE_LANG_KEY = 'activeLanguage';

@Injectable({
  providedIn: 'root',
})
export class IndexedDbStoreService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly isSupported = this.isBrowser && typeof indexedDB !== 'undefined';
  private dbPromise: Promise<IDBDatabase> | null = null;

  /**
   * Saves a full language dictionary into IndexedDB.
   */
  saveLanguage(lang: string, data: LanguageDictionary): Promise<void> {
    if (!this.isSupported) return Promise.resolve();

    return this.withStore(LANGUAGE_STORE, 'readwrite', (store) => {
      const record: LanguageRecord = {
        code: lang,
        data,
        updatedAt: Date.now(),
      };
      store.put(record);
    });
  }

  /**
   * Retrieves a cached language dictionary from IndexedDB.
   */
  getLanguage(lang: string): Promise<LanguageDictionary | null> {
    if (!this.isSupported) return Promise.resolve(null);

    return this.withStore(LANGUAGE_STORE, 'readonly', (store, resolve) => {
      const request = store.get(lang);
      request.onsuccess = () => {
        const result = request.result as LanguageRecord | undefined;
        resolve(result?.data ?? null);
      };
      request.onerror = () => resolve(null);
    });
  }

  /**
   * Deletes a language dictionary from IndexedDB.
   */
  deleteLanguage(lang: string): Promise<void> {
    if (!this.isSupported) return Promise.resolve();

    return this.withStore(LANGUAGE_STORE, 'readwrite', (store) => {
      store.delete(lang);
    });
  }

  /**
   * Saves role-scoped or language-scoped translated menu into IndexedDB.
   */
  saveMenu(key: string, menu: unknown[]): Promise<void> {
    if (!this.isSupported) return Promise.resolve();

    return this.withStore(MENU_STORE, 'readwrite', (store) => {
      const record: LanguageMenuRecord = {
        code: key,
        menu,
        updatedAt: Date.now(),
      };
      store.put(record);
    });
  }

  /**
   * Retrieves role-scoped or language-scoped translated menu from IndexedDB.
   */
  getMenu(key: string): Promise<unknown[] | null> {
    if (!this.isSupported) return Promise.resolve(null);

    return this.withStore(MENU_STORE, 'readonly', (store, resolve) => {
      const request = store.get(key);
      request.onsuccess = () => {
        const result = request.result as LanguageMenuRecord | undefined;
        resolve(Array.isArray(result?.menu) ? result.menu : null);
      };
      request.onerror = () => resolve(null);
    });
  }

  /**
   * Deletes a cached menu entry from IndexedDB.
   */
  deleteMenu(key: string): Promise<void> {
    if (!this.isSupported) return Promise.resolve();

    return this.withStore(MENU_STORE, 'readwrite', (store) => {
      store.delete(key);
    });
  }

  /**
   * Clears only the menu cache store (used on role switch to prevent stale menu leaks).
   */
  async clearMenuStore(): Promise<void> {
    if (!this.isSupported) return;

    const db = await this.getDb();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction([MENU_STORE], 'readwrite');
      tx.objectStore(MENU_STORE).clear();

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear menu store'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB menu store clear was aborted'));
    });
  }

  /**
   * Saves dynamic table column settings (cached per tableKey per Rule 4 & 7).
   */
  saveTableSetting(tableKey: string, data: unknown): Promise<void> {
    if (!this.isSupported) return Promise.resolve();

    return this.withStore(TABLE_SETTINGS_STORE, 'readwrite', (store) => {
      const record: TableSettingRecord = {
        key: tableKey,
        data,
        updatedAt: Date.now(),
      };
      store.put(record);
    });
  }

  /**
   * Retrieves cached table column settings.
   */
  getTableSetting(tableKey: string): Promise<unknown | null> {
    if (!this.isSupported) return Promise.resolve(null);

    return this.withStore(TABLE_SETTINGS_STORE, 'readonly', (store, resolve) => {
      const request = store.get(tableKey);
      request.onsuccess = () => {
        const result = request.result as TableSettingRecord | undefined;
        resolve(result?.data ?? null);
      };
      request.onerror = () => resolve(null);
    });
  }

  /**
   * Deletes table settings for a specific tableKey.
   */
  deleteTableSetting(tableKey: string): Promise<void> {
    if (!this.isSupported) return Promise.resolve();

    return this.withStore(TABLE_SETTINGS_STORE, 'readwrite', (store) => {
      store.delete(tableKey);
    });
  }

  /**
   * Clears all cached table settings.
   */
  clearAllTableSettings(): Promise<void> {
    if (!this.isSupported) return Promise.resolve();

    return this.withStore(TABLE_SETTINGS_STORE, 'readwrite', (store) => {
      store.clear();
    });
  }

  /**
   * Stores metadata (e.g. activeLanguage, permissionContext).
   */
  setMeta(key: string, value: string): Promise<void> {
    if (!this.isSupported) return Promise.resolve();

    return this.withStore(META_STORE, 'readwrite', (store) => {
      const record: MetaRecord = { key, value };
      store.put(record);
    });
  }

  /**
   * Retrieves metadata by key.
   */
  getMeta(key: string): Promise<string | null> {
    if (!this.isSupported) return Promise.resolve(null);

    return this.withStore(META_STORE, 'readonly', (store, resolve) => {
      const request = store.get(key);
      request.onsuccess = () => {
        const result = request.result as MetaRecord | undefined;
        resolve(result?.value ?? null);
      };
      request.onerror = () => resolve(null);
    });
  }

  /**
   * Deletes metadata by key.
   */
  deleteMeta(key: string): Promise<void> {
    if (!this.isSupported) return Promise.resolve();

    return this.withStore(META_STORE, 'readwrite', (store) => {
      store.delete(key);
    });
  }

  /**
   * Stores the active language code in metadata.
   */
  setActiveLanguage(lang: string): Promise<void> {
    return this.setMeta(ACTIVE_LANG_KEY, lang);
  }

  /**
   * Retrieves the active language code from metadata.
   */
  getActiveLanguage(): Promise<string | null> {
    return this.getMeta(ACTIVE_LANG_KEY);
  }

  /**
   * Purges all object stores in the database.
   */
  async clearAll(): Promise<void> {
    if (!this.isSupported) return;

    const db = await this.getDb();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction([LANGUAGE_STORE, MENU_STORE, META_STORE, TABLE_SETTINGS_STORE], 'readwrite');
      tx.objectStore(LANGUAGE_STORE).clear();
      tx.objectStore(MENU_STORE).clear();
      tx.objectStore(META_STORE).clear();
      tx.objectStore(TABLE_SETTINGS_STORE).clear();

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear IndexedDB stores'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB clear operation was aborted'));
    });
  }

  private async getDb(): Promise<IDBDatabase> {
    if (!this.isBrowser || typeof indexedDB === 'undefined') {
      throw new Error('IndexedDB is not supported in this environment');
    }

    if (!this.dbPromise) {
      this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        const openRequest = indexedDB.open(DB_NAME, DB_VERSION);

        openRequest.onupgradeneeded = (event: IDBVersionChangeEvent) => {
          const db = openRequest.result;

          if (!db.objectStoreNames.contains(LANGUAGE_STORE)) {
            db.createObjectStore(LANGUAGE_STORE, { keyPath: 'code' });
          } else if (event.oldVersion < 2) {
            const tx = openRequest.transaction;
            if (tx) {
              tx.objectStore(LANGUAGE_STORE).clear();
            }
          }

          if (!db.objectStoreNames.contains(MENU_STORE)) {
            db.createObjectStore(MENU_STORE, { keyPath: 'code' });
          }

          if (!db.objectStoreNames.contains(META_STORE)) {
            db.createObjectStore(META_STORE, { keyPath: 'key' });
          }

          if (!db.objectStoreNames.contains(TABLE_SETTINGS_STORE)) {
            db.createObjectStore(TABLE_SETTINGS_STORE, { keyPath: 'key' });
          }
        };

        openRequest.onsuccess = () => resolve(openRequest.result);
        openRequest.onerror = () =>
          reject(openRequest.error ?? new Error('Failed to open IndexedDB database'));
      });
    }

    return this.dbPromise;
  }

  private async withStore<T>(
    storeName: string,
    mode: IDBTransactionMode,
    callback: (
      store: IDBObjectStore,
      resolve: (value: T | PromiseLike<T>) => void,
      reject: (reason?: unknown) => void,
      tx: IDBTransaction,
      db: IDBDatabase,
    ) => void,
  ): Promise<T> {
    const db = await this.getDb();

    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);

      let settled = false;
      const safeResolve = (value: T | PromiseLike<T>) => {
        settled = true;
        resolve(value);
      };
      const safeReject = (reason?: unknown) => {
        settled = true;
        reject(reason);
      };

      tx.oncomplete = () => {
        if (!settled) {
          safeResolve(undefined as T);
        }
      };
      tx.onerror = () =>
        safeReject(tx.error ?? new Error(`IndexedDB transaction failed for ${storeName}`));
      tx.onabort = () =>
        safeReject(tx.error ?? new Error(`IndexedDB transaction aborted for ${storeName}`));

      callback(store, safeResolve, safeReject, tx, db);
    });
  }
}
