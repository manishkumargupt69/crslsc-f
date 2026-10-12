import { MasterListComponent, MasterListEditConfig } from '@/shared/master-list.component';
import { Component, inject, OnInit } from '@angular/core';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ActivatedRoute, Router } from '@angular/router';
import { FleetMaintenanceService } from '../fleet-maintenance.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { UtilityService } from '@/layout/service/utility.service';
import type { ColDef } from 'ag-grid-community';
import { JobSheetFormService } from './job-sheet-form.service';
import { forkJoin } from 'rxjs';
import { JOB_SHEET_MANAGMENT_ENDPOINTS } from '@/apiEndPoint';
import { ApprovalHistoryConfig } from '@/shared/services/approval-history.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { QuickFilterComponent, QuickFilterOption } from '@/shared/components/quick-filter/quick-filter.component';
import { ListStateService } from '@/shared/services/list-state.service';
import { MaterialAgainstJobsheetService } from '@/pages/operations/Fleet-operations/material-against-jobsheet/material-against-jobsheet.service';

interface InfoMechanic { index: number; name: string; workItem: string; status: string; startDate: string | Date | null; endDate: string | Date | null; }
interface InfoMaterial { index: number; itemName: string; issuedQty: number; consumedQty: number; approvedQty: number; status: string; }

@Component({
  selector: 'app-job-sheet-managment',
  standalone: true,
  imports: [MasterListComponent, ConfirmDialogModule, CommonModule, FormsModule, primeNgModules, SortableFilterTableComponent, QuickFilterComponent],
  providers: [ConfirmationService, MessageService],
  templateUrl: './job-sheet-managment.component.html',
  styleUrl: './job-sheet-managment.component.scss'
})
export class JobSheetManagmentComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private jobSheetService = inject(JobSheetFormService);
  private materialAgainstJobsheetService = inject(MaterialAgainstJobsheetService);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private listStateService = inject(ListStateService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly FILTER_STATE_KEY = 'JOB-SHEET::status-filter';

  printConfig = {
    endPoint: JOB_SHEET_MANAGMENT_ENDPOINTS.GET_DETAIL,
    print: true
  };

  readonly tableKey = 'JOB-SHEET';

  readonly editConfig: MasterListEditConfig = {
    apiEndpoint: JOB_SHEET_MANAGMENT_ENDPOINTS.UPDATE,
    httpMethod: 'PUT',
    beforeEdit: (event: any) => {
      const data = event?.row || event?.data;
      if (this.isCancelled(data)) {
        this.utilityService.showWarn(this.t('errorMessages.cannotEditCancelledJobSheet', 'Cancelled job sheets cannot be edited.'));
        return false;
      }
      if (this.isOperationallyClosed(data)) {
        this.utilityService.showWarn(this.t('errorMessages.cannotEditOperationallyClosedJobSheet', 'Operationally Closed job sheets cannot be edited.'));
        return false;
      }
      return true;
    }
  };

  readonly approvalHistoryConfig: ApprovalHistoryConfig = {
    endpoint: `${JOB_SHEET_MANAGMENT_ENDPOINTS.GET_DETAIL}/:id`,
    payload: { select: { approvals: true } },
    idResolver: (row: any) => row?.id,
  };

  selectedRow: any = null;

  // ── Quick Filter State ─────────────────────────────────────────────────────
  activeStatusFilter: string | null = null;
  statusFilterOptions: QuickFilterOption[] = [{ label: 'All', value: null }];

  // ── Operationally Close Modal State ────────────────────────────────────────
  showCloseDialog = false;
  selectedJobSheetForClose: any = null;
  materials: any[] = [];
  loadingMaterials = false;
  submittingClose = false;

  // ── Cancel Job Sheet Modal State ───────────────────────────────────────────
  showCancelDialog = false;
  selectedJobSheetForCancel: any = null;
  cancelRemarks = '';
  cancelRemarksSubmitted = false;
  isCancellingJobSheet = false;

  // ── Job Sheet Info Dialog State ────────────────────────────────────────────
  showInfoDialog = false;
  loadingInfo = false;
  infoMechanicViewMode: 'table' | 'card' = 'table';

  infoJobSheet: {
    jobSheetNumber: string;
    vehicleNumber: string;
    mechanics: { name: string; workItem: string; status: string; startDate: string | Date | null; endDate: string | Date | null; }[];
    materials: { itemName: string; issuedQty: number; consumedQty: number; approvedQty: number; status: string }[];
  } | null = null;

  get mechanicTableColumns(): SortableFilterColumn[] {
    return [
      { key: 'index', header: '#', sortable: false, filterable: false, align: 'center', minWidth: '48px' },
      { key: 'name', header: this.t('label.mechanicName', 'Mechanic Name'), sortable: true, filterable: true },
      { key: 'workItem', header: this.t('label.assignedWorkItem', 'Assigned Work List / Work Item'), sortable: true, filterable: true },
      { key: 'status', header: this.t('label.workStatus', 'Work Status'), sortable: true, filterable: true, align: 'center' },
      { key: 'startDate', header: this.t('label.startDate', 'Start Date'), sortable: true, filterable: true, align: 'center' },
      { key: 'endDate', header: this.t('label.endDate', 'End Date'), sortable: true, filterable: true, align: 'center' },
    ];
  }

  get materialTableColumns(): SortableFilterColumn[] {
    return [
      { key: 'index', header: '#', sortable: false, filterable: false, align: 'center', minWidth: '48px' },
      { key: 'itemName', header: this.t('label.itemName', 'Item Name'), sortable: true, filterable: true },
      { key: 'issuedQty', header: this.t('label.issuedQty', 'Issued Qty'), sortable: true, filterable: false, align: 'center' },
      { key: 'consumedQty', header: this.t('label.consumedQty', 'Consumed Qty'), sortable: true, filterable: false, align: 'center' },
      { key: 'approvedQty', header: this.t('label.approvedQty', 'Approved Qty'), sortable: true, filterable: false, align: 'center' },
      { key: 'status', header: this.t('label.status', 'Status'), sortable: true, filterable: true, align: 'center' },
    ];
  }

  // ── Table State ────────────────────────────────────────────────────────────
  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = {
    page: 1, limit: 20, search: '', sortBy: '', sortOrder: '',
    include: {
      status: {
        "select": {
          "codeValue": true,
        }
      }
    }
  };

  columnDefs: (ColDef & { isDate?: boolean; isDateTime?: boolean })[] = [];

  ngOnInit(): void {
    const savedFilter = this.listStateService.getExtra(this.FILTER_STATE_KEY);
    if (savedFilter) {
      this.activeStatusFilter = savedFilter.activeStatusFilter ?? null;
      if (savedFilter.statusFilterOptions?.length > 1) {
        this.statusFilterOptions = savedFilter.statusFilterOptions;
      }
    }
    this.getData(this.lastPayload);
  }

  private buildFilterOptionsFromStatusSummary(byStatus: any[], totalCount: number): void {
    const allLabel = this.t('label.all', 'All');
    this.statusFilterOptions = [
      { label: `${allLabel} (${totalCount})`, value: null },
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

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  exportFn = (payload: any) => {
    const finalPayload = {
      ...payload,
      sortBy: payload.sortBy || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      filters: {
        ...(payload.filters || {}),
        ...(this.activeStatusFilter ? { statusId: this.activeStatusFilter } : {})
      },
      include: {
        status: {
          select: {
            codeValue: true
          }
        }
      }
    };
    return this.jobSheetService.getJobSheet(finalPayload);
  };

  getData(payload: any): void {
    const finalPayload = {
      page: payload.page,
      limit: payload.limit,
      sortBy: payload.sortBy || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      search: payload.search,
      filters: {
        ...(payload.filters || {}),
        ...(this.activeStatusFilter ? { statusId: this.activeStatusFilter } : {})
      },
      include: {
        status: {
          "select": {
            "codeValue": true,
          }
        }
      }
    };

    this.jobSheetService.getJobSheet(finalPayload).subscribe({
      next: (response) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;

        const byStatus = response?.data?.statusSummary?.byStatus || [];
        const totalCount = response?.data?.statusSummary?.total ?? response?.data?.statusSummary?.summary?.totalCount ?? response?.data?.totalRecords ?? 0;
        if (byStatus.length > 0 && (this.activeStatusFilter === null || this.statusFilterOptions.length <= 1)) {
          this.buildFilterOptionsFromStatusSummary(byStatus, totalCount);
          this.listStateService.saveExtra(this.FILTER_STATE_KEY, {
            activeStatusFilter: this.activeStatusFilter,
            statusFilterOptions: this.statusFilterOptions
          });
        }
      },
      error: () => {
        this.utilityService.showError('Failed to load Job sheet data');
      }
    });
  }

  onAddAction(): void {
    try {
      sessionStorage.removeItem('job_sheet_form_session');
    } catch (_) {}
    this.router.navigate(['/fleet-maintenance/job-sheet/job-sheet-form'], {
      info: {
        initialValue: {},
        returnUrl: this.router.url
      }
    } as any);
  }

  isCancelled(item: any): boolean {
    if (!item) return false;
    const statusVal =
      item.status?.codeValue ||
      item.status?.nameCode ||
      item.status?.name ||
      (typeof item.status === 'string' ? item.status : '') ||
      item.statusName ||
      item.statusCodeValue ||
      item.statusCode ||
      item.approvalStatus ||
      '';
    const normalized = String(statusVal).toLowerCase().replace(/[\s_-]+/g, '');
    return normalized === 'cancelled' || normalized === 'canceled';
  }

  isOperationallyClosed(item: any): boolean {
    if (!item) return false;
    const statusVal =
      item.status?.codeValue ||
      item.status?.nameCode ||
      item.status?.name ||
      (typeof item.status === 'string' ? item.status : '') ||
      item.statusName ||
      item.statusCodeValue ||
      item.statusCode ||
      item.approvalStatus ||
      '';
    const normalized = String(statusVal).toLowerCase().replace(/[\s_-]+/g, '');
    return normalized === 'operationallyclosed' || normalized === 'closed';
  }

  onEditAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    if (this.isCancelled(selected)) {
      this.utilityService.showWarn(this.t('errorMessages.cannotEditCancelledJobSheet', 'Cancelled job sheets cannot be edited.'));
      return;
    }

    if (this.isOperationallyClosed(selected)) {
      this.utilityService.showWarn(this.t('errorMessages.cannotEditOperationallyClosedJobSheet', 'Operationally Closed job sheets cannot be edited.'));
      return;
    }

    this.router.navigate(['/fleet-maintenance/job-sheet/job-sheet-form'], {
      info: {
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: false
      }
    } as any);
  }

  onViewAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;
    this.router.navigate(['/fleet-maintenance/job-sheet/job-sheet-form'], {
      info: {
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    } as any);
  }

  onDeleteAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item : [item];
    const ids = selected.map((i: any) => typeof i === 'string' ? i : i?.id).filter(Boolean);
    if (ids.length === 0) return;

    this.confirmationService.confirm({
      message: `Are you sure you want to delete ${ids.length} Job sheet record(s)?`,
      header: 'Confirm Deletion',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const deleteRequests = ids.map((id: string) => this.jobSheetService.deleteJobSheet(id));
        forkJoin(deleteRequests).subscribe({
          next: () => {
            this.utilityService.showSuccess('Job sheet deleted successfully');
            this.getData(this.lastPayload);
          },
          error: () => {
            this.utilityService.showError('Failed to delete job sheet');
          }
        });
      }
    });
  }

  get isSingleRowSelected(): boolean {
    if (!this.selectedRow) return false;
    if (Array.isArray(this.selectedRow)) return this.selectedRow.length === 1;
    return true;
  }

  get isOperationallyClosedSelected(): boolean {
    if (!this.selectedRow) return false;
    const selected = Array.isArray(this.selectedRow) ? this.selectedRow[0] : this.selectedRow;
    return this.isOperationallyClosed(selected);
  }

  get isCancelledSelected(): boolean {
    if (!this.selectedRow) return false;
    const selected = Array.isArray(this.selectedRow) ? this.selectedRow[0] : this.selectedRow;
    return this.isCancelled(selected);
  }

  get isCloseButtonEnabled(): boolean {
    return this.isSingleRowSelected && !this.isOperationallyClosedSelected && !this.isCancelledSelected;
  }

  get isCancelButtonEnabled(): boolean {
    return this.isSingleRowSelected && !this.isOperationallyClosedSelected && !this.isCancelledSelected;
  }

  // ── Job Sheet Info ─────────────────────────────────────────────────────────

  onJobSheetInfo(item: any): void {
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.infoJobSheet = null;
    this.loadingInfo = true;
    this.infoMechanicViewMode = 'table';
    this.showInfoDialog = true;

    const materialPayload = {
      page: 1,
      limit: 100,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      select: {
        lineNo: true,
        id: true,
        materialRequestId: true,
        issuedQty: true,
        balanceQty: true,
        consumedQty: true,
        approvedQty: true,
        requiredQty: true,
        returnedQty: true,
        item: {
          select: {
            itemCode: true,
            itemName: true,
            id: true
          }
        },
        status: {
          select: {
            codeValue: true
          }
        }
      },
      filters: { jobSheetId: selected.id }
    };

    forkJoin({
      detail: this.jobSheetService.getJobSheetDetail(selected.id),
      materialsAgainst: this.materialAgainstJobsheetService.getMaterialAgainstJobsheetList(materialPayload)
    }).subscribe({
      next: ({ detail: resDetail, materialsAgainst: resMats }) => {
        this.loadingInfo = false;
        const detail = resDetail?.data?.data || resDetail?.data || resDetail || {};
        const againstList: any[] = resMats?.data?.data || resMats?.data || [];

        const vehicleNumber =
          detail.vehicle?.vehicleNumber ||
          detail.vehicleNumber ||
          selected.vehicle?.vehicleNumber ||
          selected.vehicleNumber ||
          '—';

        const getWorkItemDisplayName = (wi: any): string => {
          if (!wi) return '—';
          return (
            wi.workItem?.nameCode ||
            wi.workItem?.itemName ||
            wi.workItem?.name ||
            wi.workItemName ||
            wi.itemName ||
            wi.workGroup?.itemWorkSubGroup?.codeValue ||
            wi.workSubGroup?.itemWorkSubGroup?.codeValue ||
            wi.workGroup?.codeValue ||
            wi.workSubGroup?.codeValue ||
            wi.workGroupName ||
            wi.workSubGroupName ||
            wi.description ||
            '—'
          );
        };

        const workItemCandidates: any[] = [
          ...(Array.isArray(detail.preventiveMaintenances) ? detail.preventiveMaintenances : []),
          ...(Array.isArray(detail.driverComplaints) ? detail.driverComplaints : []),
          ...(Array.isArray(detail.jobSheetWorkItems) ? detail.jobSheetWorkItems : []),
          ...(Array.isArray(detail.workItems) ? detail.workItems : []),
          ...(Array.isArray(detail.jobSheetWorkItem) ? detail.jobSheetWorkItem : []),
          ...(Array.isArray(detail.workList) ? detail.workList : []),
          ...(Array.isArray(detail.workLists) ? detail.workLists : [])
        ];

        const workItemMap = new Map<string, any>();
        const workItemsList: any[] = [];
        workItemCandidates.forEach((wi: any) => {
          if (!wi || wi.isRemoved === true) return;
          const key = wi.id || `${wi.workItemId || ''}_${wi.lineNo || ''}_${wi.workGroupId || ''}`;
          if (key && !workItemMap.has(key)) {
            workItemMap.set(key, wi);
            workItemsList.push(wi);
          } else if (!key) {
            workItemsList.push(wi);
          }
        });

        let mechanics: { name: string; workItem: string; status: string; startDate: string | Date | null; endDate: string | Date | null; }[] = [];
        const seenMechs = new Set<string>();

        // 1. Extract mechanics from work items (e.g. preventiveMaintenances, driverComplaints)
        workItemsList.forEach((wi: any) => {
          const wiName = getWorkItemDisplayName(wi);
          const wiMechanics: any[] = Array.isArray(wi.mechanics)
            ? wi.mechanics
            : (Array.isArray(wi.assignedMechanics)
              ? wi.assignedMechanics
              : (wi.mechanic ? [wi.mechanic] : []));

          wiMechanics.forEach((m: any) => {
            if (!m) return;
            if (
              m.isRemoved === true ||
              m.status === 'Removed' ||
              m.status?.codeValue === 'Removed' ||
              m.workStatus === 'Removed' ||
              m.workStatus?.codeValue === 'Removed'
            ) {
              return;
            }

            const mechName =
              m.mechanic?.nameCode ||
              m.mechanic?.name ||
              m.nameCode ||
              m.name ||
              m.mechanicName ||
              m.fullName ||
              '—';

            const assignedWorkItem =
              m.workItem?.nameCode ||
              m.workItem?.itemName ||
              m.workItem?.name ||
              m.workItemName ||
              m.currentWorkItem ||
              m.workSubGroupName ||
              m.workGroupName ||
              wiName;

            const mechKey = `${m.id || m.mechanicId || mechName}_${assignedWorkItem}`;
            if (seenMechs.has(mechKey)) return;
            seenMechs.add(mechKey);

            mechanics.push({
              name: mechName,
              workItem: assignedWorkItem,
              status: this.extractStatus(m, this.extractStatus(wi, 'Pending')),
              startDate: m.startDate || m.startedAt || m.startTime || m.startDateTime || m.fromDate || wi.startDate || wi.startedAt || null,
              endDate: m.endDate || m.endedAt || m.endTime || m.endDateTime || m.toDate || wi.endDate || wi.endedAt || null,
            });
          });
        });

        // 2. Fallback / supplementary extraction from header-level mechanics
        const rawHeaderMechanics: any[] = Array.isArray(detail.mechanics)
          ? detail.mechanics
          : (Array.isArray(detail.jobSheetMechanics)
            ? detail.jobSheetMechanics
            : (Array.isArray(detail.mechanicAssignments) ? detail.mechanicAssignments : []));

        if (rawHeaderMechanics.length > 0) {
          rawHeaderMechanics.forEach((m: any) => {
            if (!m) return;
            if (
              m.isRemoved === true ||
              m.status === 'Removed' ||
              m.status?.codeValue === 'Removed' ||
              m.workStatus === 'Removed' ||
              m.workStatus?.codeValue === 'Removed'
            ) {
              return;
            }

            const mechName =
              m.mechanic?.nameCode ||
              m.mechanic?.name ||
              m.nameCode ||
              m.name ||
              m.mechanicName ||
              m.fullName ||
              '—';

            const assignedWorkItem =
              m.workItem?.itemName ||
              m.workItem?.nameCode ||
              m.workItem?.name ||
              m.workSubGroup?.itemWorkSubGroup?.codeValue ||
              m.workGroup?.itemWorkSubGroup?.codeValue ||
              m.workSubGroup?.codeValue ||
              m.workGroup?.codeValue ||
              m.workSubGroup?.description ||
              m.workSubGroupName ||
              m.workGroupName ||
              m.workItemName ||
              m.itemName ||
              m.currentWorkItem ||
              '—';

            const mechKey = `${m.id || m.mechanicId || mechName}_${assignedWorkItem}`;
            if (seenMechs.has(mechKey)) return;
            seenMechs.add(mechKey);

            mechanics.push({
              name: mechName,
              workItem: assignedWorkItem,
              status: this.extractStatus(m),
              startDate: m.startDate || m.startedAt || m.startTime || m.startDateTime || m.fromDate || null,
              endDate: m.endDate || m.endedAt || m.endTime || m.endDateTime || m.toDate || null,
            });
          });
        }

        const rawMaterials: any[] = detail.materialRequirements || detail.materials || [];
        const againstMap = new Map<string, any>();
        againstList.forEach((m: any) => {
          if (m.materialRequestId) againstMap.set(m.materialRequestId, m);
          if (m.id) againstMap.set(m.id, m);
          if (m.item?.id) againstMap.set(m.item.id, m);
          if (m.itemId) againstMap.set(m.itemId, m);
        });

        const detailMatMap = new Map<string, any>();
        rawMaterials.forEach((m: any) => {
          if (m.id) detailMatMap.set(m.id, m);
          if (m.materialRequestId) detailMatMap.set(m.materialRequestId, m);
          if (m.item?.id) detailMatMap.set(m.item.id, m);
          if (m.itemId) detailMatMap.set(m.itemId, m);
        });

        let mats: { itemName: string; issuedQty: number; consumedQty: number; approvedQty: number; status: string }[] = [];

        if (rawMaterials.length > 0) {
          mats = rawMaterials.map((m: any) => {
            const matchedAgainst = againstMap.get(m.id) || againstMap.get(m.materialRequestId) || againstMap.get(m.itemId) || againstMap.get(m.item?.id);
            const statusVal = m.approvalStatus || m.status?.codeValue || (typeof m.status === 'string' ? m.status : m.statusName) || '—';
            return {
              itemName: m.itemName || m.item?.nameCode || m.item?.itemName || m.itemCode || matchedAgainst?.item?.itemName || '—',
              issuedQty: matchedAgainst?.issuedQty ?? m.issuedQty ?? 0,
              consumedQty: matchedAgainst?.consumedQty ?? m.consumedQty ?? 0,
              approvedQty: m.approvedQty ?? matchedAgainst?.approvedQty ?? m.requiredQty ?? 0,
              status: statusVal,
            };
          });
        } else if (againstList.length > 0) {
          mats = againstList.map((m: any) => {
            const matchedDetail = detailMatMap.get(m.materialRequestId) || detailMatMap.get(m.id) || detailMatMap.get(m.itemId) || detailMatMap.get(m.item?.id);
            const statusVal = matchedDetail?.approvalStatus || matchedDetail?.status?.codeValue || (typeof matchedDetail?.status === 'string' ? matchedDetail?.status : '') || '—';
            return {
              itemName: m.item?.itemName || m.itemName || m.item?.itemCode || '—',
              issuedQty: m.issuedQty ?? 0,
              consumedQty: m.consumedQty ?? 0,
              approvedQty: matchedDetail?.approvedQty ?? m.approvedQty ?? m.requiredQty ?? 0,
              status: statusVal,
            };
          });
        }

        this.infoJobSheet = {
          jobSheetNumber: detail.jobSheetNumber || selected.jobSheetNumber || '—',
          vehicleNumber,
          mechanics,
          materials: mats,
        };
      },
      error: () => {
        this.loadingInfo = false;
        this.utilityService.showError(this.t('errorMessages.failedToLoadDetails', 'Failed to load details'));
        this.showInfoDialog = false;
      }
    });
  }

  extractStatus(m: any, defaultStatus = 'Pending'): string {
    if (!m) return defaultStatus;
    const s = m.status;
    if (typeof s === 'string' && s.trim()) return s.trim();
    if (s && typeof s === 'object') {
      if (s.codeValue) return s.codeValue;
      if (s.nameCode) return s.nameCode;
      if (s.name) return s.name;
      if (s.description) return s.description;
    }
    const ws = m.workStatus;
    if (typeof ws === 'string' && ws.trim()) return ws.trim();
    if (ws && typeof ws === 'object') {
      if (ws.codeValue) return ws.codeValue;
      if (ws.nameCode) return ws.nameCode;
      if (ws.name) return ws.name;
      if (ws.description) return ws.description;
    }
    if (m.statusName && typeof m.statusName === 'string' && m.statusName.trim()) return m.statusName.trim();
    if (m.statusCode && typeof m.statusCode === 'string' && m.statusCode.trim()) return m.statusCode.trim();
    if (m.approvalStatus && typeof m.approvalStatus === 'string' && m.approvalStatus.trim()) return m.approvalStatus.trim();
    return defaultStatus;
  }

  getMechanicStatusClass(status?: string): string {
    const norm = (status || '').toLowerCase().replace(/\s+/g, '');
    if (norm.includes('hold')) return 'js-status-badge--hold';
    if (norm.includes('start')) return 'js-status-badge--start';
    if (norm.includes('resume')) return 'js-status-badge--resume';
    if (norm.includes('end') || norm.includes('complet')) return 'js-status-badge--end';
    return 'js-status-badge--pending';
  }

  getMechanicStatusIcon(status?: string): string {
    const norm = (status || '').toLowerCase().replace(/\s+/g, '');
    if (norm.includes('hold')) return 'pi pi-pause-circle';
    if (norm.includes('start')) return 'pi pi-play-circle';
    if (norm.includes('resume')) return 'pi pi-refresh';
    if (norm.includes('end') || norm.includes('complet')) return 'pi pi-check-circle';
    return 'pi pi-clock';
  }

  get infoMechanicsForTable(): InfoMechanic[] {
    return (this.infoJobSheet?.mechanics || []).map((m, i) => ({ index: i + 1, ...m }));
  }

  get infoMaterialsForTable(): InfoMaterial[] {
    return (this.infoJobSheet?.materials || []).map((m, i) => ({ index: i + 1, ...m }));
  }

  onInfoDialogHide(): void {
    this.infoJobSheet = null;
  }

  // ── Operationally Close ────────────────────────────────────────────────────

  onOperationallyClose(item: any): void {
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    if (this.isCancelled(selected)) {
      this.utilityService.showWarn(this.t('errorMessages.cannotCloseCancelledJobSheet', 'Cancelled job sheets cannot be operationally closed.'));
      return;
    }

    if (this.isOperationallyClosed(selected)) {
      this.utilityService.showWarn(this.t('errorMessages.alreadyOperationallyClosed', 'Job Sheet is already operationally closed.'));
      return;
    }

    this.selectedJobSheetForClose = selected;
    this.showCloseDialog = true;
    this.loadingMaterials = true;
    this.materials = [];

    this.jobSheetService.getJobSheetDetail(selected.id).subscribe({
      next: (res: any) => {
        this.loadingMaterials = false;
        const detail = res?.data?.data || res?.data || res || {};
        if (detail.id) {
          this.selectedJobSheetForClose = { ...this.selectedJobSheetForClose, ...detail };
        }
        const rawMaterials: any[] = detail.materialRequirements || detail.materials || [];

        const isCompleted = (mat: any): boolean => {
          const code = mat?.status?.codeValue || (typeof mat?.status === 'string' ? mat.status : mat?.statusCodeValue || mat?.statusName || mat?.approvalStatus || '');
          return typeof code === 'string' && code.trim().toLowerCase() === 'completed';
        };

        this.materials = rawMaterials
          .filter((m: any) => m && m.isRemoved !== true && !isCompleted(m))
          .map((m: any) => {
            let resolvedUomName = m.uomName || '';
            if (!resolvedUomName && m.uom) {
              resolvedUomName = typeof m.uom === 'object'
                ? (m.uom.codeValue || m.uom.nameCode || m.uom.id || '')
                : String(m.uom);
            }
            if (!resolvedUomName && m.item?.uom) {
              resolvedUomName = typeof m.item.uom === 'object'
                ? (m.item.uom.codeValue || m.item.uom.nameCode || m.item.uom.id || '')
                : String(m.item.uom);
            }

            const itemNameVal = m.item?.nameCode || m.item?.itemName || m.itemName || m.make || '';
            const itemCodeVal = m.item?.itemCode || m.itemCode || m.itemId || null;
            const issuedQty = Number(m.issuedQty) || 0;
            const alreadyConsumedQty = Number(m.consumedQty) || 0;
            const rawToBeReturned = Number(m.toBeReturnedQty);
            const toBeReturnedQty = !isNaN(rawToBeReturned) && rawToBeReturned >= 0
              ? rawToBeReturned
              : Math.max(0, Number((issuedQty - alreadyConsumedQty).toFixed(4)));

            return {
              id: m.id || m.materialRequestId,
              materialRequestId: m.materialRequestId || null,
              materialRequirementId: m.id || null,
              itemName: itemNameVal,
              itemCode: itemCodeVal,
              uomName: resolvedUomName,
              requiredQty: m.requiredQty ?? 0,
              issuedQty: issuedQty,
              alreadyConsumedQty: alreadyConsumedQty,
              toBeReturnedQty: toBeReturnedQty,
              diffQty: toBeReturnedQty,
              consumedQty: 0,
              status: m.status
            };
          });
      },
      error: () => {
        this.loadingMaterials = false;
        this.utilityService.showError(this.t('errorMessages.failedToLoadDetails', 'Failed to load details'));
      }
    });
  }

  getToBeReturnedQty(mat: any): number {
    if (!mat) return 0;
    if (mat.toBeReturnedQty !== undefined && mat.toBeReturnedQty !== null) {
      const toBeReturned = Number(mat.toBeReturnedQty);
      if (!isNaN(toBeReturned)) {
        return Math.max(0, toBeReturned);
      }
    }
    const issuedQty = Number(mat.issuedQty) || 0;
    const consumedQty = Number(mat.alreadyConsumedQty ?? mat.consumedQty) || 0;
    return Math.max(0, Number((issuedQty - consumedQty).toFixed(4)));
  }

  isCloseOperationallyDisabled(): boolean {
    if (this.submittingClose || this.loadingMaterials) return true;
    if (!this.materials || this.materials.length === 0) return false;
    return this.materials.some(m => this.isConsumedQtyInvalid(m));
  }

  submitOperationallyClose(): void {
    if (this.isCloseOperationallyDisabled()) return;

    const invalidMat = this.materials.find(m => m.consumedQty === null || m.consumedQty === undefined || m.consumedQty < 0);
    if (invalidMat) {
      this.utilityService.showError(this.t('errorMessages.consumedQtyNonNegative', 'Consumed quantity must be greater than or equal to 0'));
      return;
    }

    const exceedsToBeReturned = this.materials.find(m => {
      const maxAllowed = this.getToBeReturnedQty(m);
      return (Number(m.consumedQty) || 0) > maxAllowed;
    });
    if (exceedsToBeReturned) {
      this.utilityService.showError(this.t('errorMessages.consumedQtyExceedsToBeReturned', 'Consumed quantity cannot exceed to-be-returned quantity.'));
      return;
    }

    const exceedsIssued = this.materials.find(m => {
      const alreadyConsumed = Number(m.alreadyConsumedQty) || 0;
      const userEntered = Number(m.consumedQty) || 0;
      return (alreadyConsumed + userEntered) > (Number(m.issuedQty) || 0);
    });
    if (exceedsIssued) {
      this.utilityService.showError(this.t('errorMessages.consumedQtyExceedsIssued', 'Consumed quantity cannot be greater than issued quantity.'));
      return;
    }

    const payload = {
      materials: this.materials.map(m => {
        const alreadyConsumed = Number(m.alreadyConsumedQty) || 0;
        const userEntered = Number(m.consumedQty) || 0;
        const totalConsumedQty = Number((alreadyConsumed + userEntered).toFixed(4));

        if (m.materialRequirementId) {
          return {
            id: m.materialRequirementId,
            consumedQty: totalConsumedQty
          };
        } else if (m.materialRequestId) {
          return {
            materialRequestId: m.materialRequestId,
            consumedQty: totalConsumedQty
          };
        } else {
          return {
            id: m.id,
            consumedQty: totalConsumedQty
          };
        }
      })
    };

    const id = this.selectedJobSheetForClose.id;
    this.submittingClose = true;

    this.jobSheetService.closeJobSheet(id, payload).subscribe({
      next: () => {
        this.utilityService.showSuccess(this.t('info.jobSheetClosedOperationally', 'Job Sheet operationally closed successfully.'));
        this.showCloseDialog = false;
        this.submittingClose = false;
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.submittingClose = false;
        const errMsg = err?.error?.message || err?.message || this.t('errorMessages.failedToCloseJobSheet', 'Failed to close Job Sheet.');
        this.utilityService.showError(errMsg);
      }
    });
  }

  isConsumedQtyInvalid(mat: any): boolean {
    if (!mat) return false;
    if (mat.consumedQty === null || mat.consumedQty === undefined) return true;
    const val = Number(mat.consumedQty);
    if (isNaN(val) || val < 0) return true;
    const maxAllowed = this.getToBeReturnedQty(mat);
    return val > maxAllowed;
  }

  getConsumedQtyErrorMessage(mat: any): string {
    if (!mat) return '';
    if (mat.consumedQty === null || mat.consumedQty === undefined) {
      return this.t('errorMessages.consumedQtyRequired', 'Consumed quantity is required and must be greater than or equal to 0');
    }
    const val = Number(mat.consumedQty);
    if (isNaN(val) || val < 0) {
      return this.t('errorMessages.consumedQtyNonNegative', 'Consumed quantity must be greater than or equal to 0');
    }
    const maxAllowed = this.getToBeReturnedQty(mat);
    if (val > maxAllowed) {
      return this.t('errorMessages.consumedQtyExceedsToBeReturned', 'Consumed quantity cannot exceed to-be-returned quantity.');
    }
    return '';
  }

  onCloseDialogHide(): void {
    this.selectedJobSheetForClose = null;
    this.materials = [];
  }

  // ── Cancel Job Sheet ───────────────────────────────────────────────────────

  onCancelJobSheet(item: any): void {
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    if (this.isCancelled(selected)) {
      this.utilityService.showWarn(this.t('errorMessages.alreadyCancelledJobSheet', 'Job Sheet is already cancelled.'));
      return;
    }

    if (this.isOperationallyClosed(selected)) {
      this.utilityService.showWarn(this.t('errorMessages.cannotCancelOperationallyClosedJobSheet', 'Operationally Closed job sheets cannot be cancelled.'));
      return;
    }

    this.selectedJobSheetForCancel = selected;
    this.cancelRemarks = '';
    this.cancelRemarksSubmitted = false;
    this.showCancelDialog = true;
  }

  submitCancelJobSheet(): void {
    if (!this.cancelRemarks || !this.cancelRemarks.trim()) {
      this.cancelRemarksSubmitted = true;
      this.utilityService.showWarn(this.t('errorMessages.remarksRequired', 'Remarks are required for cancellation.'));
      return;
    }

    if (!this.selectedJobSheetForCancel?.id) return;

    const id = this.selectedJobSheetForCancel.id;
    this.isCancellingJobSheet = true;
    const payload = {
      remarks: this.cancelRemarks.trim()
    };

    this.jobSheetService.cancelJobSheet(id, payload).subscribe({
      next: () => {
        this.utilityService.showSuccess(this.t('info.jobSheetCancelled', 'Job Sheet cancelled successfully.'));
        this.showCancelDialog = false;
        this.isCancellingJobSheet = false;
        this.selectedJobSheetForCancel = null;
        this.cancelRemarks = '';
        this.cancelRemarksSubmitted = false;
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.isCancellingJobSheet = false;
        const errMsg = err?.error?.message || err?.message || this.t('errorMessages.failedToCancelJobSheet', 'Failed to cancel Job Sheet.');
        this.utilityService.showError(errMsg);
      }
    });
  }

  onCancelDialogHide(): void {
    this.selectedJobSheetForCancel = null;
    this.cancelRemarks = '';
    this.cancelRemarksSubmitted = false;
  }
}
