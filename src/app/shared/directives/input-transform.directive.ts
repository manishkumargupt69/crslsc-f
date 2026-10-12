import {
  Directive,
  ElementRef,
  Input,
  HostListener,
  OnInit,
  OnDestroy
} from '@angular/core';
import { NgControl } from '@angular/forms';
import { Subscription } from 'rxjs';

type InputTransformType =
  | 'firstLetterUpper'
  | 'allUppercase'
  | 'firstLetterUpperEachWord'
  | 'none';

type InputSpecialCase =
  | 'letters-only'
  | 'numbers-only'
  | 'alpha-numeric'
  | RegExp
  | string
  | null
  | undefined;

@Directive({
  selector: '[appInputTransform]',
  standalone: true
})
export class InputTransformDirective implements OnInit, OnDestroy {
  @Input() field: any;
  @Input() specialCase: InputSpecialCase = null;

  @Input()
  transformType: InputTransformType = 'none';

  /**
   * Number of characters at the start that are readonly (fixed prefix).
   */
  @Input() partialReadonlyLength?: number;

  private controlSub?: Subscription;

  constructor(private el: ElementRef, private ngControl: NgControl) { }

  ngOnInit() {
    this.transformType = this.normalizeTransformType(this.transformType);

    if (this.transformType === 'none' && this.field) {
      this.transformType = this.normalizeTransformType(
        this.field.transformType ?? this.getTransformTypeFromField()
      );
    }

    if (
      (this.specialCase === null ||
        this.specialCase === undefined ||
        this.specialCase === '') &&
      this.field?.specialCase
    ) {
      this.specialCase = this.field.specialCase;
    }

    // Subscribe to form control value changes to sync input value and keep prefix readonly
    if (this.ngControl?.control) {
      this.controlSub = this.ngControl.control.valueChanges.subscribe(value => {
        this.updateInputValue(value);
      });

      // Initialize input value with correct prefix on init
      this.updateInputValue(this.ngControl.control.value);
    }
  }

  ngOnDestroy() {
    this.controlSub?.unsubscribe();
  }
  @HostListener('input', ['$event'])
  onInput(event: any) {
    const input: HTMLInputElement = event.target;
    let value = input.value;

    const currentValue = this.ngControl.control?.value || '';
    const readonlyLength: number | null = this.partialReadonlyLength ?? null;

    if (readonlyLength !== null && value.length >= readonlyLength) {
      const prefix = value.substring(0, readonlyLength);
      const suffix = value.substring(readonlyLength);

      const originalPrefix = currentValue.substring(0, readonlyLength);

      if (prefix !== originalPrefix) {
        input.value = originalPrefix + suffix;
        setTimeout(() => {
          input.setSelectionRange(readonlyLength, readonlyLength);
        });
        return;
      }

      const transformedSuffix = this.applyTransform(suffix, {
        type: this.transformType,
        specialCase: this.specialCase
      });

      const newValue = prefix + transformedSuffix;
      // Read cursor position before overwriting input.value (which resets it)
      const cursorPos = input.selectionStart;
      const lengthDiff = newValue.length - value.length;
      input.value = newValue;
      this.updateFormControl(newValue);

      setTimeout(() => {
        // Restore cursor within the editable suffix area, not always at end
        const pos = cursorPos !== null
          ? Math.max(readonlyLength, Math.min(cursorPos + lengthDiff, newValue.length))
          : newValue.length;
        input.setSelectionRange(pos, pos);
      });
    } else {
      // Read cursor position before overwriting input.value (which resets it)
      const cursorPos = input.selectionStart;

      const transformedValue = this.applyTransform(value, {
        type: this.transformType,
        specialCase: this.specialCase
      });

      if (transformedValue !== value) {
        const lengthDiff = transformedValue.length - value.length;
        input.value = transformedValue;
        // Restore cursor at the correct position after transform
        const newPos = cursorPos !== null
          ? Math.max(0, Math.min(cursorPos + lengthDiff, transformedValue.length))
          : transformedValue.length;
        input.setSelectionRange(newPos, newPos);
      }

      this.updateFormControl(input.value);
    }
  }




  private updateInputValue(value: string) {
    if (!value) {
      this.el.nativeElement.value = '';
      return;
    }

    if (this.partialReadonlyLength && value.length >= this.partialReadonlyLength) {
      const prefix = value.substring(0, this.partialReadonlyLength);
      let suffix = value.substring(this.partialReadonlyLength);

      suffix = this.applyTransform(suffix, {
        type: this.transformType,
        specialCase: this.specialCase
      });

      const newValue = prefix + suffix;
      if (this.el.nativeElement.value !== newValue) {
        this.el.nativeElement.value = newValue;
      }
    } else {
      const transformed = this.applyTransform(value, {
        type: this.transformType,
        specialCase: this.specialCase
      });
      if (this.el.nativeElement.value !== transformed) {
        this.el.nativeElement.value = transformed;
      }
    }
  }

  private updateFormControl(value: string) {
    if (!this.ngControl?.control) return;
    this.ngControl.control.setValue(value, { emitEvent: false });
  }

  private applyTransform(
    value: unknown,
    opts: {
      type: InputTransformType;
      specialCase?: InputSpecialCase;
    }
  ): string {
    const type = this.normalizeTransformType(opts.type);

    const stringValue =
      typeof value === 'string' ? value : value == null ? '' : String(value);

    let nextValue = this.applySpecialCase(stringValue, opts.specialCase);

    switch (type) {
      case 'allUppercase':
        nextValue = nextValue.toUpperCase();
        break;
      case 'firstLetterUpper':
        if (/^[A-Za-z]/.test(nextValue)) {
          nextValue = nextValue.charAt(0).toUpperCase() + nextValue.slice(1);
        }
        break;
      case 'firstLetterUpperEachWord':
        nextValue = nextValue.replace(
          /(^|\s)([A-Za-z])/g,
          (_match: string, prefix: string, char: string) =>
            `${prefix}${char.toUpperCase()}`
        );
        break;
      case 'none':
      default:
        break;
    }

    return nextValue;
  }

  private getTransformTypeFromField(): InputTransformType {
    if (!this.field?.config?.validations?.pattern) {
      return 'none';
    }

    const pattern = this.field.config.validations.pattern;

    if (pattern.includes('[A-Z]') && pattern.includes('[0-9]')) {
      return 'allUppercase';
    }

    if (pattern === '^[A-Za-z\\s]+$') {
      return 'firstLetterUpperEachWord';
    }

    return 'none';
  }

  private normalizeTransformType(value: unknown): InputTransformType {
    switch (value) {
      case 'firstLetterUpper':
      case 'allUppercase':
      case 'firstLetterUpperEachWord':
      case 'none':
        return value;
      // Backward-compatible aliases (directive now only exposes 3 types + none)
      case 'uppercase':
      case 'uppercaseWithNumbers':
        return 'allUppercase';
      case 'capitalize':
      case 'capitalizeWithNumbers':
      case 'capitalizeWithSlash':
        return 'firstLetterUpperEachWord';
      case 'capitalWithNumber':
      case 'capitalWithNumbers':
        return 'firstLetterUpper';
      default:
        return 'none';
    }
  }

  private applySpecialCase(value: string, specialCase: InputSpecialCase): string {
    if (specialCase === null || specialCase === undefined || specialCase === '') {
      // No restriction => allow all characters (including special characters)
      return value;
    }

    if (specialCase === 'letters-only') {
      return value.replace(/[^A-Za-z\s]/g, '');
    }

    if (specialCase === 'numbers-only') {
      return value.replace(/[^0-9]/g, '');
    }

    if (specialCase === 'alpha-numeric') {
      return value.replace(/[^a-zA-Z0-9]/g, '');
    }

    const customRegex = this.tryParseCustomRegex(specialCase);
    if (customRegex) {
      const globalRegex = customRegex.global
        ? customRegex
        : new RegExp(customRegex.source, `${customRegex.flags}g`);
      const matches = value.match(globalRegex);
      return matches ? matches.join('') : '';
    }

    // Default behavior for string specialCase: allow A–Z, a–z, 0–9, whitespace,
    // and only the provided special characters (all other special chars removed).
    const allowedSpecials = String(specialCase);
    const escaped = allowedSpecials.replace(/[\\\]\-\^]/g, '\\$&');
    const baseAllowed = `A-Za-z0-9\\s${escaped}`;
    return value.replace(new RegExp(`[^${baseAllowed}]`, 'g'), '');
  }

  private tryParseCustomRegex(value: InputSpecialCase): RegExp | null {
    if (value instanceof RegExp) {
      return value;
    }

    if (typeof value !== 'string') {
      return null;
    }

    const raw = value.trim();
    if (!raw) {
      return null;
    }

    // Support "/pattern/flags"
    const literalMatch = raw.match(/^\/(.+)\/([a-z]*)$/i);
    if (literalMatch) {
      try {
        return new RegExp(literalMatch[1], literalMatch[2]);
      } catch {
        return null;
      }
    }

    // Support "regex:<pattern>"
    if (raw.toLowerCase().startsWith('regex:')) {
      const pattern = raw.slice('regex:'.length).trim();
      if (!pattern) return null;
      try {
        return new RegExp(pattern);
      } catch {
        return null;
      }
    }

    return null;
  }
  @HostListener('keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    if (!this.partialReadonlyLength) return;

    const input = this.el.nativeElement as HTMLInputElement;
    const selectionStart = input.selectionStart ?? 0;
    const selectionEnd = input.selectionEnd ?? 0;

    const prefixLen = this.partialReadonlyLength;

    // If Backspace pressed
    if (event.key === 'Backspace') {
      // Prevent deleting inside or before readonly prefix
      if (selectionStart <= prefixLen) {
        event.preventDefault();
        // Optional: move cursor to prefixLen position if inside prefix
        input.setSelectionRange(prefixLen, prefixLen);
      }
    }

    // If Delete pressed
    if (event.key === 'Delete') {
      // Prevent deleting prefix chars
      if (selectionStart < prefixLen) {
        event.preventDefault();
        input.setSelectionRange(prefixLen, prefixLen);
      }
    }

    // Optional: Also block cursor moving into prefix with arrow keys if needed
  }

}
