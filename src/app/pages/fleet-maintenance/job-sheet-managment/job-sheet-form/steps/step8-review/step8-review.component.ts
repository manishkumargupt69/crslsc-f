import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy, TemplateRef, ViewChild, AfterViewInit
} from '@angular/core';
import { CommonModule, DatePipe, CurrencyPipe } from '@angular/common';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { JobSheetFacadeService } from '../../job-sheet-facade.service';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { ApiClientService } from '@/core/api/api-client.service';
import { FleetService } from '@/pages/masterData/fleet/fleet.service';
import { Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

@Component({
  selector: 'app-step8-review',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, primeNgModules, SortableFilterTableComponent],
  templateUrl: './step8-review.component.html'
})
export class Step8ReviewComponent implements OnInit, AfterViewInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private facade = inject(JobSheetFacadeService);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);
  private fleetService = inject(FleetService);
  private apiClient = inject(ApiClientService);
  private router = inject(Router);

  private safeUrlCache = new Map<string, SafeResourceUrl>();

  counsellingDialogVisible = false;
  counsellingLoading = false;
  counsellingList: any[] = [];

  @Input() formGroup: FormGroup | null = null;
  @Input() isReadOnly = false;
  @Input() ormList: any[] = [];
  @Input() vehicleInfo: any = null;
  @Input() driverInfo: any = null;
  @Input() lastKm = 0;
  @Input() prevJobSheetCompletionDate: string | null = null;
  @Input() initialValue: any = null;

  @Input() locationOptions: any[] = [];
  @Input() jobSheetTypeOptions: any[] = [];
  @Input() vehicleOptions: any[] = [];
  @Input() workshopOptions: any[] = [];
  @Input() supervisorOptions: any[] = [];
  @Input() tyreSupervisorOptions: any[] = [];
  @Input() storeOptions: any[] = [];
  @Input() workGroupOptions: any[] = [];
  @Input() materialIssueDetails: Map<string, any> = new Map();
  @Input() canPrint = false;
  @Output() printJobSheet = new EventEmitter<void>();

  workItemOptions: any[] = [];

  onPrintJobSheet(): void {
    this.printJobSheet.emit();
  }

  @ViewChild('audioCol') audioCol!: TemplateRef<any>;
  @ViewChild('documentCol') documentCol!: TemplateRef<any>;
  @ViewChild('moveToWorkListCol') moveToWorkListCol!: TemplateRef<any>;
  @ViewChild('mandatoryCol') mandatoryCol!: TemplateRef<any>;
  @ViewChild('snoCol') snoCol!: TemplateRef<any>;
  @ViewChild('overdueKmCol') overdueKmCol!: TemplateRef<any>;
  @ViewChild('overdueDaysCol') overdueDaysCol!: TemplateRef<any>;
  @ViewChild('issuedQtyCol') issuedQtyCol!: TemplateRef<any>;
  @ViewChild('balanceQtyCol') balanceQtyCol!: TemplateRef<any>;
  @ViewChild('returnedQtyCol') returnedQtyCol!: TemplateRef<any>;
  @ViewChild('consumedQtyCol') consumedQtyCol!: TemplateRef<any>;
  @ViewChild('toBeReturnedQtyCol') toBeReturnedQtyCol!: TemplateRef<any>;
  @ViewChild('totalAmountCol') totalAmountCol!: TemplateRef<any>;
  @ViewChild('statusCol') statusCol!: TemplateRef<any>;

  complaintsCellTemplates: Record<string, TemplateRef<any>> = {};
  pmCellTemplates: Record<string, TemplateRef<any>> = {};
  pmMissedCellTemplates: Record<string, TemplateRef<any>> = {};
  materialsCellTemplates: Record<string, TemplateRef<any>> = {};

  readonly complaintsColumns: SortableFilterColumn[] = [
    { key: 'workGroupName', header: this.t('label.workGroup', 'Work Group'), minWidth: '12rem' },
    { key: 'workItemName', header: this.t('label.workItem', 'Work Item'), minWidth: '12rem' },
    { key: 'complaintText', header: this.t('label.complaint', 'Complaint'), minWidth: '14rem' },
    { key: 'actionRemarksText', header: this.t('label.actionRemarks', 'Action / Remarks'), minWidth: '14rem' },
    { key: 'documentUrl', header: this.t('label.document', 'Document'), minWidth: '12rem', align: 'center' },
    { key: 'audioUrl', header: this.t('label.audio', 'Audio'), minWidth: '12rem', align: 'center' },
    { key: 'moveToWorkList', header: this.t('label.moveToWorkList', 'Move to Work List'), minWidth: '8rem', align: 'center' }
  ];

  readonly pmColumns: SortableFilterColumn[] = [
    { key: 'workGroupName', header: this.t('label.workGroup', 'Work Group'), minWidth: '14rem' },
    { key: 'workItemName', header: this.t('label.workItem', 'Work Item'), minWidth: '14rem' },
    { key: 'mandatory', header: this.t('label.mandatory', 'Mandatory'), minWidth: '7rem', align: 'center', getValue: (row) => (row?.mandatory === true || row?.get?.('mandatory')?.value === true) ? 'Yes' : 'No' },
    { key: 'remarks', header: this.t('label.remarks', 'Remarks'), minWidth: '14rem' },
    { key: 'audioUrl', header: this.t('label.audio', 'Audio'), minWidth: '12rem', align: 'center' }
  ];

  readonly pmMissedColumns: SortableFilterColumn[] = [
    { key: 'lineNo', header: '#', sortable: false, filterable: false, minWidth: '3rem', align: 'center' },
    { key: 'workGroupName', header: this.t('label.workGroup', 'Work Group'), minWidth: '14rem' },
    { key: 'workItemName', header: this.t('label.workItem', 'Work Item'), minWidth: '14rem' },
    { key: 'mandatory', header: this.t('label.mandatory', 'Mandatory'), minWidth: '7rem', align: 'center', getValue: (row) => (row?.mandatory === true || row?.get?.('mandatory')?.value === true) ? 'Yes' : 'No' },
    { key: 'overdueKm', header: this.t('label.overdueKm', 'Overdue KM'), minWidth: '9rem', align: 'center' },
    { key: 'overdueDays', header: this.t('label.overdueDate', 'Overdue Days'), minWidth: '9rem', align: 'center' },
    { key: 'reason', header: this.t('label.reason', 'Reason'), minWidth: '14rem' },
    { key: 'remarks', header: this.t('label.remarks', 'Remarks'), minWidth: '14rem' }
  ];

  readonly mechanicsColumns: SortableFilterColumn[] = [
    { key: 'name', header: this.t('label.mechanicName', 'Mechanic Name'), minWidth: '14rem' },
    { key: 'skillLevel', header: this.t('label.skillLevel', 'Skill Level'), minWidth: '12rem', align: 'center' },
    { key: 'fromDate', header: this.t('label.fromDate', 'From Date'), minWidth: '10rem', align: 'center', getValue: (row) => row?.fromDate ? new Date(row.fromDate).toLocaleDateString('en-GB') : '—' },
    { key: 'toDate', header: this.t('label.toDate', 'To Date'), minWidth: '10rem', align: 'center', getValue: (row) => row?.toDate ? new Date(row.toDate).toLocaleDateString('en-GB') : '—' },
    { key: 'workSubGroupName', header: this.t('label.workGroup', 'Work Group'), minWidth: '14rem' },
    { key: 'phone', header: this.t('label.phone', 'Phone'), minWidth: '10rem' }
  ];

  readonly materialsColumns: SortableFilterColumn[] = [
    { key: 'itemSubGroupName', header: this.t('label.itemSubGroupName', 'Item Sub Group'), minWidth: '12rem' },
    { key: 'itemName', header: this.t('label.itemName', 'Item Name'), minWidth: '14rem' },
    { key: 'requiredQty', header: this.t('label.requiredQty', 'Required Qty'), minWidth: '8rem', align: 'right' },
    { key: 'issuedQty', header: this.t('label.issuedQty', 'Issued Qty'), minWidth: '8rem', align: 'right' },
    { key: 'balanceQty', header: this.t('label.issuePending', 'Issue Pending'), minWidth: '8rem', align: 'right' },
    { key: 'returnedQty', header: this.t('label.returnedQty', 'Returned Qty'), minWidth: '8rem', align: 'right' },
    { key: 'consumedQty', header: this.t('label.consumedQty', 'Consumed Qty'), minWidth: '8rem', align: 'right' },
    { key: 'toBeReturnedQty', header: this.t('label.toBeReturned', 'To Be Returned'), minWidth: '8rem', align: 'right' },
    { key: 'totalAmountFormatted', header: this.t('label.totalAmount', 'Total Amount'), minWidth: '9rem', align: 'right' },
    { key: 'status', header: this.t('label.status', 'Status'), minWidth: '8rem', align: 'center' },
    { key: 'uomName', header: this.t('label.uom', 'UOM'), minWidth: '8rem' }
  ];

  readonly counsellingColumns: SortableFilterColumn[] = [
    { key: 'counsellingDateFormatted', header: this.t('label.date', 'Date'), minWidth: '9rem' },
    { key: 'docNumber', header: this.t('label.docNumber', 'Doc No.'), minWidth: '10rem' },
    { key: 'counsellingTypeName', header: this.t('label.counsellingType', 'Counselling Type'), minWidth: '12rem' },
    { key: 'driverNameResolved', header: this.t('label.driver', 'Driver'), minWidth: '12rem' },
    { key: 'fleetName', header: this.t('label.fleetName', 'Fleet Name'), minWidth: '10rem' },
    { key: 'segmentName', header: this.t('label.segmentName', 'Segment Name'), minWidth: '10rem' },
    { key: 'fleetSupervisorName', header: this.t('label.fleetSupervisor', 'Supervisor Name'), minWidth: '12rem' },
    { key: 'remarksResolved', header: this.t('label.remarks', 'Remarks'), minWidth: '14rem' }
  ];

  ngOnInit(): void {
    this.facade.getMaintenanceItems().subscribe({
      next: (workItems) => {
        this.workItemOptions = workItems;
        this.cdr.markForCheck();
      }
    });
  }

  ngAfterViewInit(): void {
    this.complaintsCellTemplates = {
      documentUrl: this.documentCol,
      audioUrl: this.audioCol,
      moveToWorkList: this.moveToWorkListCol
    };
    this.pmCellTemplates = {
      mandatory: this.mandatoryCol,
      audioUrl: this.audioCol
    };
    this.pmMissedCellTemplates = {
      lineNo: this.snoCol,
      mandatory: this.mandatoryCol,
      overdueKm: this.overdueKmCol,
      overdueDays: this.overdueDaysCol
    };
    this.materialsCellTemplates = {
      issuedQty: this.issuedQtyCol,
      balanceQty: this.balanceQtyCol,
      returnedQty: this.returnedQtyCol,
      consumedQty: this.consumedQtyCol,
      toBeReturnedQty: this.toBeReturnedQtyCol,
      status: this.statusCol,
      totalAmountFormatted: this.totalAmountCol
    };
    this.cdr.markForCheck();
  }

  cleanWorkItemName(name: string): string {
    if (!name || name === '-') return '-';
    let str = String(name).trim();
    if (str.includes(' - ')) {
      const parts = str.split(' - ');
      return parts[parts.length - 1].trim();
    }
    if (str.includes(' / ')) {
      const parts = str.split(' / ');
      return parts[parts.length - 1].trim();
    }
    return str;
  }

  getMaterialIssueData(item: any): any {
    const id = item?.id;
    const itemId = item?.itemCode;
    return this.materialIssueDetails.get(itemId) || this.materialIssueDetails.get(id) || {};
  }

  getMaterialTotalAmount(item: any): number {
    const issueData = this.getMaterialIssueData(item);

    if (issueData && issueData.totalAmount !== undefined && issueData.totalAmount !== null && Number(issueData.totalAmount) > 0) {
      return Number(issueData.totalAmount);
    }

    const getVal = (field: string) => {
      if (item && typeof item.get === 'function') {
        const c = item.get(field);
        if (c !== null && c !== undefined) return c.value;
      }
      return item?.[field];
    };

    let singleValue = Number(getVal('singleValue')) || 0;
    const approxTotal = Number(getVal('approxTotalAmount')) || 0;

    const approvedQty = getVal('approvedQty');
    const requiredQty = getVal('requiredQty') || 0;

    let effectiveQty = 0;
    if (approvedQty !== null && approvedQty !== undefined && approvedQty !== '' && Number(approvedQty) > 0) {
      effectiveQty = Number(approvedQty);
    } else {
      effectiveQty = Number(requiredQty) || 0;
    }

    if (!singleValue && approxTotal > 0 && effectiveQty > 0) {
      singleValue = approxTotal / effectiveQty;
    }

    const calcTotal = (singleValue || 0) * (effectiveQty || 0);
    return calcTotal > 0 ? calcTotal : (approxTotal > 0 ? approxTotal : 0);
  }

  get basicInfo() {
    return this.formGroup?.get('basic_info')?.value || {};
  }

  get locationName(): string {
    const id = this.basicInfo.locationId;
    if (!id) return '-';
    const opt = this.locationOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label;

    const initialLocation = this.initialValue?.location;
    if (initialLocation && (initialLocation.id === id || this.initialValue?.locationId === id)) {
      return initialLocation.nameCode || initialLocation.name || this.initialValue?.locationName || '-';
    }
    return this.initialValue?.locationName || '-';
  }

  get jobSheetTypeName(): string {
    const id = this.basicInfo.typeId;
    if (!id) return '-';
    const opt = this.jobSheetTypeOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label;

    const initialType = this.initialValue?.type || this.initialValue?.jobSheetType;
    if (initialType && (initialType.id === id || this.initialValue?.typeId === id)) {
      return initialType.codeValue || initialType.nameCode || '-';
    }
    return '-';
  }

  get vehicleNumberName(): string {
    const id = this.basicInfo.vehicleId;
    if (!id) return '-';
    const opt = this.vehicleOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label;

    return this.initialValue?.vehicle?.vehicleNumber || this.initialValue?.vehicleNumber || '-';
  }

  get workshopName(): string {
    const id = this.basicInfo.workshopVendorId;
    if (!id) return '-';
    const opt = this.workshopOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label;

    const initialWorkshop = this.initialValue?.workshopVendor || this.initialValue?.workshop;
    if (initialWorkshop && (initialWorkshop.id === id || this.initialValue?.workshopVendorId === id)) {
      return initialWorkshop.nameCode || initialWorkshop.vendorName || '-';
    }
    return '-';
  }

  get supervisorName(): string {
    const id = this.basicInfo.supervisorId;
    if (!id) return '-';
    const opt = this.supervisorOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label || opt.name;

    const initialSupervisor = this.initialValue?.supervisor;
    if (initialSupervisor && (initialSupervisor.id === id || this.initialValue?.supervisorId === id)) {
      return initialSupervisor.name || initialSupervisor.nameCode || this.initialValue?.supervisorName || '-';
    }
    return this.initialValue?.supervisorName || '-';
  }

  get tyreSupervisorName(): string {
    const id = this.basicInfo.tyreSupervisorId;
    if (!id) return '-';
    const opt = this.tyreSupervisorOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label || opt.name;

    const initialTyreSupervisor = this.initialValue?.tyreSupervisor;
    if (initialTyreSupervisor && (initialTyreSupervisor.id === id || this.initialValue?.tyreSupervisorId === id)) {
      return initialTyreSupervisor.name || initialTyreSupervisor.nameCode || '-';
    }
    return '-';
  }

  get storeName(): string {
    const id = this.basicInfo.storeId;
    if (!id) return '-';
    const opt = this.storeOptions?.find((o: any) => o.value === id);
    if (opt) return opt.label;

    const initialStore = this.initialValue?.store;
    if (initialStore && (initialStore.id === id || this.initialValue?.storeId === id)) {
      return initialStore.storeName || '-';
    }
    return '-';
  }

  get kmRun(): number {
    const currentKm = this.basicInfo.kmReading || 0;
    const addKmRun = this.basicInfo.addKmRun || 0;
    return Math.max(0, (currentKm + addKmRun) - this.lastKm);
  }

  get resolvedComplaints() {
    const list = this.formGroup?.get('step_complaints.driverComplaints')?.value || [];
    const initialComplaints = this.initialValue?.driverComplaints || [];
    const datePipe = new DatePipe('en-US');

    return list.map((item: any) => {
      const workGroupOpt = this.workGroupOptions?.find((o: any) => o.value === item.workGroupId);
      let workGroupName = workGroupOpt?.label || '';

      const workItemOpt = this.workItemOptions?.find((o: any) => o.value === item.workItemId);
      let rawWorkItemName = workItemOpt?.label || '';

      if (!workGroupName || !rawWorkItemName) {
        const matchingInitial = initialComplaints.find((c: any) => c.id === item.id || c.lineNo === item.lineNo);
        if (matchingInitial) {
          if (!workGroupName) {
            workGroupName = matchingInitial.workGroup?.itemWorkSubGroup?.codeValue ||
              matchingInitial.workGroup?.description ||
              matchingInitial.workGroupName || '';
          }
          if (!rawWorkItemName) {
            rawWorkItemName = matchingInitial.workItem?.nameCode ||
              matchingInitial.workItem?.itemName ||
              matchingInitial.workItemName || '';
          }
        }
      }

      const dateStr = item.complaintDate ? datePipe.transform(item.complaintDate, 'dd-MMM-yyyy HH:mm') : '-';

      return {
        ...item,
        dateFormatted: dateStr || '-',
        workGroupName: workGroupName || '-',
        workItemName: this.cleanWorkItemName(rawWorkItemName),
        complaintText: item.complaint || '-',
        actionRemarksText: item.actionRemarks || '-'
      };
    });
  }

  get pmList() {
    const list = this.formGroup?.get('step_preventive.preventiveMaintenances')?.value || [];
    return list.map((item: any) => {
      const workGroupOpt = this.workGroupOptions?.find((o: any) => o.value === item.workGroupId);
      const workItemOpt = this.workItemOptions?.find((o: any) => o.value === item.workItemId);

      let workGroupName = workGroupOpt?.label || item.workGroupName || item.workGroup?.itemWorkSubGroup?.codeValue || '-';
      let rawWorkItemName = workItemOpt?.label || item.workItemName || item.workItem?.nameCode || '-';

      return {
        ...item,
        workGroupName: workGroupName || '-',
        workItemName: this.cleanWorkItemName(rawWorkItemName),
        remarks: item.remarks || '-'
      };
    });
  }
  get workItemList() {
    return this.pmList.filter((item: any) => item.isRemoved !== true);
  }

  get pmMissedList() {
    const list = this.formGroup?.get('step_preventive.preventiveMaintenances')?.value || [];
    const initialPm = this.initialValue?.preventiveMaintenances || [];

    const sourceList = list.length > 0 ? list : initialPm;

    const filtered = sourceList.filter((item: any) =>
      item.isPreventive === true && item.isRemoved === true
    );
    console.log("filtered list : ", sourceList, filtered);

    return filtered.map((item: any) => {
      const workGroupOpt = this.workGroupOptions?.find((o: any) => o.value === item.workGroupId);
      const workItemOpt = this.workItemOptions?.find((o: any) => o.value === item.workItemId);

      let workGroupName = workGroupOpt?.label || item.workGroupName || item.workGroup?.itemWorkSubGroup?.codeValue || item.workGroup?.description || '-';
      let rawWorkItemName = workItemOpt?.label || item.workItemName || item.workItem?.nameCode || item.workItem?.itemName || '-';

      return {
        ...item,
        workGroupName: workGroupName || '-',
        workItemName: this.cleanWorkItemName(rawWorkItemName),
        overdueKm: item.overdueKm ?? item.scheduleDetail?.overdueKm ?? null,
        overdueDays: item.overdueDays ?? item.scheduleDetail?.overdueDays ?? null,
        reason: item.reason || '-',
        remarks: item.remarks || '-'
      };
    });
  }

  get mechanics() {
    const list = this.formGroup?.get('step_preventive.preventiveMaintenances')?.value || [];
    const allMechanics: any[] = [];
    list.forEach((pm: any) => {
       if (pm.mechanics && Array.isArray(pm.mechanics)) {
          allMechanics.push(...pm.mechanics);
       }
    });
    return allMechanics.map((item: any) => ({
      ...item,
      name: item.name || '-',
      workSubGroupName: item.workSubGroupName || '-',
      phone: item.phone || '-'
    }));
  }

  get materials() {
    const list = this.formGroup?.get('step_material.materials')?.value || [];
    const currencyPipe = new CurrencyPipe('en-US');

    return list.map((item: any) => {
      const issueData = this.getMaterialIssueData(item);
      const totalAmt = this.getMaterialTotalAmount(item);
      const formattedTotal = totalAmt > 0 ? (currencyPipe.transform(totalAmt, 'INR', 'symbol', '1.0-2') || '₹0.00') : '₹0.00';

      return {
        ...item,
        itemGroupName: item.itemGroupName || '-',
        itemSubGroupName: item.itemSubGroupName || '-',
        itemName: item.itemName || '-',
        requiredQty: item.requiredQty || 0,
        issuedQty: issueData?.issuedQty || 0,
        balanceQty: issueData?.balanceQty || 0,
        returnedQty: issueData?.returnedQty || 0,
        consumedQty: issueData?.consumedQty || 0,
        toBeReturnedQty: issueData?.toBeReturnedQty || 0,
        status: item.approvalStatus || item.status || '-',
        totalAmount: totalAmt,
        totalAmountFormatted: formattedTotal,
        uomName: item.uomName || item.uom?.codeValue || item.uom?.name || item.uom?.description || (typeof item.uom === 'string' ? item.uom : null) || '-'
      };
    });
  }

  get processedCounsellingList() {
    const datePipe = new DatePipe('en-US');
    return (this.counsellingList || []).map((item: any) => {
      const rawDate = item.counceillingDate || item.counsellingDate || item.date || item.createdAt;
      return {
        ...item,
        counsellingDateFormatted: rawDate ? (datePipe.transform(rawDate, 'dd-MMM-yyyy') || '-') : '-',
        docNumber: item.docNumber || '-',
        counsellingTypeName: item.docType?.codeValue || item.counsellingType || item.type || '-',
        driverNameResolved: item.driver?.nameCode || item.driverName || this.driverInfo?.driverName || '-',
        fleetName: item.fleetName || '-',
        segmentName: item.segmentName || '-',
        fleetSupervisorName: item.fleetSupervisorName || '-',
        remarksResolved: item.fleetSupervisorRemarks || item.remarks || '-'
      };
    });
  }

  ngOnDestroy(): void {
  }

  getSafeUrl(url: string): SafeResourceUrl {
    if (!url) {
      return this.sanitizer.bypassSecurityTrustResourceUrl('');
    }
    if (!this.safeUrlCache.has(url)) {
      this.safeUrlCache.set(url, this.sanitizer.bypassSecurityTrustResourceUrl(url));
    }
    return this.safeUrlCache.get(url)!;
  }

  getAudioUrl(url: string): SafeResourceUrl | null {
    return url ? this.getSafeUrl(url) : null;
  }

  onViewCounselling(): void {
    this.counsellingDialogVisible = true;
    this.loadDriverCounselling();
  }

  loadDriverCounselling(): void {
    this.counsellingLoading = true;
    const vehicleNo = this.vehicleNumberName && this.vehicleNumberName !== '-' ? this.vehicleNumberName : '';
    const rawVehicleId = this.basicInfo?.vehicleId;
    const vehicleId = (rawVehicleId && typeof rawVehicleId === 'object' ? rawVehicleId.value : rawVehicleId) ||
      this.vehicleInfo?.id ||
      (typeof this.initialValue?.vehicle === 'object' ? this.initialValue?.vehicle?.id : null) ||
      this.initialValue?.vehicleId;

    const workItemsPayload: any = {
      page: 1,
      limit: 1,
      sortBy: 'currentDate',
      sortOrder: 'desc',
      select: {
        jobSheetId: true,
        jobSheet: {
          select: {
            jobSheetNumber: true
          }
        },
        kmReading: true,
        currentDate: true
      },
      filters: vehicleId ? { vehicleId } : (vehicleNo ? { vehicleNumber: vehicleNo } : {})
    };

    this.apiClient.post('jobSheet/search-work-items', workItemsPayload).pipe(
      catchError(() => of(null))
    ).subscribe((res: any) => {
      const workItemData = res?.data?.data?.[0] || res?.data?.[0];
      const lastJobSheetDate = workItemData?.currentDate ||
        workItemData?.jobSheet?.currentDate ||
        workItemData?.createdAt ||
        this.prevJobSheetCompletionDate ||
        this.initialValue?.prevJobSheetCompletionDate ||
        this.basicInfo?.vehicleInDate;

      const dateFilter: any = {
        lte: new Date().toISOString()
      };

      if (lastJobSheetDate) {
        dateFilter.gte = new Date(lastJobSheetDate).toISOString();
      }

      const counsellingPayload: any = {
        page: 1,
        limit: 50,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        select: {
          id: true,
          counceillingDate: true,
          docNumber: true,
          fleetName: true,
          segmentName: true,
          fleetSupervisorName: true,
          fleetSupervisorRemarks: true,
          docType: {
            select: {
              codeValue: true
            }
          },
          driver: {
            select: {
              nameCode: true
            }
          }
        },
        filters: {
          counceillingDate: dateFilter,
          vehicle: {
            vehicleNumber: vehicleNo
          }
        }
      };

      this.fleetService.getDriverCounselling(counsellingPayload).subscribe({
        next: (counsellingRes: any) => {
          this.counsellingList = counsellingRes?.data?.data || counsellingRes?.data || [];
          this.counsellingLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.counsellingList = [];
          this.counsellingLoading = false;
          this.cdr.markForCheck();
        }
      });
    });
  }

  navigateToCounsellingMaster(): void {
    this.counsellingDialogVisible = false;
    this.router.navigate(['/masterData/fleet/driverCounselling']);
  }
}
