import { Component, OnInit, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { FileUploadComponent, UploadedFile, FileUploadConfig } from '@/shared/components/file-upload/file-upload.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { OrderManagementService } from '../../order-management.service';
import { DOCUMENT_TYPE_ENDPOINTS, GN, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { environment } from 'src/environment/environment';
import { DepsIncidentComponent } from './components/deps-incident/deps-incident.component';
import { DepsInvestigationComponent } from './components/deps-investigation/deps-investigation.component';
import { DEPS_Type, SerialOption } from '../deps.model';
@Component({
  selector: 'app-deps-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    InputTextModule,
    ButtonModule,
    TooltipModule,
    LazyDropdownComponent,
    FileUploadComponent,
    DepsIncidentComponent,
    DepsInvestigationComponent
  ],
  templateUrl: './deps-form.component.html',
  styleUrl: './deps-form.component.scss'
})
export class DepsFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly orderService = inject(OrderManagementService);
  private readonly utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  form!: FormGroup;
  editId: string | null = null;
  depsCaseNumber: string = '';
  isReadOnly: boolean = false;
  returnUrl: string = '/order-management/deps';

  // Search & Navigation state
  searchQuery: string = '';
  activeIncidentIndex: number = -1;
  activeTab: 'details' | 'investigation' | 'documents' = 'details';
  expandedIncidentMap: Record<number, boolean> = {};

  // Lightweight search payload for CN LazyDropdown (GN.GET_ALL)
  readonly cnEndpoint = GN.GET_ALL;
  readonly cnPayload = {
    sortBy: 'gcNumber',
    sortOrder: 'asc',
    filters: { gcStatus: { codeValue: 'Confirmed' } },
    select: {
      id: true,
      gcNumber: true,
      gcDate: true,
      gcStatus: { select: { codeValue: true } }
    }
  };

  // Lightweight payload for live CN Detail API (GN.GET_DETAIL)
  readonly cnDetailPayload = {
    include: {
      shipmentDetails: {
        select: {
          id: true,
          ghuName: true,
          quantity: true,
          serials: true,
          labelSerials: true
        }
      }
    }
  };

  selectedCnData: any = null;
  currentCnId: string | null = null;
  totalCnPackages: number = 0;
  availableSerialNumbers: SerialOption[] = [];
  responsiblePersonForm!: FormGroup;
  readonly uploadConfig: FileUploadConfig = {
    maxFileSize: 20,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.mp4', '.avi', '.mov', '.xlsx', '.xls'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: true
  };

  private initialLoadedData: any = null;
  private navState: any = null;

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navState = nav?.extras?.info || nav?.extras?.state?.['info'] || nav?.extras?.state;
  }

  ngOnInit(): void {
    const navState = this.navState || window.history.state?.info || window.history.state;
    if (navState) {
      this.isReadOnly = !!navState.viewOnly;
      if (navState.returnUrl) {
        this.returnUrl = navState.returnUrl;
      }
      if (navState.initialValue) {
        this.editId = navState.initialValue.id || null;
      }
    }

    this.initForm();

    if (this.editId) {
      this.loadDepsDetail(this.editId);
    } else if (navState?.initialValue) {
      this.initialLoadedData = JSON.parse(JSON.stringify(navState.initialValue));
      this.patchFormValues(navState.initialValue);
    }
  }

  private initForm(): void {
    this.form = this.fb.group({
      cnId: [{ value: null, disabled: this.isReadOnly }, Validators.required],
      bookingRequestId: [{ value: null, disabled: true }],
      bookingNo: [{ value: '', disabled: true }],
      bookingBranchId: [{ value: null, disabled: true }],
      bookingBranchName: [{ value: '', disabled: true }],
      deliveryBranchId: [{ value: null, disabled: true }],
      deliveryBranchName: [{ value: '', disabled: true }],
      customerId: [{ value: null, disabled: true }],
      customerName: [{ value: '', disabled: true }],
      consignorId: [{ value: null, disabled: true }],
      consignorName: [{ value: '', disabled: true }],
      consigneeId: [{ value: null, disabled: true }],
      consigneeName: [{ value: '', disabled: true }],
      remarks: [{ value: '', disabled: this.isReadOnly }],
      incidents: this.fb.array([])
    });
  }

  get incidents(): FormArray {
    return this.form.get('incidents') as FormArray;
  }

  get totalIncidentsCount(): number {
    return this.incidents.length;
  }

  get totalSelectedIncidentQty(): number {
    return this.incidents.controls.reduce((sum, c) => sum + Number(c.get('incidentPkgQty')?.value || 0), 0);
  }

  get currentIncidentForm(): FormGroup | null {
    if (this.activeIncidentIndex < 0 || this.activeIncidentIndex >= this.incidents.length) {
      return null;
    }
    return this.incidents.at(this.activeIncidentIndex) as FormGroup;
  }

  get currentResponsiblePersons(): FormArray | null {
    return (this.currentIncidentForm?.get('responsiblePersons') as FormArray) || null;
  }

  get filteredIncidents(): Array<{ index: number; group: FormGroup }> {
    const list: Array<{ index: number; group: FormGroup }> = [];
    this.incidents.controls.forEach((ctrl, idx) => {
      list.push({ index: idx, group: ctrl as FormGroup });
    });
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) {
      return list;
    }
    return list.filter(item => {
      const val = item.group.value;
      const typeMatch = val.depsType?.toLowerCase().includes(q);
      const statusMatch = val.status?.toLowerCase().includes(q);
      const incNumMatch = val.depsIncidentNumber?.toLowerCase().includes(q);
      const numMatch = `incident ${item.index + 1}`.includes(q);
      const pkgMatch = Array.isArray(val.packageNumbers) && val.packageNumbers.some((p: string) => String(p).toLowerCase().includes(q));
      return typeMatch || statusMatch || incNumMatch || numMatch || pkgMatch;
    });
  }

  onSearchQueryChange(): void {
    this.cdr.markForCheck();
  }

  getAvailableSerialsForIncident(index: number): SerialOption[] {
    const selectedInOtherIncidents = new Set<string>();
    this.incidents.controls.forEach((ctrl, i) => {
      if (i !== index && ctrl.get('depsType')?.value !== DEPS_Type.Excess && ctrl.get('depsType')?.value !== 'Excess') {
        const pkgs = ctrl.get('packageNumbers')?.value || [];
        if (Array.isArray(pkgs)) {
          pkgs.forEach((p: string) => selectedInOtherIncidents.add(String(p)));
        }
      }
    });

    return this.availableSerialNumbers.filter(s => !selectedInOtherIncidents.has(s.value));
  }

  private extractSerialNumbers(shipmentDetails: any[], existingIncidents?: any[]): void {
    const list: SerialOption[] = [];
    if (Array.isArray(shipmentDetails)) {
      shipmentDetails.forEach((item: any) => {
        const ghu = item.ghuName || item.ghuCode || '';
        // 1. labelSerials
        if (Array.isArray(item.labelSerials)) {
          item.labelSerials.forEach((ls: any) => {
            const num = ls.serialNo != null ? String(ls.serialNo) : (ls.serialNumber != null ? String(ls.serialNumber) : null);
            if (num && !list.some(s => s.value === num)) {
              list.push({
                label: ghu ? `${num} (${ghu})` : num,
                value: num,
                ghuName: ghu
              });
            }
          });
        }
      });
    }

    // Preserve any existing package numbers from edit mode
    if (Array.isArray(existingIncidents)) {
      existingIncidents.forEach((inc: any) => {
        if (Array.isArray(inc.packageNumbers)) {
          inc.packageNumbers.forEach((p: string) => {
            if (p && !list.some(s => s.value === String(p))) {
              list.push({ label: String(p), value: String(p) });
            }
          });
        }
      });
    }

    this.availableSerialNumbers = list;
  }

  getAttachmentCount(incItem: { index: number; group: FormGroup }): number {
    return (incItem.group.get('files')?.value || []).length;
  }

  createIncidentGroup(data: any = {}): FormGroup {
    const depsReasonIdVal = data.depsReasonId || data.depsReason?.id || null;
    const depsReasonOpt = data.depsReason || data.depsReasonOption || (depsReasonIdVal ? { id: depsReasonIdVal, codeValue: data.depsReason?.codeValue || data.depsReasonCodeValue } : null);

    const incLocationVal = typeof data.incidentLocation === 'object'
      ? data.incidentLocation?.codeValue || data.incidentLocation?.id
      : data.incidentLocation || null;
    const incLocationOpt = data.incidentLocationOption || (data.incidentLocation ? (typeof data.incidentLocation === 'object' ? data.incidentLocation : { codeValue: data.incidentLocation }) : null);

    const incEventVal = typeof data.incidentEvent === 'object'
      ? data.incidentEvent?.codeValue || data.incidentEvent?.id
      : data.incidentEvent || null;
    const incEventOpt = data.incidentEventOption || (data.incidentEvent ? (typeof data.incidentEvent === 'object' ? data.incidentEvent : { codeValue: data.incidentEvent }) : null);

    const initialPkgQty = data.incidentPkgQty != null ? Number(data.incidentPkgQty) : null;
    const initialPkgs = Array.isArray(data.packageNumbers) ? [...data.packageNumbers] : [];
    const invoiceQty = this.totalCnPackages || Number(data.cnInvoiceQty || this.selectedCnData?.totalPackages || 0);

    // Photos / Videos parsing & deduplication
    const rawFiles = data.photosVideos || data.files || [];
    const parsedFiles: any[] = [];
    if (Array.isArray(rawFiles)) {
      rawFiles.forEach((f: any) => {
        const fileUrl = typeof f.attachmentUrl === 'string'
          ? f.attachmentUrl
          : (f.attachmentUrl?.signedUrl || f.url?.signedUrl || f.url?.publicUrl || f.signedUrl || null);
        const fileObj = {
          id: f.id,
          name: f.name,
          size: f.size,
          type: f.type,
          documentType: f.documentType || '',
          documentNumber: f.documentNumber || '',
          description: f.description || '',
          attachmentUrl: fileUrl,
          signedUrl: fileUrl
        };
        const existingIdx = parsedFiles.findIndex(pf =>
          (f.id && pf.id === f.id) ||
          (f.name && (pf.name === f.name || pf.name?.endsWith(f.name) || f.name?.endsWith(pf.name)))
        );
        if (existingIdx >= 0) {
          if (!parsedFiles[existingIdx].signedUrl && fileUrl) {
            parsedFiles[existingIdx] = fileObj;
          }
        } else {
          parsedFiles.push(fileObj);
        }
      });
    }

    return this.fb.group({
      id: [data.id || null],
      depsCaseId: [data.depsCaseId || null],
      depsIncidentNumber: [data.depsIncidentNumber || null],
      status: [{ value: data.depsIncidentStatus?.codeValue || data.status || 'Open', disabled: this.isReadOnly }],
      depsType: [{ value: data.depsType || DEPS_Type.Damage, disabled: this.isReadOnly }, Validators.required],
      depsReasonId: [{ value: depsReasonIdVal, disabled: this.isReadOnly }],
      depsReasonOption: [depsReasonOpt],
      incidentLocation: [{ value: incLocationVal, disabled: this.isReadOnly }],
      incidentLocationOption: [incLocationOpt],
      incidentEvent: [{ value: incEventVal, disabled: this.isReadOnly }],
      incidentEventOption: [incEventOpt],
      incidentDateTime: [{ value: data.incidentDateTime ? new Date(data.incidentDateTime) : new Date(), disabled: this.isReadOnly }, Validators.required],
      incidentReportingDateTime: [{ value: data.incidentReportingDateTime ? new Date(data.incidentReportingDateTime) : new Date(), disabled: this.isReadOnly }],
      incidentDescription: [{ value: data.incidentDescription || '', disabled: this.isReadOnly }],
      incidentReportedBy: [{ value: data.incidentReportedBy || 'Internal', disabled: this.isReadOnly }],
      customerRefNo: [{ value: data.customerRefNo || '', disabled: this.isReadOnly }],
      incidentClaimAmount: [{ value: data.incidentClaimAmount ?? 0, disabled: this.isReadOnly }],
      incidentPkgQty: [{ value: initialPkgQty, disabled: this.isReadOnly }, [Validators.required, Validators.min(0)]],
      packageNumbers: [{ value: initialPkgs, disabled: this.isReadOnly }],
      cnInvoiceQty: [{ value: invoiceQty, disabled: true }],
      cnInvoiceValue: [{ value: data.cnInvoiceValue ?? null, disabled: this.isReadOnly }],
      sealStatus: [{ value: data.sealStatus || '', disabled: this.isReadOnly }],
      files: [parsedFiles],

      // Investigation Controls
      investigatorId: [{ value: data.investigatorId || null, disabled: this.isReadOnly }],
      investigatorName: [{ value: data.investigatorName || '', disabled: this.isReadOnly }],
      investigatorOption: [data.investigatorOption || (data.investigatorId ? { id: data.investigatorId, nameCode: data.investigatorName } : null)],
      investigationFindingId: [{ value: data.investigationFindingId || data.investigationFinding?.id || null, disabled: this.isReadOnly }],
      investigationFindingOption: [data.investigationFinding || null],
      investigationFindingRemarks: [{ value: data.investigationFindingRemarks || '', disabled: this.isReadOnly }],
      assessedClaimAmount: [{ value: data.assessedClaimAmount ?? null, disabled: this.isReadOnly }],
      recoverySettledAmount: [{ value: data.recoverySettledAmount ?? null, disabled: this.isReadOnly }],
      recoverySettlementModeId: [{ value: data.recoverySettlementModeId || data.recoverySettlementMode?.id || null, disabled: this.isReadOnly }],
      recoverySettlementModeOption: [data.recoverySettlementMode || null],
      depsIncidentStatusId: [{ value: data.depsIncidentStatusId || data.depsIncidentStatus?.id || null, disabled: this.isReadOnly }],
      depsIncidentStatusOption: [data.depsIncidentStatus || null],
      supervisorRemarks: [{ value: data.supervisorRemarks || '', disabled: this.isReadOnly }],
      responsiblePersons: this.fb.array(
        (data.responsiblePersons || []).map((rp: any) => this.createResponsiblePersonGroup(rp))
      )
    });
  }

  createResponsiblePersonGroup(data: any = {}): FormGroup {
    return this.fb.group({
      id: [data.id || null],
      depsIncidentId: [data.depsIncidentId || null],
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

  initResponsiblePersonForm(data: any = {}): void {
    this.responsiblePersonForm = this.fb.group({
      id: [data.id || null],
      depsIncidentId: [data.depsIncidentId || null],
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


  onInvestigationSaved(): void {
    if (this.editId) {
      this.loadDepsDetail(this.editId);
    }
  }

  onIncidentPkgQtyChange(qty: string | number | null | undefined, index: number): void {
    const group = this.incidents.at(index) as FormGroup;
    if (!group) return;
    const numQty = qty != null && qty !== '' ? Number(qty) : null;
    const pkgs = group.get('packageNumbers')?.value || [];
    if (Array.isArray(pkgs) && numQty != null && pkgs.length > numQty && numQty >= 0) {
      group.get('packageNumbers')?.setValue(pkgs.slice(0, numQty));
    }
    this.cdr.markForCheck();
  }

  onPackageNumbersChange(index: number): void {
    const group = this.incidents.at(index) as FormGroup;
    if (!group) return;
    const pkgs = group.get('packageNumbers')?.value || [];
    if (Array.isArray(pkgs)) {
      group.get('incidentPkgQty')?.setValue(pkgs.length > 0 ? pkgs.length : null);
    }
    this.cdr.markForCheck();
  }

  selectIncident(index: number, event?: Event): void {
    event?.stopPropagation();
    this.activeIncidentIndex = index;
    this.cdr.markForCheck();
  }

  toggleIncidentExpand(index: number, event?: Event): void {
    event?.stopPropagation();
    this.expandedIncidentMap[index] = !this.expandedIncidentMap[index];
    this.activeIncidentIndex = index;
    this.cdr.markForCheck();
  }

  addIncident(event?: Event): void {
    event?.stopPropagation();
    const group = this.createIncidentGroup({
      depsType: DEPS_Type.Damage,
      packageNumbers: [],
      incidentPkgQty: null
    });
    this.incidents.push(group);
    this.activeIncidentIndex = this.incidents.length - 1;
    this.cdr.markForCheck();
  }

  removeIncident(index: number, event?: Event): void {
    event?.stopPropagation();
    this.incidents.removeAt(index);
    if (this.incidents.length === 0) {
      this.activeIncidentIndex = -1;
    } else if (this.activeIncidentIndex >= this.incidents.length) {
      this.activeIncidentIndex = this.incidents.length - 1;
    }
    this.cdr.markForCheck();
  }

  onDepsTypeSelect(depsType: string, index: number): void {
    const group = this.incidents.at(index) as FormGroup;
    group.get('depsType')?.setValue(depsType);
    this.cdr.markForCheck();
  }

  onIncidentFilesChange(files: UploadedFile[], index: number): void {
    const group = this.incidents.at(index) as FormGroup;
    group.get('files')?.setValue(files);
    this.cdr.markForCheck();
  }

  onCnSelect(option: any): void {
    if (this.isReadOnly) {
      return;
    }

    if (!option) {
      this.resetCnSelection();
      this.cdr.markForCheck();
      return;
    }

    const cnId = typeof option === 'string' ? option : (option.id || option.value);
    if (!cnId) return;

    if (this.currentCnId && this.currentCnId === cnId) {
      return;
    }

    this.currentCnId = cnId;
    this.loadCnDetail(cnId, option);
  }

  private resetCnSelection(): void {
    this.currentCnId = null;
    this.selectedCnData = null;
    this.totalCnPackages = 0;
    this.depsCaseNumber = '';
    this.availableSerialNumbers = [];
    this.incidents.clear();
    this.activeIncidentIndex = -1;
    this.expandedIncidentMap = {};
    this.form.patchValue({
      cnId: null,
      bookingRequestId: null,
      bookingNo: '',
      bookingBranchId: null,
      bookingBranchName: '',
      deliveryBranchId: null,
      deliveryBranchName: '',
      customerId: null,
      customerName: '',
      consignorId: null,
      consignorName: '',
      consigneeId: null,
      consigneeName: ''
    });
  }

  loadCnDetail(cnId: string, fallbackOption?: any): void {
    this.orderService.detailCn(cnId, this.cnDetailPayload).subscribe({
      next: (res: any) => {
        const liveData = res?.data?.data || res?.data || fallbackOption;
        if (liveData) {
          this.patchCnData(liveData);
        }
      },
      error: () => {
        if (fallbackOption) {
          this.patchCnData(fallbackOption);
        }
        this.utilityService.showError(this.t('errorMessages.failedToLoadCnDetails', 'Failed to load live CN details'));
      }
    });
  }

  private patchCnData(cnData: any): void {
    this.currentCnId = cnData.id || this.form.get('cnId')?.value;
    this.selectedCnData = cnData;
    this.totalCnPackages = Number(cnData.totalPackages || 0);
    this.depsCaseNumber = '';
    this.extractSerialNumbers(cnData.shipmentDetails);

    this.form.patchValue({
      cnId: cnData.id || this.form.get('cnId')?.value,
      bookingRequestId: cnData.bookingId || cnData.bookingRequestId || cnData.booking?.id || null,
      bookingNo: cnData.booking?.bookingNo || cnData.bookingNo || '',
      bookingBranchId: cnData.bookingBranchId || cnData.bookingBranch?.id || null,
      bookingBranchName: cnData.bookingBranch?.nameCode || cnData.bookingBranch?.branchName || '',
      deliveryBranchId: cnData.deliveryBranchId || cnData.deliveryBranch?.id || null,
      deliveryBranchName: cnData.deliveryBranch?.nameCode || cnData.deliveryBranch?.branchName || '',
      customerId: cnData.customerId || cnData.customer?.id || null,
      customerName: cnData.customer?.nameCode || cnData.customer?.name || cnData.customerName || '',
      consignorId: cnData.consignorId || cnData.consignor?.id || null,
      consignorName: cnData.consignorName || cnData.consignor?.nameCode || cnData.consignor?.name || '',
      consigneeId: cnData.consigneeId || cnData.consignee?.id || null,
      consigneeName: cnData.consigneeName || cnData.consignee?.nameCode || cnData.consignee?.name || ''
    });

    this.incidents.clear();
    this.activeIncidentIndex = -1;

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  private loadDepsDetail(id: string): void {
    this.orderService.detailDeps(id, {
      include: {
        cn: {
          select: {
            id: true,
            gcNumber: true,
            gcDate: true,
            totalPackages: true,
            shipmentDetails: {
              select: {
                ghuName: true,
                labelSerials: true,
                serials: true
              }
            }
          }
        },
        bookingRequest: { select: { bookingNo: true } },
        bookingBranch: { select: { branchName: true, nameCode: true } },
        deliveryBranch: { select: { branchName: true, nameCode: true } },
        customer: { select: { name: true, nameCode: true } },
        incidents: {
          include: {
            depsReason: { select: { id: true, codeValue: true } },
            depsIncidentStatus: { select: { id: true, codeValue: true } },
            investigationFinding: { select: { id: true, codeValue: true } },
            recoverySettlementMode: { select: { id: true, codeValue: true } },
            responsiblePersons: true
          }
        }
      }
    }).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data;
        if (data) {
          this.initialLoadedData = JSON.parse(JSON.stringify(data));
          this.patchFormValues(data);
        }
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.failedToLoadDetails', 'Failed to load DEPS details'));
      }
    });
  }

  private patchFormValues(data: any): void {
    if (!data) return;

    const cnIdValue = data.cnId || data.cn?.id || null;
    const gcNum = data.cn?.gcNumber || data.gcNumber || cnIdValue;
    this.currentCnId = cnIdValue;
    this.depsCaseNumber = data.depsCaseNumber || '';

    const bookingNo = data.bookingRequest?.bookingNo || data.cn?.booking?.bookingNo || data.booking?.bookingNo || data.bookingNo || '';
    const bookingBranchName = data.bookingBranch?.nameCode || data.bookingBranch?.branchName || data.cn?.bookingBranch?.nameCode || '';
    const deliveryBranchName = data.deliveryBranch?.nameCode || data.deliveryBranch?.branchName || data.cn?.deliveryBranch?.nameCode || '';
    const customerName = data.customer?.nameCode || data.customer?.name || data.cn?.customer?.nameCode || data.customerName || '';
    const consignorName = data.consignorName || data.cn?.consignor?.nameCode || data.cn?.consignor?.name || '';
    const consigneeName = data.consigneeName || data.cn?.consignee?.nameCode || data.cn?.consignee?.name || '';

    this.selectedCnData = {
      ...(data.cn || {}),
      id: cnIdValue,
      gcNumber: gcNum,
      gcDate: data.cn?.gcDate || data.gcDate || '',
      totalPackages: data.cn?.totalPackages || data.totalPackages || 0,
      booking: { bookingNo },
      customer: { nameCode: customerName, name: customerName },
      bookingBranch: { nameCode: bookingBranchName, branchName: bookingBranchName },
      deliveryBranch: { nameCode: deliveryBranchName, branchName: deliveryBranchName },
      consignorName,
      consigneeName
    };

    this.totalCnPackages = Number(this.selectedCnData.totalPackages || 0);

    const incidentList = data.incidents || data.OM_DEPS_Incident || [];
    this.extractSerialNumbers(data.cn?.shipmentDetails || data.shipmentDetails, incidentList);

    this.form.patchValue({
      cnId: cnIdValue,
      bookingRequestId: data.bookingRequestId || data.bookingId || data.cn?.bookingId || null,
      bookingNo,
      bookingBranchId: data.bookingBranchId || data.cn?.bookingBranchId || null,
      bookingBranchName,
      deliveryBranchId: data.deliveryBranchId || data.cn?.deliveryBranchId || null,
      deliveryBranchName,
      customerId: data.customerId || data.cn?.customerId || null,
      customerName,
      consignorId: data.consignorId || data.cn?.consignorId || null,
      consignorName,
      consigneeId: data.consigneeId || data.cn?.consigneeId || null,
      consigneeName,
      remarks: data.remarks || ''
    });

    this.incidents.clear();
    if (Array.isArray(incidentList) && incidentList.length > 0) {
      incidentList.forEach((inc: any) => {
        this.incidents.push(this.createIncidentGroup(inc));
      });
      this.activeIncidentIndex = 0;
    } else {
      this.activeIncidentIndex = -1;
    }

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    if (this.incidents.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.atLeastOneIncident', 'At least one incident is required'));
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields'));
      return;
    }

    const rawValues = this.form.getRawValue();
    const incidents = rawValues.incidents || [];

    // 1. Validate that each incident's packageNumbers.length matches incidentPkgQty
    const mismatchIncident = incidents.find((inc: any) => {
      const isExcess = inc.depsType === DEPS_Type.Excess || inc.depsType === 'Excess';
      const pkgs = Array.isArray(inc.packageNumbers) ? inc.packageNumbers : [];
      const qty = Number(inc.incidentPkgQty || 0);

      // If no serials exist in the CN to select from (and not Excess), don't enforce matching packageNumbers
      if (!isExcess && this.availableSerialNumbers.length === 0) {
        return false;
      }

      return pkgs.length !== qty;
    });
    if (mismatchIncident) {
      this.utilityService.showWarn(this.t('errorMessages.packageCountMismatch', 'Selected package count must match Incident Pkg Qty'));
      return;
    }

    // 2. Validate total incidentPkgQty against cnInvoiceQty (cannot exceed for non-Excess incidents)
    const nonExcessIncidents = incidents.filter((inc: any) => inc.depsType !== DEPS_Type.Excess && inc.depsType !== 'Excess');
    const totalIncidentQty = nonExcessIncidents.reduce((sum: number, inc: any) => sum + Number(inc.incidentPkgQty || 0), 0);
    const invoiceQty = this.totalCnPackages || Number(this.selectedCnData?.totalPackages || 0);
    if (invoiceQty > 0 && totalIncidentQty > invoiceQty) {
      this.utilityService.showWarn(
        this.t('errorMessages.incidentQtyCannotExceedCnQty', `Total incident package quantity (${totalIncidentQty}) cannot exceed CN quantity (${invoiceQty})`)
      );
      return;
    }

    const incidentPayloads = incidents.map((inc: any) => {
      const files = inc.files || [];
      const photosVideos = files.map((f: any) => ({
        id: f.id,
        name: f.name,
        attachmentUrl: f.attachmentUrl || f.signedUrl || (!f.objectURL?.startsWith('blob:') ? f.objectURL : null),
        signedUrl: f.signedUrl,
        type: f.type,
        size: f.size,
        documentType: f.documentType || '',
        documentNumber: f.documentNumber || '',
        description: f.description || ''
      }));

      return {
        ...(inc.id ? { id: inc.id } : {}),
        ...(inc.depsIncidentNumber ? { depsIncidentNumber: inc.depsIncidentNumber } : {}),
        depsType: inc.depsType,
        depsReasonId: inc.depsReasonId || null,
        incidentLocation: typeof inc.incidentLocation === 'object' ? inc.incidentLocation?.codeValue || inc.incidentLocation?.id : inc.incidentLocation,
        incidentEvent: typeof inc.incidentEvent === 'object' ? inc.incidentEvent?.codeValue || inc.incidentEvent?.id : inc.incidentEvent,
        incidentDateTime: inc.incidentDateTime ? new Date(inc.incidentDateTime).toISOString() : new Date().toISOString(),
        incidentReportingDateTime: inc.incidentReportingDateTime ? new Date(inc.incidentReportingDateTime).toISOString() : new Date().toISOString(),
        incidentDescription: inc.incidentDescription || '',
        incidentReportedBy: inc.incidentReportedBy || 'Internal',
        customerRefNo: inc.incidentReportedBy === 'Customer' ? (inc.customerRefNo || '') : null,
        incidentClaimAmount: Number(inc.incidentClaimAmount) || 0,
        incidentPkgQty: Number(inc.incidentPkgQty) || 0,
        packageNumbers: Array.isArray(inc.packageNumbers) ? inc.packageNumbers : [],
        cnInvoiceQty: invoiceQty || Number(inc.cnInvoiceQty) || null,
        cnInvoiceValue: inc.cnInvoiceValue != null ? Number(inc.cnInvoiceValue) : null,
        sealStatus: inc.sealStatus || '',
        photosVideos
      };
    });

    const payloadJSON = {
      cnId: rawValues.cnId,
      bookingRequestId: rawValues.bookingRequestId,
      bookingBranchId: rawValues.bookingBranchId,
      deliveryBranchId: rawValues.deliveryBranchId,
      customerId: rawValues.customerId,
      consignorId: rawValues.consignorId,
      consignorName: rawValues.consignorName,
      consigneeId: rawValues.consigneeId,
      consigneeName: rawValues.consigneeName,
      remarks: rawValues.remarks,
      incidents: incidentPayloads
    };

    const formData = new FormData();
    formData.append('data', JSON.stringify(payloadJSON));

    incidents.forEach((inc: any, i: number) => {
      const files = inc.files || [];
      files.forEach((f: any) => {
        const originalFile = f.originalFile instanceof File ? f.originalFile : (f instanceof File ? f : null);
        if (originalFile) {
          const uniqueId = f.id || Date.now().toString(36);
          const fileName = f.name ? `${uniqueId}_${f.name}` : originalFile.name;
          formData.append('files', originalFile, fileName);
          const meta = {
            ...f,
            uniqueId,
            incidentIndex: i,
            id: f.id || null,
            name: fileName,
            size: originalFile.size,
            type: originalFile.type,
            documentType: f.documentType || '',
            documentNumber: f.documentNumber || '',
            description: f.description || ''
          };
          formData.append('filesMeta', JSON.stringify(meta));
        }
      });
    });

    if (this.editId) {
      this.orderService.updateDeps(this.editId, formData).subscribe({
        next: (res: any) => {
          this.utilityService.showSuccess(res?.message || this.t('info.updatedSuccessfully', 'Updated successfully'));
          this.router.navigateByUrl(this.returnUrl);
        },
        error: (err: any) => {
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.operationFailed', 'Failed'));
        }
      });
    } else {
      this.orderService.addDeps(formData).subscribe({
        next: (res: any) => {
          this.utilityService.showSuccess(res?.message || this.t('info.savedSuccessfully', 'Saved successfully'));
          this.router.navigateByUrl(this.returnUrl);
        },
        error: (err: any) => {
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.operationFailed', 'Failed'));
        }
      });
    }
  }

  onReset(): void {
    if (this.editId || this.initialLoadedData) {
      if (this.initialLoadedData) {
        this.patchFormValues(JSON.parse(JSON.stringify(this.initialLoadedData)));
      } else if (this.editId) {
        this.loadDepsDetail(this.editId);
      }
      this.form.markAsPristine();
      this.form.markAsUntouched();
      this.utilityService.showInfo(this.t('info.formReset', 'Form reset to loaded data.'));
    } else {
      this.form.reset();
      this.resetCnSelection();
      this.form.markAsPristine();
      this.form.markAsUntouched();
    }
    this.cdr.markForCheck();
  }

  goBack(): void {
    this.router.navigateByUrl(this.returnUrl);
  }
}
