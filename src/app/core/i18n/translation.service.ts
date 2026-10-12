import { Injectable, computed, effect, inject, signal } from '@angular/core';
import {
  DEFAULT_LANGUAGE,
  DEFAULT_LANGUAGE_CODE,
  LanguageDictionary,
  LANGUAGE_ROOT_KEYS
} from './default-language';
import { AppStateStore } from './app-state.store';
import { IndexedDbStoreService } from './indexeddb-store.service';
import { deepMergeLanguage } from './deep-merge-language.util';
import { Subject } from 'rxjs';

type TranslationParams = Record<string, string | number | boolean | null | undefined>;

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

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) {
    return template;
  }

  return template.replace(/\{([^}]+)\}/g, (_, token: string) => {
    const value = params[token.trim()];
    return value == null ? `{${token}}` : String(value);
  });
}

@Injectable({
  providedIn: 'root'
})
export class TranslationService {
  private readonly appStateStore = inject(AppStateStore);
  private readonly indexedDbStoreService = inject(IndexedDbStoreService);
  private readonly languageAppliedVersionSignal = signal(0);

  /** Emits the new language code whenever a cross-tab language change is received. */
  readonly crossTabLanguageChanged$ = new Subject<string>();

  private readonly tabId = `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  private readonly langSyncChannel: BroadcastChannel | null =
    typeof globalThis !== 'undefined' && 'BroadcastChannel' in globalThis
      ? (() => {
        try { return new BroadcastChannel('csrlsc.language.sync.v1'); } catch { return null; }
      })()
      : null;

  readonly languageCode = computed(() => this.appStateStore.languageCodeSignal());
  readonly language = computed(() => this.appStateStore.languageSignal());
  readonly languageAppliedVersion = computed(() => this.languageAppliedVersionSignal());

  constructor() {
    effect(() => {
      // Track changes to keep directives and computed subscribers reactive.
      this.languageCode();
      this.language();
    });
    this.setupLanguageSyncChannel();
  }

  /**
   * Listens for cross-tab language change broadcasts and re-hydrates this tab's
   * AppStateStore from IndexedDB so all tabs stay in sync without a page reload.
   */
  private setupLanguageSyncChannel(): void {
    if (!this.langSyncChannel) return;
    this.langSyncChannel.addEventListener('message', (ev: MessageEvent) => {
      const msg = ev.data as { type?: string; languageCode?: string; tabId?: string };
      if (!msg || msg.tabId === this.tabId) return; // skip own messages
      if (msg.type === 'language/changed' && typeof msg.languageCode === 'string') {
        void this.rehydrateFromIndexedDb(msg.languageCode);
      }
    });
  }

  /** Re-reads the language dictionary from IndexedDB and updates AppStateStore. */
  private async rehydrateFromIndexedDb(languageCode: string): Promise<void> {
    const normalizedCode = this.normalizeLanguageCode(languageCode);
    const fromDb = await this.indexedDbStoreService.getLanguage(normalizedCode);
    if (!fromDb) return;
    const merged = deepMergeLanguage(DEFAULT_LANGUAGE, fromDb);
    this.appStateStore.setLanguage(normalizedCode, merged);
    this.languageAppliedVersionSignal.update((v) => v + 1);
    this.crossTabLanguageChanged$.next(normalizedCode);
  }

  /** Broadcasts a language-changed event to all other tabs. */
  private broadcastLanguageChange(languageCode: string): void {
    try {
      this.langSyncChannel?.postMessage({ type: 'language/changed', languageCode, tabId: this.tabId });
    } catch {
      // ignore — non-critical
    }
  }

  private normalizeLanguageCode(languageCode: string): string {
    return (languageCode || DEFAULT_LANGUAGE_CODE).trim().toLowerCase();
  }

  private buildMenuCacheKey(languageCode: string, roleId?: string): string {
    const normalizedCode = this.normalizeLanguageCode(languageCode);
    const normalizedRoleId = (roleId || '').trim();
    return normalizedRoleId ? `${normalizedCode}::${normalizedRoleId}` : normalizedCode;
  }

  async initializeLanguage(): Promise<void> {
    try {
      const initPromise = (async () => {
        const activeLangRaw =
          (await this.indexedDbStoreService.getActiveLanguage()) ??
          DEFAULT_LANGUAGE_CODE;
        const activeLang = this.normalizeLanguageCode(activeLangRaw);

        const fromDb =
          (await this.indexedDbStoreService.getLanguage(activeLang)) ??
          (activeLang !== activeLangRaw ? await this.indexedDbStoreService.getLanguage(activeLangRaw) : null);
        const merged = deepMergeLanguage(DEFAULT_LANGUAGE, fromDb ?? {});

        this.appStateStore.setLanguage(activeLang, merged);

        // Keep English dictionary cached for guaranteed offline fallback.
        if (activeLang === DEFAULT_LANGUAGE_CODE && !fromDb) {
          await this.indexedDbStoreService.saveLanguage(DEFAULT_LANGUAGE_CODE, DEFAULT_LANGUAGE);
        }
        await this.indexedDbStoreService.setActiveLanguage(activeLang);
      })();

      const timeoutPromise = new Promise<void>((resolve) => setTimeout(resolve, 1500));
      await Promise.race([initPromise, timeoutPromise]);
    } catch (err) {
      console.warn('initializeLanguage fallback to default language:', err);
      this.appStateStore.setLanguage(DEFAULT_LANGUAGE_CODE, DEFAULT_LANGUAGE);
    }
  }

  async applyBackendLanguage(languageCode: string, payload: unknown): Promise<LanguageDictionary> {
    const normalizedCode = this.normalizeLanguageCode(languageCode);
    const merged = deepMergeLanguage(DEFAULT_LANGUAGE, payload);

    await this.indexedDbStoreService.saveLanguage(normalizedCode, merged);
    await this.indexedDbStoreService.setActiveLanguage(normalizedCode);

    this.appStateStore.setLanguage(normalizedCode, merged);
    this.languageAppliedVersionSignal.update((version) => version + 1);
    this.broadcastLanguageChange(normalizedCode);
    return merged;
  }

  async switchLanguage(
    languageCode: string,
    fetchLanguage?: () => Promise<unknown>
  ): Promise<LanguageDictionary> {
    const targetCodeRaw = languageCode || DEFAULT_LANGUAGE_CODE;
    const targetCode = this.normalizeLanguageCode(targetCodeRaw);
    const currentCode = this.normalizeLanguageCode(this.appStateStore.currentLanguageCode());

    if (currentCode === targetCode) {
      return this.appStateStore.currentLanguage();
    }

    const cached =
      (await this.indexedDbStoreService.getLanguage(targetCode)) ??
      (targetCode !== targetCodeRaw ? await this.indexedDbStoreService.getLanguage(targetCodeRaw) : null);

    if (cached) {
      const mergedCached = deepMergeLanguage(DEFAULT_LANGUAGE, cached);
      this.appStateStore.setLanguage(targetCode, mergedCached);
      await this.indexedDbStoreService.setActiveLanguage(targetCode);
      return mergedCached;
    }

    const payload = fetchLanguage ? await fetchLanguage() : {};
    return this.applyBackendLanguage(targetCode, payload);
  }

  async clearAllLanguages(): Promise<void> {
    await this.indexedDbStoreService.clearAll();
    this.appStateStore.setLanguage(DEFAULT_LANGUAGE_CODE, DEFAULT_LANGUAGE);
  }

  async clearAllLanguagesOnLogout(): Promise<void> {
    await this.indexedDbStoreService.deleteCurrentDatabase();
    this.appStateStore.setLanguage(DEFAULT_LANGUAGE_CODE, DEFAULT_LANGUAGE);
  }

  async clearLanguageCache(languageCode: string, roleId?: string): Promise<void> {
    const normalizedCode = this.normalizeLanguageCode(languageCode);
    const roleScopedKey = this.buildMenuCacheKey(normalizedCode, roleId);

    await this.indexedDbStoreService.deleteLanguage(normalizedCode);
    await this.indexedDbStoreService.deleteMenu(normalizedCode);

    if (roleScopedKey !== normalizedCode) {
      await this.indexedDbStoreService.deleteMenu(roleScopedKey);
    }
  }

  async clearTableSettingsCache(): Promise<void> {
    await this.indexedDbStoreService.clearAllTableSettings();
  }

  async clearLanguageRelatedCache(): Promise<void> {
    await this.indexedDbStoreService.clearLanguageRelatedData();
  }

  /**
   * Clears only the language menu cache (MENU_STORE).
   * Call on role switch so stale translated menus for all roles/languages are removed.
   * Language dictionaries (uiLabels) are NOT cleared — only menu entries.
   */
  async clearMenuCache(): Promise<void> {
    await this.indexedDbStoreService.clearMenuStore();
  }

  async saveLanguageMenu(languageCode: string, menu: unknown[], roleId?: string): Promise<void> {
    if (!Array.isArray(menu)) {
      return;
    }

    const normalizedCode = this.normalizeLanguageCode(languageCode);
    const roleScopedKey = this.buildMenuCacheKey(normalizedCode, roleId);

    // Keep plain language key for backward compatibility with existing records.
    await this.indexedDbStoreService.saveMenu(normalizedCode, menu);

    if (roleScopedKey !== normalizedCode) {
      await this.indexedDbStoreService.saveMenu(roleScopedKey, menu);
    }
  }

  /**
   * Saves the language menu ONLY to the role-scoped key (e.g. "en::roleId").
   * Does NOT write to the plain language key, preventing cross-role cache contamination.
   * Use this during role-switch to seed fresh menu data without corrupting the shared plain key.
   */
  async saveMenuRoleScoped(languageCode: string, roleId: string, menu: unknown[]): Promise<void> {
    if (!Array.isArray(menu) || !roleId) return;
    const normalizedCode = this.normalizeLanguageCode(languageCode);
    const roleScopedKey = this.buildMenuCacheKey(normalizedCode, roleId);
    if (roleScopedKey !== normalizedCode) {
      await this.indexedDbStoreService.saveMenu(roleScopedKey, menu);
    }
  }

  /**
   * Returns the cached language menu for a specific role using ONLY the role-scoped key.
   * Does NOT fall back to the plain language key.
   * Use this wherever a plain-key fallback would return a different role's menu.
   */
  async getMenuRoleScoped(languageCode: string, roleId: string): Promise<unknown[] | null> {
    if (!roleId) return null;
    const normalizedCode = this.normalizeLanguageCode(languageCode);
    const roleScopedKey = this.buildMenuCacheKey(normalizedCode, roleId);
    if (roleScopedKey === normalizedCode) return null;
    return this.indexedDbStoreService.getMenu(roleScopedKey);
  }

  async getLanguageMenu(languageCode: string, roleId?: string): Promise<unknown[] | null> {
    const normalizedCode = this.normalizeLanguageCode(languageCode);

    const roleScopedKey = this.buildMenuCacheKey(normalizedCode, roleId);
    if (roleScopedKey !== normalizedCode) {
      const roleScoped = await this.indexedDbStoreService.getMenu(roleScopedKey);
      if (roleScoped) {
        return roleScoped;
      }
    }

    const normalizedCached = await this.indexedDbStoreService.getMenu(normalizedCode);
    if (normalizedCached) {
      return normalizedCached;
    }

    if (normalizedCode !== languageCode) {
      const legacyRaw = await this.indexedDbStoreService.getMenu(languageCode);
      if (legacyRaw) {
        return legacyRaw;
      }

      if (roleId) {
        const legacyRawRoleScoped = await this.indexedDbStoreService.getMenu(
          this.buildMenuCacheKey(languageCode, roleId)
        );
        if (legacyRawRoleScoped) {
          return legacyRawRoleScoped;
        }
      }
    }

    return null;
  }

  translate(key: string): string;
  translate(key: string, fallback?: string): string;
  translate(key: string, fallback?: string, params?: TranslationParams): string;
  translate(key: unknown, fallback?: string, params?: TranslationParams): string {
    if (typeof key !== 'string' || !key.trim()) {
      return fallback ? interpolate(fallback, params) : '';
    }

    const normalizedKey = key.trim();
    const fromStore = this.resolveFromStore(normalizedKey);
    if (fromStore) {
      return interpolate(fromStore, params);
    }

    if (fallback) {
      return interpolate(fallback, params);
    }

    const fromDefault = this.resolveFromDefault(normalizedKey);
    if (fromDefault) {
      return interpolate(fromDefault, params);
    }

    return normalizedKey;
  }

  button(key: string): string {
    return this.translate(`buttons.${key}`);
  }

  label(key: string): string {
    return this.translate(`label.${key}`);
  }

  placeholder(key: string): string {
    return this.translate(`placeholder.${key}`);
  }

  tooltip(key: string): string {
    return this.translate(`tooltips.${key}`);
  }

  dialog(key: string): string {
    return this.translate(`dialogs.${key}`);
  }

  error(key: string): string {
    return this.translate(`errorMessages.${key}`);
  }

  common(key: string): string {
    return this.translate(`common.${key}`);
  }

  group(key: string): string {
    return this.translate(`group.${key}`);
  }

  tab(key: string): string {
    return this.translate(`tabs.${key}`);
  }

  auth(key: string): string {
    return this.translate(`auth.${key}`);
  }

  navbar(key: string): string {
    return this.translate(`navbar.${key}`);
  }

  verification(key: string): string {
    return this.translate(`verification.${key}`);
  }

  forgotPassword(key: string): string {
    return this.translate(`forgotPassword.${key}`);
  }

  newPassword(key: string): string {
    return this.translate(`newPassword.${key}`);
  }

  private resolveFromStore(key: string): string | null {
    const current = this.appStateStore.currentLanguage() as unknown as Record<string, unknown>;
    const value = getValueByPath(current, key);
    return typeof value === 'string' ? value : null;
  }

  private resolveFromDefault(key: string): string | null {
    const fallback = DEFAULT_LANGUAGE as unknown as Record<string, unknown>;
    const value = getValueByPath(fallback, key);
    return typeof value === 'string' ? value : null;
  }

  isValidStructure(payload: unknown): boolean {
    if (!payload || typeof payload !== 'object') {
      return false;
    }

    const value = payload as Record<string, unknown>;
    return LANGUAGE_ROOT_KEYS.every((rootKey) => {
      const section = value[rootKey];
      return section == null || (typeof section === 'object' && !Array.isArray(section));
    });
  }
}
