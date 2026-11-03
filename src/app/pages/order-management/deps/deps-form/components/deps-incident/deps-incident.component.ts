import { Component, Input, Output, EventEmitter, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { DropdownModule } from 'primeng/dropdown';
import { MultiSelectModule } from 'primeng/multiselect';
import { ChipsModule } from 'primeng/chips';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { DEPS_Type, SerialOption } from '../../../deps.model';

@Component({
  selector: 'app-deps-incident',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    InputTextModule,
    ButtonModule,
    DatePickerModule,
    InputNumberModule,
    DropdownModule,
    MultiSelectModule,
    ChipsModule,
    TextareaModule,
    TooltipModule,
    LazyDropdownComponent
  ],
  templateUrl: './deps-incident.component.html',
  styleUrl: './deps-incident.component.scss'
})
export class DepsIncidentComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input({ required: true }) form!: FormGroup;
  @Input() incidentIndex: number = 0;
  @Input() availableSerials: SerialOption[] = [];
  @Input() isReadOnly: boolean = false;

  @Output() pkgQtyChange = new EventEmitter<number>();
  @Output() packageNumbersChange = new EventEmitter<void>();

  get isExcess(): boolean {
    const t = this.form?.get('depsType')?.value;
    return t === DEPS_Type.Excess || t === 'Excess';
  }

  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly depsReasonPayload = { filters: { codeType: 'DEPSReasonMaster' }, sortBy: 'codeValue', sortOrder: 'asc' };
  readonly incidentLocationPayload = { filters: { codeType: 'DepsIncidentLocation' }, sortBy: 'codeValue', sortOrder: 'asc' };
  readonly incidentEventPayload = { filters: { codeType: 'DepsIncidentEvent' }, sortBy: 'codeValue', sortOrder: 'asc' };

  readonly depsTypeOptions = [
    { label: this.t('label.damage', 'Damage'), value: DEPS_Type.Damage },
    { label: this.t('label.shortage', 'Shortage'), value: DEPS_Type.Shortage },
    { label: this.t('label.excess', 'Excess'), value: DEPS_Type.Excess },
    { label: this.t('label.pilferage', 'Pilferage'), value: DEPS_Type.Pilferage }
  ];

  readonly reportedByOptions = [
    { label: this.t('label.internal', 'Internal'), value: 'Internal' },
    { label: this.t('label.customer', 'Customer'), value: 'Customer' }
  ];

  onDepsTypeSelect(depsType: string): void {
    const previousType = this.form.get('depsType')?.value;
    this.form.get('depsType')?.setValue(depsType);
    if ((previousType === DEPS_Type.Excess || depsType === DEPS_Type.Excess) && previousType !== depsType && !this.isReadOnly) {
      this.form.get('packageNumbers')?.setValue([]);
      this.packageNumbersChange.emit();
    }
    this.cdr.markForCheck();
  }

  onDepsReasonSelect(opt: any): void {
    if (opt) {
      this.form.patchValue({
        depsReasonId: opt.id,
        depsReasonOption: opt
      });
    } else {
      this.form.patchValue({
        depsReasonId: null,
        depsReasonOption: null
      });
    }
    this.cdr.markForCheck();
  }

  onIncidentLocationSelect(opt: any): void {
    if (opt) {
      this.form.patchValue({
        incidentLocation: opt.codeValue || opt.id,
        incidentLocationOption: opt
      });
    } else {
      this.form.patchValue({
        incidentLocation: null,
        incidentLocationOption: null
      });
    }
    this.cdr.markForCheck();
  }

  onIncidentEventSelect(opt: any): void {
    if (opt) {
      this.form.patchValue({
        incidentEvent: opt.codeValue || opt.id,
        incidentEventOption: opt
      });
    } else {
      this.form.patchValue({
        incidentEvent: null,
        incidentEventOption: null
      });
    }
    this.cdr.markForCheck();
  }

  onIncidentPkgQtyChange(qty: string | number | null | undefined): void {
    const numQty = qty != null && qty !== '' ? Number(qty) : null;
    const pkgs = this.form.get('packageNumbers')?.value || [];
    if (Array.isArray(pkgs) && numQty != null && pkgs.length > numQty && numQty >= 0) {
      this.form.get('packageNumbers')?.setValue(pkgs.slice(0, numQty));
    }
    this.pkgQtyChange.emit(numQty ?? 0);
    this.cdr.markForCheck();
  }

  onPackageNumbersChange(): void {
    const pkgs = this.form.get('packageNumbers')?.value || [];
    if (Array.isArray(pkgs)) {
      this.form.get('incidentPkgQty')?.setValue(pkgs.length > 0 ? pkgs.length : null);
    }
    this.packageNumbersChange.emit();
    this.cdr.markForCheck();
  }
}
