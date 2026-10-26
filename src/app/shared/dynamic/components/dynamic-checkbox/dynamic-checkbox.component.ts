import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule, FormControl } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { DynamicField } from '../../models/dynamic-form.model';

@Component({
  selector: 'app-dynamic-checkbox',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CheckboxModule],
  templateUrl: './dynamic-checkbox.component.html',
  styleUrls: ['./dynamic-checkbox.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DynamicCheckboxComponent {
  @Input() field!: DynamicField;
  @Input() form!: FormGroup;
  @Input() readonly: boolean = false;
  @Input() disabled: boolean = false;

  get control(): FormControl | null {
    return (this.form?.get(this.field.name) as FormControl) || null;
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

