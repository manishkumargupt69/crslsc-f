import { Component, Input, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule, FormControl } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { DynamicField } from '../../models/dynamic-form.model';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-dynamic-date',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DatePickerModule],
  templateUrl: './dynamic-date.component.html',
  styleUrls: ['./dynamic-date.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DynamicDateComponent {
  @Input() field!: DynamicField;
  @Input() form!: FormGroup;
  @Input() readonly: boolean = false;
  @Input() disabled: boolean = false;

  private translation = inject(TranslationService);

  get control(): FormControl | null {
    return (this.form?.get(this.field.name) as FormControl) || null;
  }

  get placeholder(): string {
    if (!this.field?.placeholder) return '';
    return this.translation.translate(this.field.placeholder, this.field.placeholder);
  }

  get dateFormat(): string {
    return this.field?.config?.dateFormat || 'dd-M-yy';
  }

  get showTime(): boolean {
    return this.field?.config?.type === 'dateTime' || !!this.field?.config?.showTime;
  }

  get hourFormat(): string {
    return this.field?.config?.hourFormat || '12';
  }

  get minDate(): Date | undefined {
    const min = this.field?.config?.minDate;
    if (!min) return undefined;
    return min instanceof Date ? min : new Date(min);
  }

  get maxDate(): Date | undefined {
    const max = this.field?.config?.maxDate;
    if (!max) return undefined;
    return max instanceof Date ? max : new Date(max);
  }

  get isReadonly(): boolean {
    return this.readonly || this.field?.config?.editable === false;
  }

  get isDisabled(): boolean {
    return this.disabled || this.field?.disabled === true;
  }

  get isInvalid(): boolean {
    return !!(this.control && this.control.invalid && (this.control.touched || this.control.dirty));
  }
}
