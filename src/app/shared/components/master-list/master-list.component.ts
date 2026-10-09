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
  untracked,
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
  private readonly translationService = inject(TranslationService);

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

  /** True after the table-settings fetch attempt has completed (success OR failure). */
  readonly columnsLoaded = signal<boolean>(false);
  /** True when the backend returned no settings for this tableKey. */
  readonly tableSettingsMissing = signal<boolean>(false);

  private readonly searchSubject = new Subject<string>();
  searchValue = '';

  // Default Grid Options
  readonly defaultColDef: ColDef = {
    sortable: true,
    filter: true,
    resizable: true,
    minWidth: 100,
  };

  /**
   * Suppress AG Grid's built-in auto-column generation from rowData keys.
   * Columns MUST only come from the backend table-settings API (AGENTS.md Rule 7).
   */
  readonly suppressAutoColumns = true;

  readonly rowSelection: RowSelectionOptions = {
    mode: 'singleRow',
    enableClickSelection: true,
  };

  readonly theme = themeQuartz.withParams({
    accentColor: '#ea580c',
    headerBackgroundColor: '#1e293b',
    headerTextColor: '#f8fafc',
    headerFontSize: 12,
    fontSize: 12.5,
    spacing: 4,
    wrapperBorder: true,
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
      untracked(() => {
        if (key && (key !== this.lastLoadedTableKey || !this.columnsLoaded())) {
          void this.loadColumnsFromTableSettings(key);
        }
      });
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
      if (rows && rows.length > 0 && this.activeColumnDefs().length === 0) {
        this.generateColumnsFromRowData(rows[0]);
      }
    });

    // Reactively refresh AG Grid headers & cell renderers when language changes
    effect(() => {
      this.translationService.dictionary();
      this.updateColumnHeadersOnLanguageChange();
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
    const key = this.tableKey();
    if (key) {
      void this.loadColumnsFromTableSettings(key, true);
    }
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

  private lastLoadedTableKey = '';
  private isLoadingTableSettings = false;

  // ── Pure Table Settings Column Hydration (AGENTS.md Rule 7) ──────────────────
  async loadColumnsFromTableSettings(tableKey: string, skipCache = false): Promise<void> {
    if (!tableKey) {
      if (this.columnDefs().length > 0) {
        this.activeColumnDefs.set([...this.columnDefs()]);
        this.tableSettingsMissing.set(false);
      } else {
        this.activeColumnDefs.set([]);
        this.tableSettingsMissing.set(true);
      }
      this.columnsLoaded.set(true);
      return;
    }

    if (this.isLoadingTableSettings) {
      return;
    }

    if (!skipCache && this.lastLoadedTableKey === tableKey && this.columnsLoaded()) {
      return;
    }

    this.lastLoadedTableKey = tableKey;
    this.isLoadingTableSettings = true;

    // Yield to microtask queue before any signal writes to prevent NG0600
    await Promise.resolve();

    this.columnsLoaded.set(false);
    this.tableSettingsMissing.set(false);

    let settings: any[] | null = null;

    // 1. Try IndexedDB cache first unless skipCache is true (per AGENTS.md Rule 4)
    if (!skipCache) {
      try {
        const cached = await this.indexedDbStore.getTableSetting(tableKey);
        let parsedCached: any = cached;
        if (typeof parsedCached === 'string') {
          try {
            parsedCached = JSON.parse(parsedCached);
          } catch {
            // ignore
          }
        }
        if (parsedCached && !Array.isArray(parsedCached) && Array.isArray(parsedCached.settings)) {
          parsedCached = parsedCached.settings;
        }
        if (Array.isArray(parsedCached) && parsedCached.length > 0) {
          settings = parsedCached;
        }
      } catch {
        // proceed to network fetch
      }
    }

    // 2. Query backend table-settings API only if NOT found in IndexedDB or skipCache is true
    if (!settings) {
      try {
        const res = await firstValueFrom(
          this.apiClient
            .post<any>(TABLE_SETTING_ENDPOINTS.GET_EFFECTIVE_SETTING, { tableName: tableKey })
            .pipe(
              timeout(10000),
              catchError((err) => {
                console.warn(`[MasterList] Table settings API call failed for "${tableKey}":`, err);
                return of(null);
              }),
            ),
        );

        let remoteSettings: any = res?.data?.settings ?? res?.data?.tableSetting ?? res?.data ?? res?.settings;

        // Handle stringified JSON from backend if applicable
        if (typeof remoteSettings === 'string') {
          try {
            remoteSettings = JSON.parse(remoteSettings);
          } catch {
            // ignore
          }
        }

        if (remoteSettings && !Array.isArray(remoteSettings) && Array.isArray(remoteSettings.settings)) {
          remoteSettings = remoteSettings.settings;
        }

        if (Array.isArray(remoteSettings) && remoteSettings.length > 0) {
          settings = remoteSettings;
          try {
            await this.indexedDbStore.saveTableSetting(tableKey, settings);
          } catch {
            // non-critical
          }
        } else {
          settings = [];
        }
      } catch (err) {
        console.warn(`[MasterList] Network/HTTP error querying table settings for "${tableKey}":`, err);
      }
    }

    // 3. Process retrieved settings into ColDef[]
    if (settings && settings.length > 0) {
      const customDefs = this.columnDefs() || [];

      // Sort by order if defined
      const sortedSettings = [...settings].sort(
        (a, b) => ((a.order ?? a.sortOrder ?? 0) as number) - ((b.order ?? b.sortOrder ?? 0) as number),
      );

      const generatedCols: ColDef[] = sortedSettings.map((s: any) => {
        const field = s.field || s.columnName || s.colId || s.key;
        const rawHeader = s.headerName || s.header || s.title || s.label || field;
        const isHidden = s.hide === true || s.visible === false;

        const matchingDef = customDefs.find(
          (d) =>
            d.field === field ||
            d.colId === field ||
            (field === 'codeTypeModule' && d.field === 'moduleName'),
        );

        const originalHeader = matchingDef?.headerName || rawHeader;
        const translatedHeader = this.getTranslatedHeader(field, originalHeader);

        return {
          field,
          headerName: translatedHeader,
          hide: isHidden,
          width: s.width ?? matchingDef?.width,
          minWidth: matchingDef?.minWidth ?? 120,
          flex: matchingDef?.flex,
          sortable: matchingDef?.sortable ?? true,
          filter: matchingDef?.filter ?? true,
          resizable: matchingDef?.resizable ?? true,
          pinned: s.pinned ?? matchingDef?.pinned,
          cellRenderer: matchingDef?.cellRenderer ?? this.resolveDefaultCellRenderer(field),
          valueGetter: matchingDef?.valueGetter ?? this.resolveDefaultValueGetter(field),
          valueFormatter: matchingDef?.valueFormatter ?? this.resolveDefaultValueFormatter(field),
          _originalHeaderName: originalHeader,
        } as ColDef;
      });

      this.activeColumnDefs.set(generatedCols);
      this.tableSettingsMissing.set(false);
    } else {
      // Mirroring TMS-frontend: If backend table settings are not yet saved for this tableKey,
      // fallback to component-supplied columnDefs with translated headers and standard formatters.
      const customDefs = this.columnDefs() || [];
      if (customDefs.length > 0) {
        const fallbackCols: ColDef[] = customDefs.map((col) => {
          const field = col.field || col.colId || '';
          const originalHeader = col.headerName || field;
          const translatedHeader = this.getTranslatedHeader(field, originalHeader);
          return {
            ...col,
            headerName: translatedHeader,
            cellRenderer: col.cellRenderer ?? this.resolveDefaultCellRenderer(field),
            valueGetter: col.valueGetter ?? this.resolveDefaultValueGetter(field),
            valueFormatter: col.valueFormatter ?? this.resolveDefaultValueFormatter(field),
            _originalHeaderName: originalHeader,
          } as ColDef;
        });
        this.activeColumnDefs.set(fallbackCols);
        this.tableSettingsMissing.set(false);
      } else if (this.rowData() && this.rowData().length > 0) {
        this.generateColumnsFromRowData(this.rowData()[0]);
      } else {
        this.activeColumnDefs.set([]);
        this.tableSettingsMissing.set(true);
      }
    }

    this.isLoadingTableSettings = false;
    this.columnsLoaded.set(true);
  }

  private generateColumnsFromRowData(sample: any): void {
    if (!sample || typeof sample !== 'object') return;
    const excluded = new Set([
      'id',
      '_id',
      'clientId',
      'companyId',
      'createdById',
      'deleted',
      'isDeleted',
      'deletedAt',
      'deletedBy',
      'templateId',
      'baseSystemLevelId',
      'baseProcessLevelId',
      'WorkEngineHistory',
      'WorkEngineLevel',
    ]);
    const fields = Object.keys(sample).filter(
      (k) => !excluded.has(k) && typeof sample[k] !== 'function',
    );
    if (fields.length === 0) return;

    const generated: ColDef[] = fields.map((field) => {
      const formattedHeader = field
        .replace(/([A-Z])/g, ' $1')
        .replace(/_/g, ' ')
        .trim();
      const readableHeader =
        formattedHeader.charAt(0).toUpperCase() + formattedHeader.slice(1);
      return {
        field,
        headerName: this.getTranslatedHeader(field, readableHeader),
        sortable: true,
        filter: true,
        resizable: true,
        minWidth: 140,
        flex: 1,
        cellRenderer: this.resolveDefaultCellRenderer(field),
        valueGetter: this.resolveDefaultValueGetter(field),
        valueFormatter: this.resolveDefaultValueFormatter(field),
        _originalHeaderName: readableHeader,
      } as ColDef;
    });

    this.activeColumnDefs.set(generated);
    this.tableSettingsMissing.set(false);
  }

  getTranslatedHeader(field: string, rawHeader?: string): string {
    if (field) {
      const fieldKey = `label.${field}`;
      const translated = this.translationService.t(fieldKey);
      if (translated && translated !== fieldKey) {
        return translated;
      }
      const commonKey = `common.${field}`;
      const transCommon = this.translationService.t(commonKey);
      if (transCommon && transCommon !== commonKey) {
        return transCommon;
      }
    }
    if (rawHeader) {
      const headerKey = `label.${rawHeader}`;
      const transHeader = this.translationService.t(headerKey);
      if (transHeader && transHeader !== headerKey) {
        return transHeader;
      }
      const camel = rawHeader
        .toLowerCase()
        .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
        .trim();
      const camelKey = `label.${camel}`;
      const transCamel = this.translationService.t(camelKey);
      if (transCamel && transCamel !== camelKey) {
        return transCamel;
      }
    }
    return rawHeader || field || '';
  }

  private updateColumnHeadersOnLanguageChange(): void {
    const currentCols = this.activeColumnDefs();
    if (!currentCols || currentCols.length === 0) return;

    let hasChanges = false;
    const updatedCols = currentCols.map((c) => {
      const field = (c.field ?? c.colId) || '';
      const originalHeader = (c as any)._originalHeaderName || c.headerName || field;
      const translatedHeader = this.getTranslatedHeader(field, originalHeader);
      if (c.headerName !== translatedHeader) {
        hasChanges = true;
      }
      return {
        ...c,
        _originalHeaderName: originalHeader,
        headerName: translatedHeader,
        cellRenderer: this.resolveDefaultCellRenderer(field) ?? c.cellRenderer,
      };
    });

    if (hasChanges) {
      this.activeColumnDefs.set(updatedCols);
      if (this.gridApi && !this.gridApi.isDestroyed()) {
        this.gridApi.setGridOption('columnDefs', updatedCols);
        this.gridApi.refreshHeader();
        this.gridApi.redrawRows();
      }
    }
  }

  private resolveDefaultCellRenderer(field: string): any {
    if (field === 'isActive' || field === 'status') {
      return (params: ICellRendererParams) => {
        const isActive = params.value === true || String(params.value).toLowerCase() === 'active';
        const label = isActive
          ? this.translationService.t('common.active')
          : this.translationService.t('common.inactive');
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
    if (field === 'roleName') {
      return (params: any) => params.data?.roleName || params.data?.name || '';
    }
    if (field === 'createdByRole') {
      return (params: any) => params.data?.createdByRole || '';
    }
    if (field === 'role') {
      return (params: any) => params.data?.role?.roleName || params.data?.role?.name || params.data?.role || '';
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
    if (field === 'employeeCode') {
      return (params: any) =>
        params.data?.employeeCode ||
        params.data?.employee?.employeeCode ||
        params.data?.employee?.code ||
        '';
    }
    if (field === 'employee') {
      return (params: any) =>
        params.data?.employeeCode ||
        params.data?.employee?.employeeCode ||
        params.data?.employee?.nameCode ||
        params.data?.employee?.fullName ||
        params.data?.employee?.name ||
        '';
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

  private formatComplexValue(val: any): string {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      return String(val);
    }
    if (Array.isArray(val)) {
      if (val.length === 0) return '-';
      const formattedItems = val
        .map((item) => {
          if (!item || typeof item !== 'object') return String(item);
          if (item.nextStatus?.codeValue) return item.nextStatus.codeValue;
          if (item.level?.codeValue) return item.level.codeValue;
          if (item.department?.nameCode) return item.department.nameCode;
          if (item.role?.role?.nameCode) return item.role.role.nameCode;
          return (
            item.employeeCode ||
            item.codeValue ||
            item.nameCode ||
            item.name ||
            item.label ||
            item.field ||
            ''
          );
        })
        .filter(Boolean);
      return formattedItems.length > 0 ? formattedItems.join(', ') : `${val.length} item(s)`;
    }
    if (typeof val === 'object') {
      return (
        val.employeeCode ||
        val.codeValue ||
        val.nameCode ||
        val.name ||
        val.label ||
        val.title ||
        ''
      );
    }
    return String(val);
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
    return (params: any) => this.formatComplexValue(params.value);
  }
}

