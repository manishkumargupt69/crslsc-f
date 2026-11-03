import {
  Component, Input, Output, EventEmitter, OnInit, OnChanges, DoCheck, AfterViewInit,
  inject, ChangeDetectionStrategy, ChangeDetectorRef, ViewChild, TemplateRef, SimpleChanges
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { OrderManagementService } from '@/pages/order-management/order-management.service';
import { QUICK_CODE_ENDPOINTS, ROLE_ENDPOINTS, USER_ENDPOINTS } from '@/apiEndPoint';
import { InvestigationPayload, ResponsiblePersonPayload } from '../../../deps.model';

type UserDropdownPayload = {
  filters: {
    isActive: boolean;
    'userCompany.userRole.roleId'?: { in: string[] };
  };
  sortBy: string;
  sortOrder: string;
};

@Component({
  selector: 'app-deps-investigation',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    InputTextModule,
    ButtonModule,
    InputNumberModule,
    TextareaModule,
    TooltipModule,
    DialogModule,
    LazyDropdownComponent,
    SortableFilterTableComponent
  ],
  templateUrl: './deps-investigation.component.html',
  styleUrl: './deps-investigation.component.scss'
})
export class DepsInvestigationComponent implements OnInit, OnChanges, DoCheck, AfterViewInit {
  private readonly fb = inject(FormBuilder);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly utilityService = inject(UtilityService);
  private readonly orderService = inject(OrderManagementService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input({ required: true }) form!: FormGroup;
  @Input() incidentIndex: number = 0;
  @Input() depsCaseNumber: string = '';
  @Input() isReadOnly: boolean = false;

  @Output() investigationSaved = new EventEmitter<any>();

  // Endpoints & Payloads
  readonly userEndpoint = USER_ENDPOINTS.GET_ALL;
  userPayload: UserDropdownPayload = this.createUserPayload(null);
  readonly roleEndpoint = ROLE_ENDPOINTS.GET_ALL;
  readonly rolePayload = { sortBy: 'roleName', sortOrder: 'asc' };
  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly investigationFindingPayload = { filters: { codeType: 'DepsInvestigationFinding' }, sortBy: 'codeValue', sortOrder: 'asc' };
  readonly settlementModePayload = { filters: { codeType: 'DepsSettlementMode' }, sortBy: 'codeValue', sortOrder: 'asc' };
  readonly incidentStatusPayload = { filters: { codeType: 'DepsIncidentStatus' }, sortBy: 'codeValue', sortOrder: 'asc' };

  // Responsible Person Dialog State
  showResponsiblePersonDialog: boolean = false;
  responsiblePersonForm!: FormGroup;
  editingResponsiblePersonIndex: number = -1;

  responsiblePersonColumns: SortableFilterColumn[] = [];
  responsiblePersonsTableData: any[] = [];
  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};

  @ViewChild('roleTpl') roleTpl!: TemplateRef<any>;
  @ViewChild('recPercentageTpl') recPercentageTpl!: TemplateRef<any>;
  @ViewChild('recAmountTpl') recAmountTpl!: TemplateRef<any>;
  @ViewChild('remarksTpl') remarksTpl!: TemplateRef<any>;

  ngOnInit(): void {
    this.initResponsiblePersonForm();
    this.initColumns();
    this.updateResponsiblePersonsTableData();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['form'] || changes['incidentIndex']) {
      this.updateResponsiblePersonsTableData();
    }
  }

  ngDoCheck(): void {
    const currentControls = this.responsiblePersons?.controls || [];
    if (currentControls.length !== this.responsiblePersonsTableData.length) {
      this.updateResponsiblePersonsTableData();
    }
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      roleName: this.roleTpl,
      recoveryPercentage: this.recPercentageTpl,
      recoveryAmount: this.recAmountTpl,
      remarks: this.remarksTpl
    };
    this.cdr.markForCheck();
  }

  initColumns(): void {
    this.responsiblePersonColumns = [
      {
        key: 'roleName',
        header: this.t('label.role', 'Role'),
        sortable: true,
        filterable: true,
        minWidth: '130px',
        getValue: (row: any) => row.roleName || '—'
      },
      {
        key: 'userName',
        header: this.t('label.name', 'Name'),
        sortable: true,
        filterable: true,
        minWidth: '150px',
        getValue: (row: any) => row.userName || '—'
      },
      {
        key: 'recoveryPercentage',
        header: this.t('label.recPercentage', 'Rec %age'),
        sortable: true,
        filterable: true,
        align: 'right',
        minWidth: '110px',
        getValue: (row: any) => `${row.recoveryPercentage ?? 0}%`
      },
      {
        key: 'recoveryAmount',
        header: this.t('label.recAmount', 'Rec Amount (₹)'),
        sortable: true,
        filterable: true,
        align: 'right',
        minWidth: '130px',
        getValue: (row: any) => `₹ ${Number(row.recoveryAmount || 0).toLocaleString()}`
      },
      {
        key: 'remarks',
        header: this.t('label.remarks', 'Remarks'),
        sortable: true,
        filterable: true,
        minWidth: '160px',
        getValue: (row: any) => row.remarks || '—'
      }
    ];
  }

  updateResponsiblePersonsTableData(): void {
    this.responsiblePersonsTableData = (this.responsiblePersons?.controls || []).map(ctrl => ctrl.getRawValue());
    this.cdr.markForCheck();
  }

  get responsiblePersons(): FormArray {
    return this.form.get('responsiblePersons') as FormArray;
  }

  initResponsiblePersonForm(data: any = {}): void {
    this.userPayload = this.createUserPayload(data.roleId || null);
    this.responsiblePersonForm = this.fb.group({
      id: [data.id || null],
      depsIncidentId: [data.depsIncidentId || this.form.get('id')?.value || null],
      roleId: [{ value: data.roleId || null, disabled: this.isReadOnly }, Validators.required],
      roleName: [{ value: data.roleName || '', disabled: this.isReadOnly }],
      roleOption: [data.roleOption || (data.roleId ? { id: data.roleId, roleName: data.roleName } : null)],
      userId: [{ value: data.userId || null, disabled: this.isReadOnly }, Validators.required],
      userName: [{ value: data.userName || '', disabled: this.isReadOnly }],
      userOption: [data.userOption || (data.userId ? { id: data.userId, nameCode: data.userName } : null)],
      recoveryPercentage: [{ value: data.recoveryPercentage ?? 0, disabled: this.isReadOnly }, [Validators.required, Validators.min(0), Validators.max(100)]],
      recoveryAmount: [{ value: data.recoveryAmount ?? 0, disabled: this.isReadOnly }, [Validators.required, Validators.min(0)]],
      remarks: [{ value: data.remarks || '', disabled: this.isReadOnly }]
    });
  }

  openAddResponsiblePersonDialog(): void {
    if (this.isReadOnly) return;
    this.editingResponsiblePersonIndex = -1;
    this.initResponsiblePersonForm({
      depsIncidentId: this.form.get('id')?.value || null
    });
    this.showResponsiblePersonDialog = true;
    this.cdr.markForCheck();
  }

  openEditResponsiblePersonDialog(index: number): void {
    if (this.isReadOnly) return;
    const array = this.responsiblePersons;
    if (!array || index < 0 || index >= array.length) return;
    const ctrl = array.at(index) as FormGroup;
    this.editingResponsiblePersonIndex = index;
    this.initResponsiblePersonForm(ctrl.getRawValue());
    this.showResponsiblePersonDialog = true;
    this.cdr.markForCheck();
  }

  onRoleSelect(role: any): void {
    const roleId = role?.id || null;
    const roleChanged = this.responsiblePersonForm.get('roleId')?.value !== roleId;

    if (role) {
      this.responsiblePersonForm.patchValue({
        roleId,
        roleName: role.roleName || role.name || '',
        roleOption: role
      });
    } else {
      this.responsiblePersonForm.patchValue({
        roleId: null,
        roleName: '',
        roleOption: null
      });
    }

    if (roleChanged) {
      this.responsiblePersonForm.patchValue({
        userId: null,
        userName: '',
        userOption: null
      });
    }

    this.userPayload = this.createUserPayload(roleId);
    this.cdr.markForCheck();
  }

  private createUserPayload(roleId: string | null): UserDropdownPayload {
    return {
      filters: {
        isActive: true,
        ...(roleId ? { 'userCompany.userRole.roleId': { in: [roleId] } } : {})
      },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
  }

  onUserSelect(user: any): void {
    if (user) {
      this.responsiblePersonForm.patchValue({
        userId: user.id,
        userName: user.nameCode || user.name || user.userName || '',
        userOption: user
      });
    } else {
      this.responsiblePersonForm.patchValue({
        userId: null,
        userName: '',
        userOption: null
      });
    }
    this.cdr.markForCheck();
  }

  onResponsiblePersonPercentageChange(pct: number | null): void {
    if (pct != null) {
      const settledAmount = Number(
        this.form.get('recoverySettledAmount')?.value ||
        this.form.get('assessedClaimAmount')?.value ||
        this.form.get('incidentClaimAmount')?.value ||
        0
      );
      if (settledAmount > 0) {
        const calculatedAmount = Math.round(((settledAmount * Number(pct)) / 100) * 100) / 100;
        this.responsiblePersonForm.get('recoveryAmount')?.setValue(calculatedAmount);
      }
    }
  }

  onResponsiblePersonAmountChange(amount: number | null): void {
    if (amount != null) {
      const settledAmount = Number(
        this.form.get('recoverySettledAmount')?.value ||
        this.form.get('assessedClaimAmount')?.value ||
        this.form.get('incidentClaimAmount')?.value ||
        0
      );
      if (settledAmount > 0) {
        const calculatedPct = Math.round(((Number(amount) / settledAmount) * 100) * 100) / 100;
        if (calculatedPct <= 100) {
          this.responsiblePersonForm.get('recoveryPercentage')?.setValue(calculatedPct);
        }
      }
    }
  }

  saveResponsiblePerson(): void {
    if (this.responsiblePersonForm.invalid) {
      this.responsiblePersonForm.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields'));
      return;
    }

    const val = this.responsiblePersonForm.getRawValue();
    const array = this.responsiblePersons;
    if (!array) return;

    if (this.editingResponsiblePersonIndex >= 0 && this.editingResponsiblePersonIndex < array.length) {
      const targetGroup = array.at(this.editingResponsiblePersonIndex) as FormGroup;
      targetGroup.patchValue(val);
    } else {
      array.push(this.createResponsiblePersonGroup(val));
    }

    this.updateResponsiblePersonsTableData();
    this.showResponsiblePersonDialog = false;
    this.editingResponsiblePersonIndex = -1;
    this.cdr.markForCheck();
  }

  createResponsiblePersonGroup(data: any = {}): FormGroup {
    return this.fb.group({
      id: [data.id || null],
      depsIncidentId: [data.depsIncidentId || this.form.get('id')?.value || null],
      roleId: [{ value: data.roleId || null, disabled: this.isReadOnly }, Validators.required],
      roleName: [{ value: data.roleName || '', disabled: this.isReadOnly }],
      roleOption: [data.roleOption || (data.roleId ? { id: data.roleId, roleName: data.roleName } : null)],
      userId: [{ value: data.userId || null, disabled: this.isReadOnly }, Validators.required],
      userName: [{ value: data.userName || '', disabled: this.isReadOnly }],
      userOption: [data.userOption || (data.userId ? { id: data.userId, nameCode: data.userName } : null)],
      recoveryPercentage: [{ value: data.recoveryPercentage ?? 0, disabled: this.isReadOnly }, [Validators.required, Validators.min(0), Validators.max(100)]],
      recoveryAmount: [{ value: data.recoveryAmount ?? 0, disabled: this.isReadOnly }, [Validators.required, Validators.min(0)]],
      remarks: [{ value: data.remarks || '', disabled: this.isReadOnly }]
    });
  }

  removeResponsiblePerson(index: number): void {
    if (this.isReadOnly) return;
    const array = this.responsiblePersons;
    if (array && index >= 0 && index < array.length) {
      array.removeAt(index);
      this.updateResponsiblePersonsTableData();
      this.cdr.markForCheck();
    }
  }

  onInvestigatorSelect(user: any): void {
    if (user) {
      this.form.patchValue({
        investigatorId: user.id,
        investigatorName: user.nameCode || user.name || user.userName || '',
        investigatorOption: user
      });
    } else {
      this.form.patchValue({
        investigatorId: null,
        investigatorName: '',
        investigatorOption: null
      });
    }
    this.cdr.markForCheck();
  }

  onFindingSelect(finding: any): void {
    if (finding) {
      this.form.patchValue({
        investigationFindingId: finding.id,
        investigationFindingOption: finding
      });
    } else {
      this.form.patchValue({
        investigationFindingId: null,
        investigationFindingOption: null
      });
    }
    this.cdr.markForCheck();
  }

  onSettlementModeSelect(mode: any): void {
    if (mode) {
      this.form.patchValue({
        recoverySettlementModeId: mode.id,
        recoverySettlementModeOption: mode
      });
    } else {
      this.form.patchValue({
        recoverySettlementModeId: null,
        recoverySettlementModeOption: null
      });
    }
    this.cdr.markForCheck();
  }

  onIncidentStatusSelect(status: any): void {
    if (status) {
      this.form.patchValue({
        depsIncidentStatusId: status.id,
        depsIncidentStatusOption: status,
        status: status.codeValue || status.name || 'Open'
      });
    } else {
      this.form.patchValue({
        depsIncidentStatusId: null,
        depsIncidentStatusOption: null
      });
    }
    this.cdr.markForCheck();
  }

  onSaveInvestigation(): void {
    const incidentId = this.form.get('id')?.value;
    if (!incidentId) {
      this.utilityService.showWarn(
        this.t('errorMessages.saveIncidentFirst', 'Please save the DEPS case first before saving the investigation')
      );
      return;
    }

    const raw = this.form.getRawValue();
    const responsiblePersonsPayload: ResponsiblePersonPayload[] = (raw.responsiblePersons || []).map((rp: any) => ({
      ...(rp.id ? { id: rp.id } : {}),
      depsIncidentId: incidentId,
      roleId: rp.roleId || null,
      roleName: rp.roleName || null,
      userId: rp.userId || null,
      userName: rp.userName || null,
      recoveryPercentage: Number(rp.recoveryPercentage) || 0,
      recoveryAmount: Number(rp.recoveryAmount) || 0,
      remarks: rp.remarks || null
    }));

    const payload: InvestigationPayload = {
      depsIncidentId: incidentId,
      investigatorId: raw.investigatorId || null,
      investigatorName: raw.investigatorName || null,
      investigationFindingId: raw.investigationFindingId || null,
      investigationFindingRemarks: raw.investigationFindingRemarks || null,
      assessedClaimAmount: raw.assessedClaimAmount != null ? Number(raw.assessedClaimAmount) : null,
      recoverySettledAmount: raw.recoverySettledAmount != null ? Number(raw.recoverySettledAmount) : null,
      recoverySettlementModeId: raw.recoverySettlementModeId || null,
      depsIncidentStatusId: raw.depsIncidentStatusId || null,
      supervisorRemarks: raw.supervisorRemarks || null,
      responsiblePersons: responsiblePersonsPayload
    };

    this.orderService.saveInvestigation(incidentId, payload).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || this.t('info.investigationSavedSuccess', 'Investigation saved successfully'));
        this.investigationSaved.emit(res);
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.operationFailed', 'Failed to save investigation'));
      }
    });
  }
}
