import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { IndexedDbStoreService } from '@/core/i18n';
import { TableColumnSetting } from './master-list.models';
import { TableSettingsService } from './table-settings.service';

describe('TableSettingsService', () => {
  let service: TableSettingsService;
  let indexedDbMock: {
    getTableSetting: ReturnType<typeof vi.fn>;
    saveTableSetting: ReturnType<typeof vi.fn>;
    deleteTableSetting: ReturnType<typeof vi.fn>;
  };

  const mockSettings: TableColumnSetting[] = [
    { field: 'code', headerName: 'Code', visible: true, width: 120 },
    { field: 'name', headerName: 'Name', visible: true, width: 250 },
    { field: 'status', headerName: 'Status', visible: false, width: 100 },
  ];

  beforeEach(() => {
    sessionStorage.clear();

    indexedDbMock = {
      getTableSetting: vi.fn().mockResolvedValue(null),
      saveTableSetting: vi.fn().mockResolvedValue(undefined),
      deleteTableSetting: vi.fn().mockResolvedValue(undefined),
    };

    const apiClientMock = {
      post: vi.fn().mockReturnValue(of(null)),
    };

    TestBed.configureTestingModule({
      providers: [
        TableSettingsService,
        { provide: IndexedDbStoreService, useValue: indexedDbMock },
        { provide: ApiClientService, useValue: apiClientMock },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    service = TestBed.inject(TableSettingsService);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should return null when no settings are cached', async () => {
    const result = await service.getTableSettings('CLIENT_TABLE');
    expect(result).toBeNull();
  });

  it('should cache and retrieve settings in memory and sessionStorage', async () => {
    await service.saveTableSettings('CLIENT_TABLE', mockSettings);

    const result = await service.getTableSettings('CLIENT_TABLE');
    expect(result).toEqual(mockSettings);
    expect(indexedDbMock.saveTableSetting).toHaveBeenCalledWith('CLIENT_TABLE', mockSettings);
  });

  it('should hydrate from IndexedDB when sessionStorage is empty', async () => {
    indexedDbMock.getTableSetting.mockResolvedValueOnce(mockSettings);

    const result = await service.getTableSettings('REMOTE_TABLE');

    expect(result).toEqual(mockSettings);
    expect(indexedDbMock.getTableSetting).toHaveBeenCalledWith('REMOTE_TABLE');
  });

  it('should clear settings across all cache tiers', async () => {
    await service.saveTableSettings('CLIENT_TABLE', mockSettings);
    await service.clearTableSettings('CLIENT_TABLE');

    const result = await service.getTableSettings('CLIENT_TABLE');
    expect(result).toBeNull();
    expect(indexedDbMock.deleteTableSetting).toHaveBeenCalledWith('CLIENT_TABLE');
  });
});
