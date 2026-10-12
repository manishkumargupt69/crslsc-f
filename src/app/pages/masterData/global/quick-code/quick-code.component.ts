import { TranslationService } from '@/core/i18n/translation.service';
import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from 'src/environment/environment';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import { GlobalService } from '../global.service';

@Component({
  selector: 'app-quick-code',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    DialogModule,
    InputTextModule,
    ButtonModule,
    ReactiveFormsModule,
    MultiSelectModule,
    ConfirmDialogModule,
    CommonModule],
  templateUrl: './quick-code.component.html',
  styleUrl: './quick-code.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class QuickCodeComponent implements OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private globalService = inject(GlobalService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonFunctionService = inject(CommonFunctionService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  updateRole = false;
  moduleName = '';
  componentName = '';
  showAddCodeType = false;
  lastSelectedRows: any[] = [];
  columnDefs = [];
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  showAliasDialog = false;
  roleOptions: any[] = [];
  aliasForm: FormGroup;
  selectedTicket: any = null;
  endpoints = {
    role: 'role/search-role'
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra
    };
  }

  exportFn = (payload: any) => {
    const selectedIds = this.lastSelectedRows.map((r: any) => r?.id).filter(Boolean);

    const extraFilters = selectedIds.length > 0
      ? { filters: { id: { in: selectedIds } } }
      : {};

    const finalPayload = this.buildPayload({ ...payload, ...extraFilters });
    return this.globalService.getQuickCode(finalPayload);
  };

  constructor() {
    this.aliasForm = this.fb.group({
      roleIds: [null, Validators.required],
      aliasName: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        // Store in session storage for persistence
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        // If no query params, try to get from session storage
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });
    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.showAddCodeType = permissions.includes('write');
    this.updateRole = permissions.includes('write');
  }

  getData(payload: any) {
    this.globalService.getQuickCode(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    this.router.navigate(['/masterData/global/quick-code/quick-code-form'], {
      info: {
        master: 'quickCode',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  async addCodeType() {
    this.router.navigate(['/masterData/global/quick-code/quick-code-form'], {
      info: {
        master: 'codeType',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const userClientId = this.commonFunctionService.getCurrentUserClientId();
    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.')
      );
      return;
    }
    this.router.navigate(['/masterData/global/quick-code/quick-code-form'], {
      info: {
        master: 'quickCode',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.globalService.getQuickCode(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      }); return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/global/quick-code/quick-code-form'], {
      info: {
        master: 'quickCode',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  confirmDelete(ids: string[] | string | string) {
    const idArray = Array.isArray(ids) ? ids : [ids];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }
    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        `Are you sure you want to delete ${idArray.length} record(s)?`,
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.globalService.deleteQuickCode(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadRoleOptions(): void {
    this.globalService.getRole({}).subscribe((res: any) => {
      this.roleOptions = (res?.data?.data || []).map((role: any) => ({
        label: role.nameCode,
        value: role.id
      }));
    });
  }

  openAliasDialog(row: any): void {
    if (!row) {
      this.globalService.getQuickCode(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }

    const selected = Array.isArray(row) ? row[0] : row;

    this.selectedTicket = selected;
    this.loadRoleOptions();
    // Pre-fill the alias from selected row
    const clientWise = this.selectedTicket.clientWiseGeneralCode?.[0];
    const aliasName = clientWise?.aliasName || '';
    const roleIds = clientWise?.clientWiseRole?.map((r: any) => r.roleId) || [];

    this.aliasForm.patchValue({
      roleIds,
      aliasName
    });

    this.showAliasDialog = true;
  }

  // Update the submitAliasUpdate function
  submitAliasUpdate(): void {
    if (this.aliasForm.invalid) {
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return;
    }
    const formValue = this.aliasForm.value;
    const ticketId = this.selectedTicket.id;
    const dataObject = {
      generalCodeId: ticketId,
      roleIds: formValue.roleIds,
      aliasName: formValue.aliasName
    }
    this.globalService.upsertALias(dataObject).subscribe({
      next: () => {
        this.closeAliasDialog();
        this.getData(this.lastPayload);
      }
    });
  }

  closeAliasDialog(): void {
    this.showAliasDialog = false;
    this.aliasForm.reset();
    this.selectedTicket = null;
  }

  onRoleDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.role}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'nameCode',
      { sortBy: 'nameCode', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.roleOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.nameCode,
      }));
    });
  }

  onSelectionChange(row: any) {
    this.lastSelectedRows = Array.isArray(row) ? row : row ? [row] : [];
  }
}




