import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  forwardRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@/core/i18n';

export interface DropdownOption {
  label: string;
  value: any;
  [key: string]: any;
}

/**
 * Standard Lazy Dropdown Component.
 * Enforces AGENTS.md Rule 3, 4, 9:
 * - Used for API-driven searchable dropdowns.
 * - Supports typeahead debouncing (350ms) to minimize backend requests.
 * - Implements ControlValueAccessor for seamless Angular Reactive Forms integration.
 * - Preserves pre-selected options outside initial page results.
 */
@Component({
  selector: 'app-lazy-dropdown',
  standalone: true,
  imports: [SelectModule, FormsModule, TranslatePipe],
  templateUrl: './lazy-dropdown.component.html',
  styleUrl: './lazy-dropdown.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => LazyDropdownComponent),
      multi: true,
    },
  ],
})
export class LazyDropdownComponent implements ControlValueAccessor, OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchSubject$ = new Subject<string>();

  // ── Inputs ──────────────────────────────────────────────────────────────────
  readonly options = input<DropdownOption[]>([]);
  readonly selectedOption = input<DropdownOption | null>(null);
  readonly placeholder = input<string>('placeholder.select');
  readonly filter = input<boolean>(true);
  readonly filterBy = input<string>('label');
  readonly showClear = input<boolean>(true);
  readonly loading = input<boolean>(false);
  readonly optionLabel = input<string>('label');
  readonly optionValue = input<string>('value');
  readonly styleClass = input<string>('');
  readonly appendTo = input<any>('body');

  // ── Outputs ─────────────────────────────────────────────────────────────────
  readonly searchChange = output<string>();
  readonly optionSelect = output<any>();

  // ── Internal State ──────────────────────────────────────────────────────────
  readonly innerValue = signal<any>(null);
  readonly isDisabled = signal<boolean>(false);

  // ── Combined Options (ensures selectedOption is present in dropdown list) ───
  readonly effectiveOptions = computed<DropdownOption[]>(() => {
    const list = this.options() || [];
    const sel = this.selectedOption();
    if (!sel || sel.value === null || sel.value === undefined) {
      return list;
    }
    const exists = list.some((item) => String(item.value) === String(sel.value));
    if (!exists) {
      return [sel, ...list];
    }
    return list;
  });

  private onChange: (value: any) => void = () => {};
  private onTouched: () => void = () => {};

  ngOnInit(): void {
    this.searchSubject$
      .pipe(
        debounceTime(350),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((term) => {
        this.searchChange.emit(term);
      });
  }

  // ── ControlValueAccessor Implementation ─────────────────────────────────────
  writeValue(value: any): void {
    this.innerValue.set(value);
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  // ── UI Event Handlers ───────────────────────────────────────────────────────
  onValueChange(value: any): void {
    this.innerValue.set(value);
    this.onChange(value);
    this.onTouched();
    this.optionSelect.emit(value);
  }

  onFilter(event: any): void {
    const query = (event?.filter || '').trim();
    this.searchSubject$.next(query);
  }
}
