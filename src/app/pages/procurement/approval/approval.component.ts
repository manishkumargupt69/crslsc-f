import { TranslationService } from '@/core/i18n/translation.service';
import { Component, ViewEncapsulation, inject, OnDestroy, OnInit, ViewChild, ElementRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { UtilityService } from '../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ProcurementService } from '../procurement.service';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { CommonModule } from '@angular/common';
import { ContractFormComponent } from '@/pages/masterData/creditControl/customer-contract/customer-contract/contract-form/contract-form.component';
import { MasterFormComponent } from '@/shared/master-form.component';
import { GsrnFormComponent } from '../gsrn/gsrn-form/gsrn-form.component';
import { JobSheetFormComponent } from '@/pages/fleet-maintenance/job-sheet-managment/job-sheet-form/job-sheet-form.component';
import { TableModule } from 'primeng/table';
import { JobSheetFormService } from '@/pages/fleet-maintenance/job-sheet-managment/job-sheet-form.service';
import { OrmFormComponent } from '@/pages/fleet-maintenance/orm/orm-form/orm-form.component';
import { TripViewDialogComponent } from '@/pages/masterData/fleet/trip/trip-view-dialog/trip-view-dialog.component';
import { TripAdvanceRequestFormComponent } from '@/pages/operations/Fleet-operations/Trip-Advance-Request/trip-advance-request-form/trip-advance-request-form.component';
import { RepairOrderFormComponent } from '@/pages/fleet-maintenance/tyre-fleet-managment/repair-order-management/repair-order-form/repair-order-form.component';
import { TripExpensesFormComponent } from '@/pages/operations/Fleet-operations/trip-expenses/trip-expenses-form/trip-expenses-form.component';
import { GatePassFormComponent } from '@/pages/fleet-maintenance/tyre-fleet-managment/gate-pass/gate-pass-form/gate-pass-form.component';
import { OrderBillFormComponent } from '@/pages/fleet-maintenance/tyre-fleet-managment/order-bill-form/order-bill-form.component';
import { PRFormComponent } from '../purchaserequisition/p-rform/p-rform.component';
import { PoFormComponent } from '../po/po-form/po-form.component';
import { MaterialRequestFormComponent } from '../material-request/material-request-form/material-request-form.component';
import { SessionContextService } from '@/core/session/session-context.service';

export interface Approval {
  id: string;
  level: string;
  status: string;
  createdAt: string;
  amount?: number | null;
  approvedAmount?: number | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  approvedById?: string | null;
  rejectedBy?: string | null;
  rejectedAt?: string | null;
  rejectedById?: string | null;
  remarks?: string | null;
  documentName?: string | null;
  [key: string]: any;
}

@Component({
  selector: 'app-approval',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ButtonModule,
    CommonModule,
    ContractFormComponent,
    MasterFormComponent,
    FormsModule,
    InputTextModule,
    InputNumberModule,
    GsrnFormComponent,
    JobSheetFormComponent,
    OrmFormComponent,
    TripViewDialogComponent,
    TripAdvanceRequestFormComponent,
    RepairOrderFormComponent,
    TripExpensesFormComponent,
    GatePassFormComponent,
    OrderBillFormComponent,
    PRFormComponent,
    PoFormComponent,
    MaterialRequestFormComponent,
    TableModule],
  templateUrl: './approval.component.html',
  styleUrl: './approval.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class ApprovalComponent implements OnInit, OnDestroy {

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private process_Service = inject(ProcurementService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private formEvents = inject(MasterFormEventsService);
  private roleManagementService = inject(RoleManagementService);
  private route = inject(ActivatedRoute);
  private jobSheetService = inject(JobSheetFormService);
  private sessionContext = inject(SessionContextService, { optional: true });
  private destroy$ = new Subject<void>();

  showAddApproval = true;
  showRejectApproval = true;
  selectedRow: any = null;
  selectedHyperlinkRow: any = null;
  openHyperlinkDialog = false;
  fromPage = '';
  masterType = '';
  returnUrl = this.router.url;
  showRemarksDialog = false;
  remarks = '';
  approvalAmount: number | null = null;
  maxApprovalAmount: number = 0;
  dialogType: 'approve' | 'reject' = 'approve';
  loadingApprovals = false;
  documentApprovalFlows: Approval[][] = [];
  documentApprovals: Approval[] = [];
  selectedDocumentName = '';
  selectedLevel = '';
  private selectedId = '';
  @ViewChild('levelsScrollContainer') levelsScrollContainer?: ElementRef<HTMLDivElement>;

  showTripViewDialog = false;
  tripViewId = '';

  showJobSheetApprovalDialog = false;
  loadingJobSheetDetails = false;
  jobSheetMaterials: any[] = [];
  isJobSheetMaterialsInvalid = false;
  currentJobSheetRow: any = null;

  // Raise PR modal state
  showRaisePrModal = false;
  prPrefillDate: Date = new Date();
  prPrefillBranchId: string | null = null;
  prPrefillBranchOption: { id: string; nameCode: string } | null = null;
  prPrefillItemGroupId: string | null = null;
  prPrefillItemGroupOption: { id: string; nameCode: string } | null = null;
  prPrefillDetails: any[] = [];

  // Table & Data Properties
  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };

  // Permission & UI Controls
  showView = false;
  showAdd = false;
  showEdit = false;
  showDelete = false;
  role: any;
  moduleName = '';
  componentName = '';
  columnDefs: any[] = [];

  defaultColDef = {
    resizable: true,
    editable: false,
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

  exportFn = (payload: any) => {
    const finalPayload = { ...this.buildPayload(payload), tableName: 'APPROVAL' };
    return this.process_Service.getApprovalList(finalPayload);
  };

  // ── Computed permission ────────────────────────────────────────────
  get enableApproval() {
    const selected = this.selectedRow;
    if (Array.isArray(selected)) {
      return (
        selected.length === 1 &&
        selected[0]?.status?.toUpperCase() !== 'REJECTED' &&
        selected[0]?.status?.toUpperCase() !== 'APPROVED'
      );
    } else if (selected) {
      return (
        selected.status?.toUpperCase() !== 'APPROVED' &&
        selected.status?.toUpperCase() !== 'REJECTED'
      );
    }
    return false;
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
    this.role = JSON.parse(localStorage.getItem('selectedRole') || '{}');
    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Selection ──────────────────────────────────────────────────────
  onSelectionChange(selected: any) {
    this.selectedRow = selected;
  }

  onHyperLinkClicked(row: any) {
    this.selectedHyperlinkRow = structuredClone(row);
    if (this.selectedHyperlinkRow.id) {
      this.fromPage = row.documentType?.codeValue || '';

      let documentId = '';
      this.masterType = '';

      switch (this.fromPage?.toLowerCase()) {
        case 'contract':
          documentId = this.selectedHyperlinkRow.contractId;
          this.masterType = 'Contract';
          break;

        case 'po':
          documentId = this.selectedHyperlinkRow.poId || this.selectedHyperlinkRow.purchaseOrderId || this.selectedHyperlinkRow.documentId || this.selectedHyperlinkRow.id;
          this.masterType = 'po';
          break;

        case 'pr':
          documentId = this.selectedHyperlinkRow.prId || this.selectedHyperlinkRow.purchaseRequisitionId || this.selectedHyperlinkRow.requisitionId || this.selectedHyperlinkRow.documentId || this.selectedHyperlinkRow.id;
          this.masterType = 'PR';
          break;

        case 'rfq':
          documentId = this.selectedHyperlinkRow.rfqId;
          this.masterType = 'rfq';
          break;

        case 'vendor':
          documentId = this.selectedHyperlinkRow.vendorId;
          this.masterType = 'vendor';
          break;

        case 'gsrn':
          documentId = this.selectedHyperlinkRow.gsrnId;
          this.masterType = 'GSRN';
          break;

        case 'orm':
          documentId = this.selectedHyperlinkRow.ormId;
          this.masterType = 'orm';
          break;

        case 'trip advance request':
        case 'trip advance requestst':
          documentId = this.selectedHyperlinkRow.tripAdvanceRequestId || this.selectedHyperlinkRow.id;
          this.masterType = 'tripAdvance';
          break;

        case 'trip': {
          const tripDocId = this.selectedHyperlinkRow.tripId;
          if (!tripDocId) {
            return this.utilityService.showInfo(`No valid Trip Id found.`);
          }
          this.tripViewId = tripDocId;
          this.showTripViewDialog = true;
          return;
        }

        case 'trip expense request':
          documentId = this.selectedHyperlinkRow.tripExpenseId || this.selectedHyperlinkRow.id;
          this.masterType = 'tripExpense';
          break;

        case 'jobsheet':
          documentId = this.selectedHyperlinkRow.jobSheetId;
          // this.masterType = 'jobsheet';
          break;

        case 'materialrequest':
        case 'material request':
        case 'material_request':
        case 'mr':
          documentId = this.selectedHyperlinkRow.materialRequestId || this.selectedHyperlinkRow.mrId || this.selectedHyperlinkRow.documentId || this.selectedHyperlinkRow.id;
          this.masterType = 'MaterialRequest';
          break;

        case 'repair order':
        case 'repairorder':
          documentId = this.selectedHyperlinkRow.repairOrderId || this.selectedHyperlinkRow.id;
          this.masterType = 'repairOrder';
          break;

        case 'gatepass':
        case 'gate pass':
        case 'gate_pass':
          documentId = this.selectedHyperlinkRow.gatePassId || this.selectedHyperlinkRow.gatepassId || this.selectedHyperlinkRow.id;
          this.masterType = 'gatePass';
          break;

        case 'tyreorder':
        case 'tyre order':
        case 'tyre_order':
        case 'orderbill':
        case 'order bill':
          documentId = this.selectedHyperlinkRow.orderTyreId || this.selectedHyperlinkRow.tyreOrderId || this.selectedHyperlinkRow.orderBillId || this.selectedHyperlinkRow.tyreOrderBillId || this.selectedHyperlinkRow.orderId || this.selectedHyperlinkRow.id;
          this.masterType = 'tyreOrder';
          break;

        default:
          documentId = '';
          this.masterType = '';
      }

      this.selectedHyperlinkRow = {
        ...this.selectedHyperlinkRow,
        id: documentId || ''
      };

      if (!this.selectedHyperlinkRow.id) {
        return this.utilityService.showInfo(
          this.t('info.noValidDocumentIdFound', `No valid Document Id found for ${this.fromPage}.`, { page: this.fromPage })
        );
      }

      this.openHyperlinkDialog = true;
    }
  }

  closeDialog(): void {
    this.openHyperlinkDialog = false;
    this.masterType = '';
    this.selectedHyperlinkRow = null;
  }

  closeTripViewDialog(): void {
    this.showTripViewDialog = false;
    this.tripViewId = '';
  }

  onAddApproval() {
    let id = '';
    let row: any = null;

    if (Array.isArray(this.selectedRow)) {
      if (this.selectedRow.length !== 1) {
        this.utilityService.showWarn(
          this.t('errorMessages.selectRowToApprove', 'Please select exactly one row to approve.')
        );
        return;
      }
      row = this.selectedRow[0];
      id = row?.id;
    } else {
      row = this.selectedRow;
      id = row?.id;
    }

    if (!id) {
      this.utilityService.showWarn(
        this.t('errorMessages.noRowSelection', 'No row selected for approval.')
      );
      return;
    }

    this.selectedId = id;

    const docTypeCode = row?.documentType?.codeValue || '';
    if (this.isJobSheetDoc(row)) {
      const jobSheetId = row?.jobSheetId;
      if (!jobSheetId) {
        this.utilityService.showError(this.t('errorMessages.noValidJobSheetId', 'No valid Job Sheet ID found for approval.'));
        return;
      }
      this.dialogType = 'approve';
      this.showJobSheetApprovalDialog = true;
      this.loadingJobSheetDetails = true;
      this.jobSheetMaterials = [];
      this.isJobSheetMaterialsInvalid = false;
      this.remarks = '';
      this.currentJobSheetRow = row;

      const payload = {
        select: {
          "locationId": true,
          "locationName": true,
          materialRequirements: {
            where: {
              status: 'Pending'
            },
            include: {
              itemGroup: {
                select: {
                  id: true,
                  itemGroupName: true,
                  nameCode: true
                }
              },
              itemSubGroup: {
                select: {
                  id: true,
                  nameCode: true
                }
              },
              item: {
                select: {
                  nameCode: true,
                  itemName: true,
                  id: true
                }
              }
            },
            orderBy: {
              lineNo: 'asc'
            }
          }
        }
      };

      this.jobSheetService.getJobSheetDetail(jobSheetId, payload).subscribe({
        next: (response) => {
          this.loadingJobSheetDetails = false;
          const detail = response?.data?.data || response?.data || response || {};
          // Merge location from the detail response so openRaisePrModal can read it
          if (detail.locationId) {
            this.currentJobSheetRow = {
              ...this.currentJobSheetRow,
              locationId: detail.locationId,
              locationName: detail.locationName ?? this.currentJobSheetRow?.locationName ?? null
            };
          }
          const materialsList = detail?.materialRequirements || detail?.materials || [];
          this.jobSheetMaterials = materialsList.map((m: any) => {
            const itemName = m.itemName || m.item?.nameCode || m.item?.itemName || 'Unknown Item';
            const requiredQty = m.requiredQty ?? 0;
            const availableQty = m.availableQty ?? m.stockQty ?? 0;
            const approvedQty = m.approvedQty || requiredQty;

            return {
              id: m.id,
              itemName,
              requiredQty,
              availableQty,
              approvedQty,
              // Preserve full nested data for PR prefill
              itemGroupId: m.itemGroupId ?? null,
              itemGroup: m.itemGroup ?? null,
              itemSubGroupId: m.itemSubGroupId ?? null,
              itemSubGroup: m.itemSubGroup ?? null,
              itemId: m.itemId ?? null,
              item: m.item ?? null,
              uom: m.uom ?? m.item?.uom ?? null
            };
          });
          this.validateJobSheetMaterials();
        },
        error: (err) => {
          this.loadingJobSheetDetails = false;
          this.showJobSheetApprovalDialog = false;
          this.utilityService.showError(this.t('errorMessages.failedToFetchJobSheetDetails', 'Failed to fetch Job Sheet details.'));
        }
      });
    } else if (this.isMaterialRequestDoc(row)) {
      const materialRequestId = row?.materialRequestId || row?.mrId || row?.documentId || row?.id;
      if (!materialRequestId) {
        this.utilityService.showError(this.t('errorMessages.noValidMaterialRequestId', 'No valid Material Request ID found for approval.'));
        return;
      }
      this.dialogType = 'approve';
      this.showJobSheetApprovalDialog = true;
      this.loadingJobSheetDetails = true;
      this.jobSheetMaterials = [];
      this.isJobSheetMaterialsInvalid = false;
      this.remarks = '';
      this.currentJobSheetRow = row;

      const payload = {
        include: {
          department: { select: { id: true, nameCode: true, name: true } },
          store: { select: { id: true, storeName: true } },
          materialRequestDetails: {
            include: {
              itemGroup: { select: { id: true, nameCode: true, itemGroupName: true } },
              itemSubGroup: { select: { id: true, nameCode: true, itemSubGroupName: true } },
              item: { select: { id: true, nameCode: true, itemCode: true, uom: true, itemName: true, itemDescription: true } }
            }
          }
        }
      };

      this.process_Service.detailMaterialRequest(materialRequestId, payload).subscribe({
        next: (response) => {
          const detail = response?.data?.data || response?.data || response || {};
          const locationId = detail.branchId || detail.locationId || detail.store?.locationId || this.currentJobSheetRow?.locationId || this.sessionContext?.branchId() || null;
          const locationName = detail.store?.storeName || detail.locationName || this.currentJobSheetRow?.locationName || null;
          const storeId = detail.storeId || detail.store?.id || null;

          if (locationId) {
            this.currentJobSheetRow = {
              ...this.currentJobSheetRow,
              locationId,
              locationName
            };
          }
          if (detail.itemGroupId || detail.itemGroup) {
            this.currentJobSheetRow = {
              ...this.currentJobSheetRow,
              itemGroupId: detail.itemGroupId || detail.itemGroup?.id,
              itemGroup: detail.itemGroup
            };
          }
          const materialsList = detail?.materialRequestDetails || detail?.materials || detail?.details || [];

          if (!materialsList || materialsList.length === 0) {
            this.loadingJobSheetDetails = false;
            this.jobSheetMaterials = [];
            this.validateJobSheetMaterials();
            return;
          }

          const itemsToQuery = materialsList
            .filter((m: any) => Boolean(m.itemId))
            .map((m: any) => ({
              itemId: m.itemId,
              stockStatusId: m.stockStatusId,
              inventoryStatusId: m.inventoryStatusId
            }));

          if (itemsToQuery.length === 0) {
            this.loadingJobSheetDetails = false;
            this.jobSheetMaterials = materialsList.map((m: any) => ({
              id: m.id,
              itemName: m.itemName || m.item?.nameCode || m.item?.itemName || 'Unknown Item',
              requiredQty: m.requestedQty ?? m.requiredQty ?? 0,
              requestedQty: m.requestedQty ?? m.requiredQty ?? 0,
              availableQty: m.availableQty ?? m.stockQty ?? 0,
              approvedQty: m.approvedQty || (m.requestedQty ?? m.requiredQty ?? 0),
              itemGroupId: m.itemGroupId ?? detail.itemGroupId ?? null,
              itemGroup: m.itemGroup ?? detail.itemGroup ?? null,
              itemSubGroupId: m.itemSubGroupId ?? null,
              itemSubGroup: m.itemSubGroup ?? null,
              itemId: m.itemId ?? null,
              item: m.item ?? null,
              uom: m.uom ?? m.item?.uom ?? null
            }));
            this.validateJobSheetMaterials();
            this.resolveMissingItemGroups(this.jobSheetMaterials);
            return;
          }

          this.process_Service.getCombinedOnHandQty({
            locationId,
            storeId,
            items: itemsToQuery
          }).subscribe({
            next: (res: any) => {
              this.loadingJobSheetDetails = false;
              const dataArray = Array.isArray(res?.data?.data)
                ? res.data.data
                : Array.isArray(res?.data)
                  ? res.data
                  : Array.isArray(res)
                    ? res
                    : [];

              this.jobSheetMaterials = materialsList.map((m: any) => {
                const itemRecords = dataArray.filter((rec: any) => {
                  const recItemId = rec.itemId || rec.item?.id;
                  const matchesItem = recItemId === m.itemId;
                  const matchesStockStatus = !m.stockStatusId || !rec.stockStatusId || rec.stockStatusId === m.stockStatusId;
                  const matchesInvStatus = !m.inventoryStatusId || !rec.inventoryStatusId || rec.inventoryStatusId === m.inventoryStatusId;
                  return matchesItem && matchesStockStatus && matchesInvStatus;
                });

                let availableQty = 0;
                if (itemRecords.length > 0) {
                  availableQty = itemRecords.reduce((acc: number, item: any) => {
                    const q = item?.stockQty ?? item?.availableQty ?? item?.stockQuantity ?? 0;
                    return acc + (Number(q) || 0);
                  }, 0);
                } else if (m.availableQty !== undefined && m.availableQty !== null) {
                  availableQty = Number(m.availableQty) || 0;
                }

                const itemName = m.itemName || m.item?.nameCode || m.item?.itemName || 'Unknown Item';
                const requiredQty = m.requestedQty ?? m.requiredQty ?? 0;
                const approvedQty = m.approvedQty || requiredQty;

                return {
                  id: m.id,
                  itemName,
                  requiredQty,
                  requestedQty: m.requestedQty ?? m.requiredQty ?? 0,
                  availableQty,
                  approvedQty,
                  itemGroupId: m.itemGroupId ?? detail.itemGroupId ?? null,
                  itemGroup: m.itemGroup ?? detail.itemGroup ?? null,
                  itemSubGroupId: m.itemSubGroupId ?? null,
                  itemSubGroup: m.itemSubGroup ?? null,
                  itemId: m.itemId ?? null,
                  item: m.item ?? null,
                  uom: m.uom ?? m.item?.uom ?? null
                };
              });
              this.validateJobSheetMaterials();
              this.resolveMissingItemGroups(this.jobSheetMaterials);
            },
            error: () => {
              this.loadingJobSheetDetails = false;
              this.jobSheetMaterials = materialsList.map((m: any) => {
                const itemName = m.itemName || m.item?.nameCode || m.item?.itemName || 'Unknown Item';
                const requiredQty = m.requestedQty ?? m.requiredQty ?? 0;
                const availableQty = m.availableQty ?? m.stockQty ?? 0;
                const approvedQty = m.approvedQty || requiredQty;

                return {
                  id: m.id,
                  itemName,
                  requiredQty,
                  requestedQty: m.requestedQty ?? m.requiredQty ?? 0,
                  availableQty,
                  approvedQty,
                  itemGroupId: m.itemGroupId ?? detail.itemGroupId ?? null,
                  itemGroup: m.itemGroup ?? detail.itemGroup ?? null,
                  itemSubGroupId: m.itemSubGroupId ?? null,
                  itemSubGroup: m.itemSubGroup ?? null,
                  itemId: m.itemId ?? null,
                  item: m.item ?? null,
                  uom: m.uom ?? m.item?.uom ?? null
                };
              });
              this.validateJobSheetMaterials();
              this.resolveMissingItemGroups(this.jobSheetMaterials);
            }
          });
        },
        error: (err) => {
          this.loadingJobSheetDetails = false;
          this.showJobSheetApprovalDialog = false;
          this.utilityService.showError(this.t('errorMessages.failedToFetchMaterialRequestDetails', 'Failed to fetch Material Request details.'));
        }
      });
    } else {
      this.maxApprovalAmount = Number(row?.amount ?? row?.approvedAmount) || 0;
      this.approvalAmount = this.maxApprovalAmount;
      this.dialogType = 'approve';
      this.showRemarksDialog = true;
      this.loadDocumentApprovals(row);
    }
  }

  onRejectApproval() {
    let id = '';
    let row: any = null;

    if (Array.isArray(this.selectedRow)) {
      if (this.selectedRow.length !== 1) {
        this.utilityService.showWarn(
          this.t('errorMessages.rejectApproval', 'Please select exactly one row to reject.')
        );
        return;
      }
      row = this.selectedRow[0];
      id = row?.id;
    } else {
      row = this.selectedRow;
      id = row?.id;
    }

    if (!id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToReject', 'No row selected for reject.')
      );
      return;
    }

    this.selectedId = id;
    this.approvalAmount = null;
    this.maxApprovalAmount = 0;
    this.dialogType = 'reject';
    this.showRemarksDialog = true;
    this.loadDocumentApprovals(row);
  }

  submitRemarks() {
    if (!this.remarks || this.remarks.trim() === '') {
      this.utilityService.showWarn(
        this.t('errorMessages.remarksRequired', 'Remarks are mandatory.')
      );
      return;
    }

    if (this.showApprovalAmountField) {
      if (this.isApprovalAmountInvalid()) {
        this.utilityService.showWarn(
          this.t('errorMessages.approvalAmountRequired', 'Approval amount is mandatory.')
        );
        return;
      }
      if (this.isApprovalAmountExceeded()) {
        this.utilityService.showWarn(
          this.t('errorMessages.approvalAmountExceeded', 'Approval amount cannot exceed original amount.')
        );
        return;
      }
    }

    const row = Array.isArray(this.selectedRow) ? this.selectedRow[0] : this.selectedRow;
    const docTypeCode = row?.documentType?.codeValue || '';

    const payload: any = {
      remarks: this.remarks
    };

    if (this.isJobSheetDoc(row) || this.isMaterialRequestDoc(row)) {
      payload.materialApprovals = [];
    } else {
      payload.approvedAmount = this.showApprovalAmountField ? (this.approvalAmount ?? 0) : 0;
    }

    if (this.dialogType === 'approve') {
      this.process_Service.approveById(this.selectedId, payload).subscribe({
        next: (response) => {
          if (response?.status === 'error') {
            this.utilityService.showError(response?.message || this.t('errorMessages.approvalFailed', 'Approval failed.'));
          } else {
            this.utilityService.showSuccess(response?.message || this.t('common.approvedSuccessfully', 'Approved successfully.'));
            this.getData(this.lastPayload);
          }
          this.closeRemarksDialog();
        },
        error: (err) => {
          this.closeRemarksDialog();
        }
      });
    } else {
      this.process_Service.rejectById(this.selectedId, payload).subscribe({
        next: (response) => {
          if (response?.status === 'error') {
            this.utilityService.showError(response?.message);
          } else {
            this.utilityService.showSuccess(response?.message || this.t('common.rejectedSuccessfully', 'Rejected successfully.'));
            this.getData(this.lastPayload);
          }
          this.closeRemarksDialog();
        },
        error: (err) => {
          this.utilityService.showError(err?.error?.message);
          this.closeRemarksDialog();
        }
      });
    }
  }

  closeRemarksDialog() {
    this.showRemarksDialog = false;
    this.remarks = '';
    this.approvalAmount = null;
    this.maxApprovalAmount = 0;
    this.selectedId = '';
    this.selectedDocumentName = '';
    this.selectedLevel = '';
    this.documentApprovalFlows = [];
    this.documentApprovals = [];
    this.loadingApprovals = false;
  }

  getApprovalCycles(approvals: Approval[]): Approval[][] {
    if (!Array.isArray(approvals) || approvals.length === 0) return [];

    const getTime = (dateStr: string | null | undefined): number => {
      if (!dateStr) return 0;
      const time = new Date(dateStr).getTime();
      if (!isNaN(time)) return time;
      const isoTime = new Date(String(dateStr).replace(' ', 'T')).getTime();
      return !isNaN(isoTime) ? isoTime : 0;
    };

    const parseNum = (lvl: string | null | undefined): number => {
      const match = (lvl || '').match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    };

    // Sort by createdAt: "2026-09-24 18:31:10" (oldest to newest)
    const sorted = [...approvals].sort(
      (a, b) => getTime(a.createdAt) - getTime(b.createdAt)
    );

    const cycles: Approval[][] = [];
    let currentCycle: Approval[] = [];

    for (const approval of sorted) {
      if (!approval?.level) continue;
      const level = approval.level.toUpperCase();

      // If this level already exists in the current cycle, start a new cycle.
      if (currentCycle.some(x => x.level?.toUpperCase() === level)) {
        cycles.push(currentCycle);
        currentCycle = [];
      }

      currentCycle.push(approval);
    }

    // Add last cycle
    if (currentCycle.length > 0) {
      cycles.push(currentCycle);
    }

    // Sort levels within each cycle sequentially: L1, L2, L3...
    return cycles.map(cycle =>
      [...cycle].sort((a, b) => parseNum(a.level) - parseNum(b.level))
    );
  }

  getLatestUniqueLevels(approvals: Approval[]): Approval[][] {
    return this.getApprovalCycles(approvals);
  }

  getRejectedItem(flow: Approval[]): Approval | null {
    if (!Array.isArray(flow) || flow.length === 0) return null;
    const rejected = flow.filter(item => this.isLevelRejected(item));
    if (rejected.length === 0) return flow[flow.length - 1];
    if (rejected.length === 1) return rejected[0];

    const getTime = (dateStr: string | null | undefined): number => {
      if (!dateStr) return 0;
      const time = new Date(dateStr).getTime();
      if (!isNaN(time)) return time;
      const isoTime = new Date(String(dateStr).replace(' ', 'T')).getTime();
      return !isNaN(isoTime) ? isoTime : 0;
    };
    const parseNum = (lvl: string | null | undefined): number => {
      const match = (lvl || '').match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    };

    return [...rejected].sort((a, b) => {
      const timeA = getTime(a.rejectedAt || a.createdAt);
      const timeB = getTime(b.rejectedAt || b.createdAt);
      if (timeB !== timeA) return timeB - timeA;
      return parseNum(b.level) - parseNum(a.level);
    })[0];
  }

  getOldCycleNode(flow: Approval[]): Approval | null {
    if (!Array.isArray(flow) || flow.length === 0) return null;
    if (this.isFlowRejected(flow)) {
      return this.getRejectedItem(flow) || flow[flow.length - 1];
    }
    return flow[flow.length - 1];
  }

  loadDocumentApprovals(row: any): void {
    const { docType, docId, docName, level } = this.getDocumentInfo(row);
    this.selectedDocumentName = docName;
    this.selectedLevel = level;
    this.documentApprovalFlows = [];
    this.documentApprovals = [];

    if (!docId || !docType) {
      this.loadingApprovals = false;
      return;
    }

    this.loadingApprovals = true;
    this.process_Service.getDocumentApprovals(docType, docId).subscribe({
      next: (response) => {
        this.loadingApprovals = false;
        let list: any[] = [];
        if (Array.isArray(response?.data?.data?.approvals)) {
          list = response.data.data.approvals;
        } else if (Array.isArray(response?.data?.approvals)) {
          list = response.data.approvals;
        } else if (Array.isArray(response?.approvals)) {
          list = response.approvals;
        } else if (Array.isArray(response?.data?.data)) {
          list = response.data.data;
        } else if (Array.isArray(response?.data)) {
          list = response.data;
        }

        this.documentApprovalFlows = this.getApprovalCycles(list);
        this.documentApprovals = this.documentApprovalFlows.flat();
        this.scrollToCurrentLevel();
      },
      error: () => {
        this.loadingApprovals = false;
        this.documentApprovalFlows = [];
        this.documentApprovals = [];
      }
    });
  }

  private getDocumentInfo(row: any): { docType: string; docId: string; docName: string; level: string } {
    const rawType = (row?.documentType?.codeValue || row?.documentType?.nameCode || row?.documentType || '').toString();
    const type = rawType.toLowerCase().replace(/[\s_-]/g, '');
    let docId = '';

    switch (type) {
      case 'contract':
      case 'customercontract':
        docId = row?.contractId;
        break;
      case 'po':
      case 'purchaseorder':
        docId = row?.poId || row?.purchaseOrderId || row?.documentId;
        break;
      case 'pr':
      case 'purchaserequisition':
        docId = row?.prId || row?.purchaseRequisitionId || row?.requisitionId || row?.documentId;
        break;
      case 'rfq':
        docId = row?.rfqId || row?.documentId;
        break;
      case 'vendor':
        docId = row?.vendorId || row?.documentId;
        break;
      case 'gsrn':
        docId = row?.gsrnId || row?.documentId;
        break;
      case 'orm':
        docId = row?.ormId || row?.documentId;
        break;
      case 'tripadvancerequest':
      case 'tripadvancerequestst':
      case 'tripadvance':
        docId = row?.tripAdvanceRequestId || row?.documentId;
        break;
      case 'trip':
        docId = row?.tripId || row?.documentId;
        break;
      case 'tripexpenserequest':
      case 'tripexpense':
      case 'tripexpenses':
        docId = row?.tripExpenseId || row?.documentId;
        break;
      case 'jobsheet':
        docId = row?.jobSheetId || row?.documentId;
        break;
      case 'materialrequest':
      case 'mr':
        docId = row?.materialRequestId || row?.mrId || row?.documentId;
        break;
      case 'repairorder':
        docId = row?.repairOrderId || row?.documentId;
        break;
      case 'gatepass':
        docId = row?.gatePassId || row?.gatepassId || row?.documentId;
        break;
      case 'tyreorder':
      case 'orderbill':
        docId = row?.orderTyreId || row?.tyreOrderId || row?.orderBillId || row?.tyreOrderBillId || row?.orderId || row?.documentId;
        break;
      default:
        docId = row?.documentId || '';
    }

    if (!docId) {
      docId = row?.prId || row?.poId || row?.contractId || row?.vendorId || row?.gsrnId ||
        row?.ormId || row?.jobSheetId || row?.tripExpenseId || row?.tripId ||
        row?.tripAdvanceRequestId || row?.repairOrderId || row?.gatePassId ||
        row?.orderTyreId || row?.materialRequestId || row?.documentId || '';
    }

    return {
      docType: rawType,
      docId: docId || '',
      docName: row?.documentName || '',
      level: row?.level || ''
    };
  }

  isCurrentLevel(item: any, isLatestFlow: boolean = true): boolean {
    if (this.selectedId && item.id === this.selectedId) return true;
    if (isLatestFlow && this.selectedLevel && item.level && item.level.toUpperCase() === this.selectedLevel.toUpperCase()) {
      return true;
    }
    return false;
  }

  isLevelApproved(item: any): boolean {
    const st = (item?.status || '').toUpperCase();
    return st === 'APPROVED' || st === 'APPROVE';
  }

  isLevelRejected(item: any): boolean {
    const st = (item?.status || '').toUpperCase();
    return st === 'REJECTED' || st === 'REJECT';
  }

  isFlowRejected(flow: Approval[]): boolean {
    return Array.isArray(flow) && flow.some(item => this.isLevelRejected(item));
  }

  isLevelPending(item: any): boolean {
    const st = (item?.status || '').toUpperCase();
    return st === 'PENDING' || (!this.isLevelApproved(item) && !this.isLevelRejected(item));
  }

  getLevelBadgeClass(item: any): string {
    if (this.isLevelApproved(item)) return 'badge-approved';
    if (this.isLevelRejected(item)) return 'badge-rejected';
    if (this.isCurrentLevel(item)) return 'badge-current';
    return 'badge-pending';
  }

  getStatusPillClass(item: any): string {
    if (this.isLevelApproved(item)) return 'status-pill-approved';
    if (this.isLevelRejected(item)) return 'status-pill-rejected';
    if (this.isCurrentLevel(item)) return 'status-pill-current';
    return 'status-pill-pending';
  }

  getStatusText(item: any): string {
    if (this.isLevelApproved(item)) {
      return this.t('label.approved', 'Approved');
    }
    if (this.isLevelRejected(item)) {
      return this.t('label.rejected', 'Rejected');
    }
    if (this.isCurrentLevel(item)) {
      return this.dialogType === 'approve'
        ? this.t('label.approving', 'Approving')
        : this.t('label.rejecting', 'Rejecting');
    }
    return this.t('label.pending', 'Pending');
  }

  getLevelTitle(item: any): string {
    if (!item?.level) return this.t('label.levelName', 'Level');
    const lvl = item.level.toUpperCase();
    return lvl.startsWith('L') ? `Level ${lvl.slice(1)}` : lvl;
  }

  getActorName(item: any): string {
    if (this.isLevelApproved(item)) {
      return item.approvedBy ? `${this.t('label.by', 'by')} ${item.approvedBy}` : '';
    }
    if (this.isLevelRejected(item)) {
      return item.rejectedBy ? `${this.t('label.by', 'by')} ${item.rejectedBy}` : '';
    }
    return '';
  }

  getPersonName(item: any): string {
    if (this.isLevelApproved(item)) {
      return item.approvedBy || '';
    }
    if (this.isLevelRejected(item)) {
      return item.rejectedBy ? `Rejected: ${item.rejectedBy}` : this.t('label.rejected', 'Rejected');
    }
    return item.approvedBy || item.rejectedBy || '';
  }

  getLevelAmount(item: Approval): number {
    return item.approvedAmount != null ? item.approvedAmount : (item.amount || 0);
  }

  getLevelFullTooltip(item: any): string {
    const parts: string[] = [];
    parts.push(this.getLevelTitle(item));
    parts.push(`Status: ${this.getStatusText(item)}`);
    const amt = item.approvedAmount != null ? item.approvedAmount : (item.amount || 0);
    parts.push(`Amount: ₹${amt}`);
    if (item.approvedBy) parts.push(`Approved by: ${item.approvedBy}`);
    if (item.approvedAt) parts.push(`Date: ${item.approvedAt}`);
    if (item.rejectedBy) parts.push(`Rejected by: ${item.rejectedBy}`);
    if (item.rejectedAt) parts.push(`Date: ${item.rejectedAt}`);
    if (item.remarks) parts.push(`Remarks: "${item.remarks}"`);
    return parts.join(' | ');
  }

  scrollToCurrentLevel(): void {
    setTimeout(() => {
      const container = this.levelsScrollContainer?.nativeElement || (document.querySelector('.approval-pills-scroll') as HTMLDivElement);
      const currentEl = (container?.querySelector('.level-pill--current') ||
        container?.querySelector('.flow-group--latest .level-pill--rejected') ||
        container?.querySelector('.level-pill--rejected')) as HTMLElement;
      if (container && currentEl) {
        const containerWidth = container.clientWidth;
        const targetLeft = currentEl.offsetLeft - (containerWidth / 2) + (currentEl.clientWidth / 2);
        container.scrollTo({
          left: Math.max(0, targetLeft),
          behavior: 'smooth'
        });
        currentEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }, 150);
  }

  validateJobSheetMaterials() {
    this.isJobSheetMaterialsInvalid = false;
    for (const material of this.jobSheetMaterials) {
      if (
        material.approvedQty === null ||
        material.approvedQty === undefined ||
        Number.isNaN(Number(material.approvedQty)) ||
        material.approvedQty < 0 ||
        material.approvedQty > material.requiredQty
      ) {
        this.isJobSheetMaterialsInvalid = true;
        break;
      }
    }
  }

  isJobSheetSubmitDisabled(): boolean {
    if (this.loadingJobSheetDetails) return true;
    if (!this.remarks || this.remarks.trim() === '') return true;
    return this.isJobSheetMaterialsInvalid;
  }

  submitJobSheetApproval() {
    if (!this.remarks || this.remarks.trim() === '') {
      this.utilityService.showWarn(
        this.t('errorMessages.remarksRequired', 'Remarks are mandatory.')
      );
      return;
    }

    if (this.isJobSheetMaterialsInvalid) {
      this.utilityService.showWarn(
        this.t('errorMessages.invalidQuantities', 'Please correct the approved quantities.')
      );
      return;
    }

    const payload = {
      remarks: this.remarks,
      materialApprovals: this.jobSheetMaterials.map(m => ({
        id: m.id,
        approvedQty: m.approvedQty
      }))
    };

    this.process_Service.approveById(this.selectedId, payload).subscribe({
      next: (response) => {
        if (response?.status === 'error') {
          this.utilityService.showError(response?.message || this.t('errorMessages.approvalFailed', 'Approval failed.'));
        } else {
          this.utilityService.showSuccess(response?.message || this.t('common.approvedSuccessfully', 'Approved successfully.'));
          this.getData(this.lastPayload);
        }
        this.closeJobSheetApprovalDialog();
      },
      error: (err) => {
        this.closeJobSheetApprovalDialog();
      }
    });
  }

  closeJobSheetApprovalDialog() {
    this.showJobSheetApprovalDialog = false;
    this.jobSheetMaterials = [];
    this.isJobSheetMaterialsInvalid = false;
    this.remarks = '';
    this.selectedId = '';
    this.currentJobSheetRow = null;
  }

  private resolveMissingItemGroups(materialsList: any[]): void {
    const missingGroupIds = Array.from(new Set(
      materialsList
        .filter((m: any) => m?.itemGroupId && !(m?.itemGroup?.nameCode || m?.itemGroup?.itemGroupName))
        .map((m: any) => m.itemGroupId)
    )) as string[];

    if (missingGroupIds.length === 0) return;

    const payload = missingGroupIds.length === 1
      ? { filters: { id: missingGroupIds[0] }, select: { id: true, nameCode: true, itemGroupName: true } }
      : { filters: { id: { in: missingGroupIds } }, select: { id: true, nameCode: true, itemGroupName: true } };

    this.jobSheetService.searchItemGroups(payload).subscribe({
      next: (igRes: any) => {
        const groupItems = igRes?.data?.data || igRes?.data || (Array.isArray(igRes) ? igRes : []);
        const groupMap = new Map<string, any>(groupItems.map((g: any) => [g.id, g]));
        this.jobSheetMaterials.forEach((mat: any) => {
          if (mat.itemGroupId && (!mat.itemGroup || (!mat.itemGroup.nameCode && !mat.itemGroup.itemGroupName))) {
            const resolved = groupMap.get(mat.itemGroupId);
            if (resolved) {
              mat.itemGroup = resolved;
            }
          }
        });
      }
    });
  }

  openRaisePrModal(material: any): void {
    const row = this.currentJobSheetRow;
    const today = new Date();
    this.prPrefillDate = today;

    // Branch (location) from job sheet or material request
    const locationId = row?.locationId ?? this.sessionContext?.branchId() ?? null;
    const locationName = row?.locationName ?? null;
    if (locationId) {
      this.prPrefillBranchId = locationId;
      this.prPrefillBranchOption = locationName ? { id: locationId, nameCode: locationName } : null;
    } else {
      this.prPrefillBranchId = null;
      this.prPrefillBranchOption = null;
    }

    // Pre-build one detail row transformed for the existing PR form format
    if ((material?.itemSubGroupId || material?.itemSubGroup?.id) && (material?.itemId || material?.item?.id)) {
      const subGroupId = material.itemSubGroupId || material.itemSubGroup?.id;
      const itemId = material.itemId || material.item?.id;
      const subGroupName = material.itemSubGroup?.nameCode || material.itemSubGroup?.itemSubGroupName || null;
      const itemName = material.item?.nameCode || material.item?.itemName || material.itemName || null;
      const itemCode = material.item?.itemCode ?? material.itemCode ?? null;
      const uom = material.item?.uom ?? material.uom ?? null;
      const preferredVendorId = material.item?.preferredVendorId ?? null;
      const qty = material.requestedQty ?? material.requiredQty ?? null;

      this.prPrefillDetails = [{
        itemSubGroupId: subGroupId,
        itemId: itemId,
        itemCode: itemCode,
        uom: uom,
        preferredVendorId: preferredVendorId,
        qty: qty,
        estimatedCost: null,
        itemSubGroup: subGroupId
          ? { id: subGroupId, nameCode: subGroupName || '' }
          : null,
        item: itemId
          ? { id: itemId, nameCode: itemName || '', itemCode: itemCode, uom: uom, preferredVendorId: preferredVendorId }
          : null
      }];
    } else {
      this.prPrefillDetails = [];
    }

    // Pick target Item Group from material (materialRequestDetails) or row
    const targetGroupId = material?.itemGroupId || row?.itemGroupId || null;
    const targetGroupName = material?.itemGroup?.nameCode || material?.itemGroup?.itemGroupName || material?.itemGroupName
      || row?.itemGroup?.nameCode || row?.itemGroupName || null;

    if (targetGroupId) {
      this.prPrefillItemGroupId = targetGroupId;

      if (targetGroupName) {
        this.prPrefillItemGroupOption = { id: targetGroupId, nameCode: targetGroupName };
        this.showRaisePrModal = true;
      } else {
        // Resolve item group name first so the existing PR form receives the complete option during its initialization
        this.jobSheetService.searchItemGroups({
          filters: { id: targetGroupId },
          select: { id: true, nameCode: true, itemGroupName: true }
        }).subscribe({
          next: (res: any) => {
            const group = res?.data?.data?.[0] || res?.data?.[0] || (Array.isArray(res) ? res[0] : null);
            const resolvedName = group?.nameCode || group?.itemGroupName || '';
            this.prPrefillItemGroupOption = { id: targetGroupId, nameCode: resolvedName };
            if (material) {
              material.itemGroup = group || { id: targetGroupId, nameCode: resolvedName };
            }
            this.showRaisePrModal = true;
          },
          error: () => {
            this.prPrefillItemGroupOption = { id: targetGroupId, nameCode: '' };
            this.showRaisePrModal = true;
          }
        });
      }
    } else {
      this.prPrefillItemGroupId = null;
      this.prPrefillItemGroupOption = null;
      this.showRaisePrModal = true;
    }
  }

  closeRaisePrModal(): void {
    this.showRaisePrModal = false;
    this.prPrefillBranchId = null;
    this.prPrefillBranchOption = null;
    this.prPrefillItemGroupId = null;
    this.prPrefillItemGroupOption = null;
    this.prPrefillDetails = [];
  }

  getDialogHeader(): string {
    return this.dialogType === 'approve'
      ? this.t('dialogs.approvalRemarks', 'Approval Remarks')
      : this.t('dialogs.rejectionRemarks', 'Rejection Remarks');
  }

  getMaterialApprovalDialogHeader(): string {
    const docName = this.currentJobSheetRow?.documentName ? ` - ${this.currentJobSheetRow.documentName}` : '';
    if (this.isMaterialRequestDoc(this.currentJobSheetRow)) {
      return this.t('dialogs.materialRequestApproval', 'Material Request Approval') + docName;
    }
    return this.t('dialogs.jobSheetApproval', 'Job Sheet Approval') + docName;
  }

  getLoadingDetailsMessage(): string {
    if (this.isMaterialRequestDoc(this.currentJobSheetRow)) {
      return this.t('info.loadingMaterialRequestDetails', 'Loading material request details...');
    }
    return this.t('info.loadingDetails', 'Loading job sheet details...');
  }

  getEmptyMaterialsMessage(): string {
    if (this.isMaterialRequestDoc(this.currentJobSheetRow)) {
      return this.t('info.noMaterialsInRequest', 'No materials found for this material request.');
    }
    return this.t('info.noMaterialsRequired', 'No materials required for this job sheet.');
  }

  isMaterialRequestType(type: string): boolean {
    const cleaned = (type || '').toLowerCase().replace(/[\s_-]/g, '');
    return cleaned === 'materialrequest' || cleaned === 'mr';
  }

  isMaterialRequestDoc(row: any): boolean {
    const code = (row?.documentType?.codeValue || this.fromPage || '').toLowerCase().replace(/[\s_-]/g, '');
    return code === 'materialrequest' || code === 'mr';
  }

  isJobSheetDoc(row: any): boolean {
    const code = (row?.documentType?.codeValue || this.fromPage || '').toLowerCase().replace(/[\s_-]/g, '');
    return code === 'jobsheet';
  }

  get showApprovalAmountField(): boolean {
    return this.dialogType === 'approve' && this.maxApprovalAmount > 0;
  }

  isApprovalAmountInvalid(): boolean {
    if (this.dialogType === 'reject' || !this.showApprovalAmountField) return false;
    return (
      this.approvalAmount === null ||
      this.approvalAmount === undefined ||
      Number.isNaN(Number(this.approvalAmount)) ||
      Number(this.approvalAmount) < 0
    );
  }

  isApprovalAmountExceeded(): boolean {
    if (this.dialogType === 'reject' || !this.showApprovalAmountField) return false;
    if (this.approvalAmount === null || this.approvalAmount === undefined) return false;
    return Number(this.approvalAmount) > this.maxApprovalAmount;
  }

  isSubmitDisabled(): boolean {
    if (!this.remarks || this.remarks.trim() === '') return true;
    if (this.showApprovalAmountField) {
      if (this.isApprovalAmountInvalid()) return true;
      if (this.isApprovalAmountExceeded()) return true;
    }
    return false;
  }

  // ── Data & permissions ─────────────────────────────────────────────
  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(
      this.moduleName,
      this.componentName
    );
    this.showView = false;
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  getData(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    const apiPayload = this.buildPayload();

    this.process_Service.getApprovalList(apiPayload).subscribe({
      next: (response) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.errorFetchingApprovalData', 'Error fetching approval data.'));
      }
    });
  }

  private buildPayload(extra: any = {}): any {
    const baseFilters = {
      ...(this.lastPayload.filters || {}),
      status: 'Pending',
      'role.roleId': { in: [this.role?.roleId] }
    };
    const extraFilters = extra.filters || {};

    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      ...(this.lastPayload.sortBy ? { sortBy: this.lastPayload.sortBy } : {}),
      ...(this.lastPayload.sortOrder ? { sortOrder: this.lastPayload.sortOrder } : {}),
      filters: {
        ...baseFilters,
        ...extraFilters
      },
      include: {
        department: { select: { nameCode: true } },
        documentType: { select: { codeValue: true } },
        role: {
          include: {
            role: { select: { nameCode: true } }
          }
        }
      },
      ...extra
    };
  }
}



