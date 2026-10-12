import { Component, Input } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { DatePickerModule } from 'primeng/datepicker';

@Component({
  selector: 'app-field-date',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DatePickerModule],
  template: `
    <div [formGroup]="form" class="w-full">
      <p-datePicker
        [formControlName]="controlName"
        [id]="controlName"
        [showIcon]="true"
        [showOnFocus]="false"
        dateFormat="dd-M-yy"
        [showTime]="showTime"
        [hourFormat]="'12'"
        [appendTo]="'body'"
        class="w-full !text-sm"
        styleClass="w-full !text-sm bg-white border border-slate-300 !rounded-md"
      ></p-datePicker>
    </div>
  `
})
export class FieldDateComponent {
  @Input() form!: FormGroup;
  @Input() controlName!: string;
  @Input() showTime = true;
}
