import { Component, Input } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { InputTextModule } from 'primeng/inputtext';

@Component({
  selector: 'app-field-text',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InputTextModule],
  template: `
    <div [formGroup]="form" class="w-full">
      <input
        pInputText
        [formControlName]="controlName"
        [id]="controlName"
        [placeholder]="placeholder"
        class="w-full !text-sm placeholder:!text-sm placeholder:!text-slate-400 !py-2 !px-3 bg-white border border-slate-300 focus:!border-[#512da8] focus:!ring-1 focus:!ring-[#512da8] !rounded-md transition-all"
      />
    </div>
  `
})
export class FieldTextComponent {
  @Input() form!: FormGroup;
  @Input() controlName!: string;
  @Input() placeholder = '';
}
