import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';

import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { FleetMaintenanceService } from '../fleet-maintenance.service';
import { UtilityService } from '@/layout/service/utility.service';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { PROCESS_LEVEL_ENDPOINTS, MASTER_MECHANIC } from '@/apiEndPoint';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { CalendarModule } from 'primeng/calendar';
import { TooltipModule } from 'primeng/tooltip';
import { CardModule } from 'primeng/card';

@Component({
  selector: 'app-mechanic-master-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    LazyDropdownComponent,
    ButtonModule,
    InputTextModule,
    TableModule,
    CalendarModule,
    TooltipModule,
    CardModule
  ],
  templateUrl: './mechanic-master-form.component.html'
})
export class MechanicMasterFormComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private apiClient = inject(ApiClientService);
  private utilityService = inject(UtilityService);
  private fleetMaintenanceService = inject(FleetMaintenanceService);
  private navigationDataService = inject(NavigationDataService);
  private cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private destroy$ = new Subject<void>();

  mechanicForm!: FormGroup;
  isEditMode = false;
  viewOnly = false;
  mechanicId: string | null = null;
  returnUrl = '/masterData/fleet-maintenance/mechanic';

  employeeRoleName = '';
  mechanicTypeCode: string = '';

  // Selected Options to minimize API calls
  selectedMechanicTypeOption: any;
  selectedEmployeeOption: any;
  selectedVendorOption: any;
  selectedVendorTeamOption: any;
  selectedWorkGroupOption: any;

  // Payloads
  mechanicTypePayload = { filters: { codeType: 'MechanicType' }, sortBy: 'codeValue', sortOrder: 'asc', select: { codeValue: true, id: true } };
  workGroupPayload = {
    sortBy: 'description', sortOrder: 'asc',
    select: { id: true, description: true, itemWorkGroup: { select: { id: true, codeValue: true } } }
  };
  skillLevelPayload = { filters: { codeType: 'SkillLevel' }, sortBy: 'codeValue', sortOrder: 'asc', select: { codeValue: true, id: true } };

  constructor() {
    const nav = this.router.getCurrentNavigation();
    const info = nav?.extras?.info || window.history.state?.info;
    if (info?.viewOnly) {
      this.viewOnly = true;
    }
    if (info?.returnUrl) {
      this.returnUrl = info.returnUrl;
    }

    const initialValue = info?.initialValue || null;
    if (initialValue && initialValue.id) {
      this.isEditMode = true;
      this.mechanicId = initialValue.id;
    }

    this.initForm();
  }

  ngOnInit() {
    this.fetchEmployeeRoleName();

    if (this.isEditMode && this.mechanicId) {
      this.loadMechanicDetails(this.mechanicId);
    }
  }

  initForm() {
    this.mechanicForm = this.fb.group({
      mechanicTypeId: [null, Validators.required],
      employeeId: [null],
      vendorId: [null],
      vendorTeamId: [null],
      name: [{ value: '', disabled: true }, Validators.required],
      email: [{ value: '', disabled: true }, Validators.email],
      phone: [{ value: '', disabled: true }, Validators.required],
      workGroupId: [null, Validators.required],
      skillMatrix: this.fb.array([])
    });

    if (this.viewOnly) {
      this.mechanicForm.disable();
    }
  }

  get skillMatrix() {
    return this.mechanicForm.get('skillMatrix') as FormArray;
  }

  addSkillMatrixRow() {
    const row = this.fb.group({
      workSubGroupId: [null, Validators.required],
      skillLevelId: [null, Validators.required],
      fromDate: [null, Validators.required],
      toDate: [null],
      _selectedWorkSubGroupOption: [null],
      _selectedSkillLevelOption: [null]
    });
    this.skillMatrix.push(row);
  }

  removeSkillMatrixRow(index: number) {
    this.skillMatrix.removeAt(index);
  }

  fetchEmployeeRoleName() {
    this.apiClient.post<any>(PROCESS_LEVEL_ENDPOINTS.GET_ALL, {
      page: 1, limit: 1, sortBy: "createdAt", sortOrder: "desc",
      filters: { parameterName: "Mechanic-Role" }
    }).subscribe(res => {
      const data = res?.data?.data || res?.data || res || [];
      this.employeeRoleName = data[0]?.parameterValue || '';
    });
  }

  loadMechanicDetails(id: string) {
    const payload = {
      include: {
        mechanicType: true,
        vendor: { select: { id: true, nameCode: true } },
        vendorTeam: { select: { id: true, nameCode: true, teamMember: true, email: true, mobile: true } },
        workGroup: {
          select: {
            id: true,
            description: true,
            itemWorkGroup: { select: { id: true, codeValue: true } }
          }
        },
        skillMatrix: {
          select: {
            id: true,
            skillLevel: { select: { id: true, codeValue: true } },
            workSubGroup: {
              select: {
                id: true,
                itemWorkSubGroup: { select: { id: true, codeValue: true } }
              }
            },
            fromDate: true,
            toDate: true
          }
        },
        employee: { select: { id: true, nameCode: true } }
      }
    };
    this.apiClient.post<any>(`${MASTER_MECHANIC.GET_DETAIL}/${id}`, payload)
      .pipe(takeUntil(this.destroy$)).subscribe(res => {
        const data = res?.data?.data || res?.data || res;
        if (data) {
          this.patchFormValues(data);
        }
      });
  }

  patchFormValues(data: any) {
    if (data.mechanicType) {
      this.selectedMechanicTypeOption = { id: data.mechanicTypeId, codeValue: data.mechanicType.codeValue };
      this.mechanicTypeCode = data.mechanicType.codeValue?.toLowerCase() || '';
      this.updateValidators();
    }
    if (data.employee) {
      this.selectedEmployeeOption = { id: data.employee.id, nameCode: data.employee.nameCode || data.employee.fullName, email: data.employee.email, phoneNumber: data.employee.phoneNumber };
    }
    if (data.vendor) {
      this.selectedVendorOption = { id: data.vendor.id, nameCode: data.vendor.nameCode };
    }
    if (data.vendorTeam) {
      this.selectedVendorTeamOption = {
        id: data.vendorTeam.id,
        fullName: data.vendorTeam.nameCode || data.vendorTeam.teamMember,
        email: data.vendorTeam.email,
        mobile: data.vendorTeam.mobile
      };
    }
    if (data.workGroup) {
      const label = data.workGroup.itemWorkGroup?.codeValue || data.workGroup.description || '';
      this.selectedWorkGroupOption = {
        id: data.workGroup.id,
        displayLabel: label,
        itemWorkGroup: data.workGroup.itemWorkGroup
      };
    }

    this.mechanicForm.patchValue({
      mechanicTypeId: data.mechanicTypeId,
      employeeId: data.employeeId,
      vendorId: data.vendorId,
      vendorTeamId: data.vendorTeamId,
      name: data.name,
      email: data.email,
      phone: data.phone,
      workGroupId: data.workGroup?.id || data.workGroupId
    });

    if (data.skillMatrix && Array.isArray(data.skillMatrix)) {
      data.skillMatrix.forEach((skill: any) => {
        const row = this.fb.group({
          workSubGroupId: [skill.workSubGroup?.id || skill.workSubGroupId, Validators.required],
          skillLevelId: [skill.skillLevel?.id || skill.skillLevelId, Validators.required],
          fromDate: [skill.fromDate ? new Date(skill.fromDate) : null, Validators.required],
          toDate: [skill.toDate ? new Date(skill.toDate) : null],
          _selectedWorkSubGroupOption: [{ id: skill.workSubGroup?.id, codeValue: skill.workSubGroup?.itemWorkSubGroup?.codeValue }],
          _selectedSkillLevelOption: [{ id: skill.skillLevel?.id, codeValue: skill.skillLevel?.codeValue }]
        });
        if (this.viewOnly) row.disable();
        this.skillMatrix.push(row);
      });
    }
  }

  // Response Transforms for Lazy Dropdowns
  workGroupTransform = (res: any) => {
    const data = res?.data?.data || res?.data || res || [];
    return data.map((item: any) => ({
      ...item,
      displayLabel: item.itemWorkGroup?.codeValue || item.description || ''
    }));
  }

  vendorTeamTransform = (res: any) => {
    const data = Array.isArray(res) ? res : (res?.data?.data || res?.data || []);
    return data.map((item: any) => ({
      ...item,
      fullName: item.nameCode || item.teamMember,
      phoneNumber: item.mobile
    }));
  }

  workSubGroupTransform = (res: any) => {
    const data = res?.data?.data || res?.data || res || [];
    return data.map((item: any) => ({
      ...item,
      codeValue: item.itemWorkSubGroup?.codeValue || ''
    }));
  }

  // Dependent Payloads
  get employeePayload() {
    return {
      sortBy: 'nameCode', sortOrder: 'asc',
      select: { id: true, fullName: true, nameCode: true, email: true, phoneNumber: true },
      filters: {
        user: { some: { userCompany: { some: { userRole: { some: { role: { roleName: this.employeeRoleName } } } } } } }
      }
    };
  }

  get vendorTeamPayload() {
    return {
      sortBy: 'nameCode', sortOrder: 'asc',
      select: { nameCode: true, id: true, email: true, mobile: true },
      filters: {
        vendorId: this.mechanicForm.get('vendorId')?.value,
        user: { some: { userCompany: { some: { userRole: { some: { role: { roleName: this.employeeRoleName } } } } } } }
      }
    };
  }

  getWorkSubGroupPayload() {
    const codeValue = this.selectedWorkGroupOption?.itemWorkGroup?.codeValue;
    return {
      page: 0, limit: 100,
      sortOrder: 'asc',
      sortBy: "itemWorkSubGroup.codeValue",
      select: { id: true, itemWorkSubGroup: { select: { id: true, codeValue: true } } },
      filters: codeValue ? {
        itemWorkGroupMaster: {
          itemWorkGroup: {
            codeValue: codeValue
          }
        }
      } : {}
    };
  }

  // Event Handlers
  onMechanicTypeChange(option: any) {
    this.mechanicTypeCode = option?.codeValue?.toLowerCase() || '';
    this.mechanicForm.patchValue({
      employeeId: null, vendorId: null, vendorTeamId: null,
      name: '', email: '', phone: ''
    });
    this.updateValidators();
  }

  updateValidators() {
    const isOwn = ['own'].includes(this.mechanicTypeCode);
    const isMarket = ['market'].includes(this.mechanicTypeCode);

    const employeeCtrl = this.mechanicForm.get('employeeId');
    const vendorCtrl = this.mechanicForm.get('vendorId');
    const vendorTeamCtrl = this.mechanicForm.get('vendorTeamId');

    if (isOwn) {
      employeeCtrl?.setValidators([Validators.required]);
      vendorCtrl?.clearValidators();
      vendorTeamCtrl?.clearValidators();
    } else if (isMarket) {
      employeeCtrl?.clearValidators();
      vendorCtrl?.setValidators([Validators.required]);
      vendorTeamCtrl?.setValidators([Validators.required]);
    } else {
      employeeCtrl?.clearValidators();
      vendorCtrl?.clearValidators();
      vendorTeamCtrl?.clearValidators();
    }

    employeeCtrl?.updateValueAndValidity();
    vendorCtrl?.updateValueAndValidity();
    vendorTeamCtrl?.updateValueAndValidity();
  }

  onEmployeeSelect(option: any) {
    if (option) {
      this.mechanicForm.patchValue({
        name: option.fullName || option.nameCode,
        email: option.email,
        phone: option.phoneNumber
      });
    }
  }

  onVendorChange() {
    this.mechanicForm.patchValue({ vendorTeamId: null, name: '', email: '', phone: '' });
  }

  onVendorTeamSelect(option: any) {
    if (option) {
      this.mechanicForm.patchValue({
        name: option.fullName || option.nameCode || option.teamMember,
        email: option.email,
        phone: option.phoneNumber || option.mobile
      });
    }
  }

  onWorkGroupSelect(option: any) {
    this.selectedWorkGroupOption = option;
    this.skillMatrix.clear();
  }

  save() {
    if (this.mechanicForm.invalid) {
      this.mechanicForm.markAllAsTouched();
      this.utilityService.showError(this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.'));
      return;
    }

    const formValue = this.mechanicForm.getRawValue();

    const payload: any = {
      ...formValue,
      skillMatrix: formValue.skillMatrix.map((skill: any) => ({
        workSubGroupId: skill.workSubGroupId,
        skillLevelId: skill.skillLevelId,
        fromDate: skill.fromDate,
        toDate: skill.toDate
      }))
    };

    if (this.mechanicTypeCode === 'market') {
      delete payload.employeeId;
    } else if (this.mechanicTypeCode === 'own') {
      delete payload.vendorId;
      delete payload.vendorTeamId;
    }

    if (this.isEditMode && this.mechanicId) {
      this.fleetMaintenanceService.updateMechanic(this.mechanicId, payload).subscribe({
        next: () => {
          this.cancel();
        }
      });
    } else {
      this.fleetMaintenanceService.addMechanic(payload).subscribe({
        next: () => {
          this.cancel();
        }
      });
    }
  }

  cancel() {
    this.router.navigateByUrl(this.returnUrl);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
