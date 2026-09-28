import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  HostListener,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AgGridModule } from 'ag-grid-angular';
import {
  AllCommunityModule,
  CellClickedEvent,
  ColDef,
  GetRowIdFunc,
  GridApi,
  GridReadyEvent,
  ICellRendererParams,
  ModuleRegistry,
  RowClickedEvent,
  RowDoubleClickedEvent,
  RowSelectionOptions,
  SelectionChangedEvent,
  themeQuartz,
} from 'ag-grid-community';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { TooltipModule } from 'primeng/tooltip';
import { catchError, debounceTime, distinctUntilChanged, firstValueFrom, of, Subject, timeout } from 'rxjs';
import { TABLE_SETTING_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { IndexedDbStoreService, TranslatePipe, TranslationService } from '@/core/i18n';
import {
  ExportFormat,
  ExportLimitOption,
  MasterListPaginationEvent,
  MasterListToolbarAction,
  RowActionClickEvent,
  RowActionConfig,
  TableColumnSetting,
} from './master-list.models';

ModuleRegistry.registerModules([AllCommunityModule]);

/**
 * Standardized Master List Engine Component.
 * Enforces AGENTS.md Rule 4 (Table Settings Caching & Search Debouncing) and Rule 7 (Master List & CRUD).
 * Provides server/client AG Grid, unified action toolbar, selection-aware CRUD actions,
 * contextual custom action pills, column customization dialog, and export footer.
 */
@Component({
  selector: 'app-master-list',
  standalone: true,
  imports: [
    FormsModule,
    AgGridModule,
    ButtonModule,
    InputTextModule,
    PaginatorModule,
    DialogModule,
    CheckboxModule,
    TooltipModule,
    TranslatePipe,
  ],
  templateUrl: './master-list.component.html',
  styleUrl: './master-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MasterListComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly apiClient = inject(ApiClientService);
  private readonly indexedDbStore = inject(IndexedDbStoreService);

  readonly Math = Math;

  // ── Inputs (Signals) ────────────────────────────────────────────────────────
  readonly tableKey = input.required<string>();
  readonly rowData = input<any[]>([]);
  readonly columnDefs = input<ColDef[]>([]);
  readonly totalRecords = input<number>(0);
  readonly loading = input<boolean>(false);
  readonly pagination = input<boolean>(true);
  readonly pageSize = input<number>(25);
  readonly pageSizeOptions = input<number[]>([10, 25, 50, 100]);
  readonly showSearch = input<boolean>(true);
  readonly showAdd = input<boolean>(true);
  readonly showView = input<boolean>(true);
  readonly showEdit = input<boolean>(true);
  readonly showDelete = input<boolean>(true);
  readonly showClearFilters = input<boolean>(true);
  readonly showSortToggle = input<boolean>(true);
  readonly showRefresh = input<boolean>(true);
  readonly showExport = input<boolean>(true);
  readonly showColumnSettings = input<boolean>(true);
  readonly exportFileName = input<string>('export');
  readonly exportLimits = input<ExportLimitOption[]>([10, 25, 50, 100]);
  readonly customActions = input<MasterListToolbarAction[]>([]);
  readonly rowActions = input<RowActionConfig[]>([]);
  readonly searchDebounceMs = input<number>(350);
  readonly addLabel = input<string>('buttons.add');
  readonly rowIdKey = input<string | ((data: any) => string)>('id');

  // ── Outputs (Signals) ───────────────────────────────────────────────────────
  readonly pageChange = output<MasterListPaginationEvent>();
  readonly search = output<string>();
  readonly refresh = output<void>();
  readonly add = output<void>();
  readonly view = output<any>();
  readonly edit = output<any>();
  readonly delete = output<any>();
  readonly clearFilters = output<void>();
  readonly actionClick = output<RowActionClickEvent>();
  readonly customActionClick = output<{ action: MasterListToolbarAction; row: any }>();
  readonly rowClick = output<any>();
  readonly rowDoubleClick = output<any>();
  readonly selectionChange = output<any[]>();
  readonly gridReady = output<GridReadyEvent>();

  // ── Internal State ──────────────────────────────────────────────────────────
  gridApi: GridApi | null = null;
  readonly selectedRow = signal<any | null>(null);
  readonly selectedRows = signal<any[]>([]);
  readonly isMultiSortEnabled = signal<boolean>(true);
  readonly selectedExportLimit = signal<ExportLimitOption>(25);
  readonly isLimitDropdownOpen = signal<boolean>(false);
  readonly isDownloadDropdownOpen = signal<boolean>(false);

  readonly activeColumnDefs = signal<ColDef[]>([]);
  readonly columnSettingsList = signal<TableColumnSetting[]>([]);
  readonly isColumnSettingsOpen = signal<boolean>(false);
  readonly currentPage = signal<number>(0);
  readonly firstRowIndex = signal<number>(0);

  private readonly searchSubject = new Subject<string>();
  searchValue = '';

  // Default Grid Options
  readonly defaultColDef: ColDef = {
    sortable: true,
    filter: true,
    resizable: true,
    minWidth: 100,
  };

  readonly rowSelection: RowSelectionOptions = {
    mode: 'singleRow',
    enableClickSelection: true,
  };

  readonly theme = themeQuartz.withParams({
    accentColor: '#ea580c',
    headerBackgroundColor: '#1e293b',
    headerTextColor: '#f8fafc',
    spacing: 8,
  });

  /**
   * Universal Row Identity Resolver for AG Grid.
   * Enables seamless virtual DOM diffing, keeps DOM nodes across page/data changes,
   * and prevents scroll jumps and selection loss.
   */
  readonly getRowId: GetRowIdFunc = (params) => {
    const custom = this.rowIdKey();
    if (typeof custom === 'function') {
      return custom(params.data);
    }
    const val =
      params.data?.[custom] ??
      params.data?.id ??
      params.data?._id ??
      params.data?.code ??
      params.data?.codeValue ??
      params.data?.roleId ??
      params.data?.branchId ??
      params.data?.userId ??
      params.data?.clientId;
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val);
    }
    return JSON.stringify(params.data);
  };

  constructor() {
    // Reactively load and construct columns directly from TableSettings using tableKey
    effect(() => {
      const key = this.tableKey();
      if (key) {
        void this.loadColumnsFromTableSettings(key);
      }
    });

    // Reactively update grid columns with column state preservation and destruction safety
    effect(() => {
      const cols = this.activeColumnDefs();
      if (this.gridApi && !this.gridApi.isDestroyed() && cols.length > 0) {
        const currentState = this.gridApi.getColumnState();
        this.gridApi.setGridOption('columnDefs', cols);
        if (currentState && currentState.length > 0) {
          this.gridApi.applyColumnState({
            state: currentState,
            applyOrder: false,
          });
        }
      }
    });

    // Reactively update grid rowData with destruction safety
    effect(() => {
      const rows = this.rowData();
      if (this.gridApi && !this.gridApi.isDestroyed()) {
        this.gridApi.setGridOption('rowData', rows || []);
      }
    });

    // Clean up gridApi reference on component destroy
    this.destroyRef.onDestroy(() => {
      this.gridApi = null;
    });
  }

  ngOnInit(): void {
    // Enforce Rule 4: Search input debounced with debounceTime(350) + distinctUntilChanged()
    this.searchSubject
      .pipe(
        debounceTime(this.searchDebounceMs()),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((term) => {
        this.firstRowIndex.set(0);
        this.currentPage.set(0);
        this.search.emit(term.trim());
      });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.export-limit-wrapper')) {
      this.isLimitDropdownOpen.set(false);
    }
    if (!target.closest('.download-wrapper')) {
      this.isDownloadDropdownOpen.set(false);
    }
  }

  onGridReady(event: GridReadyEvent): void {
    this.gridApi = event.api;
    this.gridReady.emit(event);

    const rows = this.rowData();
    if (
      rows &&
      rows.length > 0 &&
      (typeof this.gridApi?.isDestroyed !== 'function' || !this.gridApi.isDestroyed()) &&
      typeof this.gridApi?.setGridOption === 'function'
    ) {
      this.gridApi.setGridOption('rowData', rows);
    }

    if (this.tableKey()) {
      void this.loadColumnsFromTableSettings(this.tableKey());
    }
  }

  onSearchInput(value: string): void {
    this.searchSubject.next(value);
  }

  onClearSearch(): void {
    this.searchValue = '';
    this.searchSubject.next('');
  }

  onSelectionChanged(event: SelectionChangedEvent): void {
    const selectedNodes = event.api.getSelectedNodes();
    const rows = selectedNodes.map((n) => n.data);
    this.selectedRows.set(rows);
    this.selectedRow.set(rows.length > 0 ? rows[0] : null);
    this.selectionChange.emit(rows);
  }

  onRowClicked(event: RowClickedEvent): void {
    this.selectedRow.set(event.data);
    this.rowClick.emit(event.data);
  }

  onCellClicked(event: CellClickedEvent): void {
    if (event.data) {
      this.selectedRow.set(event.data);
    }
  }

  onRowDoubleClicked(event: RowDoubleClickedEvent): void {
    this.selectedRow.set(event.data);
    this.rowDoubleClick.emit(event.data);
    this.edit.emit(event.data);
    this.actionClick.emit({ action: 'edit', data: event.data });
  }

  onPageChange(event: PaginatorState): void {
    const first = event.first ?? 0;
    const rows = event.rows ?? this.pageSize();
    const page = event.page ?? 0;

    this.firstRowIndex.set(first);
    this.currentPage.set(page);

    this.pageChange.emit({
      first,
      rows,
      page,
    });
  }

  onRefresh(): void {
    this.refresh.emit();
  }

  onAdd(): void {
    this.add.emit();
  }

  onView(): void {
    const row = this.selectedRow();
    this.view.emit(row);
    if (row) {
      this.actionClick.emit({ action: 'view', data: row });
    }
  }

  onEdit(): void {
    const row = this.selectedRow();
    this.edit.emit(row);
    if (row) {
      this.actionClick.emit({ action: 'edit', data: row });
    }
  }

  onDelete(): void {
    const row = this.selectedRow();
    this.delete.emit(row);
    if (row) {
      this.actionClick.emit({ action: 'delete', data: row });
    }
  }

  onClearFilters(): void {
    if (this.gridApi) {
      this.gridApi.setFilterModel(null);
    }
    this.onClearSearch();
    this.clearFilters.emit();
  }

  onSortModeToggle(): void {
    this.isMultiSortEnabled.update((v) => !v);
  }

  clearAllSorting(): void {
    if (this.gridApi) {
      this.gridApi.applyColumnState({
        defaultState: { sort: null },
      });
    }
  }

  onCustomActionClick(action: MasterListToolbarAction): void {
    if (action.disabled) return;
    const row = this.selectedRow();
    if (action.onClick) {
      action.onClick(row);
    }
    this.customActionClick.emit({ action, row });
  }

  toggleLimitDropdown(event?: MouseEvent): void {
    if (event) event.stopPropagation();
    this.isDownloadDropdownOpen.set(false);
    this.isLimitDropdownOpen.update((v) => !v);
  }

  toggleDownloadDropdown(event?: MouseEvent): void {
    if (event) event.stopPropagation();
    this.isLimitDropdownOpen.set(false);
    this.isDownloadDropdownOpen.update((v) => !v);
  }

  onExportLimitSelect(limit: ExportLimitOption, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    this.selectedExportLimit.set(limit);
    this.isLimitDropdownOpen.set(false);
  }

  onDownloadFormat(format: ExportFormat, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    this.isDownloadDropdownOpen.set(false);
    void this.exportData(format, this.selectedExportLimit());
  }

  // ── Column Settings Dialog ──────────────────────────────────────────────────

  openColumnSettings(): void {
    const cols = this.activeColumnDefs();
    const settings: TableColumnSetting[] = cols.map((c, index) => ({
      field: (c.field ?? c.colId) || `col_${index}`,
      headerName: c.headerName || c.field || `Column ${index + 1}`,
      visible: c.hide !== true,
      width: typeof c.width === 'number' ? c.width : undefined,
    }));

    this.columnSettingsList.set(settings);
    this.isColumnSettingsOpen.set(true);
  }

  toggleColumnVisibility(colSetting: TableColumnSetting, visible: boolean): void {
    colSetting.visible = visible;
  }

  async saveColumnSettings(): Promise<void> {
    const settings = this.columnSettingsList();
    const tableKey = this.tableKey();

    try {
      await firstValueFrom(
        this.apiClient
          .post(TABLE_SETTING_ENDPOINTS.SAVE, {
            tableName: tableKey,
            settings,
          })
          .pipe(
            timeout(5000),
            catchError(() => of(null)),
          ),
      );
    } catch {
      // Graceful fallback
    }

    await this.indexedDbStore.saveTableSetting(tableKey, settings);

    if (this.gridApi) {
      for (const s of settings) {
        this.gridApi.setColumnsVisible([s.field], s.visible);
      }
    }

    // Update active column defs
    const updated = this.activeColumnDefs().map((c) => {
      const match = settings.find((s) => s.field === (c.field ?? c.colId));
      return match ? { ...c, hide: !match.visible } : c;
    });
    this.activeColumnDefs.set(updated);

    this.isColumnSettingsOpen.set(false);
  }

  async resetColumnSettings(): Promise<void> {
    const tableKey = this.tableKey();
    await this.indexedDbStore.deleteTableSetting(tableKey);
    await this.loadColumnsFromTableSettings(tableKey, true);
    this.isColumnSettingsOpen.set(false);
  }

  // ── Dynamic Export (AGENTS.md Rule 5) ────────────────────────────────────────

  /**
   * Performs dynamic export without heavy bundles at root level.
   */
  async exportData(type: ExportFormat = 'csv', limit?: ExportLimitOption): Promise<void> {
    const raw = this.rowData();
    if (!raw || raw.length === 0) return;

    const effLimit = limit ?? this.selectedExportLimit();
    const data =
      effLimit === 'all'
        ? raw
        : raw.slice(0, typeof effLimit === 'number' ? effLimit : 25);
    const cols = this.activeColumnDefs().filter((c) => !c.hide);
    const fileName = `${this.exportFileName()}_${Date.now()}`;

    this.exportToCsv(data, cols, fileName);
  }

  private exportToCsv(data: any[], cols: ColDef[], fileName: string): void {
    if (!data || data.length === 0) return;

    const headers = cols.map((c) => `"${(c.headerName || c.field || '').replace(/"/g, '""')}"`);
    const rows = data.map((item) =>
      cols
        .map((c) => {
          const val = c.field ? item[c.field] : '';
          const str = val !== null && val !== undefined ? String(val) : '';
          return `"${str.replace(/"/g, '""')}"`;
        })
        .join(','),
    );

    const csvContent = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${fileName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // ── Pure Table Settings Column Hydration (AGENTS.md Rule 7) ──────────────────
  async loadColumnsFromTableSettings(tableKey: string, skipCache = false): Promise<void> {
    if (!tableKey) {
      this.activeColumnDefs.set([...(this.columnDefs() || [])]);
      return;
    }

    let settings: TableColumnSetting[] | null = null;

    // 1. Try reading from IndexedDB cache if not skipped
    if (!skipCache) {
      try {
        const cached = await this.indexedDbStore.getTableSetting(tableKey);
        if (Array.isArray(cached) && cached.length > 0) {
          settings = cached as TableColumnSetting[];
        }
      } catch {
        // proceed to API
      }
    }

    // 2. If not in cache, query backend API
    if (!settings) {
      try {
        const res = await firstValueFrom(
          this.apiClient
            .post<any>(TABLE_SETTING_ENDPOINTS.GET_EFFECTIVE_SETTING, { tableName: tableKey })
            .pipe(
              timeout(4000),
              catchError(() => of(null)),
            ),
        );
        const remoteSettings = res?.data?.settings || res?.data;
        if (Array.isArray(remoteSettings) && remoteSettings.length > 0) {
          settings = remoteSettings as TableColumnSetting[];
          await this.indexedDbStore.saveTableSetting(tableKey, settings);
        }
      } catch {
        // Fall back directly to component columnDefs
      }
    }

    if (settings && settings.length > 0) {
      const customDefs = this.columnDefs() || [];

      // Sort by order if defined
      const sortedSettings = [...settings].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

      const generatedCols: ColDef[] = sortedSettings.map((s) => {
        const matchingDef = customDefs.find(
          (d) =>
            d.field === s.field ||
            d.colId === s.field ||
            (s.field === 'codeTypeModule' && d.field === 'moduleName') ||
            (s.field === 'roleName' && d.field === 'createdByRole'),
        );

        return {
          field: s.field,
          headerName: s.headerName || matchingDef?.headerName || s.field,
          hide: s.visible === false,
          width: s.width ?? matchingDef?.width,
          minWidth: matchingDef?.minWidth ?? 120,
          flex: matchingDef?.flex,
          sortable: matchingDef?.sortable ?? true,
          filter: matchingDef?.filter ?? true,
          resizable: matchingDef?.resizable ?? true,
          cellRenderer: matchingDef?.cellRenderer ?? this.resolveDefaultCellRenderer(s.field),
          valueGetter: matchingDef?.valueGetter ?? this.resolveDefaultValueGetter(s.field),
          valueFormatter: matchingDef?.valueFormatter ?? this.resolveDefaultValueFormatter(s.field),
        };
      });

      this.activeColumnDefs.set(generatedCols);
    } else if (this.columnDefs().length > 0) {
      this.activeColumnDefs.set([...this.columnDefs()]);
    }
  }

  private resolveDefaultCellRenderer(field: string): any {
    if (field === 'isActive' || field === 'status') {
      return (params: ICellRendererParams) => {
        const isActive = params.value === true || String(params.value).toLowerCase() === 'active';
        const label = isActive ? 'Active' : 'Inactive';
        const cssClass = isActive ? 'status-active' : 'status-inactive';
        return `<span class="status-badge ${cssClass}">${label}</span>`;
      };
    }
    return undefined;
  }

  private resolveDefaultValueGetter(field: string): any {
    if (field === 'codeTypeModule' || field === 'moduleName') {
      return (params: any) => params.data?.moduleName || params.data?.codeTypeModule || '';
    }
    if (field === 'roleName' || field === 'createdByRole' || field === 'role') {
      return (params: any) => params.data?.createdByRole || params.data?.roleName || params.data?.role || '';
    }
    if (field === 'clientId') {
      return (params: any) =>
        params.data?.clientId !== undefined && params.data?.clientId !== null
          ? params.data.clientId
          : '';
    }
    if (field === 'updateAt' || field === 'updatedAt') {
      return (params: any) => params.data?.updateAt || params.data?.updatedAt || '';
    }
    if (field === 'state') {
      return (params: any) => params.data?.state?.nameCode || params.data?.state?.name || params.data?.state || '';
    }
    if (field === 'city') {
      return (params: any) => params.data?.city?.name || params.data?.city || '';
    }
    if (field === 'postalCode') {
      return (params: any) => params.data?.postalCode?.code || params.data?.postalCode || '';
    }
    if (field.includes('.')) {
      return (params: any) => {
        const parts = field.split('.');
        let val = params.data;
        for (const p of parts) {
          if (val == null) return '';
          val = val[p];
        }
        return val != null ? val : '';
      };
    }
    return undefined;
  }

  private resolveDefaultValueFormatter(field: string): any {
    if (field === 'createdAt' || field === 'updateAt' || field === 'updatedAt') {
      return (params: any) => {
        if (!params.value) return '';
        const d = new Date(params.value);
        if (isNaN(d.getTime())) return String(params.value);
        const day = String(d.getDate()).padStart(2, '0');
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const month = months[d.getMonth()];
        const year = String(d.getFullYear()).slice(-2);
        return `${day}-${month}-${year}`;
      };
    }
    return undefined;
  }
}

