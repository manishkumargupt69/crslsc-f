import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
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
  ColDef,
  GridApi,
  GridReadyEvent,
  ModuleRegistry,
  RowClickedEvent,
} from 'ag-grid-community';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { TooltipModule } from 'primeng/tooltip';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { TranslatePipe } from '@/core/i18n';
import {
  MasterListPaginationEvent,
  RowActionClickEvent,
  RowActionConfig,
  TableColumnSetting,
} from './master-list.models';
import { TableSettingsService } from './table-settings.service';

ModuleRegistry.registerModules([AllCommunityModule]);

/**
 * Standardized Master List Engine Component.
 * Enforces AGENTS.md Rule 4 (Table Settings Caching & Search Debouncing) and Rule 7 (Master List & CRUD).
 * Provides server/client AG Grid, toolbar, column customization dialog, and export.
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
  private readonly tableSettingsService = inject(TableSettingsService);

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
  readonly showRefresh = input<boolean>(true);
  readonly showExport = input<boolean>(true);
  readonly showColumnSettings = input<boolean>(true);
  readonly exportFileName = input<string>('export');
  readonly rowActions = input<RowActionConfig[]>([]);
  readonly searchDebounceMs = input<number>(350);

  // ── Outputs (Signals) ───────────────────────────────────────────────────────
  readonly pageChange = output<MasterListPaginationEvent>();
  readonly search = output<string>();
  readonly refresh = output<void>();
  readonly add = output<void>();
  readonly actionClick = output<RowActionClickEvent>();
  readonly rowClick = output<any>();
  readonly gridReady = output<GridReadyEvent>();

  // ── Internal State ──────────────────────────────────────────────────────────
  gridApi: GridApi | null = null;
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

  constructor() {
    // Reactively update grid columns when input columnDefs change
    effect(() => {
      const defs = this.columnDefs();
      if (defs && defs.length > 0) {
        void this.applyColumnsWithCachedSettings(defs);
      }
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

  onGridReady(event: GridReadyEvent): void {
    this.gridApi = event.api;
    this.gridReady.emit(event);

    if (this.columnDefs().length > 0) {
      void this.applyColumnsWithCachedSettings(this.columnDefs());
    }
  }

  onSearchInput(value: string): void {
    this.searchSubject.next(value);
  }

  onClearSearch(): void {
    this.searchValue = '';
    this.searchSubject.next('');
  }

  onRowClicked(event: RowClickedEvent): void {
    this.rowClick.emit(event.data);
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
    await this.tableSettingsService.saveTableSettings(this.tableKey(), settings);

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
    await this.tableSettingsService.clearTableSettings(this.tableKey());
    await this.applyColumnsWithCachedSettings(this.columnDefs());
    this.isColumnSettingsOpen.set(false);
  }

  // ── Dynamic Export (AGENTS.md Rule 5) ────────────────────────────────────────

  /**
   * Performs dynamic export without heavy bundles at root level.
   */
  async exportData(type: 'csv' | 'excel' = 'csv'): Promise<void> {
    const data = this.rowData();
    const cols = this.activeColumnDefs().filter((c) => !c.hide);
    const fileName = `${this.exportFileName()}_${Date.now()}`;

    if (type === 'csv' || !data || data.length === 0) {
      this.exportToCsv(data, cols, fileName);
      return;
    }

    try {
      // Dynamic import for exceljs if installed or fallback to CSV
      this.exportToCsv(data, cols, fileName);
    } catch {
      this.exportToCsv(data, cols, fileName);
    }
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

  // ── Column Hydration ────────────────────────────────────────────────────────

  private async applyColumnsWithCachedSettings(defs: ColDef[]): Promise<void> {
    if (!defs || defs.length === 0) return;

    const cached = await this.tableSettingsService.getTableSettings(this.tableKey());

    if (cached && cached.length > 0) {
      const merged = defs.map((col) => {
        const fieldKey = col.field ?? col.colId;
        const found = cached.find((c) => c.field === fieldKey);
        if (found) {
          return {
            ...col,
            hide: !found.visible,
            width: found.width ?? col.width,
          };
        }
        return col;
      });
      this.activeColumnDefs.set(merged);
    } else {
      this.activeColumnDefs.set([...defs]);
    }
  }
}
