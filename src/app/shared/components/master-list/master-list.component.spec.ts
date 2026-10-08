import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ColDef, GridApi, GridReadyEvent } from 'ag-grid-community';
import { of } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { IndexedDbStoreService } from '@/core/i18n';
import { MasterListComponent } from './master-list.component';
import { MasterListPaginationEvent } from './master-list.models';

@Component({
  standalone: true,
  imports: [MasterListComponent],
  template: `
    <app-master-list
      [tableKey]="tableKey()"
      [rowData]="rowData()"
      [columnDefs]="columnDefs()"
      [totalRecords]="totalRecords()"
      [loading]="loading()"
      [pageSize]="pageSize()"
      [showSearch]="showSearch()"
      [showAdd]="showAdd()"
      [showRefresh]="showRefresh()"
      [showExport]="showExport()"
      [showColumnSettings]="showColumnSettings()"
      [searchDebounceMs]="20"
      (search)="onSearch($event)"
      (add)="onAdd()"
      (refresh)="onRefresh()"
      (pageChange)="onPageChange($event)"
      (rowClick)="onRowClick($event)"
    ></app-master-list>
  `,
})
class TestHostComponent {
  readonly tableKey = signal('TEST-GRID');
  readonly rowData = signal<any[]>([
    { id: '1', name: 'Alpha', code: 'A1' },
    { id: '2', name: 'Beta', code: 'B2' },
  ]);
  readonly columnDefs = signal<ColDef[]>([
    { field: 'id', headerName: 'ID' },
    { field: 'name', headerName: 'Name' },
    { field: 'code', headerName: 'Code' },
  ]);
  readonly totalRecords = signal(2);
  readonly loading = signal(false);
  readonly pageSize = signal(10);
  readonly showSearch = signal(true);
  readonly showAdd = signal(true);
  readonly showRefresh = signal(true);
  readonly showExport = signal(true);
  readonly showColumnSettings = signal(true);

  onSearch = vi.fn();
  onAdd = vi.fn();
  onRefresh = vi.fn();
  onPageChange = vi.fn();
  onRowClick = vi.fn();
}

describe('MasterListComponent', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let masterListComponent: MasterListComponent;
  let apiClientMock: {
    post: ReturnType<typeof vi.fn>;
  };
  let indexedDbStoreMock: {
    getTableSetting: ReturnType<typeof vi.fn>;
    saveTableSetting: ReturnType<typeof vi.fn>;
    deleteTableSetting: ReturnType<typeof vi.fn>;
    getActiveLanguage: ReturnType<typeof vi.fn>;
    getLanguage: ReturnType<typeof vi.fn>;
    saveLanguage: ReturnType<typeof vi.fn>;
    setActiveLanguage: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    apiClientMock = {
      post: vi.fn().mockReturnValue(
        of({
          data: [
            { field: 'id', headerName: 'ID', visible: true },
            { field: 'name', headerName: 'Name', visible: true },
            { field: 'code', headerName: 'Code', visible: true },
          ],
        }),
      ),
    };
    indexedDbStoreMock = {
      getTableSetting: vi.fn().mockResolvedValue([]),
      saveTableSetting: vi.fn().mockResolvedValue(undefined),
      deleteTableSetting: vi.fn().mockResolvedValue(undefined),
      getActiveLanguage: vi.fn().mockResolvedValue('en'),
      getLanguage: vi.fn().mockResolvedValue(null),
      saveLanguage: vi.fn().mockResolvedValue(undefined),
      setActiveLanguage: vi.fn().mockResolvedValue(undefined),
    };

    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        { provide: ApiClientService, useValue: apiClientMock },
        { provide: IndexedDbStoreService, useValue: indexedDbStoreMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();

    const masterListDebug = fixture.debugElement.query(By.directive(MasterListComponent));
    masterListComponent = masterListDebug.componentInstance;
  });

  it('should initialize successfully with default columns and data', () => {
    expect(masterListComponent).toBeTruthy();
    expect(masterListComponent.tableKey()).toBe('TEST-GRID');
    expect(masterListComponent.rowData().length).toBe(2);
    expect(masterListComponent.columnDefs().length).toBe(3);
  });

  it('should render toolbar search input and action buttons', () => {
    const searchInput = fixture.debugElement.query(By.css('.search-input'));
    expect(searchInput).toBeTruthy();

    const addBtn = fixture.debugElement.query(By.css('.toolbar-add-btn'));
    expect(addBtn).toBeTruthy();

    const refreshBtn = fixture.debugElement.query(By.css('.toolbar-refresh-btn'));
    expect(refreshBtn).toBeTruthy();

    const exportBtn = fixture.debugElement.query(By.css('.toolbar-export-btn'));
    expect(exportBtn).toBeTruthy();

    const settingsBtn = fixture.debugElement.query(By.css('.toolbar-settings-btn'));
    expect(settingsBtn).toBeTruthy();
  });

  it('should debounced search and emit search term after delay', async () => {
    masterListComponent.onSearchInput('Alpha');
    expect(host.onSearch).not.toHaveBeenCalled();

    // Wait for 30ms (> 20ms debounce configured on host)
    await new Promise((r) => setTimeout(r, 40));
    expect(host.onSearch).toHaveBeenCalledWith('Alpha');
  }, 20000);

  it('should clear search input and emit empty string on onClearSearch', async () => {
    masterListComponent.searchValue = 'Beta';
    masterListComponent.onClearSearch();

    expect(masterListComponent.searchValue).toBe('');
    await new Promise((r) => setTimeout(r, 40));
    expect(host.onSearch).toHaveBeenCalledWith('');
  }, 20000);

  it('should emit add event on Add button click', () => {
    const addBtn =
      fixture.debugElement.query(By.css('.toolbar-add-btn button')) ??
      fixture.debugElement.query(By.css('.toolbar-add-btn'));
    addBtn.nativeElement.click();

    expect(host.onAdd).toHaveBeenCalled();
  });

  it('should emit refresh event on Refresh button click', () => {
    const refreshBtn =
      fixture.debugElement.query(By.css('.toolbar-refresh-btn button')) ??
      fixture.debugElement.query(By.css('.toolbar-refresh-btn'));
    refreshBtn.nativeElement.click();

    expect(host.onRefresh).toHaveBeenCalled();
  });

  it('should emit pageChange event on onPageChange', () => {
    masterListComponent.onPageChange({ first: 10, rows: 10, page: 1 });

    expect(masterListComponent.firstRowIndex()).toBe(10);
    expect(masterListComponent.currentPage()).toBe(1);
    expect(host.onPageChange).toHaveBeenCalledWith({
      first: 10,
      rows: 10,
      page: 1,
    } as MasterListPaginationEvent);
  });

  it('should emit rowClick when onRowClicked is called', () => {
    const sampleRow = { id: '1', name: 'Alpha', code: 'A1' };
    masterListComponent.onRowClicked({ data: sampleRow } as any);

    expect(host.onRowClick).toHaveBeenCalledWith(sampleRow);
  });

  it('should open column settings dialog and populate settings from active columns', () => {
    expect(masterListComponent.isColumnSettingsOpen()).toBe(false);

    masterListComponent.openColumnSettings();
    expect(masterListComponent.isColumnSettingsOpen()).toBe(true);

    const settings = masterListComponent.columnSettingsList();
    expect(settings.length).toBe(3);
    expect(settings[0]?.field).toBe('id');
    expect(settings[0]?.visible).toBe(true);
  });

  it('should toggle column visibility and save settings', async () => {
    const mockGridApi = {
      setColumnsVisible: vi.fn(),
    } as unknown as GridApi;
    masterListComponent.gridApi = mockGridApi;

    masterListComponent.openColumnSettings();
    const settings = masterListComponent.columnSettingsList();
    if (settings[0]) {
      masterListComponent.toggleColumnVisibility(settings[0], false);
    }

    await masterListComponent.saveColumnSettings();

    expect(indexedDbStoreMock.saveTableSetting).toHaveBeenCalledWith(
      'TEST-GRID',
      expect.any(Array),
    );
    expect(mockGridApi.setColumnsVisible).toHaveBeenCalledWith(['id'], false);
    expect(masterListComponent.isColumnSettingsOpen()).toBe(false);
  });

  it('should reset column settings and reload defaults', async () => {
    await masterListComponent.resetColumnSettings();

    expect(indexedDbStoreMock.deleteTableSetting).toHaveBeenCalledWith('TEST-GRID');
    expect(masterListComponent.isColumnSettingsOpen()).toBe(false);
  });

  it('should export CSV data without error', async () => {
    const createElementSpy = vi.spyOn(document, 'createElement');
    await masterListComponent.exportData('csv');

    expect(createElementSpy).toHaveBeenCalledWith('a');
    createElementSpy.mockRestore();
  });

  it('should handle onGridReady and store gridApi reference', () => {
    const mockApi = {} as GridApi;
    const readyEvent = { api: mockApi } as GridReadyEvent;

    masterListComponent.onGridReady(readyEvent);
    expect(masterListComponent.gridApi).toBe(mockApi);
  });

  it('should resolve employeeCode from row data or nested employee relation', () => {
    const getter = (masterListComponent as any).resolveDefaultValueGetter('employeeCode');
    expect(getter).toBeDefined();

    // From root property
    expect(getter({ data: { employeeCode: 'EMP-01' } })).toBe('EMP-01');

    // From nested employee object
    expect(getter({ data: { employee: { employeeCode: 'EMP-02' } } })).toBe('EMP-02');

    // Missing
    expect(getter({ data: {} })).toBe('');
  });

  it('should format complex employee object with employeeCode', () => {
    const formatted = (masterListComponent as any).formatComplexValue({ employeeCode: 'EMP-99', id: '1' });
    expect(formatted).toBe('EMP-99');
  });
});
