import { Component, inject, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormArray, Validators, FormControl } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { MultiSelectModule } from 'primeng/multiselect';
import { ButtonModule } from 'primeng/button';
import { environment } from 'src/environment/environment';
import { CommonFunctionService } from 'src/app/shared/services/common-function.service';
import { UtilityService } from '@/layout/service/utility.service';
import { primeNgModules } from '@/importPrimeNg';
import { DEPARTMENT_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';

import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-work-engine-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DropdownModule, LazyDropdownComponent, CalendarModule, MultiSelectModule, ButtonModule, primeNgModules],
  templateUrl: './work-engine-form.component.html',
  styleUrl: './work-engine-form.component.scss'
})

export class WorkEngineFormComponent implements OnInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private location = inject(Location);
  @Input() mode: 'add' | 'edit' = 'add';
  @Output() close = new EventEmitter<void>();

  form: FormGroup;
  documentTypeOptions: any[] = [];
  departmentOptions: any[] = [];
  levelOptions: any[] = [];
  roleOptions: any[] = [];
  submitted = false;
  dateError: string | null = null;
  viewOnly: boolean = false;
  endpoints = {
    quickCode: QUICK_CODE_ENDPOINTS.GET_ALL,
    department: DEPARTMENT_ENDPOINTS.GET_ALL
  };
  selectedDocumentTypeOption: any = null;
  selectedDepartmentOptions: { [key: number]: any } = {};
  constructor(
    private fb: FormBuilder,
    private router: Router,
    private http: HttpClient,
    private commonFunctionService: CommonFunctionService,
    private utilityService: UtilityService
  ) {
    this.form = this.fb.group({
      id: [null],
      documentTypeId: [null, Validators.required],
      fromDate: [null, Validators.required],
      toDate: [null, Validators.required],
      details: this.fb.array([])
    });
  }

  validateDates() {
    // Use a custom error message for this form
    const fromDate = this.form.get('fromDate')?.value;
    const toDate = this.form.get('toDate')?.value;
    this.dateError = this.commonFunctionService.validateDateRange(
      fromDate,
      toDate,
      'To date can’t be Befor From date.'
    );
  }

  get details(): FormArray {
    return this.form.get('details') as FormArray;
  }

  ngOnInit(): void {
    const state = this.location.getState() as any;

    if (state && state.initialValue) {
      this.mode = 'edit';

      if (typeof state.initialValue.valueBase === 'boolean') {
        this.valueBaseChecked = state.initialValue.valueBase;
      } else {
        this.valueBaseChecked = true;
      }

      let fromDate = state.initialValue.fromDate;
      let toDate = state.initialValue.toDate;
      if (fromDate && typeof fromDate === 'string') {
        fromDate = new Date(fromDate);
      }
      if (toDate && typeof toDate === 'string') {
        toDate = new Date(toDate);
      }
      this.form.patchValue({
        id: state.initialValue.id ?? null,
        documentTypeId: state.initialValue.documentTypeId,
        fromDate,
        toDate
      });
      if (state.initialValue.documentType || state.initialValue.documentTypeId) {
        const doc = state.initialValue.documentType;
        this.selectedDocumentTypeOption = {
          id: doc?.id || state.initialValue.documentTypeId,
          codeValue: doc?.codeValue || doc?.name || state.initialValue.documentTypeName || state.initialValue.documentTypeCode
        };
      }
      if (
        state.initialValue.details &&
        Array.isArray(state.initialValue.details)
      ) {
        state.initialValue.details.forEach((row: any, index: number) => {
          this.details.push(this.fb.group({
            departmentId: [row.departmentId, Validators.required],
            levelId: [row.levelId, Validators.required],
            from: [row.from, Validators.required],
            to: [row.to, Validators.required],
            roleIds: [row.roleIds || [], Validators.required],
            error: [null],
            levelError: [null]
          }));
          const dept = row.department;
          if (dept || row.departmentId) {
            this.selectedDepartmentOptions[index] = {
              id: dept?.id || row.departmentId,
              name: dept?.name || dept?.nameCode || row.departmentName || row.departmentCode
            };
          }
        });
      }
    } else {
      this.valueBaseChecked = true;
    }

    if (state && state.viewOnly) {
      this.viewOnly = true;
      this.form.disable({ emitEvent: false });
    }

    this.loadLevelOptions();
    this.loadRoleOptions();
  }

  onReset() {
    this.form.reset();
    while (this.details.length > 0) {
      this.details.removeAt(0);
    }
    // Add rows dynamically after levelOptions are loaded
    this.submitted = false;
  }

  addWorkEngine() {
    this.submitted = true;
    // Date validation: From Date must not be after To Date
    this.validateDates();
    if (this.dateError) return;

    // Transform form model to required payload structure
    const formValue = this.form.value;
    const payload: any = {
      documentTypeId: formValue.documentTypeId,
      fromDate: formValue.fromDate ? new Date(formValue.fromDate).toISOString() : null,
      toDate: formValue.toDate ? new Date(formValue.toDate).toISOString() : null,
      valueBase: this.valueBaseChecked,
      levels: (formValue.details || []).map((row: any) => ({
        levelId: row.levelId,
        level: row.level, // If you have a 'level' property
        departmentId: row.departmentId,
        fromValue: row.from,
        toValue: row.to,
        roles: row.roleIds
      }))
    };
    // If editing, add id
    if (this.mode === 'edit' && formValue.id) {
      payload.id = formValue.id;
    }
    const isEdit = this.mode === 'edit';
    let url = environment.baseUrls.api + (isEdit ? 'WorkEngine/update-WorkEngine/' + (formValue.id || '') : 'WorkEngine/add-WorkEngine/');
    const httpCall = isEdit ? this.http.put<any>(url, payload) : this.http.post<any>(url, payload);
    httpCall.subscribe({
      next: () => {
        this.onBack();
      }
    });
  }
  valueBaseChecked = true;
  onValueBaseChange(event: Event) {
    const input = event?.target as HTMLInputElement | null;
    this.valueBaseChecked = !!input && !!input.checked;
    if (!this.valueBaseChecked && this.details?.length) {
      // Set all from/to to 0 and make non-editable
      for (let i = 0; i < this.details.length; i++) {
        const rowCtrl = this.details.at(i);
        rowCtrl.get('from')?.setValue(0);
        rowCtrl.get('to')?.setValue(0);
      }
    }
  }

  loadLevelOptions() {
    const url = environment.baseUrls.api + 'quick/search-generalCode';
    const payload = { filters: { codeType: 'WorkFlowLevel' }, sortBy: 'codeValue', sortOrder: 'asc' };
    this.http.post<any>(url, payload).subscribe({
      next: (res) => {
        this.levelOptions = res?.data?.data || [];
        // Only auto-add rows if not in edit mode or if there are no prefilled details
        if (this.mode !== 'edit' || this.details.length === 0) {
          while (this.details.length > 0) {
            this.details.removeAt(0);
          }
          // for (let i = 0; i < this.levelOptions.length; i++) {
          //   this.addDetailRow();
          // }
        }
      },
      error: () => {
        this.levelOptions = [];
      }
    });
  }

  loadRoleOptions() {
    const url = environment.baseUrls.api + 'role/search-role';
    const payload = { sortBy: 'roleName', sortOrder: 'asc' };
    this.http.post<any>(url, payload).subscribe({
      next: (res) => {
        this.roleOptions = res?.data?.data || [];
      },
      error: () => {
        this.roleOptions = [];
      }
    });
  }

  getSortedLevels(): any[] {
    return [...this.levelOptions].sort((a, b) => {
      const numA = Number(a.codeValue.replace(/\D/g, ''));
      const numB = Number(b.codeValue.replace(/\D/g, ''));
      return numA - numB;
    });
  }

  addDetailRow() {
    const sortedLevels = this.getSortedLevels();
    const rowIndex = this.details.length;
    if (rowIndex >= sortedLevels.length) {
      return;
    }
    let fromValue: number | null = null;
    const level = sortedLevels[rowIndex];
    if (rowIndex === 0) {
      fromValue = 1;
    } else {
      const prev = this.details.at(rowIndex - 1).value;
      fromValue =
        prev && prev.to != null && !isNaN(prev.to)
          ? Number(prev.to) + 1
          : null;
    }

    this.details.push(
      this.fb.group({
        departmentId: [null, Validators.required],
        levelId: [level.id, Validators.required],
        from: [fromValue, Validators.required],
        to: [null, Validators.required],
        roleIds: [[], Validators.required],
        error: [null],
        levelError: [null]
      })
    );
  }


  onToChange(index: number) {
    // Validate current row: to must be strictly greater than from (not equal or less)
    const rowCtrl = this.details.at(index);
    const row = rowCtrl.value;
    if (row.from != null && row.to != null && Number(row.to) <= Number(row.from)) {
      rowCtrl.patchValue({ to: null, error: 'From value must be smaller than to value .' });
      return;
    } else {
      rowCtrl.patchValue({ error: null });
    }
    // When a 'to' value changes, update the next row's 'from' value
    if (index < this.details.length - 1) {
      const nextRowCtrl = this.details.at(index + 1);
      const currentTo = row.to;
      nextRowCtrl.patchValue({
        from: (currentTo != null && !isNaN(currentTo)) ? (Number(currentTo) + 1) : null
      });
      // Validate next row: next.to must be strictly greater than next.from
      const nextRow = nextRowCtrl.value;
      if (nextRow.from != null && nextRow.to != null && Number(nextRow.to) <= Number(nextRow.from)) {
        nextRowCtrl.patchValue({ error: 'To value must be greater than From value (not equal or less).' });
      } else {
        nextRowCtrl.patchValue({ error: null });
      }
    }
  }

  onFromChange(index: number) {
    // Validate current row: from <= to
    const rowCtrl = this.details.at(index);
    const row = rowCtrl.value;
    if (row.from != null && row.to != null && Number(row.from) > Number(row.to)) {
      rowCtrl.patchValue({ from: null, error: 'From value must be less than or equal to To value.' });
      return;
    } else {
      rowCtrl.patchValue({ error: null });
    }
    // Validate previous row: previous.to < current.from
    if (index > 0) {
      const prevRowCtrl = this.details.at(index - 1);
      const prevRow = prevRowCtrl.value;
      if (prevRow.to != null && row.from != null && Number(row.from) !== Number(prevRow.to) + 1) {
        rowCtrl.patchValue({ from: Number(prevRow.to) + 1, error: 'From value must be previous To + 1.' });
      }
    }
  }

  removeDetailRow(index: number) {
    for (let i = this.details.length - 1; i >= index; i--) {
      this.details.removeAt(i);
    }
  }

  onCancel() {
    this.onBack();
  }

  onBack() {
    this.router.navigate(['/master/config/master-configs']);
  }

  onLevelChange(index: number) {
    // Validate that levels are in strict order (l1, l2, l3) and max 3 rows
    if (!this.levelOptions || !this.details) return;
    // Helper to extract the numeric part from codeValue (e.g., l1 => 1)
    const getLevelNumber = (levelId: any) => {
      const level = this.levelOptions.find((opt: any) => opt.id === levelId);
      if (!level || !level.codeValue) return null;
      const match = /l(\d+)/i.exec(level.codeValue);
      return match ? parseInt(match[1], 10) : null;
    };
    let lastLevelNum = null;
    let errorSet = false;
    for (let i = 0; i < this.details.length; i++) {
      const rowCtrl = this.details.at(i);
      const row = rowCtrl.value;
      const levelNum = getLevelNumber(row.levelId);
      if (levelNum == null) {
        rowCtrl.patchValue({ levelError: null });
        continue;
      }
      if (i === 0 && levelNum !== 1) {
        rowCtrl.patchValue({ levelError: 'First level must be l1.' });
        errorSet = true;
      } else if (lastLevelNum !== null && levelNum !== lastLevelNum + 1) {
        rowCtrl.patchValue({ levelError: `Level must be l${lastLevelNum + 1}.` });
        errorSet = true;
      } else {
        rowCtrl.patchValue({ levelError: null });
      }
      lastLevelNum = levelNum;
    }
    // No restriction on number of levels
    return !errorSet;
  }

  onLevelDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = environment.baseUrls.api + 'quick/search-generalCode';
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'codeValue',
      { filter: { codeType: 'level' }, sortBy: 'codeValue', sortOrder: 'asc' }
    ).subscribe((response: any) => {
      this.levelOptions = response?.data?.data || [];
    });
  }

  onRoleDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = environment.baseUrls.api + 'role/search-role';
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'roleName',
      { sortBy: 'roleName', sortOrder: 'asc' }
    ).subscribe((response: any) => {
      this.roleOptions = response?.data?.data || [];
    });
  }
  isFormValid(): boolean {
    if (this.form.invalid || this.dateError) return false;
    for (let i = 0; i < this.details.length; i++) {
      const row = this.details.at(i).value;
      if (row.error || row.levelError) return false;
    }
    return true;
  }

}
