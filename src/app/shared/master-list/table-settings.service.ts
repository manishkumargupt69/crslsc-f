import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { IndexedDbStoreService } from '@/core/i18n';
import { TableColumnSetting } from './master-list.models';

const STORAGE_PREFIX = 'clsrc_tbl_';

@Injectable({
  providedIn: 'root',
})
export class TableSettingsService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly indexedDbStore = inject(IndexedDbStoreService);

  private readonly memoryCache = new Map<string, TableColumnSetting[]>();

  /**
   * Retrieves cached column configurations by tableKey per AGENTS.md Rule 4.
   * Priority: Memory -> sessionStorage -> IndexedDB.
   */
  async getTableSettings(tableKey: string): Promise<TableColumnSetting[] | null> {
    if (!tableKey) return null;

    // 1. In-memory cache
    if (this.memoryCache.has(tableKey)) {
      return this.memoryCache.get(tableKey)!;
    }

    if (!this.isBrowser) return null;

    // 2. sessionStorage (fast tab-session cache)
    try {
      const sessionRaw = sessionStorage.getItem(`${STORAGE_PREFIX}${tableKey}`);
      if (sessionRaw) {
        const parsed = JSON.parse(sessionRaw) as TableColumnSetting[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.memoryCache.set(tableKey, parsed);
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }

    // 3. IndexedDB cache (persistent across sessions)
    try {
      const idbData = (await this.indexedDbStore.getTableSetting(
        tableKey,
      )) as TableColumnSetting[] | null;
      if (Array.isArray(idbData) && idbData.length > 0) {
        this.memoryCache.set(tableKey, idbData);
        try {
          sessionStorage.setItem(`${STORAGE_PREFIX}${tableKey}`, JSON.stringify(idbData));
        } catch {
          // Ignore
        }
        return idbData;
      }
    } catch {
      // Ignore IndexedDB read errors
    }

    return null;
  }

  /**
   * Caches column settings in memory, sessionStorage, and IndexedDB.
   */
  async saveTableSettings(
    tableKey: string,
    settings: TableColumnSetting[],
  ): Promise<void> {
    if (!tableKey || !Array.isArray(settings)) return;

    this.memoryCache.set(tableKey, settings);

    if (!this.isBrowser) return;

    const payload = JSON.stringify(settings);

    try {
      sessionStorage.setItem(`${STORAGE_PREFIX}${tableKey}`, payload);
    } catch {
      // Session storage full or restricted
    }

    try {
      await this.indexedDbStore.saveTableSetting(tableKey, settings);
    } catch {
      // Ignore IndexedDB write errors
    }
  }

  /**
   * Clears table settings across all cache layers to reset to defaults.
   */
  async clearTableSettings(tableKey: string): Promise<void> {
    if (!tableKey) return;

    this.memoryCache.delete(tableKey);

    if (!this.isBrowser) return;

    try {
      sessionStorage.removeItem(`${STORAGE_PREFIX}${tableKey}`);
    } catch {
      // Ignore
    }

    try {
      await this.indexedDbStore.deleteTableSetting(tableKey);
    } catch {
      // Ignore
    }
  }
}
