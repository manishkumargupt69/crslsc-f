import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import type { ColDef } from 'ag-grid-community';
import { Subject, takeUntil } from 'rxjs';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { FormConfigService } from './form-config.service';
import { DynamicFormConfig, FormConfigSearchResponse } from './form-config.model';
import { FormConfigRenderComponent } from './form-config-render.component';

import { ReactiveFormsModule, FormsModule, FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { DatePickerModule } from 'primeng/datepicker';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { CUSTOMER_ENDPOINTS, EMPLOYEE_ENDPOINTS, VENDOR_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-form-config',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    FormConfigRenderComponent,
    ReactiveFormsModule,
    FormsModule,
    DropdownModule,
    InputTextModule,
    DatePickerModule,
    LazyDropdownComponent,
    ButtonModule,
    TooltipModule
  ],
  templateUrl: './form-config.component.html',
  styleUrl: './form-config.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class FormConfigComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly formConfigService = inject(FormConfigService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  private readonly fb = inject(FormBuilder);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly destroy$ = new Subject<void>();

  rowData: DynamicFormConfig[] = [];
  totalItems = 0;
  lastPayload = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '', filters: undefined as object | undefined };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showFormPreview = false;
  showLaunch = false;
  showPreviewDialog = false;
  previewConfig: DynamicFormConfig | null = null;
  moduleName = '';
  componentName = '';
  lastSelectedRows: DynamicFormConfig[] = [];

  // Launch Dialog Properties
  showLaunchDialog = false;
  launchFormGroup!: FormGroup;
  selectedConfigId: string | null = null;
  selectedConfig: DynamicFormConfig | null = null;
  button3Enable = false;
  private rowDestroy$s: Subject<void>[] = [];

  get launchTypes() {
    return [
      { label: this.t('label.employee', 'Employee'), value: 'Employee' },
      { label: this.t('label.customer', 'Customer'), value: 'Customer' },
      { label: this.t('label.vendor', 'Vendor'), value: 'Vendor' }
    ];
  }

  get sendViaOptions() {
    return [
      { label: this.t('label.email', 'Email'), value: 'Email' },
      { label: this.t('label.whatsApp', 'WhatsApp'), value: 'Whatsapp' },
      { label: this.t('label.sms', 'SMS'), value: 'Sms' }
    ];
  }

  employeeEndpoint = EMPLOYEE_ENDPOINTS.GET_ALL;
  customerEndpoint = CUSTOMER_ENDPOINTS.GET_ALL;
  vendorEndpoint = VENDOR_ENDPOINTS.GET_ALL;

  columnDefs: ColDef[] = [];

  defaultColDef: ColDef = {
    resizable: true,
    editable: false,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  exportFn = (payload: object) => this.formConfigService.search(this.buildPayload(payload));

  ngOnInit(): void {
    this.initializeLaunchForm();
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || 'Master';
        this.componentName = sessionStorage.getItem('currentComponent') || 'Inspection';
      }
      this.setToolbarPermissions();
      this.updateButtonStates();
    });

    this.getData();
  }

  buildPayload(extra: object = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { title: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      include: {
        module: { select: { componentName: true, id: true } },
        subModule: { select: { componentName: true, id: true } },
        component: { select: { componentName: true, id: true } },
        status: { select: { codeValue: true, id: true } }
      },
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra
    };
  }

  onTablePayload(payload: Partial<typeof this.lastPayload>): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData();
  }

  onSelectionChange(row: DynamicFormConfig | DynamicFormConfig[] | null): void {
    this.lastSelectedRows = Array.isArray(row) ? row : row ? [row] : [];
    this.updateButtonStates();
  }

  addData(): void {
    this.router.navigate(['/master/config/inspection/form'], {
      info: { initialValue: {}, returnUrl: this.router.url }
    });
  }

  editData(row: DynamicFormConfig | DynamicFormConfig[] | null): void {
    const selected = this.getSingleRow(row);
    if (!selected) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.')
      );
      return;
    }

    if (selected?.status?.codeValue !== 'Draft') {
      this.utilityService.showWarn('You cannot edit Released forms');
      return;
    }

    this.router.navigate(['/master/config/inspection/form'], {
      info: { initialValue: selected, returnUrl: this.router.url }
    });
  }

  viewData(row: DynamicFormConfig | DynamicFormConfig[] | null): void {
    const selected = this.getSingleRow(row);
    if (!selected) {
      this.getData();
      return;
    }

    this.router.navigate(['/master/config/inspection/form'], {
      info: { initialValue: selected, viewOnly: true, returnUrl: this.router.url }
    });
  }

  confirmDelete(items: string[] | string | DynamicFormConfig[] | DynamicFormConfig): void {
    const idArray = Array.isArray(items)
      ? items.map((item) => typeof item === 'string' ? item : item?.id).filter((id): id is string => !!id)
      : typeof items === 'string'
        ? [items]
        : items?.id
          ? [items.id]
          : [];

    if (!idArray.length) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
      );
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        'Are you sure you want to delete {count} record(s)?',
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.formConfigService.delete(idArray).pipe(takeUntil(this.destroy$)).subscribe({
          next: () => {
            this.getData();
          }
        });
      }
    });
  }

  openRenderLink(row?: DynamicFormConfig): void {
    const id = row?.id || row?.formId;
    if (!id) {
      return;
    }
    this.router.navigate(['/master/config/form-config/render', id]);
  }

  openFormPreview(row?: DynamicFormConfig | DynamicFormConfig[] | null | void): void {
    const selected = this.getSingleRow((row as DynamicFormConfig | DynamicFormConfig[] | null) ?? this.lastSelectedRows);
    const id = selected?.id || selected?.formId;
    if (!id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToView', 'Please select a row to view.')
      );
      return;
    }
    this.previewConfig = selected;
    this.showPreviewDialog = true;
  }

  closeFormPreview(): void {
    this.showPreviewDialog = false;
    this.previewConfig = null;
  }

  private setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read') || !permissions.length;
    this.showAdd = permissions.includes('write') || !permissions.length;
    this.showEdit = permissions.includes('write') || !permissions.length;
    this.showDelete = permissions.includes('delete') || !permissions.length;
    this.showFormPreview = permissions.includes('read') || !permissions.length;
    this.showLaunch = permissions.includes('read') || !permissions.length;
  }


  updateButtonStates(): void {
    const selected = this.lastSelectedRows[0];
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    const hasWrite = permissions.includes('write') || !permissions.length;
    const hasDelete = permissions.includes('delete') || !permissions.length;
    const hasRead = permissions.includes('read') || !permissions.length;

    if (!selected) {
      this.showEdit = hasWrite;
      this.showDelete = hasDelete;
      this.button3Enable = false;
      return;
    }

    if (selected.status?.codeValue === 'Released') {
      this.showEdit = false;
      this.showDelete = false;
      this.button3Enable = hasRead;
    } else {
      this.showEdit = hasWrite;
      this.showDelete = hasDelete;
      this.button3Enable = false;
    }
  }

  initializeLaunchForm(): void {
    this.rowDestroy$s.forEach(s => {
      s.next();
      s.complete();
    });
    this.rowDestroy$s = [];

    this.launchFormGroup = this.fb.group({
      launchRows: this.fb.array([])
    });
  }

  get launchRows(): FormArray {
    return this.launchFormGroup?.get('launchRows') as FormArray;
  }

  private isSyncing = false;

  private syncField(fieldName: string, value: any, sourceIndex: number): void {
    if (this.isSyncing) return;
    this.isSyncing = true;

    this.launchRows.controls.forEach((ctrl, i) => {
      if (ctrl.get(fieldName)?.value !== value) {
        ctrl.get(fieldName)?.setValue(value, { emitEvent: false });
      }

      // If launchType changed, clear entity details for all other rows
      if (fieldName === 'launchType' && i !== sourceIndex) {
        ctrl.patchValue({
          entityId: null,
          name: '',
          email: '',
          contactNo: ''
        }, { emitEvent: false });
      }
    });

    this.isSyncing = false;
  }

  addLaunchRow(): void {
    let defaultType = null;
    let defaultSendVia = null;
    let defaultLastResponseDate = null;

    const length = this.launchRows.length;
    if (length > 0) {
      const lastRow = this.launchRows.at(length - 1);
      defaultType = lastRow.get('launchType')?.value;
      defaultSendVia = lastRow.get('sendVia')?.value;
      defaultLastResponseDate = lastRow.get('lastResponseDate')?.value;
    }

    const row = this.fb.group({
      launchType: [defaultType, Validators.required],
      entityId: [null],
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      contactNo: ['', Validators.required],
      sendVia: [defaultSendVia, Validators.required],
      lastResponseDate: [defaultLastResponseDate, Validators.required]
    });

    const rowDestroy$ = new Subject<void>();
    this.rowDestroy$s.push(rowDestroy$);

    row.get('launchType')?.valueChanges.pipe(takeUntil(rowDestroy$)).subscribe(val => {
      this.syncField('launchType', val, this.launchRows.controls.indexOf(row));
    });

    row.get('sendVia')?.valueChanges.pipe(takeUntil(rowDestroy$)).subscribe(val => {
      this.syncField('sendVia', val, this.launchRows.controls.indexOf(row));
    });

    row.get('lastResponseDate')?.valueChanges.pipe(takeUntil(rowDestroy$)).subscribe(val => {
      this.syncField('lastResponseDate', val, this.launchRows.controls.indexOf(row));
    });

    this.launchRows.push(row);
  }

  removeLaunchRow(index: number): void {
    this.launchRows.removeAt(index);
    if (this.rowDestroy$s[index]) {
      this.rowDestroy$s[index].next();
      this.rowDestroy$s[index].complete();
      this.rowDestroy$s.splice(index, 1);
    }
  }

  onTypeChange(index: number): void {
    const row = this.launchRows.at(index);
    if (!row) return;
    row.patchValue({
      entityId: null,
      name: '',
      email: '',
      contactNo: ''
    });
  }

  onEntitySelect(option: any, index: number): void {
    const row = this.launchRows.at(index);
    if (!row) return;

    if (!option) {
      row.patchValue({
        entityId: null,
        name: '',
        email: '',
        contactNo: ''
      });
      return;
    }

    const name = option.fullName || option.nameCode || option.name || '';
    const email = option.email || option.emailId || '';
    const contactNo = option.phoneNumber || option.contactNo || option.phone || option.mobile || '';

    row.patchValue({
      entityId: option.id,
      name: name,
      email: email,
      contactNo: contactNo
    });
  }

  getEndpoint(row: any): string {
    const type = row.get('launchType')?.value;
    if (type === 'Employee') {
      return this.employeeEndpoint;
    } else if (type === 'Customer') {
      return this.customerEndpoint;
    } else if (type === 'Vendor') {
      return this.vendorEndpoint;
    }
    return '';
  }

  getPayload(row: any): any {
    const type = row.get('launchType')?.value;
    if (type === 'Employee') {
      return {
        sortBy: 'nameCode',
        sortOrder: 'asc',
        select: { id: true, fullName: true, nameCode: true, email: true, phoneNumber: true }
      };
    } else if (type === 'Customer') {
      return {
        sortBy: 'nameCode',
        sortOrder: 'asc',
        select: { id: true, name: true, nameCode: true, email: true, mobile: true, phoneNumber: true }
      };
    } else if (type === 'Vendor') {
      return {
        sortBy: 'nameCode',
        sortOrder: 'asc',
        select: { id: true, name: true, nameCode: true, email: true, mobile: true, phoneNumber: true }
      };
    }
    return {};
  }

  getOptionLabel(row: any): string {
    const type = row.get('launchType')?.value;
    if (type === 'Employee') {
      return 'fullName';
    }
    return 'nameCode';
  }

  launchForm(row?: DynamicFormConfig | DynamicFormConfig[] | null | void): void {
    const selected = this.getSingleRow((row as DynamicFormConfig | DynamicFormConfig[] | null) ?? this.lastSelectedRows);
    const id = selected?.id || selected?.formId;
    if (!id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToView', 'Please select a row to view.')
      );
      return;
    }

    if (selected?.status?.codeValue !== 'Released') {
      this.utilityService.showWarn(this.t('errorMessages.canOnlyLaunchReleasedForms', 'You can only launch Released forms.'));
      return;
    }

    this.selectedConfigId = id;
    this.selectedConfig = selected;
    this.initializeLaunchForm();
    this.addLaunchRow();
    this.showLaunchDialog = true;
  }

  submitLaunch(): void {
    if (this.launchFormGroup.invalid) {
      this.launchFormGroup.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.fillAllRequiredFieldsCorrectly', 'Please fill all required fields correctly.'));
      return;
    }

    const rowsValue = this.launchRows.value;
    if (!rowsValue.length) {
      this.utilityService.showWarn(this.t('errorMessages.addAtLeastOnePersonToLaunch', 'Please add at least one person to launch the form.'));
      return;
    }

    if (!this.selectedConfigId) {
      this.utilityService.showWarn(this.t('errorMessages.noFormConfigurationSelected', 'No form configuration selected.'));
      return;
    }

    const payload = rowsValue.map((row: any) => {
      const item: any = {
        launchType: row.launchType,
        employeeId: row.launchType === 'Employee' ? row.entityId : null,
        customerId: row.launchType === 'Customer' ? row.entityId : null,
        vendorId: row.launchType === 'Vendor' ? row.entityId : null,
        name: row.name,
        email: row.email,
        contactNo: row.contactNo,
        sendVia: row.sendVia,
        lastResponseDate: row.lastResponseDate ? new Date(row.lastResponseDate).toISOString() : null
      };

      Object.keys(item).forEach(key => {
        if (!item[key]) {
          delete item[key];
        }
      });

      return item;
    });

    this.formConfigService.launch(this.selectedConfigId, payload).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.utilityService.showSuccess(
          this.t('messages.launchedSuccessfully', 'Launched successfully')
        );
        this.showLaunchDialog = false;
        this.selectedConfigId = null;
        this.getData();
      },
      error: (error) => {
        this.utilityService.showError(error?.error?.message || error?.message);
      }
    });
  }

  private getData(): void {
    this.formConfigService.search(this.buildPayload()).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: FormConfigSearchResponse) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
        this.lastSelectedRows = [];
        this.updateButtonStates();
      },
      error: (error) => {
        this.utilityService.showError(error?.error?.message || error?.message);
      }
    });
  }

  private getSingleRow(row: DynamicFormConfig | DynamicFormConfig[] | null): DynamicFormConfig | null {
    return Array.isArray(row) ? row[0] ?? null : row ?? null;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.rowDestroy$s.forEach(s => {
      s.next();
      s.complete();
    });
    this.rowDestroy$s = [];
  }
}



