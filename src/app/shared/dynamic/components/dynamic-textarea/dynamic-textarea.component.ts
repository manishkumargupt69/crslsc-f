import { Component, Input, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule, FormControl } from '@angular/forms';
import { InputTextarea } from 'primeng/inputtextarea';
import { DynamicField } from '../../models/dynamic-form.model';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-dynamic-textarea',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InputTextarea],
  templateUrl: './dynamic-textarea.component.html',
  styleUrls: ['./dynamic-textarea.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DynamicTextareaComponent {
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

  get isReadonly(): boolean {
    return this.readonly || this.field?.config?.editable === false || this.field?.readonly === true;
  }

  get isDisabled(): boolean {
    return this.disabled || this.field?.disabled === true;
  }

  get isInvalid(): boolean {
    return !!(this.control && this.control.invalid && (this.control.touched || this.control.dirty));
  }
}
