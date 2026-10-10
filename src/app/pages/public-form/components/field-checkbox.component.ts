import { Component, Input } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CheckboxModule } from 'primeng/checkbox';

@Component({
  selector: 'app-field-checkbox',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CheckboxModule],
  template: `
    <div [formGroup]="form" class="choice-list flex flex-wrap items-center gap-6 mt-1.5 w-full">
      <div *ngFor="let option of options; let i = index" class="choice-row flex items-center gap-2 cursor-pointer">
        <p-checkbox
          [inputId]="controlName + '_' + option"
          [value]="option"
          [formControlName]="controlName"
          styleClass="mx-0.5"
        ></p-checkbox>
        <label [for]="controlName + '_' + option" class="cursor-pointer select-none text-slate-700 font-medium text-sm">
          {{ (displayLabels && displayLabels[i] != null) ? displayLabels[i] : option }}
        </label>
      </div>
    </div>
  `
})
export class FieldCheckboxComponent {
  @Input() form!: FormGroup;
  @Input() controlName!: string;
  @Input() options: string[] = [];
  @Input() displayLabels: string[] = [];
}
