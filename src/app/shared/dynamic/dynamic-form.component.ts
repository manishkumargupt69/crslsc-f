import { Component, Input, Output, EventEmitter, OnInit, OnChanges, OnDestroy, SimpleChanges, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { Subject } from 'rxjs';
import { DynamicField, DynamicFieldGroup } from './models/dynamic-form.model';
import { DynamicFormBuilderService } from './services/dynamic-form-builder.service';
import { DynamicFieldWrapperComponent } from './components/dynamic-field-wrapper/dynamic-field-wrapper.component';
import { DynamicTextComponent } from './components/dynamic-text/dynamic-text.component';
import { DynamicTextareaComponent } from './components/dynamic-textarea/dynamic-textarea.component';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-dynamic-form-v2',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    DynamicFieldWrapperComponent,
    DynamicTextComponent,
    DynamicTextareaComponent
  ],
  templateUrl: './dynamic-form.component.html',
  styleUrls: ['./dynamic-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})

export class DynamicFormV2Component implements OnInit, OnChanges, OnDestroy {
  @Input() fields: any[] = [];
  @Input() initialValue: Record<string, any> = {};
  @Input() submitLabel: string = 'Save';
  @Input() returnUrl: string = '/dashboards';
  @Input() master: string = '';
  @Input() isAddMode: boolean = false;
  @Input() isEditMode: boolean = false;
  @Input() isViewMode: boolean = false;
  @Input() viewOnly: boolean = false;
  @Input() showSubmitButton: boolean = false;
  @Input() showCancel: boolean = true;
  @Input() showReset: boolean = true;

  @Output() formSubmit = new EventEmitter<any>();
  @Output() formSaveAndStay = new EventEmitter<any>();
  @Output() formCancel = new EventEmitter<void>();
  @Output() submitConfirmed = new EventEmitter<any>();

  form!: FormGroup;
  fieldGroups: DynamicFieldGroup[] = [];
  isSubmitDialogVisible: boolean = false;

  private destroy$ = new Subject<void>();
  private cdr = inject(ChangeDetectorRef);
  private builder = inject(DynamicFormBuilderService);
  private translation = inject(TranslationService);

  ngOnInit(): void {
    this.initForm();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['fields'] && !changes['fields'].firstChange) {
      this.initForm();
    } else if (changes['initialValue'] && !changes['initialValue'].firstChange && this.form) {
      this.builder.patchFormValues(this.form, this.initialValue || {});
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initForm(): void {
    this.normalizeGroups();
    this.form = this.builder.buildForm(this.fieldGroups, this.initialValue || {}, {
      isEditMode: this.isEditMode,
      viewOnly: this.viewOnly || this.isViewMode
    });
    this.cdr.markForCheck();
  }

  private normalizeGroups(): void {
    if (!Array.isArray(this.fields) || this.fields.length === 0) {
      this.fieldGroups = [];
      return;
    }

    const firstItem = this.fields[0];
    if (firstItem && 'fields' in firstItem && Array.isArray(firstItem.fields)) {
      this.fieldGroups = this.fields as DynamicFieldGroup[];
    } else {
      this.fieldGroups = [
        {
          group: '',
          fields: this.fields as DynamicField[]
        }
      ];
    }
  }

  getGroupTitle(group: DynamicFieldGroup): string {
    if (!group?.group) return '';
    return this.translation.translate(group.group, group.group);
  }

  isRequired(field: DynamicField): boolean {
    return this.builder.isFieldRequired(field);
  }

  isFieldVisible(field: DynamicField): boolean {
    if (field.hidden) return false;
    if (this.isEditMode && field.config?.type === 'password' && field.config?.hideInEditMode) {
      return false;
    }
    return true;
  }

  isFormValid(): boolean {
    return !!(this.form && this.form.valid);
  }

  onSubmit(): void {
    if (!this.form) return;

    if (this.form.invalid) {
      this.builder.markAllAsTouched(this.form);
      this.cdr.markForCheck();
      return;
    }

    const payload = this.builder.toPayload(this.form, this.fieldGroups);
    this.formSubmit.emit(payload);
  }

  onSaveAndStay(): void {
    if (!this.form) return;

    if (this.form.invalid) {
      this.builder.markAllAsTouched(this.form);
      this.cdr.markForCheck();
      return;
    }

    const payload = this.builder.toPayload(this.form, this.fieldGroups);
    this.formSaveAndStay.emit(payload);
  }

  onCancel(): void {
    this.formCancel.emit();
  }

  onReset(): void {
    if (!this.form) return;
    this.form.reset(this.initialValue || {});
    this.cdr.markForCheck();
  }

  onSubmitDialogOpen(): void {
    if (!this.form) return;
    if (this.form.invalid) {
      this.builder.markAllAsTouched(this.form);
      this.cdr.markForCheck();
      return;
    }
    this.isSubmitDialogVisible = true;
    this.cdr.markForCheck();
  }

  onSubmitDialogYes(): void {
    this.isSubmitDialogVisible = false;
    const payload = this.builder.toPayload(this.form, this.fieldGroups);
    this.submitConfirmed.emit(payload);
    this.cdr.markForCheck();
  }

  onSubmitDialogNo(): void {
    this.isSubmitDialogVisible = false;
    this.cdr.markForCheck();
  }

  translateText(key: string, fallback: string): string {
    return this.translation.translate(key, fallback);
  }
}
