import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { DropdownModule } from 'primeng/dropdown';

@Component({
  selector: 'app-field-dropdown',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DropdownModule],
  template: `
    <div [formGroup]="form" class="w-full">
      <p-dropdown
        [options]="mappedOptions"
        optionLabel="label"
        optionValue="value"
        [formControlName]="controlName"
        [id]="controlName"
        [placeholder]="placeholder"
        [appendTo]="'body'"
        class="w-full !text-sm"
        styleClass="w-full !text-sm bg-white border border-slate-300 !rounded-md"
      ></p-dropdown>
    </div>
  `
})
export class FieldDropdownComponent implements OnChanges {
  @Input() form!: FormGroup;
  @Input() controlName!: string;
  @Input() placeholder = 'Select an option';
  @Input() options: string[] = [];

  mappedOptions: { label: string; value: string }[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['options'] && this.options) {
      this.mappedOptions = this.options.map((opt) => ({
        label: opt,
        value: opt
      }));
    }
  }
}
