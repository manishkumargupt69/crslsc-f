import { Component, Input, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule, FormControl } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DynamicField } from '../../models/dynamic-form.model';
import { TranslationService } from '@/core/i18n/translation.service';
import { InputTransformDirective } from '../../../directives/input-transform.directive';

@Component({
  selector: 'app-dynamic-text',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InputTextModule, InputTransformDirective],
  templateUrl: './dynamic-text.component.html',
  styleUrls: ['./dynamic-text.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DynamicTextComponent {
  @Input() field!: DynamicField;
  @Input() form!: FormGroup;
  @Input() readonly: boolean = false;
  @Input() disabled: boolean = false;

  private translation = inject(TranslationService);

  get control(): FormControl | null {
    return (this.form?.get(this.field.name) as FormControl) || null;
  }

  get inputType(): string {
    const type = this.field?.config?.type;
    if (type === 'number') return 'number';
    if (type === 'email') return 'email';
    if (type === 'password') return 'password';
    return 'text';
  }

  get placeholder(): string {
    if (!this.field?.placeholder) return '';
    return this.translation.translate(this.field.placeholder, this.field.placeholder);
  }

  get isReadonly(): boolean {
    return this.readonly || this.field?.config?.editable === false || this.field?.readonly === true;
  }

  get isDisabled(): boolean {
    return this.disabled || this.field?.disabled === true;
  }

  get isInvalid(): boolean {
    return !!(this.control && this.control.invalid && (this.control.touched || this.control.dirty));
  }

  get min(): number | null {
    return this.field?.config?.validations?.min ?? null;
  }

  get max(): number | null {
    return this.field?.config?.validations?.max ?? null;
  }

  get step(): string | number {
    return this.field?.config?.step ?? 'any';
  }

  onNumberInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const val = input.value;
    if (val === '' || val === null || val === undefined) {
      this.control?.setValue(null, { emitEvent: true });
    } else {
      const num = Number(val);
      this.control?.setValue(isNaN(num) ? val : num, { emitEvent: true });
    }
  }
}
