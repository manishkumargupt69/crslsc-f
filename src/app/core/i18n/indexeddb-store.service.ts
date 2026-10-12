import { Injectable } from '@angular/core';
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

const DB_NAME = 'csrlsc_db';
const DB_VERSION = 4;
const LANGUAGE_STORE = 'languages';
const MENU_STORE = 'language_menus';
const META_STORE = 'meta';
const TABLE_SETTINGS_STORE = 'table_settings';
export const CHAT_CONVERSATIONS_STORE = 'chat_conversations';
const ACTIVE_LANG_KEY = 'activeLanguage';

@Injectable({
  providedIn: 'root'
})
export class IndexedDbStoreService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  async deleteCurrentDatabase(): Promise<void> {
    // Best-effort in-store wipe first in case full delete gets blocked by other open tabs.
    try {
      await this.clearAll();
    } catch {
      // Ignore and continue with hard delete.
    }

    await this.closeCurrentDbConnection();
    await this.deleteDatabaseByName(DB_NAME);
    this.dbPromise = null;
  }

  saveLanguage(lang: string, data: LanguageDictionary): Promise<void> {
    return this.withStore(LANGUAGE_STORE, 'readwrite', (store) => {
      const record: LanguageRecord = {
        code: lang,
        data,
        updatedAt: Date.now()
      };
      store.put(record);
    });
  }

  getLanguage(lang: string): Promise<LanguageDictionary | null> {
    return this.withStore(LANGUAGE_STORE, 'readonly', (store, resolve) => {
      const request = store.get(lang);
      request.onsuccess = () => {
        const result = request.result as LanguageRecord | undefined;
        resolve(result?.data ?? null);
      };
      request.onerror = () => resolve(null);
    });
  }

  saveMenu(lang: string, menu: unknown[]): Promise<void> {
    return this.withStore(MENU_STORE, 'readwrite', (store) => {
      const record: LanguageMenuRecord = {
        code: lang,
        menu,
        updatedAt: Date.now()
      };
      store.put(record);
    });
  }

  getMenu(lang: string): Promise<unknown[] | null> {
    return this.withStore(MENU_STORE, 'readonly', (store, resolve) => {
      const request = store.get(lang);
      request.onsuccess = () => {
        const result = request.result as LanguageMenuRecord | undefined;
        resolve(Array.isArray(result?.menu) ? result.menu : null);
      };
      request.onerror = () => resolve(null);
    });
  }

  deleteMenu(lang: string): Promise<void> {
    return this.withStore(MENU_STORE, 'readwrite', (store) => {
      store.delete(lang);
    });
  }

  deleteLanguage(lang: string): Promise<void> {
    return this.withStore(LANGUAGE_STORE, 'readwrite', (store) => {
      store.delete(lang);
    });
  }

  saveTableSetting(tableKey: string, data: unknown): Promise<void> {
    return this.withStore(TABLE_SETTINGS_STORE, 'readwrite', (store) => {
      const record: TableSettingRecord = {
        key: tableKey,
        data,
        updatedAt: Date.now()
      };
      store.put(record);
    });
  }

  getTableSetting(tableKey: string): Promise<unknown | null> {
    return this.withStore(TABLE_SETTINGS_STORE, 'readonly', (store, resolve) => {
      const request = store.get(tableKey);
      request.onsuccess = () => {
        const result = request.result as TableSettingRecord | undefined;
        resolve(result?.data ?? null);
      };
      request.onerror = () => resolve(null);
    });
  }

  deleteTableSetting(tableKey: string): Promise<void> {
    return this.withStore(TABLE_SETTINGS_STORE, 'readwrite', (store) => {
      store.delete(tableKey);
    });
  }

  clearAllTableSettings(): Promise<void> {
    return this.withStore(TABLE_SETTINGS_STORE, 'readwrite', (store) => {
      store.clear();
    });
  }

  async clearLanguageRelatedData(): Promise<void> {
    const db = await this.getDb();

    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction([LANGUAGE_STORE, MENU_STORE, TABLE_SETTINGS_STORE, META_STORE], 'readwrite');
      tx.objectStore(LANGUAGE_STORE).clear();
      tx.objectStore(MENU_STORE).clear();
      tx.objectStore(TABLE_SETTINGS_STORE).clear();
      tx.objectStore(META_STORE).delete(ACTIVE_LANG_KEY);

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear language-related IndexedDB data'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB language-related clear operation was aborted'));
    });
  }

  /** Clears only the menu cache store. Use on role switch to remove stale translated menus. */
  async clearMenuStore(): Promise<void> {
    const db = await this.getDb();

    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction([MENU_STORE], 'readwrite');
      tx.objectStore(MENU_STORE).clear();

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear menu store'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB menu store clear was aborted'));
    });
  }

  async clearAll(): Promise<void> {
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

  setActiveLanguage(lang: string): Promise<void> {
    return this.withStore(META_STORE, 'readwrite', (store) => {
      const record: MetaRecord = { key: ACTIVE_LANG_KEY, value: lang };
      store.put(record);
    });
  }

  getActiveLanguage(): Promise<string | null> {
    return this.withStore(META_STORE, 'readonly', (store, resolve) => {
      const request = store.get(ACTIVE_LANG_KEY);
      request.onsuccess = () => {
        const result = request.result as MetaRecord | undefined;
        resolve(result?.value ?? null);
      };
      request.onerror = () => resolve(null);
    });
  }

  setMeta(key: string, value: string): Promise<void> {
    return this.withStore(META_STORE, 'readwrite', (store) => {
      const record: MetaRecord = { key, value };
      store.put(record);
    });
  }

  getMeta(key: string): Promise<string | null> {
    return this.withStore(META_STORE, 'readonly', (store, resolve) => {
      const request = store.get(key);
      request.onsuccess = () => {
        const result = request.result as MetaRecord | undefined;
        resolve(result?.value ?? null);
      };
      request.onerror = () => resolve(null);
    });
  }

  // Generic helpers for future non-i18n usage.
  saveRecord<T extends Record<string, unknown>>(storeName: string, record: T): Promise<void> {
    return this.withStore(storeName, 'readwrite', (store) => {
      store.put(record);
    });
  }

  getRecord<T>(storeName: string, key: IDBValidKey): Promise<T | null> {
    return this.withStore(storeName, 'readonly', (store, resolve) => {
      const request = store.get(key);
      request.onsuccess = () => resolve((request.result as T | undefined) ?? null);
      request.onerror = () => resolve(null);
    });
  }

  getAllRecords<T>(storeName: string): Promise<T[]> {
    return this.withStore(storeName, 'readonly', (store, resolve) => {
      const request = store.getAll();
      request.onsuccess = () => resolve((request.result as T[] | undefined) ?? []);
      request.onerror = () => resolve([]);
    });
  }

  deleteRecord(storeName: string, key: IDBValidKey): Promise<void> {
    return this.withStore(storeName, 'readwrite', (store) => {
      store.delete(key);
    });
  }

  clearStore(storeName: string): Promise<void> {
    return this.withStore(storeName, 'readwrite', (store) => {
      store.clear();
    });
  }

  private async getDb(): Promise<IDBDatabase> {
    if (!('indexedDB' in globalThis)) {
      throw new Error('IndexedDB is not supported in this environment');
    }

    if (!this.dbPromise) {
      this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('IndexedDB open timed out after 2.5s'));
          }
        }, 2500);

        try {
          const openRequest = indexedDB.open(DB_NAME, DB_VERSION);

          openRequest.onupgradeneeded = () => {
            const db = openRequest.result;

            if (!db.objectStoreNames.contains(LANGUAGE_STORE)) {
              db.createObjectStore(LANGUAGE_STORE, { keyPath: 'code' });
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

            if (!db.objectStoreNames.contains(CHAT_CONVERSATIONS_STORE)) {
              db.createObjectStore(CHAT_CONVERSATIONS_STORE, { keyPath: 'id' });
            }
          };

          openRequest.onsuccess = () => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(openRequest.result);
            }
          };
          openRequest.onerror = () => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(openRequest.error ?? new Error('Failed to open IndexedDB database'));
            }
          };
          openRequest.onblocked = () => {
            console.warn('IndexedDB upgrade blocked by another tab');
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(new Error('IndexedDB upgrade blocked by another tab'));
            }
          };
        } catch (err) {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(err);
          }
        }
      });
    }

    return this.dbPromise;
  }

  private async closeCurrentDbConnection(): Promise<void> {
    if (!this.dbPromise) {
      return;
    }

    try {
      const db = await this.dbPromise;
      db.close();
    } catch {
      // Ignore close failures and proceed with cleanup.
    } finally {
      this.dbPromise = null;
    }
  }

  private deleteDatabaseByName(name: string): Promise<void> {
    return new Promise<void>((resolve) => {
      if (!name) {
        resolve();
        return;
      }

      try {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
        request.onblocked = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async withStore<T>(
    storeName: string,
    mode: IDBTransactionMode,
    callback: (
      store: IDBObjectStore,
      resolve: (value: T | PromiseLike<T>) => void,
      reject: (reason?: unknown) => void,
      tx: IDBTransaction,
      db: IDBDatabase
    ) => void
  ): Promise<T> {
    try {
      const db = await this.getDb();
      const storeNames = storeName === META_STORE ? [META_STORE] : [storeName, META_STORE];

      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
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
        tx.onerror = () => safeReject(tx.error ?? new Error(`IndexedDB transaction failed for ${storeName}`));
        tx.onabort = () => safeReject(tx.error ?? new Error(`IndexedDB transaction aborted for ${storeName}`));

        callback(store, safeResolve, safeReject, tx, db);
      });
    } catch {
      return null as T;
    }
  }
}
