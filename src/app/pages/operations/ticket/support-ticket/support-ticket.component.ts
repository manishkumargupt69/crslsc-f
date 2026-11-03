import { Component, ViewEncapsulation, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { filter, Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { Textarea } from 'primeng/inputtextarea';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { CommonModule } from '@angular/common';
import { environment } from 'src/environment/environment';
import { QuickFilterComponent, QuickFilterOption } from '@/shared/components/quick-filter/quick-filter.component';
import { primeNgModules } from '@/importPrimeNg';
import { TicketGridComponent } from '@/shared/components/ticket-grid/ticket-grid.component';
import { AdminService } from '@/pages/masterData/admin/admin.service';
import { ListStateService } from '@/shared/services/list-state.service';
import { TicketService } from '../ticket.service';
import { ConfigurationService } from '@/pages/masterData/configuration/configuration.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { STATUS_MANAGEMENT_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-support-ticket',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    DropdownModule,
    Textarea,
    CommonModule,
    ButtonModule,
    ReactiveFormsModule,
    QuickFilterComponent,
    primeNgModules,
    TicketGridComponent,
    LazyDropdownComponent
  ],
  templateUrl: './support-ticket.component.html',
  styleUrl: './support-ticket.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class SupportTicketComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private ticketService = inject(TicketService);
  private configurationService = inject(ConfigurationService);
  private roleManagementService = inject(RoleManagementService);
  private route = inject(ActivatedRoute);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  private adminService = inject(AdminService);
  private fb = inject(FormBuilder);
  private listStateService = inject(ListStateService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly FILTER_STATE_KEY = 'SUPPORT-TICKET::status-filter';

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showHistory = false;
  showHistoryButton = false;
  historyLoading = false;
  showHistoryChangesDialog = false;
  selectedHistoryChanges: { field: string; from: string; to: string }[] = [];
  updateStatus = false;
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
  showUpdateStatusDialog = false;
  userOptions: any[] = [];
  statusOptions: any[] = [];
  statusEndpoint = STATUS_MANAGEMENT_ENDPOINTS.GET_ALL;
  selectedStatusOption: any = null;
  statusPayload: any = {};
  statusForm: FormGroup;
  updateStatusForm: FormGroup;
  selectedTicket: any = null;
  endpoints = {
    user: 'user/search-user',
    status: STATUS_MANAGEMENT_ENDPOINTS.GET_ALL
  };
  activeStatusFilter: string | null = null;
  statusFilterOptions: QuickFilterOption[] = [{ label: this.t('label.all', 'All'), value: null }];
  showChatDialog = false;
  chatMessages: any[] = [];
  chatLoading = false;
  showChatButton = false;
  private readonly VIEW_MODE_KEY = 'SUPPORT-TICKET::view-mode';
  viewMode = signal<"list" | "grid">((sessionStorage.getItem('SUPPORT-TICKET::view-mode') as 'list' | 'grid') || 'list');
  private currentUserId: string = '';

  constructor() {
    this.statusForm = this.fb.group({
      assignedToId: [null, Validators.required],
      remarks: ['', Validators.required]
    });

    this.updateStatusForm = this.fb.group({
      statusId: [null, Validators.required],
      remarks: ['', Validators.required]
    });
  }
  updateView(value: "list" | "grid") {
    this.viewMode.set(value);
    sessionStorage.setItem(this.VIEW_MODE_KEY, value);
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
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    this.currentUserId = userData?.id || userData?.userId || '';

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


  private buildFilterOptionsFromStatusSummary(byStatus: any[], totalCount: number): void {
    this.statusFilterOptions = [
      { label: `${this.t('label.all', 'All')} (${totalCount})`, value: null },
      ...byStatus.map(s => ({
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

    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search
        ? { search: { name: this.lastPayload.search } }
        : {}),

      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      filters: {
        ...this.lastPayload.filters,
        ...(this.activeStatusFilter
          ? { statusId: this.activeStatusFilter }
          : {}),
      },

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
        problemType: { select: { name: true } },
        ticketOwner: { select: { nameCode: true } },
        // history: {
        //   orderBy: {
        //     changedAt: 'desc'
        //   },
        //   include: {
        //     changedByUser: { select: { nameCode: true } }
        //   }
        // }
      }
    };
  }

  exportFn = (payload: any) => {
    return this.ticketService.getSupportTicket(this.buildPayload(payload));
  };

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showHistoryButton = permissions.includes('read');
    this.showChatButton = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.updateStatus = permissions.includes('write');
  }

  getData(payload: any) {
    this.ticketService.getSupportTicket(this.buildPayload()).subscribe(response => {
      const innerData = response?.data;
      this.rowData = innerData?.data || [];
      this.totalItems = innerData?.totalRecords || 0;

      if (this.activeStatusFilter === null && this.statusFilterOptions.length <= 1) {
        const byStatus = response?.data?.statusSummary?.byStatus || [];
        const totalCount = response?.data?.statusSummary?.summary?.totalCount ?? response?.data?.statusSummary?.total ?? 0;
        if (byStatus.length > 0) {
          this.buildFilterOptionsFromStatusSummary(byStatus, totalCount);
          this.listStateService.saveExtra(this.FILTER_STATE_KEY, {
            activeStatusFilter: this.activeStatusFilter,
            statusFilterOptions: this.statusFilterOptions
          });
        }
      }
    });
  }

  addData() {
    this.router.navigate(['/operations/ticket/support-ticket/support-ticket-form'], {
      queryParams: { mode: 'add', returnUrl: this.router.url }
    });
  }

  openDashboard(): void {
    this.router.navigate(['/operations/ticket/support-ticket/dashboard'], {
      queryParams: { moduleName: this.moduleName, componentName: this.componentName }
    });
  }

  editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }
    if (selected?.id) {
      try {
        sessionStorage.setItem('ticket_grid_selected_id_support', selected.id);
        sessionStorage.setItem('ticket_grid_selected_id_last', selected.id);
      } catch { }
    }
    this.router.navigate(['/operations/ticket/support-ticket/support-ticket-form'], {
      state: { row: selected, returnUrl: this.router.url }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.ticketService.getSupportTicket(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        // this.totalItems = response?.data?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (selected?.id) {
      try {
        sessionStorage.setItem('ticket_grid_selected_id_support', selected.id);
        sessionStorage.setItem('ticket_grid_selected_id_last', selected.id);
      } catch { }
    }
    this.router.navigate(['/operations/ticket/support-ticket/support-ticket-form'], {
      state: { row: selected, viewOnly: true, returnUrl: this.router.url }
    });
  }

  openHistoryDialog(row: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected?.id) {
      return;
    }

    this.selectedTicket = selected;
    this.historyLoading = true;
    this.showHistory = true;

    const payload = {
      include: {
        history: {
          orderBy: { changedAt: 'desc' },
          include: {
            changedByUser: { select: { nameCode: true } }
          }
        }
      }
    };

    this.ticketService.detailSupportTicket(selected.id, payload).subscribe({
      next: (res: any) => {
        const data = res?.data;
        this.selectedTicket = { ...selected, history: data?.history || [] };
        this.historyLoading = false;
      },
      error: () => {
        this.historyLoading = false;
      }
    });
  }


  parseHistoryChanges(changes: any): any {
    try {
      if (typeof changes === 'string') {
        return JSON.parse(changes);
      }
      return changes || {};
    } catch (e) {
      return { action: changes };
    }
  }

  openHistoryChangesDialog(changes: any): void {
    const parsedChanges = this.parseHistoryChanges(changes);
    this.selectedHistoryChanges = [];

    Object.keys(parsedChanges).forEach((key) => {
      if (key === 'action' || key === 'ticketNumber') return;

      const change = parsedChanges[key];

      if (typeof change === 'object' && change !== null) {
        if (change.from !== undefined || change.to !== undefined) {
          this.selectedHistoryChanges.push({
            field: this.formatFieldName(key),
            from: change.from ?? 'N/A',
            to: change.to ?? 'N/A'
          });
        }
      } else {
        this.selectedHistoryChanges.push({
          field: this.formatFieldName(key),
          from: 'N/A',
          to: change ?? 'N/A'
        });
      }
    });

    this.showHistoryChangesDialog = true;
  }

  formatFieldName(fieldName: string): string {
    return fieldName
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (str) => str.toUpperCase())
      .trim();
  }

  closeHistoryChangesDialog(): void {
    this.showHistoryChangesDialog = false;
    this.selectedHistoryChanges = [];
  }
  closeHistoryDialog(): void {
    this.showHistory = false;
    this.selectedTicket = null;
    this.historyLoading = false;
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

  parseChanges(changes: any): { label: string; from: string; to: string }[] {
    try {
      const parsed = typeof changes === 'string' ? JSON.parse(changes) : (changes || {});
      const labelMap: Record<string, string> = {
        action: this.t('label.action', 'Action'),
        ticketNumber: this.t('label.ticketNumber', 'Ticket No.'),
        statusId: this.t('label.status', 'Status'),
        status: this.t('label.status', 'Status'),
        assignedToId: this.t('label.assignedTo', 'Assigned To'),
        assignedTo: this.t('label.assignedTo', 'Assigned To'),
        RCA: 'RCA',
        solutionProvide: this.t('label.solution', 'Solution'),
        repeat: this.t('label.repeat', 'Repeat'),
        typeDetails: this.t('label.details', 'Details'),
      };

      return Object.entries(parsed)
        .filter(([key]) => key !== 'ticketNumber')
        .map(([key, val]: [string, any]) => {
          const isObj = val !== null && typeof val === 'object';
          return {
            label: labelMap[key] ?? this.formatFieldName(key),
            from: isObj && val.from !== undefined ? String(val.from) : '',
            to: isObj ? String(val.to ?? '') : String(val ?? ''),
          };
        });
    } catch {
      return [{ label: 'Change', from: '', to: String(changes) }];
    }
  }

  getStatusSeverity(status: string): string {
    const map: Record<string, string> = {
      Draft: 'secondary',
      Assigned: 'info',
      Open: 'warning',
      Resolved: 'success',
      Closed: 'danger',
    };
    return map[status] ?? 'info';
  }


  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item)
      ? item.map((row: any) => row.id || row).filter((id: any) => !!id)
      : typeof item === 'string'
        ? [item]
        : item && typeof item === 'object' && item.id
          ? [item.id]
          : [];

    if (idArray.length === 0) {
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
        this.ticketService.deleteSupportTicket(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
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

  transformStatusResponse = (res: any): any[] => {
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
    if (this.selectedStatusOption && !allStatusOptions.some((opt: any) => opt.value === this.selectedStatusOption.value)) {
      allStatusOptions = [this.selectedStatusOption, ...allStatusOptions];
    }
    return allStatusOptions;
  };

  loadStatusOptions(currentStatusId?: any): void {
    this.statusPayload = {
      include: {
        nextStatusIds: {
          include: { nextStatus: { select: { codeValue: true, id: true } } }
        },
        currentStatus: { select: { codeValue: true, id: true } }
      },
      filters: {
        ...(currentStatusId ? { currentStatusId } : {})
      }
    };

    this.configurationService.getStatus(this.statusPayload).subscribe((res: any) => {
      const allStatusOptions = this.transformStatusResponse(res);
      this.statusOptions = allStatusOptions;
      if (this.selectedTicket?.statusId) {
        const found = allStatusOptions.find((opt: any) => opt.value === this.selectedTicket.statusId);
        if (found) {
          this.selectedStatusOption = found;
        }
      }
    });
  }

  openAssignDialog(row: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    this.selectedTicket = selected;
    this.loadUserOptions();
    this.statusForm.patchValue({
      assignedToId: selected.assignedToId || null,
      remarks: ''
    });
    this.showStatusDialog = true;
  }

  openUpdateStatusDialog(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToUpdateStatus', 'Please select a row to update status.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.selectedTicket = selected;
    const currentStatusName = selected.status?.codeValue || selected.statusName || selected.status || '';
    this.selectedStatusOption = selected?.statusId
      ? { label: currentStatusName, value: selected.statusId }
      : null;
    this.loadStatusOptions(selected.statusId);
    this.loadUserOptions();
    this.updateStatusForm.patchValue({
      statusId: selected.statusId || null,
      remarks: ''
    });
    this.showUpdateStatusDialog = true;
  }

  submitAssignTo(): void {
    if (this.statusForm.invalid) {
      this.utilityService.showWarn(this.t('errorMessages.fillAllRequiredFields', 'Please fill all required fields.'));
      return;
    }
    const formValue = this.statusForm.value;
    const formData = new FormData();
    formData.append('data', JSON.stringify({
      assignedToId: formValue.assignedToId,
      remarks: formValue.remarks
    }));
    this.ticketService.updateSupportTicket(this.selectedTicket.id, formData).subscribe({
      next: () => {
        this.closeStatusDialog();
        this.getData(this.lastPayload);
      }
    });
  }

  submitUpdateStatus(): void {
    if (this.updateStatusForm.invalid) {
      this.utilityService.showWarn(this.t('errorMessages.fillAllRequiredFields', 'Please fill all required fields.'));
      return;
    }
    const formValue = this.updateStatusForm.value;
    const formData = new FormData();
    const dataObject = {
      statusId: formValue.statusId,
      remarks: formValue.remarks
    };
    formData.append('data', JSON.stringify(dataObject));

    this.ticketService.updateSupportTicket(this.selectedTicket.id, formData).subscribe({
      next: () => {
        this.closeUpdateStatusDialog();
        this.activeStatusFilter = null;
        this.statusFilterOptions = [{ label: this.t('label.all', 'All'), value: null }];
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

  closeUpdateStatusDialog(): void {
    this.showUpdateStatusDialog = false;
    this.updateStatusForm.reset();
    this.selectedTicket = null;
    this.selectedStatusOption = null;
    this.statusOptions = [];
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
    const currentStatusId = this.selectedTicket?.statusId;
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
      let allStatusOptions = this.transformStatusResponse(res);
      if (searchTerm) {
        const lower = searchTerm.toLowerCase();
        allStatusOptions = allStatusOptions.filter((opt: any) =>
          opt.label?.toLowerCase().includes(lower)
        );
      }
      this.statusOptions = allStatusOptions;
    });
  }

  isMyMessage(msg: any): boolean {
    return msg.senderId === this.currentUserId;
  }

  getAvatarInitials(name: string): string {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    return parts.length >= 2
      ? parts[0][0] + parts[parts.length - 1][0]
      : parts[0][0];
  }
}