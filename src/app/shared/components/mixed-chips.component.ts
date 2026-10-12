import {
  Component, Input, Output, EventEmitter,
  OnInit, OnChanges, SimpleChanges,
  forwardRef, ViewChild, ElementRef
} from '@angular/core';
import {
  ControlValueAccessor, NG_VALUE_ACCESSOR, AbstractControl
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface ChipOption {
  value: string;
  isReadOnly: boolean;
}

@Component({
  selector: 'app-mixed-chips',
  standalone: true,
  imports: [CommonModule, FormsModule],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => MixedChipsComponent),
      multi: true
    }
  ],
  styles: [`
    .chips-host { display: block; width: 100%; }

    .chips-wrap {
        border: 1px solid #ced4da;
        border-radius: 6px;
        padding: 1px;          /* removed vertical padding */
        min-height: 34px;
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px;
        background: #fff;
        cursor: text;
        transition: border-color 0.2s, box-shadow 0.2s;
    }

    .chips-wrap:focus-within {
      border-color: #6366f1;
      box-shadow: 0 0 0 2px rgba(99,102,241,0.15);
    }

    .chips-wrap.is-invalid {
      border-color: #ef4444;
    }

    .chips-wrap.is-invalid:focus-within {
      box-shadow: 0 0 0 2px rgba(239,68,68,0.15);
    }

    .chips-wrap.is-disabled {
      background: #f8f9fa;
      pointer-events: none;
      opacity: 0.65;
    }

    /* ── Chip ── */
    .chip {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        border-radius: 12px;
        padding: 2px;   /* removed vertical padding, kept horizontal */
        font-size: 13px;          /* back to original size */
        font-weight: 500;
        line-height: 1.6;
        user-select: none;
        transition: background 0.15s;
    }

    .chip.editable {
      background: #e0e7ff;
      color: #3730a3;
      border: 1px solid #c7d2fe;
    }

    .chip.read-only {
      background: #f1f5f9;
      color: #64748b;
      border: 1px dashed #cbd5e1;
      padding-right: 1px;
      position: relative;
    }

    /* Tooltip on readonly chip hover */
    .chip.read-only:hover::after {
      content: 'This option cannot be removed';
      position: absolute;
      bottom: calc(100% + 6px);
      left: 50%;
      transform: translateX(-50%);
      white-space: nowrap;
      background: #1e293b;
      color: #fff;
      font-size: 11px;
      border-radius: 4px;
      padding: 4px 8px;
      pointer-events: none;
      z-index: 999;
    }

    .chip.read-only:hover::before {
      content: '';
      position: absolute;
      bottom: calc(100% + 2px);
      left: 50%;
      transform: translateX(-50%);
      border: 4px solid transparent;
      border-top-color: #1e293b;
      pointer-events: none;
      z-index: 999;
    }

    /* Remove button */
    .chip-remove {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: transparent;
      border: none;
      padding: 0;
      cursor: pointer;
      color: #3730a3;
      opacity: 0.55;
      font-size: 10px;
      transition: opacity 0.15s, background 0.15s;
    }

    .chip-remove:hover {
      opacity: 1;
      background: rgba(220,38,38,0.1);
      color: #dc2626;
    }

    .chip-lock {
      font-size: 10px;
      opacity: 0.4;
    }

    /* ── Input ── */
    .chip-input-wrap {
      flex: 1;
      min-width: 140px;
      display: flex;
      align-items: center;
    }

    .chip-input {
        border: none;
        outline: none;
        width: 100%;
        font-size: 14px;          /* back to original size */
        background: transparent;
        color: #374151;
        padding: 0;               /* removed all padding */
        caret-color: #6366f1;
    }

    .chip-input::placeholder {
      color: #9ca3af;
      font-size: 13px;
    }

    /* ── Error ── */
    .error-msg {
      color: #ef4444;
      font-size: 12px;
      margin-top: 4px;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    /* ── Shake on duplicate ── */
    @keyframes shake {
      0%,100% { transform: translateX(0); }
      20%      { transform: translateX(-5px); }
      40%      { transform: translateX(5px); }
      60%      { transform: translateX(-3px); }
      80%      { transform: translateX(3px); }
    }

    .chip.shake { animation: shake 0.35s ease; }
  `],
  template: `
    <div class="chips-host">
      <div
        class="chips-wrap"
        [class.is-disabled]="isDisabled"
        [class.is-invalid]="showError"
        (click)="focusInput()">

        <!-- Chips -->
        <span
          *ngFor="let chip of chips; let i = index"
          class="chip"
          [class.editable]="!chip.isReadOnly"
          [class.read-only]="chip.isReadOnly"
          [class.shake]="shakeIndex === i">

          {{ chip.value }}

          <button
            *ngIf="!chip.isReadOnly && !isDisabled"
            type="button"
            class="chip-remove"
            (click)="removeChip(i, $event)"
            [attr.aria-label]="'Remove ' + chip.value">
            <i class="pi pi-times"></i>
          </button>

          <i *ngIf="chip.isReadOnly" class="pi pi-lock chip-lock"></i>

        </span>

        <!-- Input -->
        <span class="chip-input-wrap" *ngIf="!isDisabled">
          <input
            #chipInputRef
            type="text"
            class="chip-input"
            [(ngModel)]="inputValue"
            [placeholder]="chips.length === 0 ? placeholder : ''"
            (keydown)="onKeyDown($event)"
            (blur)="onBlur()"
            aria-label="Add option" />
        </span>

      </div>

      <!-- Error message -->
      <div *ngIf="showError" class="error-msg">
        <i class="pi pi-exclamation-circle"></i>
        <span>{{ errorMessage }}</span>
      </div>
    </div>
  `
})
export class MixedChipsComponent implements ControlValueAccessor, OnInit, OnChanges {

  @ViewChild('chipInputRef') chipInputRef!: ElementRef<HTMLInputElement>;

  @Input() placeholder   = 'Enter option and press Enter';
  @Input() errorMessage  = 'At least one option is required.';
  @Input() allowDuplicate = false;
  @Input() control: AbstractControl | null = null;

  /**
   * KEY FIX: Pass full ChipOption[] from parent in edit mode.
   * This is the SINGLE source of truth for both value + readonly state.
   * Example from API response:
   *   [{ value: 'Open', isReadOnly: true }, { value: 'Custom', isReadOnly: false }]
   */
  @Input() initialChips: ChipOption[] = [];

  @Output() chipsChange = new EventEmitter<string[]>();

  chips: ChipOption[]  = [];
  inputValue           = '';
  isDisabled           = false;
  shakeIndex: number | null = null;
  isTouched            = false;

  // Tracks whether initialChips has been applied at least once
  private _initialApplied = false;

  private _onChange: (val: string[]) => void = () => {};
  private _onTouched: () => void = () => {};

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit() {
    this._applyInitialChips();
  }

  ngOnChanges(changes: SimpleChanges) {
    // Re-apply whenever initialChips input changes (e.g. async API load)
    if (changes['initialChips'] && this.initialChips?.length) {
      this._applyInitialChips();
    }
  }

  // ── ControlValueAccessor ─────────────────────────────────────────────────

  /**
   * Called by Angular when the form control value is set (setValue / patchValue).
   * We merge incoming string[] with existing readonly state so readonly info
   * is never lost.
   */
  writeValue(values: string[] | null): void {
    if (!values?.length) {
      // Only clear if initialChips hasn't already populated chips
      if (!this._initialApplied) this.chips = [];
      return;
    }

    if (this._initialApplied) {
      // Merge: keep readonly flags from existing chips, add new ones as editable
      const merged: ChipOption[] = values.map(v => {
        const existing = this.chips.find(
          c => c.value.toLowerCase() === v.toLowerCase()
        );
        return existing ?? { value: v, isReadOnly: false };
      });
      this.chips = merged;
    } else {
      // initialChips not applied yet — store as plain editable for now
      this.chips = values.map(v => ({ value: v, isReadOnly: false }));
    }
  }

  registerOnChange(fn: (val: string[]) => void): void { this._onChange = fn; }
  registerOnTouched(fn: () => void): void { this._onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.isDisabled = isDisabled; }

  // ── Computed ─────────────────────────────────────────────────────────────

  get showError(): boolean {
    return !!(this.control?.invalid && (this.control?.touched || this.isTouched));
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  focusInput() {
    this.chipInputRef?.nativeElement?.focus();
  }

  onKeyDown(event: KeyboardEvent) {
    if (['Enter', ',', 'Tab'].includes(event.key)) {
      event.preventDefault();
      this.addChip();
      return;
    }
    if (event.key === 'Backspace' && !this.inputValue) {
      const idx = this._lastEditableIndex();
      if (idx !== -1) this.removeChip(idx);
    }
  }

  onBlur() {
    if (this.inputValue.trim()) this.addChip();
    this.isTouched = true;
    this._onTouched();
  }

  addChip() {
    const val = this.inputValue.trim().replace(/,+$/, '');
    if (!val) return;

    const dupIdx = this.chips.findIndex(
      c => c.value.toLowerCase() === val.toLowerCase()
    );

    if (!this.allowDuplicate && dupIdx !== -1) {
      this.shakeIndex = dupIdx;
      setTimeout(() => (this.shakeIndex = null), 400);
      this.inputValue = '';
      return;
    }

    this.chips.push({ value: val, isReadOnly: false });
    this.inputValue = '';
    this._emit();
  }

  removeChip(index: number, event?: MouseEvent) {
    event?.stopPropagation();
    if (this.chips[index]?.isReadOnly) return;
    this.chips.splice(index, 1);
    this._emit();
  }

  // ── Private ───────────────────────────────────────────────────────────────

  private _applyInitialChips() {
    if (!this.initialChips?.length) return;
    // initialChips is the authority — overwrite everything
    this.chips = this.initialChips.map(c => ({ ...c }));
    this._initialApplied = true;
    this._emit();
  }

  private _emit() {
    const values = this.chips.map(c => c.value);
    this._onChange(values);
    this.chipsChange.emit(values);
  }

  private _lastEditableIndex(): number {
    for (let i = this.chips.length - 1; i >= 0; i--) {
      if (!this.chips[i].isReadOnly) return i;
    }
    return -1;
  }
}