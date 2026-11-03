import { Component, ViewEncapsulation, inject, OnDestroy, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { repeat, Subject, takeUntil } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import { Textarea } from 'primeng/inputtextarea';
import { CheckboxModule } from 'primeng/checkbox';
import { environment } from 'src/environment/environment';
import { QuickFilterOption, QuickFilterComponent } from '@/shared/components/quick-filter/quick-filter.component';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { QUICK_CODE_ENDPOINTS, USER_ENDPOINTS } from '@/apiEndPoint';
import { TicketGridComponent } from '@/shared/components/ticket-grid/ticket-grid.component';
import { AdminService } from '@/pages/masterData/admin/admin.service';
import { ListStateService } from '@/shared/services/list-state.service';
import { TicketService } from '@/pages/operations/ticket/ticket.service';
import { ConfigurationService } from '@/pages/masterData/configuration/configuration.service';

@Component({
  selector: 'app-assigned-ticket',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    DropdownModule,
    Textarea,
    InputTextModule,
    ButtonModule,
    ReactiveFormsModule,
    QuickFilterComponent,
    CheckboxModule,
    CommonModule,
    TableModule,
    TicketGridComponent
  ],
  templateUrl: './assigned-ticket.component.html',
  styleUrl: './assigned-ticket.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class AssignedTicketComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private configurationService = inject(ConfigurationService);
  private ticketService = inject(TicketService);
  private adminService = inject(AdminService);
  private formEvents = inject(MasterFormEventsService);
  private fieldConfigService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private route = inject(ActivatedRoute);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  private fb = inject(FormBuilder);
  private listStateService = inject(ListStateService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly FILTER_STATE_KEY = 'ASSIGNED-TICKET::status-filter';

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showView = false;
  updateStatus = true;
  showChatButton = false;
  moduleName = '';
  componentName = '';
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

  showStatusDialog = false;
  statusOptions: any[] = [];
  userOptions: any[] = [];
  statusForm: FormGroup;
  selectedTicket: any = null;
  endpoints = {
    quickCode: QUICK_CODE_ENDPOINTS.GET_ALL,
    user: USER_ENDPOINTS.GET_ALL
  };
  activeStatusFilter: string | null = null;
  statusFilterOptions: QuickFilterOption[] = [{ label: 'All', value: null }];
  showChatDialog = false;
  chatMessages: any[] = [];
  chatLoading = false;
  private readonly VIEW_MODE_KEY = 'ASSIGNED-TICKET::view-mode';
  viewMode = signal<'list' | 'grid'>((sessionStorage.getItem('ASSIGNED-TICKET::view-mode') as 'list' | 'grid') || 'list');

  constructor() {
    this.statusFilterOptions = [{ label: this.t('common.all', 'All'), value: null }];
    this.statusForm = this.fb.group({
      statusId: [null, Validators.required],
      assignedToId: [null],
      remarks: ['', Validators.required],
      RCA: [''],
      solutionProvide: [''],
      repeat: [false]
    });
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });

    const savedFilter = this.listStateService.getExtra(this.FILTER_STATE_KEY);
    if (savedFilter) {
      this.activeStatusFilter = savedFilter.activeStatusFilter ?? null;
      if (savedFilter.statusFilterOptions?.length > 1) {
        this.statusFilterOptions = savedFilter.statusFilterOptions;
      }
    }

    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  private buildFilterOptionsFromStatusSummary(byStatus: any[], total: number): void {
    const allLabel = this.t('common.all', 'All');
    this.statusFilterOptions = [
      { label: `${allLabel} (${total})`, value: null },
      ...byStatus.map((s: any) => ({
        label: `${s.statusName} (${s.count})`,
        value: s.statusId
      }))
    ];
  }

  onStatusFilterChange(statusId: string | null): void {
    this.activeStatusFilter = statusId;
    this.lastPayload = { ...this.lastPayload, page: 1 };
    this.listStateService.saveExtra(this.FILTER_STATE_KEY, {
      activeStatusFilter: statusId,
      statusFilterOptions: this.statusFilterOptions
    });
    this.getData(this.lastPayload);
  }

  buildPayload(extra = {}) {
    const userDataStr = localStorage.getItem('userData');
    const userData = userDataStr ? JSON.parse(userDataStr) : null;
    const userId = userData?.id;
    const basePayload = {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      ...(this.lastPayload.sortBy ? { sortBy: this.lastPayload.sortBy } : { sortBy: 'createdAt' }),
      ...(this.lastPayload.sortOrder ? { sortOrder: this.lastPayload.sortOrder } : { sortOrder: 'desc' }),
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra,
      include: {
        attachments: false,
        application: { select: { applicationName: true } },
        process: { select: { nameCode: true } },
        subProcess: { select: { nameCode: true } },
        reportedBy: { select: { nameCode: true } },
        resolvedBy: { select: { nameCode: true } },
        assignedTo: { select: { nameCode: true } },
        severity: { select: { codeValue: true } },
        priority: { select: { codeValue: true } },
        status: { select: { codeValue: true } },
        appEnvironment: { select: { codeValue: true } },
        department: { select: { nameCode: true } },
        // history: {
        //   include: {
        //     changedByUser: { select: { nameCode: true } }
        //   }
        // }
      },
      filters: {
        assignedToId: {
          equals: userId
        },
        status: { codeValue: { not: 'Closed' } },
        ...(this.activeStatusFilter ? { statusId: this.activeStatusFilter } : {})
      },
    };
    return basePayload;
  }

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.ticketService.getSupportTicket(finalPayload);
  };

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showChatButton = permissions.includes('read');
    this.updateStatus = permissions.includes('write');
  }

  getData(payload: any) {
    this.ticketService.getSupportTicket(this.buildPayload()).subscribe(response => {
      const innerData = response?.data;
      this.rowData = innerData?.data || [];
      this.totalItems = innerData?.totalRecords || 0;

      if (this.activeStatusFilter === null && this.statusFilterOptions.length <= 1) {
        const byStatus = response?.data?.statusSummary?.byStatus || [];
        const total = response?.data?.statusSummary?.summary?.totalCount ?? response?.data?.statusSummary?.total ?? 0;
        if (byStatus.length > 0) {
          this.buildFilterOptionsFromStatusSummary(byStatus, total);
          this.listStateService.saveExtra(this.FILTER_STATE_KEY, {
            activeStatusFilter: this.activeStatusFilter,
            statusFilterOptions: this.statusFilterOptions
          });
        }
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.ticketService.getSupportTicket(this.buildPayload()).subscribe(response => {
        const innerData = response?.data?.data;
        this.rowData = innerData?.data || [];
        this.totalItems = innerData?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (selected?.id) {
      try {
        sessionStorage.setItem('ticket_grid_selected_id_assigned', selected.id);
        sessionStorage.setItem('ticket_grid_selected_id_last', selected.id);
      } catch {}
    }
    this.router.navigate(['/operations/ticket/support-ticket/support-ticket-form'], {
      state: {
        row: selected,
        viewOnly: true,
        returnUrl: this.router.url
      }
    });
  }

  loadStatusOptions(currentStatusId?: any): void {
    this.configurationService.getStatus({
      include: {
        nextStatusIds: {
          include: { nextStatus: { select: { codeValue: true, id: true } } }
        },
        currentStatus: { select: { codeValue: true, id: true } }
      },
      filters: {
        ...(currentStatusId ? { currentStatusId } : {})
      }
    }).subscribe((res: any) => {
      let allStatusOptions = (res?.data?.data || []).flatMap((item: any) =>
        Array.isArray(item.nextStatusIds)
          ? item.nextStatusIds.map((statusObj: any) => ({
            label: statusObj.nextStatus?.codeValue,
            value: statusObj.nextStatusId
          }))
          : []
      );
      const currentStatusObj = (res?.data?.data || []).find((item: any) => item.currentStatus);
      if (currentStatusObj && currentStatusObj.currentStatus) {
        const currentStatusOption = {
          label: currentStatusObj.currentStatus.codeValue,
          value: currentStatusObj.currentStatus.id
        };
        if (!allStatusOptions.some((opt: any) => opt.value === currentStatusOption.value)) {
          allStatusOptions = [currentStatusOption, ...allStatusOptions];
        }
      }
      this.statusOptions = allStatusOptions;
    });
  }

  loadUserOptions(): void {
    this.adminService.getUser({
      filters: {
        departmentId: { equals: this.selectedTicket?.departmentId }
      }
    }).subscribe((res: any) => {
      this.userOptions = (res?.data?.data || []).map((user: any) => ({
        label: user.nameCode,
        value: user.id
      }));
    });
  }

  onUserDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.user}`;
    this.commonfunctionservice.typeaheadDropdown(
      endpoint, searchTerm, 'nameCode',
      { sortBy: 'nameCode', sortOrder: 'asc', filters: { departmentId: { equals: this.selectedTicket?.departmentId } } }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.userOptions = arr.map((s: any) => ({ value: s.id, label: s.nameCode }));
    });
  }

  onStatusDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.quickCode}`;
    this.commonfunctionservice.typeaheadDropdown(
      endpoint,
      searchTerm,
      'codeValue',
      { filters: { codeType: 'Status' }, sortBy: 'codeValue', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.statusOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.codeValue,
      }));
    });
  }

  openStatusUpdateDialog(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToUpdateStatus', 'Please select a row to update status.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToUpdateRecord', 'You are not allowed to update this record.'));
      return;
    }
    this.selectedTicket = selected;
    this.loadStatusOptions(selected.statusId);
    this.loadUserOptions();
    this.statusForm.patchValue({
      statusId: selected.statusId || null,
      assignedToId: selected.assignedToId || null,
      remarks: '',
      RCA: selected.RCA || '',
      solutionProvide: selected.solutionProvide || '',
      repeat: selected.repeat || false
    });
    this.showStatusDialog = true;
  }

  updateView(value: 'list' | 'grid') {
    this.viewMode.set(value);
    sessionStorage.setItem(this.VIEW_MODE_KEY, value);
  }

  submitStatusUpdate(): void {
    if (this.statusForm.invalid) {
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields.'));
      return;
    }
    const formValue = this.statusForm.value;
    const formData = new FormData();
    const ticketId = this.selectedTicket.id;
    const dataObject = {
      statusId: formValue.statusId,
      assignedToId: formValue.assignedToId,
      remarks: formValue.remarks,
      RCA: formValue.RCA,
      solutionProvide: formValue.solutionProvide,
      repeat: formValue.repeat
    };
    formData.append('data', JSON.stringify(dataObject));

    this.ticketService.updateSupportTicket(ticketId, formData).subscribe({
      next: () => {
        this.closeStatusDialog();
        this.activeStatusFilter = null;
        this.statusFilterOptions = [{ label: this.t('common.all', 'All'), value: null }];
        this.lastPayload = { ...this.lastPayload, page: 1 };
        this.getData(this.lastPayload);
      }
    });
  }

  closeStatusDialog(): void {
    this.showStatusDialog = false;
    this.statusForm.reset();
    this.selectedTicket = null;
  }

  openChatDialog(row: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected?.id) {
      return;
    }
    this.chatMessages = [];
    this.chatLoading = true;
    this.showChatDialog = true;

    this.ticketService.getTicketChat(selected.id).subscribe({
      next: (res: any) => {
        this.chatMessages = res?.data || [];
        this.chatLoading = false;
      },
      error: () => {
        this.chatLoading = false;
      }
    });
  }

  closeChatDialog(): void {
    this.showChatDialog = false;
    this.chatMessages = [];
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
