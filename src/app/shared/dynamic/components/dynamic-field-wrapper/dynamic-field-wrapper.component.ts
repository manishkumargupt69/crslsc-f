import { Component, Input, OnInit, OnChanges, OnDestroy, SimpleChanges, ChangeDetectorRef, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormControl, ReactiveFormsModule } from '@angular/forms';
import { Subscription, merge } from 'rxjs';
import { DynamicField } from '../../models/dynamic-form.model';
import { TranslationService } from '@/core/i18n/translation.service';
import { FormErrorPipe } from '../../../form-error.pipe';

@Component({
  selector: 'app-dynamic-field-wrapper',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormErrorPipe],
  templateUrl: './dynamic-field-wrapper.component.html',
  styleUrls: ['./dynamic-field-wrapper.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DynamicFieldWrapperComponent implements OnInit, OnChanges, OnDestroy {
  @Input() field!: DynamicField;
  @Input() control: AbstractControl | FormControl | null = null;
  @Input() isRequired: boolean = false;

  private translation = inject(TranslationService);
  private cdr = inject(ChangeDetectorRef);
  private statusSub?: Subscription;

  ngOnInit(): void {
    this.subscribeToControl();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['control']) {
      this.subscribeToControl();
    }
  }

  ngOnDestroy(): void {
    this.statusSub?.unsubscribe();
  }

  private subscribeToControl(): void {
    this.statusSub?.unsubscribe();
    if (this.control) {
      this.statusSub = merge(
        this.control.statusChanges,
        this.control.valueChanges
      ).subscribe(() => {
        this.cdr.markForCheck();
      });
    }
  }

  get formControl(): FormControl | null {
    return this.control as FormControl | null;
  }

  get label(): string {
    if (!this.field?.label) return '';
    return this.translation.translate(this.field.label, this.field.label);
  }

  get colClass(): string {
    const base = this.field?.colClass;
    if (!base) {
      return 'col-span-12 sm:col-span-6 md:col-span-4 lg:col-span-3';
    }

    if (/sm:|md:|lg:|xl:/.test(base)) {
      return base;
    }

    const colMatch = base.match(/col-span-(\d+)/);
    if (!colMatch) {
      return base;
    }

    const cols = parseInt(colMatch[1], 10);
    if (cols === 12) return 'col-span-12';
    if (cols >= 9) return `col-span-12 md:col-span-${cols} lg:col-span-${cols}`;
    if (cols >= 6) return `col-span-12 sm:col-span-6 md:col-span-6 lg:col-span-${cols}`;
    if (cols >= 3) return `col-span-12 sm:col-span-6 md:col-span-4 lg:col-span-${cols}`;
    return 'col-span-12 sm:col-span-6 md:col-span-3 lg:col-span-2 xl:col-span-1';
  }

  get hasError(): boolean {
    if (!this.control) return false;
    return this.control.invalid && (this.control.touched || this.control.dirty);
  }
}
