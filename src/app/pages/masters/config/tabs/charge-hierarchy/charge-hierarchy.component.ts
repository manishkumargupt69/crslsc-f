import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { FormArray, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Subject, takeUntil } from 'rxjs';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { ConfigService } from '../../services/config.service';

@Component({
  selector: 'app-charge-hierarchy',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    SelectModule,
    TableModule,
    ButtonModule,
    InputNumberModule,
  ],
  templateUrl: './charge-hierarchy.component.html',
  styleUrl: './charge-hierarchy.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChargeHierarchyComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly apiClient = inject(ApiClientService);
  private readonly configService = inject(ConfigService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);

  geoOptions: Array<{ label: string; value: any }> = [];
  selectedGeo: any = null;
  hierarchyForm: FormGroup;
  isLoading = false;
  isSaving = false;

  constructor() {
    this.hierarchyForm = this.fb.group({
      rows: this.fb.array([]),
    });
  }

  t(key: string, fallback?: string): string {
    return this.translationService.translate(key, fallback);
  }

  get rows(): FormArray {
    return this.hierarchyForm.get('rows') as FormArray;
  }

  ngOnInit(): void {
    this.loadGeoOptions();
    this.loadExistingHierarchy();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadGeoOptions(): void {
    this.apiClient
      .post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, {
        filters: { codeType: 'Geo' },
        sortBy: 'codeValue',
        sortOrder: 'asc',
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.geoOptions = (res?.data?.data || []).map((item: any) => ({
            label: item.codeValue,
            value: item.id,
          }));
          this.cdr.markForCheck();
        },
        error: () => {
          this.geoOptions = [];
          this.cdr.markForCheck();
        },
      });
  }

  loadExistingHierarchy(): void {
    this.isLoading = true;
    this.configService
      .getHierarchy()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.isLoading = false;
          const hierarchyData = response?.data?.data || [];
          this.rows.clear();

          hierarchyData.forEach((item: any) => {
            this.addRow(item.sequence, item.geoTypeId, item.geo?.codeValue || item.geoTypeId);
          });
          this.cdr.markForCheck();
        },
        error: (error: any) => {
          this.isLoading = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.message || 'Failed to load hierarchy.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  onGeoSelect(event: any): void {
    if (!event.value) return;
    const selectedValue = event.value;

    const alreadyExists = this.rows.controls.some(
      (row) => row.get('hierarchy')?.value === selectedValue,
    );
    if (alreadyExists) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: this.t(
          'errorMessages.duplicateGeoType',
          'Duplicate geography types found in the request. Each geography type can only appear once.',
        ),
      });
      setTimeout(() => {
        this.selectedGeo = null;
        this.cdr.markForCheck();
      }, 0);
      return;
    }

    const selectedLabel = this.geoOptions.find((opt) => opt.value === selectedValue)?.label || '';
    const nextSequence = this.rows.length + 1;
    this.addRow(nextSequence, selectedValue, selectedLabel);

    setTimeout(() => {
      this.selectedGeo = null;
      this.cdr.markForCheck();
    }, 0);
  }

  addRow(sequence: number | null | undefined, hierarchyValue: any, hierarchyLabel: string): void {
    const seq = sequence != null ? sequence : this.rows.length + 1;
    const row = this.fb.group({
      sequence: [seq, Validators.required],
      hierarchy: [hierarchyValue, Validators.required],
      hierarchyLabel: [hierarchyLabel],
    });
    this.rows.push(row);
  }

  deleteRow(index: number): void {
    this.rows.removeAt(index);
    this.rows.controls.forEach((row, idx) => {
      row.get('sequence')?.setValue(idx + 1);
    });
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    if (this.hierarchyForm.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: this.t(
          'errorMessages.invalidForm',
          'Please fix validation errors before submitting the form.',
        ),
      });
      return;
    }

    const payload = this.rows.controls.map((row) => ({
      sequence: Number(row.get('sequence')?.value),
      geoTypeId: row.get('hierarchy')?.value,
    }));

    this.isSaving = true;
    this.configService
      .addHierarchy({ hierarchy: payload })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.isSaving = false;
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: response?.message || 'Hierarchy saved successfully',
          });
          this.loadExistingHierarchy();
        },
        error: (error: any) => {
          this.isSaving = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.message || 'Failed to save hierarchy.',
          });
          this.cdr.markForCheck();
        },
      });
  }
}
