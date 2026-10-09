import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionStore } from '@/core/session';
import { DEFAULT_LANGUAGE } from './default-language';
import { IndexedDbStoreService } from './indexeddb-store.service';
import { TranslationService } from './translation.service';

describe('TranslationService', () => {
  let service: TranslationService;
  let sessionStore: SessionStore;
  let indexedDbStoreMock: {
    saveLanguage: ReturnType<typeof vi.fn>;
    getLanguage: ReturnType<typeof vi.fn>;
    setActiveLanguage: ReturnType<typeof vi.fn>;
    getActiveLanguage: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    localStorage.clear();

    indexedDbStoreMock = {
      saveLanguage: vi.fn().mockResolvedValue(undefined),
      getLanguage: vi.fn().mockResolvedValue(null),
      setActiveLanguage: vi.fn().mockResolvedValue(undefined),
      getActiveLanguage: vi.fn().mockResolvedValue(null),
    };

    TestBed.configureTestingModule({
      providers: [
        TranslationService,
        SessionStore,
        { provide: IndexedDbStoreService, useValue: indexedDbStoreMock },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    service = TestBed.inject(TranslationService);
    sessionStore = TestBed.inject(SessionStore);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should initialize with default English dictionary and code', () => {
    expect(service.languageCode()).toBe('en');
    expect(service.dictionary()).toEqual(DEFAULT_LANGUAGE);
  });

  it('should translate standard dot-notation keys correctly', () => {
    expect(service.translate('common.save')).toBe('Save');
    expect(service.translate('common.cancel')).toBe('Cancel');
    expect(service.t('buttons.delete')).toBe('Delete');
    expect(service.translate('label.email')).toBe('Email Address');
  });

  it('should return fallback string when key is not found', () => {
    expect(service.translate('non.existent.key', 'Fallback Text')).toBe('Fallback Text');
  });

  it('should return the key itself when key is not found and no fallback is provided', () => {
    expect(service.translate('missing.key')).toBe('missing.key');
  });

  it('should interpolate dynamic tokens in translation strings', () => {
    const requiredMsg = service.translate('errorMessages.required', undefined, {
      field: 'Username',
    });
    expect(requiredMsg).toBe('Username is required');

    const minLengthMsg = service.translate('errorMessages.minLength', undefined, {
      field: 'Password',
      min: 8,
    });
    expect(minLengthMsg).toBe('Password must be at least 8 characters');

    const totalMsg = service.translate('common.totalRecords', undefined, {
      count: 42,
    });
    expect(totalMsg).toBe('Total Records: 42');
  });

  it('should update sessionStore and indexedDb when setLanguage is called', async () => {
    const setLanguageSpy = vi.spyOn(sessionStore, 'setLanguage');

    await service.setLanguage('es', false);

    expect(setLanguageSpy).toHaveBeenCalledWith('es');
    expect(indexedDbStoreMock.setActiveLanguage).toHaveBeenCalledWith('es');
  });

  it('should store remote translations and not fallback to English for non-English languages', async () => {
    const remoteSpanish = {
      common: {
        save: 'Guardar',
        cancel: 'Cancelar',
      },
      buttons: {
        save: 'Guardar',
      },
    };

    await service.applyRemoteTranslations('es', remoteSpanish);

    expect(indexedDbStoreMock.saveLanguage).toHaveBeenCalled();

    // Switch to 'es'
    sessionStore.setLanguage('es');
    indexedDbStoreMock.getLanguage.mockResolvedValueOnce({
      common: { save: 'Guardar', cancel: 'Cancelar' },
      buttons: { save: 'Guardar' },
    });

    await service.setLanguage('es', false);
    expect(service.translate('common.save')).toBe('Guardar');
    // Keys not in Spanish remote payload must NOT fallback to English
    expect(service.translate('common.delete')).toBe('common.delete');
    expect(service.translate('common.delete', 'Borrar')).toBe('Borrar');
  });
});
