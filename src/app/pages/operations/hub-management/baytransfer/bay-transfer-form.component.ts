import { Component, OnInit, inject } from '@angular/core';
import { HubManagementService } from '../hub.service';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormArray, FormControl } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { DialogModule } from 'primeng/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { AdminService } from '@/pages/masterData/admin/admin.service';


export type LocationType = 'Regular' | 'Short' | 'Excess';
export interface SelectedLocation {
  row: string;
  column: number;
  height: number;
  typeId: LocationType;
}

@Component({
  selector: 'app-bay-transfer-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, ButtonModule, DropdownModule, InputTextModule, DialogModule],
  templateUrl: './bay-transfer-form.component.html',
  styleUrls: ['./bay-transfer-form.component.scss']
})
export class BayTransferFormComponent implements OnInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  showTypeDialog = false;
  bayTransferForm: FormGroup;
  branchOptions: Array<{ label: string; value: string }> = [];
  // Full possible ranges
  allRows: string[] = Array.from({ length: 10 }, (_, i) => String.fromCharCode(65 + i)); // A-J
  // Remove allColumns and allHeights, make columns and heights dynamic

  // Dynamic ranges for display
  get rows(): string[] {
    const from = this.bayTransferForm.get('rowFrom')?.value;
    const to = this.bayTransferForm.get('rowTo')?.value;
    if (!from || !to) return [];
    const fromIdx = this.allRows.indexOf(from);
    const toIdx = this.allRows.indexOf(to);
    if (fromIdx === -1 || toIdx === -1) return [];
    return this.allRows.slice(Math.min(fromIdx, toIdx), Math.max(fromIdx, toIdx) + 1);
  }
  get columns(): number[] {
    const from = Number(this.bayTransferForm.get('columnFrom')?.value);
    const to = Number(this.bayTransferForm.get('columnTo')?.value);
    if (!from || !to) return [];
    const min = Math.min(from, to);
    const max = Math.max(from, to);
    return Array.from({ length: max - min + 1 }, (_, i) => min + i);
  }
  get heights(): number[] {
    const from = Number(this.bayTransferForm.get('heightFrom')?.value);
    const to = Number(this.bayTransferForm.get('heightTo')?.value);
    if (!from || !to) return [];
    const min = Math.min(from, to);
    const max = Math.max(from, to);
    return Array.from({ length: max - min + 1 }, (_, i) => min + i);
  }
  ngAfterViewInit(): void {
    // Listen for changes to range fields and auto-select locations
    const controls = this.bayTransferForm.controls;
    ['rowFrom', 'rowTo', 'columnFrom', 'columnTo', 'heightFrom', 'heightTo'].forEach(field => {
      controls[field].valueChanges.subscribe(() => {
        this.updateSelectedLocationsFromRange();
      });
    });
  }

  updateSelectedLocationsFromRange() {
    // Only in add mode
    if (this.isEditMode) return;
    const rows = this.rows;
    const columns = this.columns;
    const heights = this.heights;
    if (!rows.length || !columns.length || !heights.length) {
      this.selectedLocations = [];
      this.locationTypesArray.clear();
      return;
    }
    const newLocations: SelectedLocation[] = [];
    for (const row of rows) {
      for (const col of columns) {
        for (const h of heights) {
          newLocations.push({ row, column: col, height: h, typeId: 'Regular' });
        }
      }
    }
    this.selectedLocations = newLocations;
    this.locationTypesArray.clear();
    this.selectedLocations.forEach((loc, idx) => {
      const control = new FormControl(loc.typeId);
      control.valueChanges.subscribe(val => {
        if (this.selectedLocations[idx]) {
          this.selectedLocations[idx].typeId = (val ?? 'Regular') as LocationType;
        }
      });
      this.locationTypesArray.push(control);
    });
  }
  get locationTypes() {
    return [
      { label: this.t('bayTransfer.regular', 'Regular'), value: 'Regular' },
      { label: this.t('bayTransfer.short', 'Short'), value: 'Short' },
      { label: this.t('bayTransfer.excess', 'Excess'), value: 'Excess' }
    ];
  }
  branchCodeOptions: Array<{ label: string; value: string }> = [];
  selectedLocations: SelectedLocation[] = [];
  locationTypesArray: FormArray<FormControl<string | null>> = new FormArray<FormControl<string | null>>([]);
  isEditMode = false;
  originalLocations: any[] = [];
  editLocationData: any = null;
  showLocationPopup = false;
  popupLocationIdx: number = -1;
  capacityVolume: number | null = null;
  bayId: string | null = null;
  constructor(
    private fb: FormBuilder,
    private hubService: HubManagementService,
    private http: HttpClient,
    private adminService: AdminService,
    private route: ActivatedRoute,
    private utilityService: UtilityService,
    private router: Router,
  ) {
    this.bayTransferForm = this.fb.group({
      branchId: ['', Validators.required],
      rowFrom: ['', Validators.required],
      rowTo: ['', Validators.required],
      columnFrom: [1, [Validators.required, Validators.min(1)]],
      columnTo: [10, [Validators.required, Validators.min(1)]],
      heightFrom: [1, [Validators.required, Validators.min(1)]],
      heightTo: [3, [Validators.required, Validators.min(1)]],
      locationTypesArray: this.locationTypesArray
    });
  }

  ngOnInit(): void {
    this.adminService.getLocation({ page: 1, limit: 100, sortBy: 'branchName', sortOrder: 'asc', include: { branchType: true }, filters: { 'branchType.codeValue': 'Hub' } }).subscribe(res => {
      this.branchOptions = res.data.data.map((b: any) => ({ label: b.branchCode, value: b.id }));
    });
    this.route.queryParams.subscribe(params => {
      if (params['mode'] === 'edit' && params['id']) {
        this.isEditMode = true;
        this.bayId = params['id'];
      }
    });

    if (this.bayId) {
      this.isEditMode = true;

      this.hubService.getBaytransferDetail(this.bayId, {}).subscribe((res: any) => {
        // Patch form and pre-select locations
        if (res && res.data.data) {
          const detailData = res.data.data;
          // Find branch label from branchOptions
          let branchLabel = '';
          if (detailData.branchId && this.branchOptions && this.branchOptions.length) {
            const branchObj = this.branchOptions.find(b => b.value === detailData.branchId);
            branchLabel = branchObj ? branchObj.label : '';
          }
          this.bayTransferForm.patchValue({
            branchId: { label: branchLabel, value: detailData.branchId },
            rowFrom: detailData.rowFrom || '',
            rowTo: detailData.rowTo || '',
            columnFrom: detailData.columnFrom || 1,
            columnTo: detailData.columnTo || 1,
            heightFrom: detailData.heightFrom || 1,
            heightTo: detailData.heightTo || 1
          });
          // Disable all form fields in edit mode
          Object.keys(this.bayTransferForm.controls).forEach(key => {
            this.bayTransferForm.get(key)?.disable();
          });
          // Select all grid locations based on the patched range fields
          setTimeout(() => this.updateSelectedLocationsFromRangeEdit(), 0);

          // Select all grid locations in edit mode based on the current range fields

        }
      });
    }
  }

  // Double-click handler for original locations
  onMiniCellDblClick(row: string, column: number, height: number) {
    if (!this.isEditMode) return;
    // Allow dialog for any selected cell in edit mode
    const idx = this.selectedLocations.findIndex(l => l.row === row && l.column === column && l.height === height);
    if (idx > -1) {
      this.popupLocationIdx = idx;
      this.editLocationData = { ...this.selectedLocations[idx] };
      // Try to get capacity if available in originalLocations, else null
      const origIdx = this.originalLocations.findIndex(l => l.row === row && l.column === column && l.height === height);
      this.capacityVolume = origIdx > -1 ? (this.originalLocations[origIdx].capacityVolume || null) : null;
      this.showLocationPopup = true;
    }
  }
  get hasNewLocations(): boolean {
    if (!this.isEditMode) return false;
    // A new location is one that is in selectedLocations but not in originalLocations
    return this.selectedLocations.some(sel =>
      !this.originalLocations.some(orig =>
        orig.row === sel.row && orig.column === sel.column && orig.height === sel.height
      )
    );
  }
  toggleMiniCell(row: string, column: number, height: number) {
    // In add mode, disable manual selection; only allow in edit mode
    if (!this.isEditMode) return;
    const idx = this.selectedLocations.findIndex(
      l => l.row === row && l.column === column && l.height === height
    );
    // If in edit mode and this is an original location, do not allow toggle (use double-click for edit)
    if (this.isEditMode && this.originalLocations.some(l => l.row === row && l.column === column && l.height === height)) {
      return;
    }
    if (idx > -1) {
      this.selectedLocations.splice(idx, 1);
      this.locationTypesArray.removeAt(idx);
      this.selectedLocations = [...this.selectedLocations]; // force change detection
    } else {
      this.selectedLocations = [
        ...this.selectedLocations,
        { row, column, height, typeId: 'Regular' }
      ];
      const idxNew = this.selectedLocations.length - 1;
      const control = new FormControl('Regular');
      control.valueChanges.subscribe(val => {
        if (this.selectedLocations[idxNew]) {
          this.selectedLocations[idxNew].typeId = (val ?? 'Regular') as LocationType;
        }
      });
      this.locationTypesArray.push(control);
      this.selectedLocations = [...this.selectedLocations];
    }
  }
  isMiniCellSelected(row: string, column: number, height: number): boolean {
    return this.selectedLocations.some(
      l => l.row === row && l.column === column && l.height === height
    );
  }

  setLocationType(idx: number, type: LocationType) {
    this.selectedLocations[idx].typeId = type;
  }
  trackByLocation(index: number, loc: SelectedLocation) {
    return loc.row + '-' + loc.column + '-' + loc.height;
  }
  // Remove openTypeDialog for create mode
  resetSelectedLocations() {
    this.selectedLocations = [];
    this.locationTypesArray.clear();
  }

  // Remove closeTypeDialog and confirmSubmit for create mode

  // Select all grid locations in edit mode based on the current range fields
  updateSelectedLocationsFromRangeEdit() {
    const rows = this.rows;
    const columns = this.columns;
    const heights = this.heights;
    if (!rows.length || !columns.length || !heights.length) {
      this.selectedLocations = [];
      this.locationTypesArray.clear();
      return;
    }
    const newLocations: SelectedLocation[] = [];
    for (const row of rows) {
      for (const col of columns) {
        for (const h of heights) {
          newLocations.push({ row, column: col, height: h, typeId: 'Regular' });
        }
      }
    }
    this.selectedLocations = newLocations;
    this.locationTypesArray.clear();
    this.selectedLocations.forEach((loc, idx) => {
      const control = new FormControl(loc.typeId);
      control.valueChanges.subscribe(val => {
        if (this.selectedLocations[idx]) {
          this.selectedLocations[idx].typeId = (val ?? 'Regular') as LocationType;
        }
      });
      this.locationTypesArray.push(control);
    });
  }

  saveBayTransfer() {
    if (this.bayTransferForm.valid && this.selectedLocations.length > 0) {
      const form = this.bayTransferForm.value;
      const branchId = form.branchId.value;
      // Always call add API, even in edit mode
      const BayMasterDetail = this.selectedLocations.map(loc => ({
        row: loc.row,
        column: loc.column,
        height: loc.height,
        bayCode: `BAY-${loc.row}-${loc.column}-${loc.height}`,
        locationName: `${loc.row}-${loc.column}-${loc.height}`,
        "capacityVolume": 0
      }));
      const payload = {
        branchId,
        rowFrom: form.rowFrom,
        rowTo: form.rowTo,
        columnFrom: form.columnFrom,
        columnTo: form.columnTo,
        heightFrom: form.heightFrom,
        heightTo: form.heightTo,
        BayMasterDetail,

      };
      this.hubService.addBaytransfer(payload).subscribe({
        next: (res) => {
          if (res) {
            this.utilityService.showSuccess('Bay Location saved successfully.');
            this.router.navigate(['operations/hub-management/bay-transfer']);
          }

        },
        error: (err) => {
          this.utilityService.showError('Error confirming Bay Location.');
        }
      });
    }
  }

  // Popup handlers
  onPopupCancel() {
    this.showLocationPopup = false;
    this.editLocationData = null;
    this.popupLocationIdx = -1;
    this.capacityVolume = null;
  }

  onPopupSave() {
    if (this.popupLocationIdx > -1 && this.editLocationData) {
      // Update local state for the edited location
      this.selectedLocations[this.popupLocationIdx].typeId = this.editLocationData.typeId;
      const origIdx = this.originalLocations.findIndex(l => l.row === this.editLocationData.row && l.column === this.editLocationData.column && l.height === this.editLocationData.height);
      if (origIdx > -1) {
        this.originalLocations[origIdx].typeId = this.editLocationData.typeId;
        this.originalLocations[origIdx].capacityVolume = this.capacityVolume;
      }
      // Prepare only the single edited location for update
      const loc = this.editLocationData;
      const form = this.bayTransferForm.getRawValue();
      const branchId = (form.branchId && typeof form.branchId === 'object' && 'value' in form.branchId)
        ? form.branchId.value
        : form.branchId;
      const payload = {
        id: this.bayId,
        branchId,
        rowFrom: form.rowFrom,
        rowTo: form.rowTo,
        columnFrom: form.columnFrom,
        columnTo: form.columnTo,
        heightFrom: form.heightFrom,
        heightTo: form.heightTo,
        BayMasterDetail: [{
          bayCode: `BAY-${loc.row}-${loc.column}-${loc.height}`,
          row: loc.row,
          column: loc.column,
          height: loc.height,
          locationName: `${loc.row}-${loc.column}-${loc.height}`,
          capacityVolume: this.capacityVolume || 0
        }]
      };
      this.hubService.updateBaytransfer(payload, this.bayId).subscribe({
        next: () => {
          this.onPopupCancel();
          this.utilityService.showSuccess('Bay Location updated successfully.');
        },
        error: () => {
          this.utilityService.showError('Error updating Bay Location.');
        }
      });
    }
  }

  handleMiniCellDblClick(row: string, col: number, h: number) {
    if (this.isEditMode && this.isMiniCellSelected(row, col, h)) {
      this.onMiniCellDblClick(row, col, h);
    }
  }
}
