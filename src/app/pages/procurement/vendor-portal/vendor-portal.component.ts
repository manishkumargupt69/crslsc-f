import { Component, ViewEncapsulation, inject, OnDestroy, ChangeDetectorRef, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { UtilityService } from '../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { DropdownModule } from 'primeng/dropdown';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { CheckboxModule } from 'primeng/checkbox';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { Subject, Observable } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { UomService } from '@/shared/services/uom.service';
import { ProcurementService } from '../procurement.service';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '@/pages/auth/auth.service';
import { TranslationService } from '@/core/i18n/translation.service';

import { TripViewDialogComponent } from '@/pages/masterData/fleet/trip/trip-view-dialog/trip-view-dialog.component';

// ─── Interfaces ──────────────────────────────────────────────────────────────

export interface VehicleEntry {
  vehicleNumber: string;
  driverName: string;
  driverMobile: string;
  driverCode: string;   // ← add this
}

export interface HandlerEntry {
  employeeName: string;
  employeeContact: string;
  empCode?: string;
}

export interface EquipmentEntry {
  equipmentSrNo: string;
  operatorName: string;
  operatorContact: string;
  remarks?: string;
}

export interface DetailResponseItem {
  id?: string;
  detailId?: string;
  tripHandlerDetailId?: string;
  tripEquipmentDetailId?: string;
  price: number | null;
  remarks: string;
  // HANDLER
  location?: string;
  roleName?: string;
  handlerCount?: number;
  timeFrom?: string;
  timeTo?: string;
  askingPrice?: number | null;
  response?: any;
  handlers?: HandlerEntry[];
  // EQUIPMENT
  equipmentName?: string;
  equipmentCode?: string;
  quantity?: number;
  equipments?: EquipmentEntry[];
}

@Component({
  selector: 'app-vendor-portal',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent, ConfirmDialogModule, ReactiveFormsModule, CommonModule,
    ButtonModule, DropdownModule, DialogModule, FormsModule, TableModule,
    CheckboxModule, InputTextModule, TripViewDialogComponent
  ],
  templateUrl: './vendor-portal.component.html',
  styleUrl: './vendor-portal.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class VendorPortalComponent {
  vendorDetail: any;
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private process_Service = inject(ProcurementService);
  private uomService = inject(UomService);
  private formEvents = inject(MasterFormEventsService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private cdr = inject(ChangeDetectorRef);
  private authService = inject(AuthService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() responded: boolean = false;

  enableInterestedButton: boolean = false;

  rowData: any[] = [];
  totalItems: number = 0;
  driverCode: string = '';
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'tripNumber', sortOrder: 'desc' };
  selectedRows: any[] = [];
  // All data now comes through BIDDING_LIST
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

  // --- Dialog state ---
  showResponseDialog = false;
  responseForm!: FormGroup;
  responseRow: any = null;
  detailedResponse: any = {};

  showBidDetails = false;

  // --- BIDDING_LIST state ---
  showBiddingTable = false;
  bidType: string = '';          // 'VEHICLE' | 'HANDLER' | 'EQUIPMENT' | 'GOODS_AND_SERVICES'
  bidDetailData: any = null;
  detailResponseItems: DetailResponseItem[] = [];

  // Vehicle fields
  vehiclePrice: number | null = null;
  vehicleRemarks: string = '';
  vehicleNumber: string = '';
  driverName: string = '';
  driverMobile: string = '';

  // GOODS_AND_SERVICES items table (reused for GOODS_AND_SERVICES bid type)
  itemsTableData: any[] = [];
  showItemsTable = false;
  uomOptions: any[] = [];

  // ─── Sub-dialog for Handler / Equipment persons ───────────────────────────
  showPersonsDialog = false;
  personsDialogTitle = '';
  activeDetailIndex = -1;

  // Temporary arrays used inside the popup
  tempHandlers: HandlerEntry[] = [];
  tempEquipments: EquipmentEntry[] = [];

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.process_Service.getVehicleBiddingVendorPortal(finalPayload);
  };

  ngOnInit(): void {
    this.vendorDetail = JSON.parse(localStorage.getItem('loginInfo') || '{}');
    this.responseForm = new FormGroup({
      rfqNumber: new FormControl(''),
      rfqDate: new FormControl(''),
      rfqStatus: new FormControl(''),
      remarks: new FormControl(''),
      remark: new FormControl(''),
      interested: new FormControl(null, { nonNullable: false, validators: [Validators.required] }),
    });
    if(!this.authService.isVendor()){
      this.showBidDetails = true;
    }
    this.getData(this.lastPayload);
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }


  // --- Trip View Dialog State ---
  showTripViewDialog = false;
  targetTripId = '';

  openBidDetails(row: any) {
    const tripId = row?.header?.tripId || row?.tripId || row?.id;
    if (tripId) {
      this.targetTripId = tripId;
      this.showTripViewDialog = true;
    } else {
      this.utilityService.showInfo(this.t('errorMessages.tripNotFoundForBid', 'Trip Not found for this bid.'));
    }
  }


  interested(row: any) {
    const bidSupplierId = row?.id;

    if (!bidSupplierId) {
      this.utilityService.showInfo(this.t('errorMessages.noBidSupplierFound', 'No Bid Supplier found.'));
      return;
    }

    const payload = {
      interested: true
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmInterestedInBid', 'Are you sure you want to be interested in this bid?'),
      header: this.t('dialogs.interestConfirmation', 'Interest Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        (this.process_Service['vendorVehicleBiddingShowInterest'] as CallableFunction)(
          bidSupplierId,
          payload
        ).subscribe({
          next: (res: any) => {
            this.utilityService.showSuccess(res?.message || this.t('common.interestSubmittedSuccessfully', 'Interest submitted successfully'));
            this.getData(this.lastPayload);
          },
          error: (err: any) => {
            this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToSubmit', 'Failed to submit'));
          }
        });
      },
    });
  }

  getData(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    const apiPayload = this.buildPayload();

    // Single API for all bid types
    (this.process_Service['getVehicleBiddingVendorPortal'] as (payload: any) => Observable<any>)(apiPayload)
      .subscribe((response: any) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
  }

  buildPayload(extra: any = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      ...(this.lastPayload.sortBy ? { sortBy: this.lastPayload.sortBy } : {}),
      ...(this.lastPayload.sortOrder ? { sortOrder: this.lastPayload.sortOrder } : {}),
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      vendorId: this.vendorDetail?.userData?.vendorId,
      responded: this.responded,
      include: { rfq: true },
      ...extra
    };
  }

  private resetItemsTable() {
    this.itemsTableData = [];
    this.showItemsTable = false;
  }

  private resetBiddingState() {
    this.showBiddingTable = false;
    this.bidDetailData = null;
    this.bidType = '';
    this.detailResponseItems = [];
    this.vehiclePrice = null;
    this.vehicleRemarks = '';
    this.vehicleNumber = '';
    this.driverName = '';
    this.driverMobile = '';
    this.driverCode = '';       // ← added
    this.resetItemsTable();
  }

  // ─── GOODS_AND_SERVICES-specific validation (reuses itemsTableData) ─────────────────────
  isRfqTableValid(): boolean {
    // After deadline, no validation on prices/remarks required
    if (this.showlastResponseDateError()) return true;
    if (!this.showItemsTable || !this.itemsTableData.length) return false;
    return this.itemsTableData.every((item: any) =>
      item.price !== undefined && item.price !== null &&
      item.remarks && item.remarks.trim() !== ''
    );
  }

  // ─── Submit allowed when:
  //   • interested is set (true or false)
  //   • if interested=true + VEHICLE: only mobile format is validated (if provided)
  //   • price & remarks are NEVER mandatory
  //   • after deadline: submit still enabled so handler/equipment popup details can be saved
  canSubmitBid(): boolean {
    const interested = this.responseForm.get('interested')?.value;
    if (interested === null || interested === undefined || interested === '') return false;
    if (!interested) return true;

    // Only validate mobile format (optional field)
    if (this.bidType === 'VEHICLE') {
      return !this.driverMobile || this.isValidContact(this.driverMobile);
    }

    // HANDLER, EQUIPMENT, GOODS_AND_SERVICES — always submittable once interested is ticked
    return true;
  }

  onSelectionChange(selected: any) {
    this.selectedRows = Array.isArray(selected) ? selected : (selected ? [selected] : []);
    const row = this.selectedRows[0];
    const interested = row.interested;
    if (this.selectedRows.length === 1 && (!interested)) {
      this.enableInterestedButton = true;
    } else {
      this.enableInterestedButton = false;
    }
  }

  onResponse() {
    if (!this.selectedRows || this.selectedRows.length === 0) return;
    this.resetBiddingState();

    const row = Array.isArray(this.selectedRows) ? this.selectedRows[0] : this.selectedRows;
    this.responseRow = row;

    this.responseForm.patchValue({
      rfqNumber: row.rfqNumber ?? '',
      rfqDate: row.rfqDate ?? '',
      rfqStatus: row.rfqStatus ?? '',
      remarks: row.remarks ?? '',
      remark: '',
      interested: null,
    });
    Object.values(this.responseForm.controls).forEach(ctrl => ctrl.updateValueAndValidity());

    this.showResponseDialog = true;
    this.loadBiddingDetails();
    this.cdr.detectChanges();
  }

  onCloseResponseDialog() {
    this.showResponseDialog = false;
    this.resetBiddingState();
  }

  // ─── BIDDING_LIST: load detail (all types including GOODS_AND_SERVICES) ─────────────────
  loadBiddingDetails() {
    const bidId = this.responseRow?.id;
    if (!bidId) return;

    (this.process_Service['getVehicleBiddingRfqDetails'] as CallableFunction)(
      bidId,
      this.vendorDetail?.userData?.vendorId
    ).subscribe({
      next: (res: any) => {
        const data = res?.data || {};
        this.bidDetailData = data;
        this.bidType = data.bidType;
        this.detailedResponse = data;

        if (data.bidType === 'GOODS_AND_SERVICES') {
          // ── GOODS_AND_SERVICES: pre-fill interest & items ──────────────────────────────
          const prevInterested = data.interested;
          if (prevInterested !== null && prevInterested !== undefined) {
            this.responseForm.patchValue({
              interested: prevInterested,
              remark: data.remark || '',
              rfqNumber: data.rfqNumber || '',
              rfqDate: data.rfqDate || '',
              rfqStatus: data.rfqStatus || '',
            });
          }

          this.itemsTableData = (data.items || []).map((item: any) => ({
            ...item,
            price: item.response?.price ?? null,
            remarks: item.response?.remarks ?? '',
            uom: item.uom ?? '',
            scoreRanking: item.response?.scoreRanking ?? null,
          }));
          this.showItemsTable = true;

        } else {
          // ── VEHICLE / HANDLER / EQUIPMENT ───────────────────────────────
          const prevInterested = data.supplier?.interested;
          if (prevInterested !== null && prevInterested !== undefined) {
            this.responseForm.patchValue({
              interested: prevInterested,
              remark: data.supplier?.remark || '',
              remarks: data.supplier?.response?.remarks || ''
            });
          }

          if (data.bidType === 'VEHICLE') {
            this.vehiclePrice = data.supplier?.response?.price ?? data.supplier?.price ?? null;
            this.vehicleRemarks = data.supplier?.response?.remarks ?? '';
            this.vehicleNumber = data.supplier?.myVehicleInfo?.vehicleNumber ?? '';
            this.driverName = data.supplier?.myVehicleInfo?.driverName ?? '';
            this.driverMobile = data.supplier?.myVehicleInfo?.driverContact ?? '';
            this.driverCode = data.supplier?.myVehicleInfo?.driverCode ?? '';
          } else {
            this.detailResponseItems = (data.details || []).map((d: any) => ({
              ...d,
              detailId: d.id || d.detailId,
              price: d.response?.price ?? null,
              remarks: d.response?.remarks ?? '',
              handlers: d.handlerInfo ? d.handlerInfo.map((h: any) => ({ ...h })) : [],
              equipments: d.equipmentInfo ? d.equipmentInfo.map((e: any) => ({ ...e })) : [],
            }));
          }
        }

        this.showBiddingTable = true;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadBidDetails', 'Failed to load bid details'));
        this.showBiddingTable = false;
      }
    });
  }

  // ─── Persons Popup: Open ──────────────────────────────────────────────────
  openPersonsDialog(index: number) {
    this.activeDetailIndex = index;
    const row = this.detailResponseItems[index];

    if (this.bidType === 'HANDLER') {
      this.personsDialogTitle = `${this.t('label.handlerDetails', 'Handler Details')} — ${row.location || ''}`;
      const reqCount = row.handlerCount ?? 1;
      const existing = (row.handlers || []).map(h => ({ ...h }));
      while (existing.length < reqCount) {
        existing.push(this.emptyHandler());
      }
      this.tempHandlers = existing.slice(0, reqCount);
    } else if (this.bidType === 'EQUIPMENT') {
      this.personsDialogTitle = `${this.t('label.equipmentDetails', 'Equipment Details')} — ${row.equipmentName || ''}`;
      const reqCount = row.quantity ?? 1;
      const existing = (row.equipments || []).map(e => ({ ...e }));
      while (existing.length < reqCount) {
        existing.push(this.emptyEquipment());
      }
      this.tempEquipments = existing.slice(0, reqCount);
    }

    this.showPersonsDialog = true;
    this.cdr.detectChanges();
  }

  emptyHandler(): HandlerEntry {
    return { employeeName: '', employeeContact: '', empCode: '' };
  }

  // emptyEquipment() — update
  emptyEquipment(): EquipmentEntry {
    return { equipmentSrNo: '', operatorName: '', operatorContact: '', remarks: '' };
  }

  addHandlerRow() {
    const row = this.detailResponseItems[this.activeDetailIndex];
    const max = row?.handlerCount ?? 999;
    if (this.tempHandlers.length < max) {
      this.tempHandlers = [...this.tempHandlers, this.emptyHandler()];
    }
  }

  removeHandlerRow(i: number) {
    this.tempHandlers = this.tempHandlers.filter((_, idx) => idx !== i);
    if (this.tempHandlers.length === 0) {
      this.tempHandlers = [this.emptyHandler()];
    }
  }

  addEquipmentRow() {
    const row = this.detailResponseItems[this.activeDetailIndex];
    const max = row?.quantity ?? 999;
    if (this.tempEquipments.length < max) {
      this.tempEquipments = [...this.tempEquipments, this.emptyEquipment()];
    }
  }

  removeEquipmentRow(i: number) {
    this.tempEquipments = this.tempEquipments.filter((_, idx) => idx !== i);
    if (this.tempEquipments.length === 0) {
      this.tempEquipments = [this.emptyEquipment()];
    }
  }

  savePersonsDialog() {
    if (this.activeDetailIndex < 0) return;
    const items = [...this.detailResponseItems];
    if (this.bidType === 'HANDLER') {
      items[this.activeDetailIndex] = {
        ...items[this.activeDetailIndex],
        handlers: this.tempHandlers.map(h => ({ ...h }))
      };
    } else if (this.bidType === 'EQUIPMENT') {
      items[this.activeDetailIndex] = {
        ...items[this.activeDetailIndex],
        equipments: this.tempEquipments.map(e => ({ ...e }))
      };
    }
    this.detailResponseItems = items;
    this.showPersonsDialog = false;
    this.cdr.detectChanges();
  }

  closePersonsDialog() {
    this.showPersonsDialog = false;
    this.tempHandlers = [];
    this.tempEquipments = [];
    this.activeDetailIndex = -1;
  }

  getPersonsCount(row: DetailResponseItem): number {
    if (this.bidType === 'HANDLER') return row.handlers?.length ?? 0;
    if (this.bidType === 'EQUIPMENT') return row.equipments?.length ?? 0;
    return 0;
  }

  getMaxCount(row: DetailResponseItem): number {
    if (this.bidType === 'HANDLER') return row.handlerCount ?? 0;
    if (this.bidType === 'EQUIPMENT') return row.quantity ?? 0;
    return 0;
  }

  canAddHandlerRow(): boolean {
    const row = this.detailResponseItems[this.activeDetailIndex];
    return this.tempHandlers.length < (row?.handlerCount ?? 999);
  }

  canAddEquipmentRow(): boolean {
    const row = this.detailResponseItems[this.activeDetailIndex];
    return this.tempEquipments.length < (row?.quantity ?? 999);
  }


  cleanPayload<T>(input: T): T {
    if (Array.isArray(input)) {
        const cleanedArray = input
            .map(item => this.cleanPayload(item))
            .filter(item =>
                item !== undefined &&
                item !== null &&
                !(Array.isArray(item) && item.length === 0) &&
                !(typeof item === 'object' && !Array.isArray(item) && Object.keys(item).length === 0)
            );
        return cleanedArray as unknown as T;
    }

    if (typeof input === 'object' && input !== null) {
        const cleanedObject: any = {};

        Object.keys(input).forEach((key) => {
            const value = this.cleanPayload((input as any)[key]);

            const isEmptyObject =
                typeof value === 'object' &&
                !Array.isArray(value) &&
                value !== null &&
                Object.keys(value).length === 0;

            const isEmptyArray = Array.isArray(value) && value.length === 0;

            if (
                value !== undefined &&
                value !== null &&
                value !== '' &&
                !isEmptyObject &&
                !isEmptyArray
            ) {
                cleanedObject[key] = value;
            }
        });

        return cleanedObject;
    }

    return input;
}

  // ─── Unified bid submit (all types: VEHICLE | HANDLER | EQUIPMENT | GOODS_AND_SERVICES) ─
  onSubmitBid() {
    // For GOODS_AND_SERVICES, bidSupplierId is at data root; for others it's in data.supplier
    const bidSupplierId = this.responseRow.id;

    if (!bidSupplierId) {
      this.utilityService.showWarn(this.t('errorMessages.bidSupplierIdNotFound', 'Bid supplier ID not found!'));
      return;
    }

    const formValue = this.responseForm.getRawValue();
    const interested = formValue.interested;

    let payload: any = {
      interested,
      remark: formValue.remark || '',
    };

    // onSubmitBid() — update all three payload blocks
    if (interested) {
      if (this.bidType === 'VEHICLE') {
        payload.price = this.vehiclePrice;
        payload.remarks = this.vehicleRemarks;
        payload.vehicleNumber = this.vehicleNumber;
        payload.driverName = this.driverName;
        payload.driverContact = this.driverMobile;
        payload.driverCode = this.driverCode;

      } else if (this.bidType === 'GOODS_AND_SERVICES') {
        payload.response = this.itemsTableData.map((item: any) => ({
          itemId: item.itemId,
          price: item.price,
          remarks: item.remarks,
        }));

      } else {
        // HANDLER or EQUIPMENT — map all detail response items so entered handler/equipment details are always sent
        payload.response = (this.detailResponseItems || []).map(d => {
          const detailId = d.id || d.detailId || d.tripHandlerDetailId || d.tripEquipmentDetailId;
          if (this.bidType === 'HANDLER') {
            return {
              tripHandlerDetailId: detailId,
              price: d.price ?? null,
              remarks: d.remarks || '',
              handlerInfo: (d.handlers || [])
                .filter(h => h.employeeName?.trim() || h.empCode?.trim() || h.employeeContact?.trim())
                .map(h => ({
                  employeeName: h.employeeName || '',
                  employeeContact: h.employeeContact || '',
                  empCode: h.empCode || '',
                })),
            };
          } else {
            return {
              tripEquipmentDetailId: detailId,
              price: d.price ?? null,
              remarks: d.remarks || '',
              equipmentInfo: (d.equipments || [])
                .filter(e => e.equipmentSrNo?.trim() || e.operatorName?.trim() || e.operatorContact?.trim())
                .map(e => ({
                  equipmentSrNo: e.equipmentSrNo || '',
                  operatorName: e.operatorName || '',
                  operatorContact: e.operatorContact || '',
                })),
            };
          }
        });
      }
    }
    payload = this.cleanPayload(payload);
    (this.process_Service['vendorVehicleBiddingShowInterest'] as CallableFunction)(
      bidSupplierId,
      payload
    ).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || this.t('common.responseSubmittedSuccessfully', 'Response submitted successfully'));
        this.showResponseDialog = false;
        this.resetBiddingState();
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToSubmitResponse', 'Failed to submit response'));
      }
    });
  }

  onInterestedChange(value: boolean) {
    this.responseForm.patchValue({ interested: value });

    if (!value) {
      // Clear all response data when not interested
      this.vehiclePrice = null;
      this.vehicleRemarks = '';
      this.vehicleNumber = '';
      this.driverName = '';
      this.driverCode = '';
      this.driverMobile = '';
      this.detailResponseItems = this.detailResponseItems.map(d => ({
        ...d,
        price: null,
        remarks: '',
        handlers: [],
        equipments: []
      }));
      // For GOODS_AND_SERVICES, clear prices/remarks but keep item rows
      if (this.bidType === 'GOODS_AND_SERVICES') {
        this.itemsTableData = this.itemsTableData.map(item => ({
          ...item,
          price: null,
          remarks: '',
        }));
      }
    }

    this.cdr.detectChanges();
  }

  /**
   * Returns true when the bid's lastResponseDate deadline has fully passed,
   * comparing both date AND time against the current local datetime.
   *
   * Handles three common API formats:
   *  • ISO with time  : "2025-03-18T17:30:00.000Z"  → parsed as-is by Date()
   *  • ISO date-only  : "2025-03-18"                 → treated as end-of-day
   *                     (23:59:59) in LOCAL timezone so the full day is valid
   *  • Anything else  : delegated to Date() constructor; invalid = not expired
   */
  showlastResponseDateError(): boolean {
    const raw: string | null | undefined = this.detailedResponse?.lastResponseDate;
    if (!raw) return false;

    let deadline: Date;

    // Pure date string (YYYY-MM-DD) — no time component provided by the API.
    // Treat the entire calendar day as valid → expire at end of that day.
    const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;
    if (dateOnlyPattern.test(raw.trim())) {
      const [year, month, day] = raw.trim().split('-').map(Number);
      // End-of-day in LOCAL time: 23:59:59.999
      deadline = new Date(year, month - 1, day, 23, 59, 59, 999);
    } else {
      // Full ISO string or any other format — let Date() parse it.
      deadline = new Date(raw);
    }

    // Guard: if parsing produced an invalid date, treat as not expired
    if (isNaN(deadline.getTime())) return false;

    // Compare current local time against the resolved deadline
    return new Date() > deadline;
  }

  getScoreRanking(row: any): void {
    // Only applicable for GOODS_AND_SERVICES items
    return;
    if (this.bidType !== 'GOODS_AND_SERVICES') return;
    const payload = {
      rfqId: this.bidDetailData?.rfqNumber,
      itemId: row.itemId,
      price: row.price
    };
    this.process_Service.getScoreRanking(payload).subscribe({
      next: (res: any) => { row.scoreRanking = res?.data?.rank || 0; },
      error: (err: any) => { this.utilityService.showError(err?.error?.message); }
    });
  }

  onSetAllUom(uom: any) {
    if (uom) {
      this.itemsTableData.forEach(item => item.uom = uom);
    }
  }

  isValidContact(value: string): boolean {
    return /^\d{10}$/.test(value);
  }

  toTitleCase(value: string): string {
    if (!value) return '';
    return value.replace(/\w\S*/g, (word) =>
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    );
  }

  toUpperCase(value: string): string {
    return value ? value.toUpperCase() : '';
  }

  onContactInput(event: Event, obj: any, field: string): void {
    const input = event.target as HTMLInputElement;
    const numeric = input.value.replace(/\D/g, '').slice(0, 10);
    input.value = numeric;
    if (obj) {
      obj[field] = numeric;
    } else {
      if (field === 'driverMobile') this.driverMobile = numeric;
    }
  }

  onVehicleNumberInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const upper = input.value.toUpperCase();
    input.value = upper;
    this.vehicleNumber = upper;
  }

  onEquipmentSrNoInput(event: Event, obj: any): void {
    const input = event.target as HTMLInputElement;
    const upper = input.value.toUpperCase();
    input.value = upper;
    obj.equipmentSrNo = upper;
  }

  onNameInput(event: Event, obj: any, field: string): void {
    const input = event.target as HTMLInputElement;
    const titled = this.toTitleCase(input.value);
    input.value = titled;
    if (obj) {
      obj[field] = titled;
    } else {
      if (field === 'driverName') this.driverName = titled;
    }
  }

  getBidTypeLabel(): string {
    const labels: Record<string, string> = {
      VEHICLE: this.t('label.vehicleBid', 'Vehicle Bid'),
      HANDLER: this.t('label.handlerBid', 'Handler Bid'),
      EQUIPMENT: this.t('label.equipmentBid', 'Equipment Bid'),
      GOODS_AND_SERVICES: this.t('label.goodsAndServicesBid', 'Goods and Services Bid'),
    };
    return labels[this.bidType] || this.t('label.bid', 'Bid');
  }
}
