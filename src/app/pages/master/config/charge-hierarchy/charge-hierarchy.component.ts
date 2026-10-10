import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { ConfigService } from '../config.service';
import { UtilityService } from '@/layout/service/utility.service';
import { GlobalService } from '@/pages/masterData/global/global.service';

@Component({
  selector: 'app-charge-hierarchy',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    DropdownModule,
    TableModule,
    ButtonModule,
    InputNumberModule],
  templateUrl: './charge-hierarchy.component.html',
  styleUrl: './charge-hierarchy.component.scss'
})
export class ChargeHierarchyComponent implements OnInit {
  geoOptions: { label: string; value: any }[] = [];
  selectedGeo: any = null;
  hierarchyForm: FormGroup;
  isLoading: boolean = false;

  constructor(
    private fb: FormBuilder,
    private globalService: GlobalService,
    private configService: ConfigService,
    private utilityService: UtilityService,
    readonly translationService: TranslationService
  ) {
    this.hierarchyForm = this.fb.group({
      rows: this.fb.array([])
    });
  }

  t(key: string, fallback?: string): string {
    return this.translationService.translate(key, fallback);
  }

  ngOnInit() {
    this.loadGeoOptions();
    this.loadExistingHierarchy();
  }

  get rows(): FormArray {
    return this.hierarchyForm.get('rows') as FormArray;
  }

  loadGeoOptions() {
    this.globalService.getQuickCode({
      filters: { codeType: 'Geo' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.geoOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.codeValue,
        value: item.id
      }));
    });
  }

  loadExistingHierarchy() {
    this.isLoading = true;
    this.configService.getHierarchy().subscribe({
      next: (response: any) => {
        this.isLoading = false;
        const hierarchyData = response?.data?.data || [];

        // Clear existing rows
        this.rows.clear();

        // Add each hierarchy item to the form, using backend sequence
        hierarchyData.forEach((item: any) => {
          this.addRow(item.sequence, item.geoTypeId, item.geo.codeValue);
        });
      },
      error: (error: any) => {
        this.isLoading = false;
        this.utilityService.showError(error?.message || this.t('errorMessages.failedToLoadHierarchy', 'Failed to load hierarchy. Please try again.'));
      }
    });
  }

  onGeoSelect(event: any) {
    if (!event.value) {
      return;
    }
    const selectedValue = event.value;
    // Check if the selected geo is already present in the rows
    const alreadyExists = this.rows.controls.some(row => row.get('hierarchy')?.value === selectedValue);
    if (alreadyExists) {
      this.utilityService.showWarn(
        this.t('errorMessages.duplicateGeoType', 'Duplicate geography types found in the request. Each geography type can only appear once.')
      );
      // Clear dropdown immediately after selection
      setTimeout(() => {
        this.selectedGeo = null;
      }, 0);
      return;
    }
    const selectedLabel = this.geoOptions.find(opt => opt.value === selectedValue)?.label || '';
    // Calculate next sequence number (auto increment)
    const nextSequence = this.rows.length + 1;
    this.addRow(nextSequence, selectedValue, selectedLabel);

    // Clear dropdown immediately after selection
    setTimeout(() => {
      this.selectedGeo = null;
    }, 0);
  }

  addRow(sequence: number | null | undefined, hierarchyValue: any, hierarchyLabel: string) {
    const seq = (sequence != null && sequence !== undefined) ? sequence : (this.rows.length + 1);
    const row = this.fb.group({
      sequence: [seq, Validators.required],
      hierarchy: [hierarchyValue, Validators.required],
      hierarchyLabel: [hierarchyLabel]
    });
    this.rows.push(row);
  }

  deleteRow(index: number) {
    this.rows.removeAt(index);
    // Recalculate sequence numbers after deletion
    this.rows.controls.forEach((row, idx) => {
      row.get('sequence')?.setValue(idx + 1);
    });
  }

  onSubmit() {
    if (this.hierarchyForm.invalid) {
      this.utilityService.showError(
        this.t('errorMessages.invalidForm', 'Please fix validation errors before submitting the form.'),
        'error'
      );
      return;
    }

    const payload = this.rows.controls.map((row) => ({
      sequence: row.get('sequence')?.value,
      geoTypeId: row.get('hierarchy')?.value
    }));

    this.configService.addHierarchy({ hierarchy: payload }).subscribe({
      next: (response: any) => {
        this.utilityService.showSuccess(response?.message);
        this.loadExistingHierarchy();
      },
      error: (error: any) => {
        this.utilityService.showError(error?.message || this.t('errorMessages.failedToSaveHierarchy', 'Failed to save hierarchy. Please try again.'));
      }
    });
  }
}




