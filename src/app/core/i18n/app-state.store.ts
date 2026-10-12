import { Injectable, computed, signal } from '@angular/core';
import { DEFAULT_LANGUAGE, DEFAULT_LANGUAGE_CODE, LanguageDictionary } from './default-language';

interface AppState {
  languageCode: string;
  language: LanguageDictionary;
  extras: Record<string, unknown>;
}

@Injectable({
  providedIn: 'root'
})
export class AppStateStore {
  private readonly state = signal<AppState>({
    languageCode: DEFAULT_LANGUAGE_CODE,
    language: DEFAULT_LANGUAGE,
    extras: {}
  });

  readonly stateSnapshot = computed(() => this.state());
  readonly languageSignal = computed(() => this.state().language);
  readonly languageCodeSignal = computed(() => this.state().languageCode);

  setLanguage(languageCode: string, language: LanguageDictionary): void {
    this.state.update((current) => ({
      ...current,
      languageCode,
      language
    }));
  }

  getLanguage(): LanguageDictionary {
    return this.state().language;
  }

  currentLanguage(): LanguageDictionary {
    return this.state().language;
  }

  currentLanguageCode(): string {
    return this.state().languageCode;
  }

  setValue<T>(key: string, value: T): void {
    this.state.update((current) => ({
      ...current,
      extras: {
        ...current.extras,
        [key]: value
      }
    }));
  }

  getValue<T>(key: string): T | null {
    const value = this.state().extras[key];
    return (value as T | undefined) ?? null;
  }

  removeValue(key: string): void {
    this.state.update((current) => {
      const nextExtras = { ...current.extras };
      delete nextExtras[key];
      return {
        ...current,
        extras: nextExtras
      };
    });
  }
}
