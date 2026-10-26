import { Component, Input, Output, EventEmitter, OnInit, OnChanges, OnDestroy, SimpleChanges, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule, FormControl } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { Subject, takeUntil } from 'rxjs';
import { DynamicField } from '../../models/dynamic-form.model';
import { TranslationService } from '@/core/i18n/translation.service';
import { DynamicOptionsService } from '../../../services/dynamic-options.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';

@Component({
  selector: 'app-dynamic-select',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DropdownModule, LazyDropdownComponent],
  templateUrl: './dynamic-select.component.html',
  styleUrls: ['./dynamic-select.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DynamicSelectComponent implements OnInit, OnChanges, OnDestroy {
  @Input() field!: DynamicField;
  @Input() form!: FormGroup;
  @Input() initialValue: Record<string, any> = {};
  @Input() readonly: boolean = false;
  @Input() disabled: boolean = false;

  @Output() optionSelect = new EventEmitter<any>();

  options: any[] = [];
  loading: boolean = false;

  private destroy$ = new Subject<void>();
  private translation = inject(TranslationService);
  private optionsService = inject(DynamicOptionsService);
  private cdr = inject(ChangeDetectorRef);

  private _lastPayloadStr: string = '';
  private _cachedPayload: any = null;
  private _lastSelectedOptionStr: string = '';
  private _cachedSelectedOption: any = null;
  private _userSelectedOption: any = null;

  onOptionSelect(option: any): void {
    this._userSelectedOption = option;
    this.optionSelect.emit(option);
    this.cdr.markForCheck();
  }

  onStaticChange(event: any): void {
    const val = event?.value;
    const matched = this.options.find(opt => {
      const optVal = opt[this.optionValue] ?? opt['id'] ?? opt['value'];
      return String(optVal) === String(val);
    });
    this._userSelectedOption = matched || null;
    this.optionSelect.emit(matched || null);
    this.cdr.markForCheck();
  }

  ngOnInit(): void {
    this.setupDependentWatcher();
    this.loadStaticOptions();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['field'] || changes['form']) && !changes['field']?.firstChange) {
      this.destroy$.next();
      this.setupDependentWatcher();
      this.loadStaticOptions();
    }
    if (changes['initialValue']) {
      this._lastSelectedOptionStr = '';
      this._cachedSelectedOption = null;
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * For dependent dropdowns, watch parent control valueChanges.
   * Clears child control on parent change and triggers CDR.
   */
  private setupDependentWatcher(): void {
    if (!this.isDependent || !this.form) return;
    const parentFieldName = this.parentFieldName;
    if (!parentFieldName) return;

    const parentControl = this.form.get(parentFieldName);
    if (parentControl) {
      parentControl.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
        this._userSelectedOption = null;
        if (this.control && this.control.value !== null && this.control.value !== undefined) {
          this.control.setValue(null);
        }
        this.cdr.markForCheck();
      });
    }
  }

  loadStaticOptions(): void {
    if (this.isDynamic) {
      // Lazy dropdown handles API data on-demand on click
      this.options = [];
      return;
    }
    const opts = this.field?.options;
    if (opts?.type === 'static' && Array.isArray(opts?.data)) {
      this.options = opts.data;
    } else if (Array.isArray(opts)) {
      this.options = opts;
    } else if (Array.isArray(opts?.data)) {
      this.options = opts.data;
    } else if (opts) {
      this.loading = true;
      this.optionsService.getOptions(opts).pipe(takeUntil(this.destroy$)).subscribe({
        next: (res: any[]) => {
          this.options = Array.isArray(res) ? res : [];
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.options = [];
          this.loading = false;
          this.cdr.markForCheck();
        }
      });
    } else {
      this.options = [];
    }
  }

  get isDynamic(): boolean {
    return !!(this.field?.options?.endpoint);
  }

  get endpoint(): string {
    return this.field?.options?.endpoint || '';
  }

  get isDependent(): boolean {
    return this.field?.options?.type === 'dependent' && !!this.field?.options?.parentField;
  }

  get parentFieldName(): string {
    const parentFieldConfig = this.field?.options?.parentField;
    return typeof parentFieldConfig === 'object' && parentFieldConfig !== null
      ? parentFieldConfig.field
      : (parentFieldConfig || '');
  }

  get parentFilterKey(): string {
    const parentFieldConfig = this.field?.options?.parentField;
    if (typeof parentFieldConfig === 'object' && parentFieldConfig !== null) {
      return parentFieldConfig.mapTo || parentFieldConfig.field;
    }
    return this.field?.options?.parentKey || parentFieldConfig || '';
  }

  get hasParentValue(): boolean {
    if (!this.isDependent) return true;
    const parentVal = this.form?.get(this.parentFieldName)?.value;
    return parentVal !== undefined && parentVal !== null && parentVal !== '';
  }

  get dynamicPayload(): any {
    const base = this.field?.options?.payload || {};
    let result = { ...base };

    if (this.isDependent) {
      const parentVal = this.form?.get(this.parentFieldName)?.value;
      if (parentVal !== undefined && parentVal !== null && parentVal !== '') {
        const isFlat = this.field?.options?.flatFilter === true || this.field?.options?.parentField?.flatFilter === true;
        result = {
          ...result,
          filters: {
            ...(result.filters || {}),
            [this.parentFilterKey]: isFlat ? parentVal : { equals: parentVal }
          }
        };
      }
    }

    const currentStr = JSON.stringify(result);
    if (currentStr !== this._lastPayloadStr) {
      this._lastPayloadStr = currentStr;
      this._cachedPayload = result;
    }
    return this._cachedPayload;
  }

  get control(): FormControl | null {
    return (this.form?.get(this.field.name) as FormControl) || null;
  }

  get placeholder(): string {
    if (!this.field?.placeholder) return 'Select an option';
    return this.translation.translate(this.field.placeholder, this.field.placeholder);
  }

  get optionLabel(): string {
    if (this.field?.options?.optionLabel) {
      return this.field.options.optionLabel;
    }
    if (this.options?.length > 0) {
      const first = this.options[0];
      if (first && typeof first === 'object') {
        if ('nameCode' in first) return 'nameCode';
        if ('label' in first) return 'label';
        if ('name' in first) return 'name';
        if ('codeValue' in first) return 'codeValue';
      }
    }
    return 'nameCode';
  }

  get optionValue(): string {
    if (this.field?.options?.optionValue) {
      return this.field.options.optionValue;
    }
    if (this.options?.length > 0) {
      const first = this.options[0];
      if (first && typeof first === 'object') {
        if ('id' in first) return 'id';
        if ('value' in first) return 'value';
        if ('code' in first) return 'code';
      }
    }
    return 'id';
  }

  get labelField(): string {
    return this.field?.options?.labelField || this.field?.options?.searchPayloadKey || this.optionLabel;
  }

  get responseTransform(): any {
    return this.field?.options?.responseTransform;
  }

  get showClear(): boolean {
    return !this.field?.config?.validations?.required;
  }

  get isReadonly(): boolean {
    return this.readonly || this.field?.config?.editable === false || this.field?.readonly === true;
  }

  get isDisabled(): boolean {
    return this.disabled || this.field?.disabled === true || (this.isDependent && !this.hasParentValue);
  }

  get isInvalid(): boolean {
    return !!(this.control && this.control.invalid && (this.control.touched || this.control.dirty));
  }

  get selectedOptionData(): any {
    let result: any = null;

    if (this.field?.options?.selectedOptionData) {
      result = this.field.options.selectedOptionData;
    } else {
      const val = this.control?.value;
      if (val !== null && val !== undefined && val !== '') {
        // 1. If user selected an option from the dropdown matching current control value, use it
        if (this._userSelectedOption) {
          const userVal = this._userSelectedOption[this.optionValue] ?? this._userSelectedOption.id;
          if (String(userVal) === String(val)) {
            result = this._userSelectedOption;
          }
        }

        // 2. Initial / prefill values from edit mode
        if (!result && this.initialValue && typeof this.initialValue === 'object') {
          // Direct object at field.name
          const fieldVal = this.initialValue[this.field.name];
          if (fieldVal && typeof fieldVal === 'object') {
            const objVal = fieldVal[this.optionValue] ?? fieldVal.id;
            if (String(objVal) === String(val)) {
              result = fieldVal;
            }
          }

          // Base name if field ends with Id (e.g. countryId -> country)
          if (!result && this.field.name.endsWith('Id')) {
            const baseName = this.field.name.slice(0, -2);
            const baseVal = this.initialValue[baseName];
            if (baseVal && typeof baseVal === 'object') {
              const objVal = baseVal[this.optionValue] ?? baseVal.id;
              if (objVal !== undefined && objVal !== null) {
                if (String(objVal) === String(val)) {
                  result = baseVal;
                }
              } else if (baseVal[this.optionLabel]) {
                result = { ...baseVal, [this.optionValue]: val };
              }
            }
          }

          // Option label exists on initialValue
          if (!result && this.initialValue[this.optionLabel] !== undefined) {
            result = {
              [this.optionValue]: val,
              [this.optionLabel]: this.initialValue[this.optionLabel]
            };
          }
        }

      }
    }

    const currentStr = JSON.stringify(result);
    if (currentStr !== this._lastSelectedOptionStr) {
      this._lastSelectedOptionStr = currentStr;
      this._cachedSelectedOption = result;
    }
    return this._cachedSelectedOption;
  }

  get displayValue(): string {
    const val = this.control?.value;
    if (val === null || val === undefined || val === '') return '-';
    const match = this.options.find(opt => String(opt[this.optionValue]) === String(val));
    if (match) return match[this.optionLabel] || String(val);
    const selected = this.selectedOptionData;
    if (selected && selected[this.optionLabel] && selected[this.optionLabel] !== val) {
      return String(selected[this.optionLabel]);
    }
    return String(val);
  }
}
