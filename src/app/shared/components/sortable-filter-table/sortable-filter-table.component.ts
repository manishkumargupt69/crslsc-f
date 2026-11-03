import {
  Component, Input, Output, EventEmitter, TemplateRef, inject, OnChanges, OnInit, AfterViewInit,
  DoCheck, SimpleChanges, ChangeDetectionStrategy, ViewChild,
  ElementRef, DestroyRef, NgZone, signal, computed, ChangeDetectorRef
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import { TooltipModule } from 'primeng/tooltip';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { Popover, PopoverModule } from 'primeng/popover';
import { PaginatorModule } from 'primeng/paginator';
import { CheckboxModule } from 'primeng/checkbox';

/** Column definition — pass an array to [columns]. */
export interface SortableFilterColumn {
  key: string;
  header: string;
  /** Custom display-string resolver. Falls back to String(row[key]). */
  getValue?: (row: any) => string;
  sortable?: boolean;
  filterable?: boolean;
  minWidth?: string;
  width?: string;
  maxWidth?: string;
  align?: 'left' | 'center' | 'right';
  /**
   * Controls cell text-wrapping. Defaults to true (wrap at word boundaries
   * and commas). Set false to keep the cell on one line (nowrap).
   */
  wrap?: boolean;
  type?: 'text' | 'checkbox';
  showHeaderCheckbox?: boolean;
}

interface SortLevel {
  key: string;
  dir: 'asc' | 'desc';
}

/** Shape of each row emitted by processedData. */
export interface ProcessedRow {
  row: any;
  originalIndex: number;
  displayValues: string[];
}

/**
 * Generic reusable table with:
 * - Popup-based per-column filter with 150ms debounce (responsive typing)
 * - Multi-level Excel-style sorting with smart type-aware comparison
 * - Angular Signals + computed for zero-waste CD (only recalculates when state changes)
 * - Pre-computed display-value matrix: O(1) lookups during filter/sort/render
 *   (getValue() called once per row per column when data arrives, never again)
 *
 * Note: signals are exposed as plain TypeScript getters so the template type-checker
 * sees concrete types (boolean, ProcessedRow[], string|null) rather than Signal<T>.
 * Angular's reactive context still tracks the underlying signal reads correctly.
 */
@Component({
  selector: 'app-sortable-filter-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, TooltipModule, ButtonModule, InputTextModule, PopoverModule, PaginatorModule, CheckboxModule],
  templateUrl: './sortable-filter-table.component.html',
  styleUrl: './sortable-filter-table.component.scss'
})
export class SortableFilterTableComponent implements OnChanges, OnInit, AfterViewInit, DoCheck {
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ngZone = inject(NgZone);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input({ required: true }) data: any[] = [];
  @Input({ required: true }) columns: SortableFilterColumn[] = [];
  @Input() actionTemplate: TemplateRef<{ $implicit: any; origIdx: number; isLast?: boolean; isFirst?: boolean; rowIndex?: number }> | null = null;
  @Input() actionHeader: string = '';
  @Input() cellTemplates: { [key: string]: TemplateRef<any> } = {};
  @Input() headerTemplates: { [key: string]: TemplateRef<any> } = {};
  @Input() emptyMessage: string = '';
  /** Rows visible before scroll kicks in when paginator is false. Default: 10. */
  @Input() rowsVisible = 10;
  /** Controls visibility of Excel download button. Default: false. Set [download]="true", [showExport]="true", or [export]="true" to enable. */
  @Input() download = false;
  @Input() showExport = false;
  @Input() export = false;
  @Input() showExcelDownload = false;

  get canExport(): boolean {
    return this.download || this.showExport || this.export || this.showExcelDownload;
  }

  @Input() exportFileName = 'export-data';
  /** Enables Excel-style draggable column resizing on table header borders. Default: true. */
  @Input() resizableColumns = true;

  /** Controls local pagination. Default: false (scrolling mode). Set [isPagination]="true" or [paginator]="true" to enable pagination. */
  @Input() paginator = false;
  @Input() isPagination = false;
  /** Initial rows per page when paginator is enabled. Default: 10. */
  @Input() rows = 10;
  /** Options for rows per page dropdown. Default: [10, 20, 50, 100]. */
  @Input() rowsPerPageOptions: number[] = [10, 20, 50, 100];
  /** Controls whether multi-sort is enabled (allows sorting 2 or more columns simultaneously). Default: true. */
  @Input() multiSort = true;

  get isPaginator(): boolean {
    return this.paginator || this.isPagination;
  }

  /**
   * When true, the action column (rightmost) is pinned to the right edge
   * of the scroll container — it stays visible as data columns scroll left.
   * Has no effect when `actionTemplate` is null.
   */
  @Input() frozenActionColumn = false;
  @Input() actionColumnWidth: string = 'auto';
  @Input() showActionColumn: boolean = true;
  @Input() hasRowAction?: (row: any, origIdx: number) => boolean;

  get isActionColumnVisible(): boolean {
    if (!this.actionTemplate || !this.showActionColumn) {
      return false;
    }
    // If inline add or edit is active, action buttons (Save / Cancel) are present
    if (this.editingRowIndex !== null && this.editingRowIndex !== undefined) {
      return true;
    }
    // If row-level predicate is provided, check if at least one row has an action
    if (this.hasRowAction) {
      const rows = this.data;
      if (!rows || rows.length === 0) {
        return false;
      }
      return rows.some((row, idx) => this.hasRowAction!(row, idx));
    }
    return true;
  }

  @Input() footerTemplate: TemplateRef<any> | null = null;
  @Input() addRowTemplate: TemplateRef<any> | null = null;
  @Input() addRowPosition: 'top' | 'bottom' = 'top';
  @Input() rowEditTemplate: TemplateRef<{ $implicit: any; origIdx: number; rowIndex: number; isLast?: boolean; isFirst?: boolean }> | null = null;
  @Input() editingRowIndex: number | null = null;
  @Input() rowClass?: (row: any, origIdx: number) => string | { [key: string]: boolean } | null;

  @Input() headerCheckboxState: boolean = false;
  @Input() headerCheckboxDisabled: boolean = false;
  @Input() rowClickable: boolean = false;
  @Output() headerCheckboxToggle = new EventEmitter<boolean>();
  @Output() rowClick = new EventEmitter<any>();

  @ViewChild('filterPopover') filterPopover!: Popover;
  @ViewChild('scrollContainer', { read: ElementRef }) private scrollContainer?: ElementRef;

  // ── Private signals ─────────────────────────────────────────────────────────
  private readonly _data = signal<any[]>([]);
  private readonly _columns = signal<SortableFilterColumn[]>([]);
  /**
   * Pre-computed display matrix: [rowIndex][columnIndex] = display string.
   * Built once in ngOnChanges. Filter/sort/render all use O(1) array lookups.
   */
  private readonly _displayValueMatrix = signal<string[][]>([]);
  private readonly _columnKeyToIndexMap = signal<Map<string, number>>(new Map());

  private readonly _columnFilterMap = signal<Record<string, string>>({});
  private readonly _sortLevels = signal<SortLevel[]>([]);
  private readonly _activeFilterColumnKey = signal<string | null>(null);

  private readonly _firstRowIndex = signal<number>(0);
  private readonly _pageSize = signal<number>(10);

  // ── Private computed (not exposed directly to template) ─────────────────────
  private readonly _hasActiveFilters = computed(() =>
    Object.values(this._columnFilterMap()).some(filterValue => !!(filterValue?.trim()))
  );

  private readonly _hasActiveSort = computed(() => this._sortLevels().length > 0);

  /**
   * Recalculates ONLY when _columnFilterMap, _sortLevels, or data signals change.
   * Supports multi-level sorting across 2 or more columns with type-aware comparison.
   */
  private readonly _processedRows = computed<ProcessedRow[]>(() => {
    const sourceData = this._data();
    const displayMatrix = this._displayValueMatrix();
    const columnDefinitions = this._columns();
    const activeColumnFilters = this._columnFilterMap();
    const activeSortLevels = this._sortLevels();
    const keyToIndexMap = this._columnKeyToIndexMap();
    const columnDefinitionMap = new Map(columnDefinitions.map(column => [column.key, column]));

    let sortedRowIndices = Array.from({ length: sourceData.length }, (_, index) => index);

    // Apply per-column contains filter
    for (const column of columnDefinitions) {
      const filterSearchTerm = (activeColumnFilters[column.key] ?? '').trim().toLowerCase();
      if (!filterSearchTerm) continue;

      const columnIndex = keyToIndexMap.get(column.key);
      if (columnIndex === undefined) continue;

      sortedRowIndices = sortedRowIndices.filter(rowIndex =>
        (displayMatrix[rowIndex]?.[columnIndex] ?? '').toLowerCase().includes(filterSearchTerm)
      );
    }

    // Apply multi-level sort across 2 or more columns
    if (activeSortLevels.length > 0) {
      sortedRowIndices.sort((rowIndexA, rowIndexB) => {
        for (const sortLevel of activeSortLevels) {
          const column = columnDefinitionMap.get(sortLevel.key);
          const columnIndex = keyToIndexMap.get(sortLevel.key);
          if (!column || columnIndex === undefined) continue;

          let rowValueA: any;
          let rowValueB: any;

          if (column.getValue) {
            rowValueA = displayMatrix[rowIndexA]?.[columnIndex] ?? '';
            rowValueB = displayMatrix[rowIndexB]?.[columnIndex] ?? '';
          } else {
            const rawRowValueA = this.getNestedValue(sourceData[rowIndexA], sortLevel.key);
            const rawRowValueB = this.getNestedValue(sourceData[rowIndexB], sortLevel.key);
            rowValueA = rawRowValueA !== undefined ? rawRowValueA : (displayMatrix[rowIndexA]?.[columnIndex] ?? '');
            rowValueB = rawRowValueB !== undefined ? rawRowValueB : (displayMatrix[rowIndexB]?.[columnIndex] ?? '');
          }

          const comparisonResult = this.compareValues(rowValueA, rowValueB, sortLevel.dir);
          if (comparisonResult !== 0) {
            return comparisonResult;
          }
        }
        return 0;
      });
    }

    return sortedRowIndices.map(rowIndex => ({
      row: sourceData[rowIndex],
      originalIndex: rowIndex,
      displayValues: displayMatrix[rowIndex] ?? []
    }));
  });

  private readonly _paginatedRows = computed<ProcessedRow[]>(() => {
    const allProcessedRows = this._processedRows();
    if (!this.isPaginator) return allProcessedRows;

    const currentPageSize = this._pageSize();
    let startRowIndex = this._firstRowIndex();

    if (startRowIndex >= allProcessedRows.length && allProcessedRows.length > 0) {
      startRowIndex = Math.max(0, Math.floor((allProcessedRows.length - 1) / currentPageSize) * currentPageSize);
      setTimeout(() => this._firstRowIndex.set(startRowIndex), 0);
    }

    return allProcessedRows.slice(startRowIndex, startRowIndex + currentPageSize);
  });

  // ── Public getters — template reads these, Angular tracks underlying signals ──
  get hasActiveFilters(): boolean { return this._hasActiveFilters(); }
  get hasActiveSort(): boolean { return this._hasActiveSort(); }
  get processedData(): ProcessedRow[] { return this._processedRows(); }
  get displayedRows(): ProcessedRow[] { return this._paginatedRows(); }
  get activeFilterCol(): string | null { return this._activeFilterColumnKey(); }
  get activeFilterColumnKey(): string | null { return this._activeFilterColumnKey(); }
  get first(): number { return this._firstRowIndex(); }
  get currentRows(): number { return this._pageSize(); }

  // ── Debounce for filter input ──────────────────────────────────────────────
  private readonly _columnFilterSubject = new Subject<{ columnKey: string; filterValue: string }>();
  /**
   * Pending (typed-but-not-yet-committed) filter values.
   * Kept separate from _columnFilterMap so the popup input shows the current
   * typed value even while the 150ms debounce timer is still running.
   */
  private readonly _pendingFilterValues = new Map<string, string>();

  ngOnInit(): void {
    this._pageSize.set(this.rows);
    this._columnFilterSubject.pipe(
      debounceTime(150),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(({ columnKey, filterValue }) => {
      this._firstRowIndex.set(0);
      this._columnFilterMap.update(currentFilters => {
        if (!filterValue.trim()) {
          const updatedFilters = { ...currentFilters };
          delete updatedFilters[columnKey];
          return updatedFilters;
        }
        return { ...currentFilters, [columnKey]: filterValue };
      });
    });
  }

  recomputeData(): void {
    const sourceData = Array.isArray(this.data) ? this.data : [];
    const columnDefinitions = Array.isArray(this.columns) ? this.columns : [];
    const keyToIndexMap = new Map<string, number>(columnDefinitions.map((col, index) => [col.key, index]));
    const precomputedMatrix = sourceData.map(rowData =>
      columnDefinitions.map(column => this.rawDisplayValue(column, rowData))
    );

    this._columnKeyToIndexMap.set(keyToIndexMap);
    this._displayValueMatrix.set(precomputedMatrix);
    this._data.set(sourceData);
    this._columns.set(columnDefinitions);

    // Re-apply scroll height after Angular renders the new rows
    this.ngZone.runOutsideAngular(() =>
      requestAnimationFrame(() => this.applyScrollHeight())
    );
  }

  refresh(): void {
    this.recomputeData();
  }

  getRowClass(row: any, origIdx: number): any {
    const classes: any = {};
    if (this.rowClickable) {
      classes['cursor-pointer hover:bg-gray-50 transition-colors'] = true;
    }
    if (this.rowClass) {
      const custom = this.rowClass(row, origIdx);
      if (typeof custom === 'string') {
        classes[custom] = true;
      } else if (custom && typeof custom === 'object') {
        Object.assign(classes, custom);
      }
    }
    return classes;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['rows'] && changes['rows'].currentValue) {
      this._pageSize.set(changes['rows'].currentValue);
    }
    if (changes['data'] || changes['columns'] || changes['editingRowIndex']) {
      this._firstRowIndex.set(0);
      this.recomputeData();
    }
  }

  ngDoCheck(): void {
    if (Array.isArray(this.data) && this.data.length !== this._data().length) {
      this.recomputeData();
    }
  }

  ngAfterViewInit(): void {
    this.ngZone.runOutsideAngular(() =>
      requestAnimationFrame(() => this.applyScrollHeight())
    );
  }

  /**
   * Measures the actual rendered row + header height and sets max-height
   * on the scroll container so exactly rowsVisible rows are visible when paginator is false.
   */
  private applyScrollHeight(): void {
    if (!this.scrollContainer || this.paginator) return;
    const scrollElement = this.scrollContainer.nativeElement as HTMLElement;
    if (this.rowsVisible <= 0) {
      scrollElement.style.maxHeight = 'none';
      scrollElement.style.height = '100%';
      return;
    }
    const tableHeaderElement = scrollElement.querySelector('thead') as HTMLElement | null;
    const firstBodyRowElement = scrollElement.querySelector('tbody tr') as HTMLElement | null;
    if (!tableHeaderElement) return;

    const headerHeight = tableHeaderElement.getBoundingClientRect().height;
    const rowHeight = firstBodyRowElement ? firstBodyRowElement.getBoundingClientRect().height : 28;
    scrollElement.style.maxHeight = `${Math.ceil(headerHeight + rowHeight * this.rowsVisible)}px`;
  }

  trackByOriginalIndex(_index: number, processedRow: ProcessedRow): number {
    return processedRow.originalIndex;
  }
  /** Alias for backward compatibility */
  trackByOrigIdx = this.trackByOriginalIndex;

  onPageChange(event: { first?: number; rows?: number }): void {
    this._firstRowIndex.set(event.first ?? 0);
    if (event.rows !== undefined && event.rows !== this._pageSize()) {
      this._pageSize.set(event.rows);
    }
  }

  // ── Filter API ─────────────────────────────────────────────────────────────
  onFilterIconClick(columnKey: string, event: Event): void {
    event.stopPropagation();
    this._activeFilterColumnKey.set(columnKey);
    this.filterPopover.toggle(event);
    setTimeout(() => {
      (document.querySelector('.sft-popup-input') as HTMLInputElement | null)?.focus();
    }, 60);
  }

  getActiveColumnHeader(): string {
    return this._columns().find(col => col.key === this._activeFilterColumnKey())?.header ?? '';
  }
  /** Alias for template compatibility */
  getActiveColHeader(): string {
    return this.getActiveColumnHeader();
  }

  getPendingFilterValue(columnKey: string | null): string {
    if (!columnKey) return '';
    return this._pendingFilterValues.get(columnKey) ?? this._columnFilterMap()[columnKey] ?? '';
  }

  getFilterValue(columnKey: string): string {
    return this._columnFilterMap()[columnKey] ?? '';
  }

  onFilterTyped(columnKey: string | null, filterValue: string): void {
    if (!columnKey) return;
    this._pendingFilterValues.set(columnKey, filterValue);
    this._columnFilterSubject.next({ columnKey, filterValue });
  }

  clearFilter(columnKey: string | null): void {
    if (!columnKey) return;
    this._pendingFilterValues.delete(columnKey);
    this._firstRowIndex.set(0);
    this._columnFilterMap.update(currentFilters => {
      const updatedFilters = { ...currentFilters };
      delete updatedFilters[columnKey];
      return updatedFilters;
    });
  }

  clearAllFilters(): void {
    this._pendingFilterValues.clear();
    this._firstRowIndex.set(0);
    this._columnFilterMap.set({});
  }

  isFiltered(columnKey: string): boolean {
    return !!(this._columnFilterMap()[columnKey]?.trim());
  }

  // ── Sort API ───────────────────────────────────────────────────────────────
  /**
   * Toggles sort on a column.
   * If multiSort is enabled (default: true) or event is Shift/Ctrl-click,
   * adds or toggles column in multi-sort hierarchy across 2 or more columns.
   */
  toggleSort(columnKey: string, event?: Event | MouseEvent): void {
    if (event) {
      event.stopPropagation();
    }
    const isModifierKeyPressed = event instanceof MouseEvent && (event.shiftKey || event.ctrlKey);
    const allowMultiSort = this.multiSort || isModifierKeyPressed;

    this._sortLevels.update(currentSortLevels => {
      const existingSortIndex = currentSortLevels.findIndex(sortLevel => sortLevel.key === columnKey);

      if (!allowMultiSort) {
        if (existingSortIndex === -1) return [{ key: columnKey, dir: 'asc' }];
        if (currentSortLevels[existingSortIndex].dir === 'asc') return [{ key: columnKey, dir: 'desc' }];
        return [];
      }

      // Multi-sort mode (supports 2 or more columns simultaneously)
      if (existingSortIndex === -1) {
        return [...currentSortLevels, { key: columnKey, dir: 'asc' }];
      }
      if (currentSortLevels[existingSortIndex].dir === 'asc') {
        return currentSortLevels.map((sortLevel, index) =>
          index === existingSortIndex ? { ...sortLevel, dir: 'desc' as const } : sortLevel
        );
      }
      return currentSortLevels.filter((_, index) => index !== existingSortIndex);
    });
  }

  clearAllSorts(): void {
    this._sortLevels.set([]);
  }

  getSortDirection(columnKey: string): 'asc' | 'desc' | null {
    return this._sortLevels().find(sortLevel => sortLevel.key === columnKey)?.dir ?? null;
  }
  /** Alias for template compatibility */
  getSortDir(columnKey: string): 'asc' | 'desc' | null {
    return this.getSortDirection(columnKey);
  }

  getSortOrderBadge(columnKey: string): number | null {
    const activeSortLevels = this._sortLevels();
    if (activeSortLevels.length <= 1) return null;

    const sortLevelIndex = activeSortLevels.findIndex(sortLevel => sortLevel.key === columnKey);
    return sortLevelIndex >= 0 ? sortLevelIndex + 1 : null;
  }

  getSortIconClass(columnKey: string): string {
    const direction = this.getSortDirection(columnKey);
    if (!direction) return 'pi pi-sort-alt sft-icon--neutral';
    return direction === 'asc' ? 'pi pi-sort-amount-up sft-icon--active' : 'pi pi-sort-amount-down sft-icon--active';
  }

  getSortTooltip(column: SortableFilterColumn): string {
    const direction = this.getSortDirection(column.key);
    const orderBadge = this.getSortOrderBadge(column.key);
    const headerName = column.header || column.key;

    if (!direction) {
      return this.t('tooltips.sortByColumn', `Sort by ${headerName}`);
    }

    const priorityText = orderBadge ? ` (Priority ${orderBadge})` : '';

    if (direction === 'asc') {
      return this.t(
        'tooltips.sortedAsc',
        `Sorted by ${headerName} ascending${priorityText} — click to sort descending`
      );
    }

    return this.t(
      'tooltips.sortedDesc',
      `Sorted by ${headerName} descending${priorityText} — click to remove sort`
    );
  }

  // ── Helper Utilities ────────────────────────────────────────────────────────
  private getNestedValue(targetObject: any, propertyPath: string): any {
    if (!targetObject || !propertyPath) return undefined;
    if (typeof targetObject.get === 'function') {
      const formControlValue = targetObject.get(propertyPath)?.value;
      if (formControlValue !== undefined) return formControlValue;
    }
    if (propertyPath in targetObject) return targetObject[propertyPath];

    const propertySegments = propertyPath.split('.');
    let currentObject = targetObject;
    for (const segment of propertySegments) {
      if (currentObject == null) return undefined;
      currentObject = currentObject[segment];
    }
    return currentObject;
  }

  private compareValues(firstValue: any, secondValue: any, sortDirection: 'asc' | 'desc'): number {
    const isFirstEmpty = firstValue === null || firstValue === undefined || firstValue === '';
    const isSecondEmpty = secondValue === null || secondValue === undefined || secondValue === '';

    if (isFirstEmpty && isSecondEmpty) return 0;
    if (isFirstEmpty) return 1;
    if (isSecondEmpty) return -1;

    let comparisonResult = 0;

    // Check if both values are numbers or numeric strings (e.g. 100 vs 20, "100" vs "20", "1,250.50" vs "300")
    const firstNumericValue = typeof firstValue === 'number'
      ? firstValue
      : (typeof firstValue === 'string' && firstValue.trim() !== '' && !isNaN(Number(firstValue.replace(/,/g, '')))
        ? Number(firstValue.replace(/,/g, ''))
        : NaN);

    const secondNumericValue = typeof secondValue === 'number'
      ? secondValue
      : (typeof secondValue === 'string' && secondValue.trim() !== '' && !isNaN(Number(secondValue.replace(/,/g, '')))
        ? Number(secondValue.replace(/,/g, ''))
        : NaN);

    if (!isNaN(firstNumericValue) && !isNaN(secondNumericValue)) {
      comparisonResult = firstNumericValue < secondNumericValue ? -1 : (firstNumericValue > secondNumericValue ? 1 : 0);
    } else if (firstValue instanceof Date && secondValue instanceof Date) {
      comparisonResult = firstValue.getTime() - secondValue.getTime();
    } else {
      const firstStringValue = String(firstValue).trim();
      const secondStringValue = String(secondValue).trim();
      const firstParsedDate = isNaN(Number(firstStringValue)) ? Date.parse(firstStringValue) : NaN;
      const secondParsedDate = isNaN(Number(secondStringValue)) ? Date.parse(secondStringValue) : NaN;

      if (!isNaN(firstParsedDate) && !isNaN(secondParsedDate)) {
        comparisonResult = firstParsedDate < secondParsedDate ? -1 : (firstParsedDate > secondParsedDate ? 1 : 0);
      } else {
        comparisonResult = firstStringValue.localeCompare(secondStringValue, undefined, { numeric: true, sensitivity: 'base' });
      }
    }

    return sortDirection === 'asc' ? comparisonResult : -comparisonResult;
  }

  private rawDisplayValue(column: SortableFilterColumn, rowData: any): string {
    if (column.getValue) {
      try { return column.getValue(rowData) ?? ''; } catch { return ''; }
    }
    const extractedValue = this.getNestedValue(rowData, column.key);
    return (extractedValue != null && typeof extractedValue !== 'object') ? String(extractedValue) : '';
  }

  getEmptyColspan(): number {
    return (this.columns?.length ?? 0) + (this.isActionColumnVisible ? 1 : 0);
  }

  async exportToExcel(): Promise<void> {
    try {
      const exportRows = this.processedData;
      if (!exportRows || exportRows.length === 0) return;

      const excelModule: any = await import('exceljs');
      const WorkbookClass = excelModule.Workbook || excelModule.default?.Workbook || (excelModule.default as any);
      if (!WorkbookClass) {
        console.error('ExcelJS Workbook class could not be loaded.');
        return;
      }

      const workbook = new WorkbookClass();
      const worksheet = workbook.addWorksheet('Data');

      const columnHeaders = this.columns.map(column => column.header);
      const headerRow = worksheet.addRow(columnHeaders);

      headerRow.eachCell((cell: any) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF1565C0' }
        };
      });

      exportRows.forEach(processedRow => {
        worksheet.addRow(processedRow.displayValues);
      });

      this.columns.forEach((column, columnIndex) => {
        const maxContentLength = Math.max(
          (column.header || '').length,
          ...exportRows.map(processedRow => (processedRow.displayValues[columnIndex] || '').length)
        );
        worksheet.getColumn(columnIndex + 1).width = Math.min(Math.max(maxContentLength + 4, 12), 40);
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${this.exportFileName || 'export-data'}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export Excel file:', err);
    }
  }

  // ── Excel-like column resizing ───────────────────────────────────────────
  private resizingColumn: SortableFilterColumn | null = null;
  private resizeStartX = 0;
  private resizeStartWidth = 0;

  getCellContentMaxWidth(column: SortableFilterColumn): string | null {
    if (column.type === 'checkbox') {
      return null;
    }
    const targetWidth = column.width || column.maxWidth;
    if (targetWidth) {
      const trimmed = String(targetWidth).trim();
      if (/^\d+(\.\d+)?$/.test(trimmed)) {
        return `calc(${trimmed}px - 0.9rem)`;
      }
      return `calc(${trimmed} - 0.9rem)`;
    }
    if (column.minWidth) {
      const trimmedMin = String(column.minWidth).trim();
      const numMatch = trimmedMin.match(/^(\d+(?:\.\d+)?)/);
      if (numMatch && parseFloat(numMatch[1]) > 150) {
        return `calc(${trimmedMin} - 0.9rem)`;
      }
    }
    return null;
  }

  onColResizeStart(column: SortableFilterColumn, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.resizingColumn = column;
    this.resizeStartX = event.clientX;
    const thElement = (event.target as HTMLElement).closest('th');
    this.resizeStartWidth = thElement ? thElement.getBoundingClientRect().width : 80;

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMouseMove = (e: MouseEvent) => {
      if (!this.resizingColumn) return;
      const delta = e.clientX - this.resizeStartX;
      const newWidth = Math.max(30, Math.round(this.resizeStartWidth + delta));
      this.resizingColumn.width = `${newWidth}px`;
      this.resizingColumn.minWidth = `${newWidth}px`;
      this.resizingColumn.maxWidth = `${newWidth}px`;
      this._columns.set([...this.columns]);
      this.cdr.markForCheck();
    };

    const onMouseUp = () => {
      this.resizingColumn = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }

  onColAutoFit(column: SortableFilterColumn, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    delete column.width;
    delete column.minWidth;
    delete column.maxWidth;
    this._columns.set([...this.columns]);
    this.cdr.markForCheck();
  }
}
