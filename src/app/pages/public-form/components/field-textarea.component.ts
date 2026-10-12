import { Component, Input } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { InputTextarea } from 'primeng/inputtextarea';

@Component({
  selector: 'app-field-textarea',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InputTextarea],
  template: `
    <div [formGroup]="form" class="w-full">
      <textarea
        pInputTextarea
        [formControlName]="controlName"
        [id]="controlName"
        [placeholder]="placeholder"
        [rows]="rows"
        class="w-full resize-y !text-sm placeholder:!text-sm placeholder:!text-slate-400 !py-2 !px-3 bg-white border border-slate-300 focus:!border-[#512da8] focus:!ring-1 focus:!ring-[#512da8] !rounded-md transition-all"
      ></textarea>
    </div>
  `
})
export class FieldTextareaComponent {
  @Input() form!: FormGroup;
  @Input() controlName!: string;
  @Input() placeholder = '';
  @Input() rows = 4;
}
