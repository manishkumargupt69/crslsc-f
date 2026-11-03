import { Component, Input, Output, EventEmitter, OnInit, OnChanges, OnDestroy, SimpleChanges, ViewChild, ElementRef, ChangeDetectorRef, ChangeDetectionStrategy, forwardRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { ApiClientService } from '@/core/api/api-client.service';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { ClickOutsideDirective } from '../directives/click-outside.directive';
import { getEffectiveBoundaries } from '@/core/services/dropdown-auto-position.service';

@Component({
  selector: 'app-lazy-dropdown',
  standalone: true,
  imports: [CommonModule, FormsModule, ClickOutsideDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lazy-dropdown.component.html',
  styleUrl: './lazy-dropdown.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => LazyDropdownComponent),
      multi: true
    }
  ]
})
export class LazyDropdownComponent implements OnInit, OnChanges, OnDestroy, ControlValueAccessor {

  @Input() endpoint: string = '';
  @Input() payload: any = {};
  @Input() optionLabel: string = 'label';
  @Input() optionValue: string = 'value';
  @Input() placeholder: string = 'Select';
  @Input() disabled: boolean = false;
  /**
   * Readonly mode: value is displayed, panel cannot be opened, clear button is hidden.
   * Unlike disabled, the form control value IS still included in form submission.
   */
  @Input() readonly: boolean = false;
  @Input() value: any = null;
  @Input() labelField: string = '';
  @Input() selectedOptionData: any = null;
  @Output() valueChange = new EventEmitter<any>();
  @Output() optionSelect = new EventEmitter<any>();
  @Output() onChange = new EventEmitter<any>();
  @Output() onResponse = new EventEmitter<any>();
  @Input() responseTransform?: (res: any) => any[];
  @Input() appendToBody: boolean = true;
  @Input() showClear: boolean = true;
  @Input() object: boolean = false;
  @Input() items?: any[];

  @ViewChild('triggerRef') triggerRef!: ElementRef;
  @ViewChild('searchInput') searchInput!: ElementRef;

  @ViewChild('panelRef') set panelRef(element: ElementRef | undefined) {
    if (element && this.appendToBody) {
      this.teleportedPanel = element.nativeElement;
      document.body.appendChild(element.nativeElement);
    }
  }
  // ControlValueAccessor Callbacks
  onChangeCallback: any = () => { };
  onTouchedCallback: any = () => { };
  private teleportedPanel: HTMLElement | null = null;

  panelPosition: any = {};
  /** True when the panel is positioned above the trigger (insufficient space below). */
  openAbove: boolean = false;
  /** All options ever fetched (de-duped). Client-side filter is applied to this. */
  allLoadedOptions: any[] = [];
  /** Currently displayed options (client-filtered view of allLoadedOptions). */
  options: any[] = [];
  selectedOption: any = null;
  isOpen: boolean = false;
  searchText: string = '';
  isLoading: boolean = false;
  page: number = 1;
  limit: number = 10;
  totalRecords: number = 0;
  hasMore: boolean = true;
  /** Tracks how many items have been fetched from backend for the current search term (for pagination). */
  private currentSearchFetchedCount = 0;

  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();
  private previousPayload: string = '';
  private requestVersion = 0;

  hasValue(val: any): boolean {
    if (val === null || val === undefined) return false;
    if (typeof val === 'string') return val.trim().length > 0;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'object') {
      const keys = Object.keys(val);
      if (keys.length === 0) return false;
      if (this.optionValue && this.getValueByPath(val, this.optionValue) !== undefined) {
        const innerVal = this.getValueByPath(val, this.optionValue);
        return innerVal !== null && innerVal !== undefined && String(innerVal).trim().length > 0;
      }
      return true;
    }
    return true;
  }

  get hasDisplayValue(): boolean {
    if (!this.selectedOption || !this.hasValue(this.value)) {
      return false;
    }
    return this.getSelectedLabel().trim().length > 0;
  }

  getValueByPath(source: any, path: string): any {
    if (!source || !path) {
      return undefined;
    }

    if (!path.includes('.')) {
      return source[path];
    }

    return path.split('.').reduce((current: any, key: string) => {
      if (current == null) {
        return undefined;

      }
      return current[key];
    }, source);
  }
  // --- ControlValueAccessor Implementation ---
  writeValue(value: any): void {
    this.value = this.hasValue(value) ? value : null;
    if (this.items && this.items.length) {
      this.allLoadedOptions = [...this.items];
    }
    // Seed allLoadedOptions with selectedOptionData so the pre-selected item is
    // immediately findable (visible in open list & correct trigger label on edit/view).
    this.seedSelectedOptionData();
    if (this.hasValue(this.value) && this.allLoadedOptions.length) {
      this.setSelectedFromValue();
      this.applyClientFilter();
    } else if (this.hasValue(this.value)) {
      this.selectedOption = this.getSelectedOptionData() || { [this.optionValue]: this.value };
    } else {
      this.selectedOption = null;
    }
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
    if (this.disabled) {
      this.isOpen = false;
    }
    this.cdr.markForCheck();
  }
  // --------------------------------------------


  private buildNestedObject(path: string, value: any): any {
    return path.split('.').reduceRight(
      (result, key) => ({ [key]: result }),
      value
    );
  }
  private buildContainsFilter(fieldPath: string, searchTerm: string): any {
    if (!fieldPath || !searchTerm) {
      return {};
    }

    const value = { contains: searchTerm };

    if (this.object) {
      return this.buildNestedObject(fieldPath, value);
    }

    return { [fieldPath]: value };
  }

  private deepMerge(target: any, source: any): any {
    if (!source || typeof source !== 'object') {
      return target;
    }
    const output = Array.isArray(target) ? [...target] : { ...(target || {}) };

    Object.keys(source).forEach((key) => {
      const sourceValue = source[key];
      const targetValue = output[key];
      if (
        sourceValue
        && typeof sourceValue === 'object'
        && !Array.isArray(sourceValue)
        && targetValue
        && typeof targetValue === 'object'
        && !Array.isArray(targetValue)
      ) {
        output[key] = this.deepMerge(targetValue, sourceValue);
        return;
      }
      output[key] = sourceValue;
    });

    return output;
  }

  constructor(private apiClient: ApiClientService, private cdr: ChangeDetectorRef) { }

  /** Merge new items into allLoadedOptions without duplicates (keyed by optionValue). */
  private mergeIntoAll(newItems: any[]): void {
    const map = new Map<string, any>();
    // Add existing items first
    for (const item of this.allLoadedOptions) {
      const key = String(this.getValueByPath(item, this.optionValue) ?? '');
      if (key) {
        map.set(key, item);
      }
    }
    // Add/replace with new items
    for (const item of newItems) {
      const key = String(this.getValueByPath(item, this.optionValue) ?? '');
      if (!key) continue;

      // Only clean up temporary __isSeeded prefill placeholders when a real API item arrives
      if (!item.__isSeeded) {
        const label = String(this.getValueByPath(item, this.optionLabel) ?? '').trim().toLowerCase();
        if (label) {
          for (const [existingKey, existingItem] of Array.from(map.entries())) {
            if (existingKey !== key && existingItem?.__isSeeded) {
              const existingLabel = String(this.getValueByPath(existingItem, this.optionLabel) ?? '').trim().toLowerCase();
              if (existingLabel === label) {
                map.delete(existingKey);
                if (this.hasValue(this.value) && String(this.value) === existingKey) {
                  this.value = key;
                  this.onChangeCallback(key);
                  this.valueChange.emit(key);
                }
              }
            }
          }
        }
      }
      map.set(key, item);
    }
    this.allLoadedOptions = Array.from(map.values());
  }

  /** Filter allLoadedOptions by the current searchText and update options (instant, no API call). */
  private applyClientFilter(emit: boolean = false): void {
    if (!this.searchText) {
      this.options = [...this.allLoadedOptions];
      if (emit) {
        this.onResponse.emit(this.options);
      }
      return;
    }
    const lower = this.searchText.toLowerCase();
    this.options = this.allLoadedOptions.filter(opt => {
      const label = String(this.getValueByPath(opt, this.optionLabel) ?? '').toLowerCase();
      return label.includes(lower);
    });
    if (emit) {
      this.onResponse.emit(this.options);
    }
  }

  /**
   * If selectedOptionData matches the current value, add it to allLoadedOptions.
   * This makes the pre-selected item immediately available in the list on edit/view,
   * and ensures setSelectedFromValue() always finds it.
   */
  private seedSelectedOptionData(): void {
    if (!this.hasValue(this.value) || !this.selectedOptionData || !this.optionValue) return;
    const sdValue = this.getValueByPath(this.selectedOptionData, this.optionValue);
    if (sdValue != null && String(sdValue) === String(this.value)) {
      const seededItem = typeof this.selectedOptionData === 'object'
        ? { ...this.selectedOptionData, __isSeeded: true }
        : this.selectedOptionData;
      this.mergeIntoAll([seededItem]);
    }
  }

  ngOnInit(): void {
    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(searchTerm => {
      this.resetAndLoad(searchTerm);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.teleportedPanel && this.teleportedPanel.parentNode === document.body) {
      document.body.removeChild(this.teleportedPanel);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['disabled'] || changes['readonly']) {
      if (this.disabled || this.readonly) {
        this.isOpen = false;
        this.cleanupTeleport();
      }
      this.cdr.markForCheck();
    }

    if (changes['items']) {
      this.allLoadedOptions = Array.isArray(this.items) ? [...this.items] : [];
      this.applyClientFilter();
      if (this.hasValue(this.value)) {
        this.setSelectedFromValue();
      } else {
        this.selectedOption = null;
      }
      this.cdr.markForCheck();
    }

    if (changes['endpoint'] && !changes['endpoint'].firstChange) {
      this.options = [];
      this.allLoadedOptions = [];
      this.page = 1;
      this.hasMore = true;
      if (this.endpoint && !this.items) {
        this.resetAndLoad();
      }
    }

    if (changes['payload']) {
      const newPayload = JSON.stringify(this.payload);
      if (newPayload !== this.previousPayload) {
        this.previousPayload = newPayload;
        this.options = [];
        this.allLoadedOptions = [];
        this.page = 1;
        this.hasMore = true;
        // Re-seed selectedOptionData after the clear so prefill survives dynamic payload changes
        // (e.g. itemLazyPayload being rebuilt after purpose loads asynchronously).
        this.seedSelectedOptionData();
        if (this.hasValue(this.value) && this.allLoadedOptions.length) {
          this.setSelectedFromValue();
          this.applyClientFilter();
        } else if (this.hasValue(this.value)) {
          this.selectedOption = this.getSelectedOptionData() || { [this.optionValue]: this.value };
        } else {
          this.selectedOption = null;
        }
      }
    }

    if (changes['value']) {
      this.value = this.hasValue(this.value) ? this.value : null;
      this.seedSelectedOptionData();
      if (this.hasValue(this.value) && this.allLoadedOptions.length) {
        this.setSelectedFromValue();
        this.applyClientFilter();
      } else if (this.hasValue(this.value)) {
        this.selectedOption = this.getSelectedOptionData() || { [this.optionValue]: this.value };
      } else {
        this.selectedOption = null;
      }
      this.cdr.markForCheck();
    }

    if (changes['selectedOptionData']) {
      // Re-seed whenever selectedOptionData input is updated (covers late-arriving prefill data)
      this.seedSelectedOptionData();
      if (this.hasValue(this.value) && this.allLoadedOptions.length) {
        this.setSelectedFromValue();
        this.applyClientFilter();
      } else if (this.hasValue(this.value)) {
        const selectedData = this.getSelectedOptionData();
        if (selectedData) {
          this.selectedOption = selectedData;
        }
      } else {
        this.selectedOption = null;
      }
      this.cdr.markForCheck();
    }
  }

  setSelectedFromValue(): void {
    if (!this.hasValue(this.value)) {
      this.selectedOption = null;
      return;
    }
    // Search allLoadedOptions (full cache) not just the currently filtered visible options
    const found = this.allLoadedOptions.find(o => String(this.getValueByPath(o, this.optionValue) ?? '') === String(this.value));
    if (found) {
      this.selectedOption = found;
      return;
    }

    const selectedData = this.getSelectedOptionData();
    if (selectedData) {
      this.selectedOption = selectedData;
    } else {
      this.selectedOption = { [this.optionValue]: this.value };
    }
  }

  private getSelectedOptionData(): any {
    if (!this.hasValue(this.value) || !this.selectedOptionData) return null;
    const sdValue = this.getValueByPath(this.selectedOptionData, this.optionValue);
    return sdValue != null && String(sdValue) === String(this.value) ? this.selectedOptionData : null;
  }

  private cleanupTeleport(): void {
    if (this.teleportedPanel && this.triggerRef) {
      const parent = this.triggerRef.nativeElement.parentNode;
      if (parent) {
        parent.appendChild(this.teleportedPanel);
      }
      this.teleportedPanel = null;
    }
  }

  toggleDropdown(): void {
    if (this.disabled || this.readonly) return;
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      if (this.appendToBody && this.triggerRef) {
        const rect = this.triggerRef.nativeElement.getBoundingClientRect();
        // Comfortable panel height to display at least 5 items: list (220px) + search (~46px) + chrome (~14px)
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
            bottom: (window.innerHeight - rect.top + 4) + 'px',
            left: rect.left + 'px',
            width: rect.width + 'px',
            'max-height': maxAvailableAbove + 'px',
            'z-index': '10000'
          };
        } else {
          const maxAvailableBelow = Math.max(80, spaceBelow - 8);
          this.panelPosition = {
            position: 'fixed',
            top: (rect.bottom + 4) + 'px',
            left: rect.left + 'px',
            width: rect.width + 'px',
            'max-height': maxAvailableBelow + 'px',
            'z-index': '10000'
          };
        }
      } else {
        // Non-teleported: CSS handles placement; just record direction for class binding
        if (this.triggerRef) {
          const rect = this.triggerRef.nativeElement.getBoundingClientRect();
          const PANEL_HEIGHT = 260;
          const boundaries = getEffectiveBoundaries(rect.top);
          const spaceBelow = boundaries.bottom - rect.bottom;
          const spaceAbove = rect.top - boundaries.top;
          const fitsBelow = spaceBelow >= PANEL_HEIGHT || spaceBelow >= 200;
          this.openAbove = !fitsBelow && spaceAbove > spaceBelow && spaceAbove >= 150;
        }
      }
      if (this.items) {
        this.allLoadedOptions = [...this.items];
        this.applyClientFilter();
        if (this.hasValue(this.value)) {
          this.setSelectedFromValue();
        } else {
          this.selectedOption = null;
        }
        this.cdr.markForCheck();
      } else if (!this.allLoadedOptions.length || this.page === 1) {
        // No API data yet (empty or only seeded from selectedOptionData) — fetch from API.
        // page === 1 means resetAndLoad has never successfully completed a fetch.
        this.resetAndLoad(this.searchText);
      } else {
        // Already have API-fetched data — show cached options (client-filtered)
        this.applyClientFilter();
        this.cdr.markForCheck();
      }
      setTimeout(() => this.searchInput?.nativeElement?.focus(), 0);
    } else {
      this.cleanupTeleport();
    }
  }

  closeDropdown(): void {
    this.cleanupTeleport();
    this.isOpen = false;
  }

  onSearch(event: any): void {
    this.searchText = event.target.value;
    // Instantly filter already-loaded options for immediate feedback
    this.applyClientFilter();
    this.cdr.markForCheck();
    // Also fire backend search after debounce to fetch more results
    if (this.endpoint && !this.items) {
      this.searchSubject.next(this.searchText);
    }
  }

  onPaste(event: ClipboardEvent): void {
    // (input) fires after paste in modern browsers, but schedule a read after
    // the browser finishes inserting the pasted text to be safe.
    setTimeout(() => {
      const value = (event.target as HTMLInputElement).value;
      if (value !== this.searchText) {
        this.searchText = value;
        this.applyClientFilter();
        this.cdr.markForCheck();
        this.searchSubject.next(this.searchText);
      }
    }, 0);
  }

  resetAndLoad(searchTerm: string = ''): void {
    this.requestVersion += 1;
    this.isLoading = false;
    this.page = 1;
    this.currentSearchFetchedCount = 0;
    // Do NOT clear options here — client-filtered view stays visible while API loads
    this.hasMore = true;
    this.loadData(searchTerm);
  }

  loadData(searchTerm: string = ''): void {
    if (this.isLoading || !this.hasMore || !this.endpoint || this.items) return;

    this.isLoading = true;
    this.cdr.markForCheck();

    const activeRequestVersion = this.requestVersion;
    // Use explicit labelField first; fall back to payload.sortBy (the primary display field)
    // so the typed search value is always forwarded to the API even when labelField is not set.
    const searchField = this.labelField ||
      (typeof this.payload?.sortBy === 'string' ? this.payload.sortBy : '');
    const searchFilter = searchTerm ? this.buildContainsFilter(searchField, searchTerm) : {};
    const filters = this.deepMerge(this.payload?.filters || {}, searchFilter);

    if (!this.payload?.include && !this.payload?.select) {
      this.payload.select = { [this.optionLabel || this.labelField || 'name']: true, [this.optionValue || 'id']: true };
    }
    const requestPayload = {
      sortOrder: "asc",
      sortBy: this.labelField,
      ...this.payload,
      page: this.page,
      limit: this.limit,
      ...(Object.keys(filters).length ? { filters } : {})
    };

    this.apiClient.post<any>(this.endpoint, requestPayload).subscribe({
      next: (res: any) => {
        if (activeRequestVersion !== this.requestVersion) {
          return;
        }
        const data = this.responseTransform
          ? this.responseTransform(res)
          : res?.data?.data || [];
        this.totalRecords = res?.data?.totalRecords !== undefined ? res.data.totalRecords : data.length;

        if (this.page === 1) {
          this.allLoadedOptions = this.selectedOption && this.hasValue(this.value) ? [this.selectedOption] : [];
        }

        // Merge new backend results into the full cache (de-duped)
        this.mergeIntoAll(data);
        this.currentSearchFetchedCount += data.length;
        // hasMore tracks whether the backend has more pages for the current search
        this.hasMore = this.currentSearchFetchedCount < this.totalRecords;
        this.page++;
        this.isLoading = false;

        // Re-apply client filter so options reflects the freshly merged cache
        this.applyClientFilter(true);

        if (this.hasValue(this.value)) {
          this.setSelectedFromValue();
        } else {
          this.selectedOption = null;
        }
        this.cdr.detectChanges();
      },
      error: () => {
        if (activeRequestVersion !== this.requestVersion) {
          return;
        }
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  onScroll(event: any): void {
    const element = event.target;
    const atBottom = element.scrollHeight - element.scrollTop <= element.clientHeight + 50;
    if (atBottom && !this.isLoading && this.hasMore) {
      this.loadData(this.searchText);
    }
    this.cdr.markForCheck();
  }

  selectOption(option: any): void {
    this.cleanupTeleport();
    this.selectedOption = option;
    this.value = this.getValueByPath(option, this.optionValue);

    this.onChangeCallback(this.value);
    this.onTouchedCallback();
    this.valueChange.emit(this.value);
    this.optionSelect.emit(option);
    this.onChange.emit(option);

    this.isOpen = false;
    this.searchText = '';
    this.cdr.markForCheck();
  }

  onValueWheel(event: WheelEvent, el: HTMLElement): void {
    if (el.scrollWidth > el.clientWidth) {
      el.scrollLeft += event.deltaY;
    }
  }

  clearSelection(event: Event): void {
    event.stopPropagation();
    this.selectedOption = null;
    this.value = null;

    this.onChangeCallback(null);
    this.onTouchedCallback();
    this.valueChange.emit(null);
    this.optionSelect.emit(null);
    this.onChange.emit(null);
    this.cdr.markForCheck();
  }

  getLabel(option: any): string {
    return this.getValueByPath(option, this.optionLabel) || '';
  }

  getSelectedLabel(): string {
    if (!this.selectedOption) return '';
    const label = this.getValueByPath(this.selectedOption, this.optionLabel);
    if (label !== null && label !== undefined && String(label).trim().length > 0) {
      return String(label);
    }
    const val = this.getValueByPath(this.selectedOption, this.optionValue);
    if (val !== null && val !== undefined && String(val).trim().length > 0) {
      return String(val);
    }
    return '';
  }

  trackByOptionValue = (index: number, option: any): any => {
    return this.getValueByPath(option, this.optionValue) || index;
  }
}