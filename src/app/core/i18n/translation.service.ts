
import { isPlatformBrowser } from '@angular/common';
import { computed, effect, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { SessionStore } from '@/core/session';
import { deepMergeLanguage } from './deep-merge-language.util';
import { DEFAULT_LANGUAGE, DEFAULT_LANGUAGE_CODE, LanguageDictionary } from './default-language';
import { HINDI_LANGUAGE } from './hindi-language';
import { IndexedDbStoreService } from './indexeddb-store.service';

export type TranslationParams = Record<string, string | number | boolean | null | undefined>;

export const BUILT_IN_LANGUAGES: Record<string, LanguageDictionary> = {
  en: DEFAULT_LANGUAGE,
  hi: HINDI_LANGUAGE,
};

/**
 * Traverses a nested object by dot-separated path (e.g. 'common.save').
 */
function getValueByPath(obj: Record<string, unknown>, key: unknown): unknown {
  if (typeof key !== 'string') {
    return undefined;
  }

  const normalizedKey = key.trim();
  if (!normalizedKey) {
    return undefined;
  }

  const segments = normalizedKey.split('.').filter(Boolean);
  let current: unknown = obj;

  for (const segment of segments) {
    if (!current || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }

  return current;
}

/**
 * Replaces `{paramName}` placeholders with values from params object.
 */
function interpolate(template: string, params?: TranslationParams): string {
  if (!params) {
    return template;
  }

  return template.replace(/\{([^}]+)\}/g, (_, token: string) => {
    const value = params[token.trim()];
    return value == null ? `{${token}}` : String(value);
  });
}

const SYNC_CHANNEL_NAME = 'clsrc_language_sync';

@Injectable({
  providedIn: 'root',
})
export class TranslationService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly sessionStore = inject(SessionStore);
  private readonly indexedDbStore = inject(IndexedDbStoreService);

  private readonly _dictionary = signal<LanguageDictionary>(DEFAULT_LANGUAGE);
  private readonly _isLoaded = signal<boolean>(false);
  private readonly _languageAppliedVersion = signal<number>(0);
  private readonly tabId = `tab-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

  /** Read-only active dictionary signal. */
  readonly dictionary = this._dictionary.asReadonly();

  /** Read-only hydration status. */
  readonly isLoaded = this._isLoaded.asReadonly();

  /** Version counter incremented whenever remote or local translations are applied. */
  readonly languageAppliedVersion = this._languageAppliedVersion.asReadonly();

  /** Synchronized language code reading directly from SessionStore signal. */
  readonly languageCode = computed(() => this.sessionStore.language() || DEFAULT_LANGUAGE_CODE);

  private broadcastChannel: BroadcastChannel | null = null;

  constructor() {
    this.initBroadcastChannel();
    this.initLanguage();

    // Reactively watch sessionStore.language changes
    effect(() => {
      const code = this.languageCode();
      void this.loadLanguageFromDbOrFallback(code);
    });
  }

  /**
   * Translates a dot-notation key (e.g., 'common.save', 'errorMessages.required')
   * with optional fallback text and parameter interpolation.
   * Runs synchronously with 0 network overhead.
   */
  translate(key: string, fallback?: string, params?: TranslationParams): string {
    if (!key) return fallback ?? '';

    // 1. Check active in-memory dictionary
    const activeDict = this._dictionary();
    let val = getValueByPath(activeDict as unknown as Record<string, unknown>, key);

    // 2. Check default fallback dictionary if missing
    if (val === undefined || val === null) {
      val = getValueByPath(DEFAULT_LANGUAGE as unknown as Record<string, unknown>, key);
    }

    // 3. Use provided fallback or return the key itself
    const resolved = typeof val === 'string' ? val : (fallback ?? key);

    // 4. Interpolate tokens like {field}, {count}, etc.
    return interpolate(resolved, params);
  }

  /**
   * Concise alias for translate().
   */
  t(key: string, fallback?: string, params?: TranslationParams): string {
    return this.translate(key, fallback, params);
  }

  /**
   * Changes the active language, updates SessionStore, persists to IndexedDB,
   * and notifies other browser tabs.
   */
  async setLanguage(lang: string, broadcast = true): Promise<void> {
    const normalized = (lang || DEFAULT_LANGUAGE_CODE).toLowerCase();
    this.sessionStore.setLanguage(normalized);

    // Synchronously update active dictionary so templates refresh immediately
    const fallbackDict = BUILT_IN_LANGUAGES[normalized] || DEFAULT_LANGUAGE;
    this._dictionary.set(fallbackDict);

    await this.loadLanguageFromDbOrFallback(normalized);
    await this.indexedDbStore.setActiveLanguage(normalized);
    this._languageAppliedVersion.update((v) => v + 1);

    if (broadcast && this.broadcastChannel) {
      this.broadcastChannel.postMessage({
        type: 'language/changed',
        languageCode: normalized,
        tabId: this.tabId,
      });
    }
  }

  /**
   * Ingests remote translation payloads (e.g. from backend API), merges them
   * safely with default fallbacks, and caches them in IndexedDB.
   */
  async applyRemoteTranslations(lang: string, payload: unknown): Promise<void> {
    const normalized = (lang || DEFAULT_LANGUAGE_CODE).toLowerCase();
    const baseDict = BUILT_IN_LANGUAGES[normalized] || DEFAULT_LANGUAGE;
    const merged = deepMergeLanguage(baseDict, payload);

    await this.indexedDbStore.saveLanguage(normalized, merged);

    if (this.languageCode() === normalized) {
      this._dictionary.set(merged);
    }
    this._languageAppliedVersion.update((v) => v + 1);
  }

  /**
   * Gets cached role-scoped translated menu from IndexedDB.
   */
  async getMenuRoleScoped(lang: string, roleId: string | number): Promise<unknown[] | null> {
    const key = `menu_${roleId}_${(lang || DEFAULT_LANGUAGE_CODE).toLowerCase()}`;
    return this.indexedDbStore.getMenu(key);
  }

  /**
   * Saves role-scoped translated menu into IndexedDB.
   */
  async saveMenuRoleScoped(lang: string, roleId: string | number, menu: unknown[]): Promise<void> {
    const key = `menu_${roleId}_${(lang || DEFAULT_LANGUAGE_CODE).toLowerCase()}`;
    await this.indexedDbStore.saveMenu(key, menu);
  }

  /**
   * Clears cached role menus from IndexedDB to avoid showing another role's or user's menu.
   */
  async clearRoleMenus(): Promise<void> {
    await this.indexedDbStore.clearMenuStore();
  }

  private async initLanguage(): Promise<void> {
    const initialCode = (this.sessionStore.language() || DEFAULT_LANGUAGE_CODE).toLowerCase();
    this._dictionary.set(BUILT_IN_LANGUAGES[initialCode] || DEFAULT_LANGUAGE);

    if (!this.isBrowser) {
      this._isLoaded.set(true);
      return;
    }

    try {
      // Check if there is an active language saved in IndexedDB
      const activeLang = await this.indexedDbStore.getActiveLanguage();
      const targetLang = activeLang || initialCode;

      if (activeLang && activeLang !== this.sessionStore.language()) {
        this.sessionStore.setLanguage(activeLang);
      }

      await this.loadLanguageFromDbOrFallback(targetLang);
    } finally {
      this._isLoaded.set(true);
    }
  }

  private async loadLanguageFromDbOrFallback(code: string): Promise<void> {
    const normalized = (code || DEFAULT_LANGUAGE_CODE).toLowerCase();
    const fallbackDict = BUILT_IN_LANGUAGES[normalized] || DEFAULT_LANGUAGE;

    if (!this.isBrowser) {
      this._dictionary.set(fallbackDict);
      return;
    }

    try {
      const cached = await this.indexedDbStore.getLanguage(normalized);
      if (cached) {
        const combined = deepMergeLanguage(fallbackDict, cached);
        this._dictionary.set(combined);
        return;
      }
    } catch {
      // Ignore IndexedDB read errors
    }

    // Default built-in fallback (Hindi or English)
    this._dictionary.set(fallbackDict);
  }

  private initBroadcastChannel(): void {
    if (!this.isBrowser || typeof BroadcastChannel === 'undefined') return;

    try {
      this.broadcastChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      this.broadcastChannel.addEventListener(
        'message',
        (
          event: MessageEvent<{ type?: string; languageCode?: string; tabId?: string }>,
        ) => {
          const msg = event.data;
          if (!msg || msg.tabId === this.tabId) return;

          if (msg.type === 'language/changed' && typeof msg.languageCode === 'string') {
            this.sessionStore.setLanguage(msg.languageCode);
            void this.loadLanguageFromDbOrFallback(msg.languageCode);
          }
        },
      );
    } catch {
      // BroadcastChannel not available or sandboxed
    }
  }
}
