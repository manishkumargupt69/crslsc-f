import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_LANGUAGE, LanguageDictionary } from './default-language';
import { IndexedDbStoreService } from './indexeddb-store.service';

describe('IndexedDbStoreService', () => {
  let service: IndexedDbStoreService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        IndexedDbStoreService,
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });
    service = TestBed.inject(IndexedDbStoreService);
  });

  it('should be created successfully', () => {
    expect(service).toBeTruthy();
  });

  it('should safely handle server-side rendering (non-browser) without errors', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        IndexedDbStoreService,
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    });
    const ssrService = TestBed.inject(IndexedDbStoreService);

    await expect(ssrService.saveLanguage('en', DEFAULT_LANGUAGE)).resolves.toBeUndefined();
    await expect(ssrService.getLanguage('en')).resolves.toBeNull();
    await expect(ssrService.saveTableSetting('GRID_KEY', {})).resolves.toBeUndefined();
    await expect(ssrService.getTableSetting('GRID_KEY')).resolves.toBeNull();
    await expect(ssrService.getActiveLanguage()).resolves.toBeNull();
  });

  it('should save and retrieve language data when IndexedDB is available', async () => {
    if (typeof indexedDB === 'undefined') {
      // If environment does not have IndexedDB, service should handle gracefully
      return;
    }

    const testDictionary: LanguageDictionary = {
      ...DEFAULT_LANGUAGE,
      common: {
        ...DEFAULT_LANGUAGE.common,
        appName: 'Test App',
      },
    };

    await service.saveLanguage('test_lang', testDictionary);
    const retrieved = await service.getLanguage('test_lang');

    expect(retrieved).toBeTruthy();
    expect(retrieved?.common?.['appName']).toBe('Test App');

    await service.deleteLanguage('test_lang');
    const afterDelete = await service.getLanguage('test_lang');
    expect(afterDelete).toBeNull();
  });

  it('should save and retrieve table settings in IndexedDB', async () => {
    if (typeof indexedDB === 'undefined') return;

    const mockSetting = { columns: ['id', 'name'], pageSize: 25 };
    await service.saveTableSetting('TEST_TABLE', mockSetting);

    const retrieved = await service.getTableSetting('TEST_TABLE');
    expect(retrieved).toEqual(mockSetting);

    await service.deleteTableSetting('TEST_TABLE');
    const afterDelete = await service.getTableSetting('TEST_TABLE');
    expect(afterDelete).toBeNull();
  });

  it('should persist and retrieve active language metadata', async () => {
    if (typeof indexedDB === 'undefined') return;

    await service.setActiveLanguage('es');
    const active = await service.getActiveLanguage();
    expect(active).toBe('es');
  });
});
