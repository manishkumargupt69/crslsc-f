import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  ElementRef,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
  forwardRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { HttpHeaders } from '@angular/common/http';
import { ApiClientService } from '@/core/api/api-client.service';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { ClickOutsideDirective } from '../directives/click-outside.directive';
import { getEffectiveBoundaries } from '@/core/services/dropdown-auto-position.service';

@Component({
  selector: 'app-lazy-multiselect-dropdown',
  standalone: true,
  imports: [CommonModule, FormsModule, ClickOutsideDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lazy-multiselect-dropdown.component.html',
  styleUrl: './lazy-multiselect-dropdown.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => LazyMultiselectDropdownComponent),
      multi: true,
    },
  ],
})
export class LazyMultiselectDropdownComponent
  implements OnInit, OnChanges, OnDestroy, ControlValueAccessor {
  // ------------------------------------------------------------------ inputs
  @Input() endpoint: string = '';
  @Input() payload: any = {};
  @Input() headers?: HttpHeaders | Record<string, string | string[]>;
  @Input() optionLabel: string = 'label';
  @Input() optionValue: string = 'value';
  @Input() placeholder: string = 'Select';
  @Input() disabled: boolean = false;
  /**
   * Readonly mode: chips are visible, panel cannot be opened, remove/clear buttons are hidden.
   * Unlike disabled, the form control value IS still submitted and NOT greyed-out.
   */
  @Input() readonly: boolean = false;
  /** Array of selected values (ids / keys). Supports two-way [(value)] binding. */
  @Input() value: any[] = [];
  /** Used as labelField for the contains-search filter (falls back to payload.sortBy). */
  @Input() labelField: string = '';
  /**
   * Pre-loaded option objects for the currently selected values.
   * Pass these on edit/view so chips appear immediately without waiting for API.
   * Shape: Array<{[optionValue]: ..., [optionLabel]: ...}>
   */
  @Input() selectedOptionsData: any[] = [];
  @Output() valueChange = new EventEmitter<any[]>();
  /** Emits the full array of currently selected option objects. */
  @Output() optionSelect = new EventEmitter<any[]>();
  @Input() responseTransform?: (res: any) => any[];
  /**
   * Optional custom filter factory for backend searching.
   * Receives the search term and returns a filter object to merge into payload.filters.
   */
  @Input() customSearchFilter?: (searchTerm: string) => any;
  /**
   * Optional custom predicate to filter already-loaded options client-side.
   * Receives (option, searchTerm) and returns boolean.
   */
  @Input() clientFilterFn?: (option: any, searchTerm: string) => boolean;
  @Input() appendToBody: boolean = true;
  @Input() showClear: boolean = true;
  @Input() maxSelectedLabels: number = 1;
  @Input() selectedItemsLabel: string = '{0} selected';
  /** Maximum chips shown in the trigger before "+N more" badge. 0 = unlimited. */
  @Input() maxVisibleChips: number = 7;

  // --------------------------------------------------------------- view refs
  @ViewChild('triggerRef') triggerRef!: ElementRef;
  @ViewChild('searchInput') searchInput!: ElementRef;
  @ViewChild('chipsArea') chipsAreaRef!: ElementRef<HTMLElement>;

  @ViewChild('panelRef') set panelRef(element: ElementRef | undefined) {
    if (element && this.appendToBody) {
      if (this.teleportedPanel === element.nativeElement && element.nativeElement.parentNode === document.body) {
        return;
      }
      this.teleportedPanel = element.nativeElement;
      if (element.nativeElement.parentNode !== document.body) {
        document.body.appendChild(element.nativeElement);
      }
    }
  }

  // --------------------------------------------------------- CVA callbacks
  onChangeCallback: any = () => { };
  onTouchedCallback: any = () => { };

  // --------------------------------------------------------- private state
  private teleportedPanel: HTMLElement | null = null;
  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();
  private previousPayload: string = '';
  private requestVersion = 0;
  private currentSearchFetchedCount = 0;

  // ------------------------------------------------------- template-facing state
  panelPosition: any = {};
  openAbove: boolean = false;
  /** Full cache of every option ever fetched (de-duped). */
  allLoadedOptions: any[] = [];
  /** Client-filtered slice of allLoadedOptions shown in the list. */
  options: any[] = [];
  /** Currently selected option objects (used to render chips). */
  selectedOptions: any[] = [];
  isOpen: boolean = false;
  searchText: string = '';
  isLoading: boolean = false;
  page: number = 1;
  limit: number = 10;
  totalRecords: number = 0;
  hasMore: boolean = true;

  constructor(
    private apiClient: ApiClientService,
    private cdr: ChangeDetectorRef
  ) { }

  // ===========================================================
  // ControlValueAccessor
  // ===========================================================

  private normalizeIncomingValues(value: any): any[] {
    const rawArr = Array.isArray(value) ? value : value != null ? [value] : [];
    return rawArr
      .map((v) => (v && typeof v === 'object' ? this.getValueByPath(v, this.optionValue) ?? v : v))
      .filter((v) => v !== null && v !== undefined && v !== '');
  }

  writeValue(value: any): void {
    this.value = this.normalizeIncomingValues(value);
    this.seedSelectedOptionsData();
    this.syncSelectedOptions();
    this.applyClientFilter();
    this.cdr.markForCheck();
  }

  registerOnChange(fn: any): void {
    this.onChangeCallback = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouchedCallback = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    if (this.disabled) this.isOpen = false;
    this.cdr.markForCheck();
  }

  // ===========================================================
  // Lifecycle
  // ===========================================================

  ngOnInit(): void {
    this.searchSubject
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((term) => this.resetAndLoad(term));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.teleportedPanel && this.teleportedPanel.parentNode === document.body) {
      document.body.removeChild(this.teleportedPanel);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['disabled'] && this.disabled) {
      this.isOpen = false;
      this.searchText = '';
      this.options = [];
      this.allLoadedOptions = [];
      this.page = 1;
      this.hasMore = true;
    }

    if (changes['payload']) {
      const newPayload = JSON.stringify(this.payload);
      if (newPayload !== this.previousPayload) {
        this.previousPayload = newPayload;
        this.options = [];
        this.allLoadedOptions = [];
        this.page = 1;
        this.hasMore = true;
        this.seedSelectedOptionsData();
        this.syncSelectedOptions();
        this.applyClientFilter();
      }
    }

    if (changes['value']) {
      this.value = this.normalizeIncomingValues(this.value);
      this.seedSelectedOptionsData();
      this.syncSelectedOptions();
      this.applyClientFilter();
    }

    if (changes['headers']) {
      this.options = [];
      this.allLoadedOptions = [];
      this.page = 1;
      this.hasMore = true;
      this.seedSelectedOptionsData();
      this.syncSelectedOptions();
      this.applyClientFilter();
    }

    if (changes['selectedOptionsData']) {
      this.seedSelectedOptionsData();
      this.syncSelectedOptions();
      this.applyClientFilter();
    }

    this.cdr.markForCheck();
  }

  // ===========================================================
  // Utilities
  // ===========================================================

  getValueByPath(source: any, path: string): any {
    if (!source || !path) return undefined;
    if (!path.includes('.')) return source[path];
    return path
      .split('.')
      .reduce((cur: any, key: string) => (cur == null ? undefined : cur[key]), source);
  }

  private buildContainsFilter(fieldPath: string, searchTerm: string): any {
    if (!fieldPath || !searchTerm) return {};
    if (!fieldPath.includes('.')) return { [fieldPath]: { contains: searchTerm } };
    const keys = fieldPath.split('.');
    const root: any = {};
    let cursor = root;
    keys.forEach((key, index) => {
      if (index === keys.length - 1) {
        cursor[key] = { contains: searchTerm };
        return;
      }
      cursor[key] = cursor[key] || {};
      cursor = cursor[key];
    });
    return root;
  }

  private deepMerge(target: any, source: any): any {
    if (!source || typeof source !== 'object') return target;
    const output = Array.isArray(target) ? [...target] : { ...(target || {}) };
    Object.keys(source).forEach((key) => {
      const sv = source[key];
      const tv = output[key];
      if (
        sv && typeof sv === 'object' && !Array.isArray(sv) &&
        tv && typeof tv === 'object' && !Array.isArray(tv)
      ) {
        output[key] = this.deepMerge(tv, sv);
        return;
      }
      output[key] = sv;
    });
    return output;
  }

  private mergeIntoAll(newItems: any[]): void {
    const seen = new Set(
      this.allLoadedOptions.map((o) => String(this.getValueByPath(o, this.optionValue)))
    );
    for (const item of newItems) {
      const val = String(this.getValueByPath(item, this.optionValue));
      if (!seen.has(val)) {
        seen.add(val);
        this.allLoadedOptions.push(item);
      }
    }
  }

  private seedSelectedOptionsData(): void {
    if (!this.value?.length || !this.selectedOptionsData?.length) return;
    const validSeeds = this.selectedOptionsData.filter((sd) => {
      const sdVal = this.getValueByPath(sd, this.optionValue);
      return sdVal != null && this.value.some((v) => String(v) === String(sdVal));
    });
    if (validSeeds.length) this.mergeIntoAll(validSeeds);
  }

  private applyClientFilter(): void {
    if (!this.searchText) {
      this.options = [...this.allLoadedOptions];
      return;
    }
    const lower = this.searchText.toLowerCase();
    this.options = this.allLoadedOptions.filter((opt) => {
      if (this.clientFilterFn) {
        return this.clientFilterFn(opt, lower);
      }
      const label = String(this.getValueByPath(opt, this.optionLabel) ?? '').toLowerCase();
      return label.includes(lower);
    });
  }

  private syncSelectedOptions(): void {
    if (!this.value?.length) {
      this.selectedOptions = [];
      return;
    }
    const valueSet = new Set(this.value.map(String));
    const found = this.allLoadedOptions.filter((o) =>
      valueSet.has(String(this.getValueByPath(o, this.optionValue)))
    );
    const foundVals = new Set(
      found.map((o) => String(this.getValueByPath(o, this.optionValue)))
    );
    const stubs = this.value
      .filter((v) => !foundVals.has(String(v)))
      .map((v) => {
        const seed = this.selectedOptionsData?.find(
          (sd) => String(this.getValueByPath(sd, this.optionValue)) === String(v)
        );
        return seed ?? { [this.optionValue]: v };
      });
    this.selectedOptions = [...found, ...stubs];
  }

  private cleanupTeleport(): void {
    if (this.teleportedPanel && this.triggerRef) {
      const parent = this.triggerRef.nativeElement.parentNode;
      if (parent) parent.appendChild(this.teleportedPanel);
      this.teleportedPanel = null;
    }
  }

  private emitChange(): void {
    this.valueChange.emit([...this.value]);
    this.onChangeCallback([...this.value]);
    this.onTouchedCallback();
    this.optionSelect.emit([...this.selectedOptions]);
  }

  // ===========================================================
  // Panel open / close
  // ===========================================================

  toggleDropdown(): void {
    if (this.disabled || this.readonly) return;
    this.isOpen = !this.isOpen;

    if (this.isOpen) {
      if (this.appendToBody && this.triggerRef) {
        const rect = this.triggerRef.nativeElement.getBoundingClientRect();
        const PANEL_HEIGHT = 260;
        const boundaries = getEffectiveBoundaries(rect.top);
        const spaceBelow = boundaries.bottom - rect.bottom;
        const spaceAbove = rect.top - boundaries.top;
        const fitsBelow = spaceBelow >= PANEL_HEIGHT || spaceBelow >= 200;
        this.openAbove = !fitsBelow && spaceAbove > spaceBelow && spaceAbove >= 150;

        if (this.openAbove) {
          const maxAvailableAbove = Math.max(80, spaceAbove - 8);
          this.panelPosition = {
            position: 'fixed',
            bottom: window.innerHeight - rect.top + 4 + 'px',
            left: rect.left + 'px',
            width: rect.width + 'px',
            'max-height': maxAvailableAbove + 'px',
            'z-index': '10000',
          };
        } else {
          const maxAvailableBelow = Math.max(80, spaceBelow - 8);
          this.panelPosition = {
            position: 'fixed',
            top: rect.bottom + 4 + 'px',
            left: rect.left + 'px',
            width: rect.width + 'px',
            'max-height': maxAvailableBelow + 'px',
            'z-index': '10000',
          };
        }
      } else if (this.triggerRef) {
        const rect = this.triggerRef.nativeElement.getBoundingClientRect();
        const PANEL_HEIGHT = 260;
        const boundaries = getEffectiveBoundaries(rect.top);
        const spaceBelow = boundaries.bottom - rect.bottom;
        const spaceAbove = rect.top - boundaries.top;
        const fitsBelow = spaceBelow >= PANEL_HEIGHT || spaceBelow >= 200;
        this.openAbove = !fitsBelow && spaceAbove > spaceBelow && spaceAbove >= 150;
      }

      if (!this.allLoadedOptions.length || this.page === 1) {
        this.resetAndLoad(this.searchText);
      } else {
        this.applyClientFilter();
        this.cdr.markForCheck();
      }
      setTimeout(() => {
        if (this.searchInput?.nativeElement) {
          this.searchInput.nativeElement.value = this.searchText || '';
          this.searchInput.nativeElement.focus();
        }
      }, 0);
    } else {
      this.cleanupTeleport();
    }
  }

  closeDropdown(): void {
    this.cleanupTeleport();
    this.isOpen = false;
    this.searchText = '';
    if (this.searchInput?.nativeElement) {
      this.searchInput.nativeElement.value = '';
    }
  }

  // ===========================================================
  // Search
  // ===========================================================

  onSearch(event: any): void {
    const input = event.target as HTMLInputElement;
    this.searchText = input ? input.value : (event?.target?.value || '');
    this.applyClientFilter();
    this.cdr.markForCheck();
    this.searchSubject.next(this.searchText);
  }

  onPaste(event: ClipboardEvent): void {
    setTimeout(() => {
      const val = (event.target as HTMLInputElement).value;
      if (val !== this.searchText) {
        this.searchText = val;
        this.applyClientFilter();
        this.cdr.markForCheck();
        this.searchSubject.next(this.searchText);
      }
    }, 0);
  }

  // ===========================================================
  // Data loading
  // ===========================================================

  resetAndLoad(searchTerm: string = ''): void {
    this.requestVersion += 1;
    this.isLoading = false;
    this.page = 1;
    this.currentSearchFetchedCount = 0;
    this.hasMore = true;
    this.loadData(searchTerm);
  }

  loadData(searchTerm: string = ''): void {
    if (this.isLoading || !this.hasMore || !this.endpoint) return;

    this.isLoading = true;
    this.cdr.markForCheck();
    const activeVersion = this.requestVersion;

    let searchFilter: any = {};
    if (searchTerm) {
      if (this.customSearchFilter) {
        searchFilter = this.customSearchFilter(searchTerm);
      } else {
        const searchField =
          this.labelField ||
          (typeof this.payload?.sortBy === 'string' ? this.payload.sortBy : '');
        searchFilter = this.buildContainsFilter(searchField, searchTerm);
      }
    }
    const filters = this.deepMerge(this.payload?.filters || {}, searchFilter);

    if (!this.payload?.include && !this.payload?.select) {
      this.payload.select = {
        [this.optionLabel || this.labelField || 'name']: true,
        [this.optionValue || 'id']: true,
      };
    }

    const requestPayload = {
      ...this.payload,
      page: this.page,
      limit: this.limit,
      ...(Object.keys(filters).length ? { filters } : {}),
    };

    const httpOptions = this.headers ? { headers: this.headers } : undefined;
    this.apiClient.post<any>(this.endpoint, requestPayload, 'api', httpOptions).subscribe({
      next: (res: any) => {
        if (activeVersion !== this.requestVersion) return;

        const data = this.responseTransform
          ? this.responseTransform(res)
          : res?.data?.data || [];
        this.totalRecords =
          res?.data?.totalRecords !== undefined ? res.data.totalRecords : data.length;

        this.mergeIntoAll(data);
        this.currentSearchFetchedCount += data.length;
        this.hasMore = this.currentSearchFetchedCount < this.totalRecords;
        this.page++;
        this.isLoading = false;

        const inputEl = this.searchInput?.nativeElement as HTMLInputElement | undefined;
        const isFocused = !!(inputEl && document.activeElement === inputEl);
        const selStart = isFocused ? inputEl.selectionStart : null;
        const selEnd = isFocused ? inputEl.selectionEnd : null;

        this.applyClientFilter();
        this.syncSelectedOptions();
        this.cdr.detectChanges();

        if (isFocused && inputEl && document.activeElement === inputEl && selStart !== null && selEnd !== null) {
          inputEl.setSelectionRange(selStart, selEnd);
        }
      },
      error: () => {
        if (activeVersion !== this.requestVersion) return;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  onScroll(event: any): void {
    const el = event.target;
    const atBottom = el.scrollHeight - el.scrollTop <= el.clientHeight + 50;
    if (atBottom && !this.isLoading && this.hasMore) {
      this.loadData(this.searchText);
    }
    this.cdr.markForCheck();
  }

  onChipsWheel(event: WheelEvent, el?: HTMLElement): void {
    const target = el || this.chipsAreaRef?.nativeElement;
    if (target && target.scrollWidth > target.clientWidth) {
      const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      target.scrollLeft += delta;
      event.preventDefault();
      event.stopPropagation();
    }
  }

  // ===========================================================
  // Selection
  // ===========================================================

  isSelected(option: any): boolean {
    const val = this.getValueByPath(option, this.optionValue);
    const strVal = String(val);
    return this.value?.some((v) => {
      const vVal = v && typeof v === 'object' ? this.getValueByPath(v, this.optionValue) ?? v : v;
      return String(vVal) === strVal;
    }) ?? false;
  }

  toggleOption(option: any): void {
    const val = this.getValueByPath(option, this.optionValue);
    const strVal = String(val);
    const idx = this.value.findIndex((v) => {
      const vVal = v && typeof v === 'object' ? this.getValueByPath(v, this.optionValue) ?? v : v;
      return String(vVal) === strVal;
    });

    if (idx === -1) {
      this.value = [...this.value, val];
      this.mergeIntoAll([option]);
    } else {
      this.value = this.value.filter((_, i) => i !== idx);
    }

    this.syncSelectedOptions();
    this.applyClientFilter();
    this.emitChange();
    this.cdr.markForCheck();

    setTimeout(() => {
      if (this.chipsAreaRef?.nativeElement) {
        this.chipsAreaRef.nativeElement.scrollLeft = 0;
      }
    }, 0);
  }

  removeChip(chipValue: any, event: Event): void {
    event.stopPropagation();
    const strVal = String(chipValue);
    this.value = this.value.filter((v) => {
      const vVal = v && typeof v === 'object' ? this.getValueByPath(v, this.optionValue) ?? v : v;
      return String(vVal) !== strVal;
    });
    this.syncSelectedOptions();
    this.applyClientFilter();
    this.emitChange();
    this.cdr.markForCheck();
  }

  clearAll(event: Event): void {
    event.stopPropagation();
    this.value = [];
    this.selectedOptions = [];
    this.applyClientFilter();
    this.emitChange();
    this.cdr.markForCheck();
  }

  // ===========================================================
  // Template helpers
  // ===========================================================

  getDisplayLabel(): string {
    if (!this.selectedOptions.length) {
      return this.placeholder;
    }
    if (this.selectedOptions.length <= this.maxSelectedLabels) {
      const labels = this.selectedOptions
        .map((o) => this.getLabel(o))
        .filter(Boolean);
      if (labels.length) {
        return labels.join(', ');
      }
      return this.placeholder;
    }
    return (this.selectedItemsLabel || '{0} selected').replace(
      '{0}',
      String(this.selectedOptions.length)
    );
  }

  getDisplayTitle(): string {
    if (!this.selectedOptions.length) return '';
    return this.selectedOptions
      .map((o) => this.getLabel(o))
      .filter(Boolean)
      .join(', ');
  }


  getLabel(option: any): string {
    if (!option) return '';
    const label = this.getValueByPath(option, this.optionLabel);
    if (label !== null && label !== undefined && String(label).trim().length > 0) {
      return String(label);
    }
    if (this.optionLabel && this.optionLabel.includes('.')) {
      const parts = this.optionLabel.split('.');
      const lastKey = parts[parts.length - 1];
      const leafVal = option?.[lastKey];
      if (leafVal !== null && leafVal !== undefined && String(leafVal).trim().length > 0) {
        return String(leafVal);
      }
    }
    if (option?.nameCode) return String(option.nameCode);
    if (option?.name) return String(option.name);
    if (option?.label) return String(option.label);
    if (option?.code) return String(option.code);
    const val = this.getValueByPath(option, this.optionValue);
    if (val !== null && val !== undefined && String(val).trim().length > 0 && String(val) !== '0') {
      return String(val);
    }
    return '';
  }

  get visibleChips(): any[] {
    const valid = this.selectedOptions.filter((o) => !!this.getLabel(o));
    if (!this.maxVisibleChips) return valid;
    return valid.slice(0, this.maxVisibleChips);
  }

  get hiddenChipsCount(): number {
    const valid = this.selectedOptions.filter((o) => !!this.getLabel(o));
    if (!this.maxVisibleChips) return 0;
    return Math.max(0, valid.length - this.maxVisibleChips);
  }
}
