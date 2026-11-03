import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { primeNgModules } from '@/importPrimeNg';
import { HubManagementService } from '../hub.service';
import { UtilityService } from '@/layout/service/utility.service';
import { Subject, Subscription } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { FleetService } from '@/pages/masterData/fleet/fleet.service';
import { AdminService } from '@/pages/masterData/admin/admin.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { ScannerService } from '@/core/services/scanner.service';
import { SimpleDocumentUploadComponent } from '@/shared/components/simple-document-upload/simple-document-upload.component';
import { FileUploadConfig, UploadedFile } from '@/shared/components/file-upload';
import { TranslationService } from '@/core/i18n/translation.service';
import { VENDOR_ENDPOINTS, VEHICLE_ENDPOINTS, DRIVER_MASTER_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

export interface HubConsignmentRow {
  id: string;
  cnId?: string;
  docNumber: string;
  docType: string;
  customerName: string;
  consignorName: string;
  consigneeName: string;
  sourceBranchName: string;
  destinationBranchName: string;
  totalPackages: number;
  totalWeight: number;
  totalVolume: number;
  branchNameCode: string;
  nextLocationNameCode: string;
  scan: boolean;
  damage: boolean;
  damageRemarks: string;
  transactions: any[];
  ghuNumber: string;
  // weight/volume aliases used by summary getters
  weight: number;
  volume: number;
  status: string;
  damaged?: boolean;
  packageNumber: string;
  selected?: boolean;
}

export interface DamageDialogData {
  damageRemark: string;
  damageType: string;
  damageSeverity: string;
  incidentDateTime: Date | null;
}

@Component({
  selector: 'app-hub-loading',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TableModule,
    DialogModule,
    DropdownModule,
    DatePickerModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    CheckboxModule,
    TagModule,
    TooltipModule,
    ConfirmDialogModule,
    SimpleDocumentUploadComponent,
    LazyDropdownComponent,
    SortableFilterTableComponent,
    primeNgModules
  ],
  providers: [ConfirmationService],
  templateUrl: './hub-loading.component.html',
  styleUrls: ['./hub-loading.component.scss']
})
export class HubLoadingComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private hubService = inject(HubManagementService);
  private fleetService = inject(FleetService);
  private adminService = inject(AdminService);
  private utilityService = inject(UtilityService);
  private scannerService = inject(ScannerService);
  private confirmationService = inject(ConfirmationService);
  private translationService = inject(TranslationService);
  private cdr = inject(ChangeDetectorRef);

  hubLoadingForm!: FormGroup;

  branchOptions: any[] = [];
  ownershipOptions: any[] = [];
  vehicleOptions: any[] = [];
  driverOptions: any[] = [];

  selectedVehicleCapacity: number | null = null;

  // Endpoint definitions for lazy dropdowns
  VEHICLE_ENDPOINTS = VEHICLE_ENDPOINTS;
  DRIVER_MASTER_ENDPOINTS = DRIVER_MASTER_ENDPOINTS;
  quickCodeUrl = QUICK_CODE_ENDPOINTS.GET_ALL;

  get vehiclePayload(): any {
    const ownershipType = this.hubLoadingForm.get('ownershipType')?.value;
    if (ownershipType === 'Own') {
      return { filters: { ownershipType: 'Own' } };
    }
    return {};
  }

  hasSearched = false;
  isSearching = false;
  isScanning = false;
  layoutMode: 'side' | 'list' = 'side';
  isMarkingDamage = false;
  isLoadingTrip = false;

  eligibleConsignments: (HubConsignmentRow & { selected?: boolean })[] = [];
  filteredEligibleConsignments: (HubConsignmentRow & { selected?: boolean })[] = [];
  selectedConsignments: (HubConsignmentRow & { selected?: boolean })[] = [];

  scannedConsignments: HubConsignmentRow[] = [];
  selectedScannedConsignment: HubConsignmentRow | null = null;

  eligibleColumns: SortableFilterColumn[] = [];
  scannedColumns: SortableFilterColumn[] = [];

  // Scanner state
  isScanningActive = signal<boolean>(false);
  scannerStatus = signal<'Stopped' | 'Ready' | 'Processing'>('Stopped');
  isScannerAttached = signal<boolean>(false);
  lastScannedGhu = signal<string>('');
  scannerBuffer = signal<string>('');
  private scanQueue: string[] = [];
  private isProcessingScan = false;
  private scannerSubscription: Subscription | null = null;
  private bufferSubscription: Subscription | null = null;
  private deviceAttachedSubscription: Subscription | null = null;

  // DEPS Dialog State
  showDepsDialog = signal<boolean>(false);
  selectedGhuForDamage = signal<string>('');
  isGhuFieldDisabled = signal<boolean>(true);
  selectedCnForDamage = signal<string>('');
  selectedCnIdForDamage = signal<string>('');
  depsType = signal<'Damage' | 'Pilferage'>('Damage');
  depsImages = signal<UploadedFile[]>([]);
  maxDate = new Date();
  loadingGhuHistory = signal<boolean>(false);
  ghuHistoryList = signal<any[]>([]);
  activeHistoryImage = signal<string | null>(null);

  damageDialogData: DamageDialogData = {
    damageRemark: '',
    damageType: '',
    damageSeverity: '',
    incidentDateTime: new Date()
  };

  depsSeverityPayload = { filters: { codeType: 'DEPSDamageSeverity' } };
  depsTypePayload = computed(() => ({
    filters: { codeType: this.depsType() === 'Damage' ? 'DEPSDamageType' : 'DEPSPilferageType' }
  }));

  imageUploadConfig: FileUploadConfig = {
    maxFileSize: 5,
    allowedFileTypes: ['.jpg', '.jpeg', '.png'],
    multipleFiles: true,
    showPreview: true,
    showDownload: false,
    showDelete: true,
    viewMode: 'grid'
  };

  private destroy$ = new Subject<void>();

  get totalWeight(): number {
    return (this.scannedConsignments || []).reduce((sum, c) => sum + (Number(c.weight) || 0), 0);
  }

  get totalVolume(): number {
    return (this.scannedConsignments || []).reduce((sum, c) => sum + (Number(c.volume) || 0), 0);
  }

  get eligibleCount(): number {
    return (this.filteredEligibleConsignments || []).length;
  }

  get eligibleTotalWeight(): number {
    return (this.filteredEligibleConsignments || []).reduce((sum, c) => sum + (Number(c.weight) || 0), 0);
  }

  get eligibleTotalVolume(): number {
    return (this.filteredEligibleConsignments || []).reduce((sum, c) => sum + (Number(c.volume) || 0), 0);
  }

  get scannedCount(): number {
    return (this.scannedConsignments || []).length;
  }

  get canMarkDamage(): boolean {
    return Boolean(this.selectedScannedConsignment) && !this.isMarkingDamage;
  }

  get isAllEligibleSelected(): boolean {
    return (
      this.filteredEligibleConsignments.length > 0 &&
      this.selectedConsignments.length === this.filteredEligibleConsignments.length
    );
  }

  t(key: string, defaultText: string, params?: Record<string, string | number | boolean | null | undefined>): string {
    return this.translationService.translate(key, defaultText, params);
  }

  ngOnInit(): void {
    this.initColumns();
    this.initForm();
    this.loadBranches({ reloadTripsAfterLoad: false });
    this.loadOwnershipTypes();

    this.scannerSubscription = this.scannerService.getScanObservable().subscribe(serial => {
      this.handleScan(serial);
    });

    this.bufferSubscription = this.scannerService.getBufferObservable().subscribe(buf => {
      this.scannerBuffer.set(buf);
      this.cdr.markForCheck();
    });

    this.deviceAttachedSubscription = this.scannerService.getDeviceAttachedObservable().subscribe(attached => {
      this.isScannerAttached.set(attached);
      this.cdr.markForCheck();
    });
  }

  private initColumns(): void {
    this.eligibleColumns = [
      {
        key: 'select',
        type: 'checkbox',
        showHeaderCheckbox: true,
        header: '',
        width: '36px',
        minWidth: '36px',
        maxWidth: '44px',
        align: 'center',
        sortable: false,
        filterable: false
      },
      { key: 'docNumber', header: this.t('label.cnNo', 'CN No'), width: '120px', minWidth: '100px', sortable: true, filterable: true, wrap: false },
      { key: 'ghuNumber', header: this.t('label.ghuNo', 'GHU No'), width: '100px', minWidth: '90px', sortable: true, filterable: true, wrap: false },
      { key: 'customerName', header: this.t('label.customer', 'Customer'), width: '150px', minWidth: '120px', sortable: true, filterable: true, wrap: false },
      { key: 'consignorName', header: this.t('label.consignor', 'Consignor'), width: '150px', minWidth: '120px', sortable: true, filterable: true, wrap: false },
      { key: 'consigneeName', header: this.t('label.consignee', 'Consignee'), width: '150px', minWidth: '120px', sortable: true, filterable: true, wrap: false },
      { key: 'sourceBranchName', header: this.t('label.sourceBranch', 'Source Branch'), width: '110px', minWidth: '100px', sortable: true, filterable: true, wrap: false },
      { key: 'destinationBranchName', header: this.t('label.destinationBranch', 'Destination Branch'), width: '110px', minWidth: '100px', sortable: true, filterable: true, wrap: false },
      { key: 'totalPackages', header: this.t('label.packages', 'Packages'), width: '80px', minWidth: '70px', align: 'center', sortable: true, filterable: true, wrap: false },
      { key: 'totalWeight', header: this.t('label.weight', 'Weight'), width: '80px', minWidth: '70px', align: 'right', sortable: true, filterable: true, wrap: false },
      { key: 'totalVolume', header: this.t('label.volume', 'Volume'), width: '80px', minWidth: '70px', align: 'right', sortable: true, filterable: true, wrap: false },
      { key: 'branchNameCode', header: this.t('label.branch', 'Branch'), width: '100px', minWidth: '90px', sortable: true, filterable: true, wrap: false },
      { key: 'nextLocationNameCode', header: this.t('label.nextLocation', 'Next Location'), width: '110px', minWidth: '90px', sortable: true, filterable: true, wrap: false },
      { key: 'damage', header: this.t('label.damage', 'Damage'), width: '75px', minWidth: '65px', align: 'center', sortable: true, filterable: true, wrap: false, getValue: (r: any) => (r.damage || r.damaged) ? 'Yes' : 'No' },
      { key: 'damageRemarks', header: this.t('label.damageRemarks', 'Damage Remarks'), width: '140px', minWidth: '110px', sortable: true, filterable: true, wrap: false }
    ];

    this.scannedColumns = [
      {
        key: 'action',
        header: this.t('label.action', 'Action'),
        width: '46px',
        minWidth: '40px',
        maxWidth: '52px',
        align: 'center',
        sortable: false,
        filterable: false
      },
      { key: 'docNumber', header: this.t('label.cnNo', 'CN No'), width: '120px', minWidth: '100px', sortable: true, filterable: true, wrap: false },
      { key: 'ghuNumber', header: this.t('label.ghuNo', 'GHU No'), width: '100px', minWidth: '90px', sortable: true, filterable: true, wrap: false },
      { key: 'customerName', header: this.t('label.customer', 'Customer'), width: '150px', minWidth: '120px', sortable: true, filterable: true, wrap: false },
      { key: 'consignorName', header: this.t('label.consignor', 'Consignor'), width: '150px', minWidth: '120px', sortable: true, filterable: true, wrap: false },
      { key: 'consigneeName', header: this.t('label.consignee', 'Consignee'), width: '150px', minWidth: '120px', sortable: true, filterable: true, wrap: false },
      { key: 'sourceBranchName', header: this.t('label.sourceBranch', 'Source Branch'), width: '110px', minWidth: '100px', sortable: true, filterable: true, wrap: false },
      { key: 'destinationBranchName', header: this.t('label.destinationBranch', 'Destination Branch'), width: '110px', minWidth: '100px', sortable: true, filterable: true, wrap: false },
      { key: 'totalPackages', header: this.t('label.packages', 'Packages'), width: '80px', minWidth: '70px', align: 'center', sortable: true, filterable: true, wrap: false },
      { key: 'totalWeight', header: this.t('label.weight', 'Weight'), width: '80px', minWidth: '70px', align: 'right', sortable: true, filterable: true, wrap: false },
      { key: 'totalVolume', header: this.t('label.volume', 'Volume'), width: '80px', minWidth: '70px', align: 'right', sortable: true, filterable: true, wrap: false },
      { key: 'branchNameCode', header: this.t('label.branch', 'Branch'), width: '100px', minWidth: '90px', sortable: true, filterable: true, wrap: false },
      { key: 'nextLocationNameCode', header: this.t('label.nextLocation', 'Next Location'), width: '110px', minWidth: '90px', sortable: true, filterable: true, wrap: false },
      { key: 'status', header: this.t('label.status', 'Status'), width: '85px', minWidth: '75px', align: 'center', sortable: true, filterable: true, wrap: false },
      { key: 'damage', header: this.t('label.damage', 'Damage'), width: '75px', minWidth: '65px', align: 'center', sortable: true, filterable: true, wrap: false, getValue: (r: any) => (r.damage || r.damaged) ? 'Yes' : 'No' },
      { key: 'damageRemarks', header: this.t('label.damageRemarks', 'Damage Remarks'), width: '140px', minWidth: '110px', sortable: true, filterable: true, wrap: false }
    ];
  }

  ngOnDestroy(): void {
    if (this.scannerSubscription) {
      this.scannerSubscription.unsubscribe();
    }
    if (this.bufferSubscription) {
      this.bufferSubscription.unsubscribe();
    }
    if (this.deviceAttachedSubscription) {
      this.deviceAttachedSubscription.unsubscribe();
    }
    this.scannerService.stop();
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Header checkbox toggle for SortableFilterTable
  onToggleAllEligible(checked: boolean): void {
    if (checked) {
      this.selectedConsignments = [...this.filteredEligibleConsignments];
      this.filteredEligibleConsignments.forEach(item => (item.selected = true));
    } else {
      this.selectedConsignments = [];
      this.filteredEligibleConsignments.forEach(item => (item.selected = false));
    }
    this.cdr.markForCheck();
  }

  onSelectAllEligible(event: any) {
    const checked = Boolean(event?.checked ?? event);
    this.onToggleAllEligible(checked);
  }

  onEligibleRowClick(row: HubConsignmentRow & { selected?: boolean }): void {
    row.selected = !row.selected;
    this.onRowSelect({ checked: row.selected }, row);
  }

  onScannedRowClick(row: HubConsignmentRow): void {
    this.selectedScannedConsignment = row;
    this.cdr.markForCheck();
  }

  onRowClick(event: any, row: HubConsignmentRow & { selected?: boolean }) {
    row.selected = !row.selected;
    event.checked = row.selected;
    this.onRowSelect(event, row);
  }

  onRowSelect(event: any, row: HubConsignmentRow & { selected?: boolean }) {
    const checked = Boolean(event?.checked ?? row.selected);
    row.selected = checked;
    if (checked) {
      if (!this.selectedConsignments.some(x => x.id === row.id)) {
        this.selectedConsignments.push(row);
      }
    } else {
      const index = this.selectedConsignments.findIndex(x => x.id === row.id);
      if (index >= 0) {
        this.selectedConsignments.splice(index, 1);
      }
    }
    this.selectedConsignments = [...this.selectedConsignments];
    this.filteredEligibleConsignments = [...this.filteredEligibleConsignments];
    this.cdr.markForCheck();
  }

  private resetToInitialState(): void {
    const storedBranchId = localStorage.getItem('selectBranchId') || '';

    this.hubLoadingForm.reset(
      {
        branchId: storedBranchId,
        destinationBranchId: '',
        ownershipType: '',
        vehicleId: '',
        driverId: '',
        dateTime: new Date(),
        scanInput: ''
      },
      { emitEvent: false }
    );

    this.selectedVehicleCapacity = null;
    this.hasSearched = false;
    this.eligibleConsignments = [];
    this.filteredEligibleConsignments = [];
    this.selectedConsignments = [];
    this.scannedConsignments = [];
    this.selectedScannedConsignment = null;
    this.lastScannedGhu.set('');

    this.closeDamageDialog();
  }

  private initForm(): void {
    const storedBranchId = localStorage.getItem('selectBranchId') || '';

    this.hubLoadingForm = this.fb.group({
      branchId: [storedBranchId, Validators.required],
      destinationBranchId: ['', Validators.required],
      ownershipType: ['', Validators.required],
      vehicleId: ['', Validators.required],
      driverId: ['', Validators.required],
      dateTime: [new Date(), Validators.required],
      scanInput: ['']
    });

    this.hubLoadingForm.get('branchId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((branchId: string) => {
        this.onBranchChanged(branchId || '');
      });

    this.hubLoadingForm.get('destinationBranchId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((destId: string) => {
        const branchId = this.hubLoadingForm.get('branchId')?.value;
        if (destId && branchId && destId === branchId) {
          this.utilityService.showWarn(this.t('errorMessages.destinationCannotBeSameAsCurrent', 'Destination Location cannot be same as Current Location.'));
          this.hubLoadingForm.get('destinationBranchId')?.setValue('', { emitEvent: false });
        }
      });

    this.hubLoadingForm.get('ownershipType')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.hubLoadingForm.patchValue({ vehicleId: '' }, { emitEvent: false });
        this.selectedVehicleCapacity = null;
      });

    this.hubLoadingForm.get('scanInput')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((text: string) => {
        this.applyEligibleFilter(text || '');
      });
  }

  loadOwnershipTypes(): void {
    this.hubService.getQuickCodes('OwnershipType').subscribe({
      next: (res: any) => {
        this.ownershipOptions = res?.data?.data || [];
      },
      error: (err: any) => {
        console.error('Failed to load ownership types', err);
      }
    });
  }

  onVehicleSelected(option: any): void {
    if (!option) {
      this.selectedVehicleCapacity = null;
      return;
    }
    this.selectedVehicleCapacity = option?.vehicleType?.capacity || option?.capacityRcTon || null;
  }

  onDriverSelected(_option: any): void {}

  private onBranchChanged(_branchId: string): void {
    this.selectedVehicleCapacity = null;
    this.hubLoadingForm.patchValue(
      {
        scanInput: ''
      },
      { emitEvent: false }
    );

    this.hasSearched = false;
    this.eligibleConsignments = [];
    this.filteredEligibleConsignments = [];
    this.selectedConsignments = [];
    this.scannedConsignments = [];
    this.selectedScannedConsignment = null;
    this.lastScannedGhu.set('');
  }

  private loadBranches(options?: { reloadTripsAfterLoad?: boolean }): void {
    this.adminService.getLocation({ page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' }).subscribe({
      next: (res: any) => {
        this.branchOptions = res?.data?.data || [];
        const branchId = (this.hubLoadingForm.get('branchId')?.value as string) || '';
        if (options?.reloadTripsAfterLoad && branchId) {
          // Additional logic if any
        }
      },
      error: (err: any) => {
        console.error('Branch load error:', err);
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadBranch', 'Failed to load branch.'));
      }
    });
  }

  searchInventory(): void {
    const branchId = this.hubLoadingForm.get('branchId')?.value;
    if (!branchId) {
      this.utilityService.showWarn(this.t('errorMessages.selectLocationFirst', 'Please select a Location (Branch) first.'));
      return;
    }

    this.isSearching = true;
    const payload = {
      filters: {
        status: 'received',
        branchId: branchId
      },
      select: {
        id: true,
        docNumber: true,
        fcNumber: true,
        ghuName: true,
        docType: true,
        scan: true,
        damage: true,
        damageRemarks: true,
        customerName: true,
        consignorName: true,
        consigneeName: true,
        consignorAddress: true,
        consigneeAddress: true,
        sourceBranchName: true,
        totalPackages: true,
        totalVolume: true,
        totalWeight: true,
        destinationBranchName: true,
        transactions: {
          select: {
            id: true,
            packageNumber: true,
            weight: true,
            volume: true,
            scan: true,
            activityType: true,
            remarks: true,
            damage: true,
            damageRemarks: true,
            bayNumberId: true
          }
        },
        branch: {
          select: { nameCode: true }
        },
        nextLocation: {
          select: { nameCode: true }
        }
      }
    };

    this.hubService.geteligibleCnList(payload)
      .pipe(finalize(() => (this.isSearching = false)))
      .subscribe({
        next: (response: any) => {
          const mapped = this.mapInventoryResponse(response);
          this.eligibleConsignments = mapped.eligible;
          this.scannedConsignments = mapped.scanned;
          this.filteredEligibleConsignments = [...this.eligibleConsignments];
          this.selectedConsignments = [];
          this.selectedScannedConsignment = null;
          this.hasSearched = true;
          this.cdr.markForCheck();
        },
        error: (err: any) => {
          console.error('Hub loading inventory fetch error:', err);
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToFetchInventory', 'Failed to fetch inventory for selected trip.'));
          this.eligibleConsignments = [];
          this.scannedConsignments = [];
          this.filteredEligibleConsignments = [];
          this.selectedConsignments = [];
          this.selectedScannedConsignment = null;
          this.hasSearched = true;
          this.cdr.markForCheck();
        }
      });
  }

  clearInventory(): void {
    this.hasSearched = false;
    this.eligibleConsignments = [];
    this.filteredEligibleConsignments = [];
    this.selectedConsignments = [];
    this.scannedConsignments = [];
    this.selectedScannedConsignment = null;
    this.lastScannedGhu.set('');
  }

  private applyEligibleFilter(text: string): void {
    const term = text.trim().toLowerCase();
    if (!term) {
      this.filteredEligibleConsignments = [...this.eligibleConsignments];
    } else {
      this.filteredEligibleConsignments = this.eligibleConsignments.filter(row => {
        return (
          (row.docNumber || '').toLowerCase().includes(term) ||
          (row.customerName || '').toLowerCase().includes(term) ||
          (row.consignorName || '').toLowerCase().includes(term) ||
          (row.consigneeName || '').toLowerCase().includes(term) ||
          (row.sourceBranchName || '').toLowerCase().includes(term) ||
          (row.destinationBranchName || '').toLowerCase().includes(term) ||
          (row.ghuNumber || '').toLowerCase().includes(term) ||
          (row.packageNumber || '').toLowerCase().includes(term)
        );
      });
    }
    this.selectedConsignments = [];
    this.filteredEligibleConsignments.forEach(r => (r.selected = false));
  }

  private mapInventoryResponse(res: any): {
    eligible: (HubConsignmentRow & { selected?: boolean })[];
    scanned: HubConsignmentRow[];
  } {
    const data = res?.data?.data ?? res?.data ?? res ?? [];
    const list = Array.isArray(data) ? data : (data && typeof data === 'object' ? [data] : []);

    const eligible: (HubConsignmentRow & { selected?: boolean })[] = [];
    const scanned: HubConsignmentRow[] = [];

    list.forEach((item: any) => {
      const transactions: any[] = item?.transactions || [];

      if (transactions.length > 0) {
        transactions.forEach((txn: any) => {
          const scan = Boolean(txn?.scan);
          const damage = Boolean(txn?.damage);
          const status = scan ? (damage ? 'Damage' : 'Scanned') : 'Eligible';

          const row: HubConsignmentRow & { selected?: boolean } = {
            id: txn?.id || `${item?.id}-${txn?.packageNumber}`,
            cnId: item?.id || '',
            docNumber: item?.docNumber || '',
            docType: item?.docType || '',
            customerName: item?.customerName || '',
            consignorName: item?.consignorName || '',
            consigneeName: item?.consigneeName || '',
            sourceBranchName: item?.sourceBranchName || '',
            destinationBranchName: item?.destinationBranchName || '',
            totalPackages: Number(item?.totalPackages ?? 0),
            totalWeight: Number(item?.totalWeight ?? 0),
            totalVolume: Number(item?.totalVolume ?? 0),
            branchNameCode: item?.branch?.nameCode || '',
            nextLocationNameCode: item?.nextLocation?.nameCode || '',
            scan,
            damage,
            damageRemarks: txn?.damageRemarks || item?.damageRemarks || '',
            transactions,
            ghuNumber: txn?.packageNumber || '',
            weight: Number(txn?.weight ?? item?.totalWeight ?? 0),
            volume: Number(txn?.volume ?? item?.totalVolume ?? 0),
            status,
            damaged: damage,
            packageNumber: txn?.packageNumber || ''
          };

          if (scan) scanned.push(row);
          else eligible.push(row);
        });
      } else {
        const scan = Boolean(item?.scan);
        const damage = Boolean(item?.damage);
        const status = scan ? (damage ? 'Damage' : 'Scanned') : 'Eligible';

        const row: HubConsignmentRow & { selected?: boolean } = {
          id: item?.id || item?.docNumber || '',
          cnId: item?.id || '',
          docNumber: item?.docNumber || '',
          docType: item?.docType || '',
          customerName: item?.customerName || '',
          consignorName: item?.consignorName || '',
          consigneeName: item?.consigneeName || '',
          sourceBranchName: item?.sourceBranchName || '',
          destinationBranchName: item?.destinationBranchName || '',
          totalPackages: Number(item?.totalPackages ?? 0),
          totalWeight: Number(item?.totalWeight ?? 0),
          totalVolume: Number(item?.totalVolume ?? 0),
          branchNameCode: item?.branch?.nameCode || '',
          nextLocationNameCode: item?.nextLocation?.nameCode || '',
          scan,
          damage,
          damageRemarks: item?.damageRemarks || '',
          transactions: [],
          ghuNumber: '',
          weight: Number(item?.totalWeight ?? 0),
          volume: Number(item?.totalVolume ?? 0),
          status,
          damaged: damage,
          packageNumber: ''
        };

        if (scan) scanned.push(row);
        else eligible.push(row);
      }
    });

    return { eligible, scanned };
  }

  // --- HID Scanner Controls & Scan Logic ---
  async toggleScanner(): Promise<void> {
    if (this.isScanningActive()) {
      this.scannerService.stop();
      this.isScanningActive.set(false);
      this.scannerStatus.set('Stopped');
      this.cdr.markForCheck();

      if (this.isScannerAttached()) {
        this.confirmationService.confirm({
          message: this.t('dialogs.confirmDisconnectScanner', 'Do you also want to disconnect the scanner device?'),
          header: this.t('dialogs.disconnectScanner', 'Disconnect Scanner'),
          icon: 'pi pi-exclamation-triangle',
          accept: async () => {
            await this.scannerService.disconnectScanner();
            this.cdr.markForCheck();
          }
        });
      }
    } else {
      if (!this.isScannerAttached()) {
        const granted = await this.scannerService.requestScannerPermission();
        if (!granted) {
          this.utilityService.showWarn(
            this.t('errorMessages.scannerNotConnected', 'Scanner is not connected. Please connect a scanner first.')
          );
          return;
        }
      }
      this.scannerService.start();
      this.isScanningActive.set(true);
      this.scannerStatus.set('Ready');
      this.cdr.markForCheck();
    }
  }

  private handleScan(serial: string): void {
    if (!serial) return;
    this.scanQueue.push(serial.trim());
    if (!this.isProcessingScan) {
      this.processNextScan();
    }
  }

  onManualScanInput(event?: any): void {
    const inputVal = (this.hubLoadingForm.get('scanInput')?.value || '').trim();
    if (inputVal) {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      this.handleScan(inputVal);
    }
  }

  private async processNextScan(): Promise<void> {
    if (this.scanQueue.length === 0) {
      this.isProcessingScan = false;
      this.scannerStatus.set(this.isScanningActive() ? 'Ready' : 'Stopped');
      this.cdr.markForCheck();
      return;
    }

    this.isProcessingScan = true;
    this.scannerStatus.set('Processing');
    this.cdr.markForCheck();

    const input = this.scanQueue.shift();
    if (input) {
      const term = input.trim();
      const alreadyScanned = this.scannedConsignments.find(
        c =>
          (c.ghuNumber && c.ghuNumber.toLowerCase() === term.toLowerCase()) ||
          (c.packageNumber && c.packageNumber.toLowerCase() === term.toLowerCase()) ||
          (c.docNumber && c.docNumber.toLowerCase() === term.toLowerCase())
      );

      if (alreadyScanned) {
        this.utilityService.showWarn(
          this.t('errorMessages.ghuAlreadyScanned', `GHU / Consignment "${term}" is already in the Scanned list.`)
        );
      } else {
        let matches = this.eligibleConsignments.filter(
          c =>
            (c.ghuNumber && c.ghuNumber.toLowerCase() === term.toLowerCase()) ||
            (c.packageNumber && c.packageNumber.toLowerCase() === term.toLowerCase())
        );

        if (matches.length === 0) {
          matches = this.eligibleConsignments.filter(
            c => c.docNumber && c.docNumber.toLowerCase() === term.toLowerCase()
          );
        }

        if (matches.length === 0) {
          this.utilityService.showWarn(
            this.t('errorMessages.ghuNotFound', `GHU / Consignment "${term}" not found in eligible consignments.`)
          );
        } else {
          await this.scanItemsViaApi(matches, term);
        }
      }
    }

    await new Promise(resolve => setTimeout(resolve, 50));
    this.processNextScan();
  }

  private scanItemsViaApi(itemsToScan: HubConsignmentRow[], scannedLabel: string): Promise<void> {
    return new Promise(resolve => {
      const payload = {
        scanPurpose: 'loading',
        items: itemsToScan.map(row => ({
          docNumber: row.docNumber,
          ...(row.packageNumber ? { packageNumber: row.packageNumber } : {})
        }))
      };

      this.hubService.scanHubReceipt(payload).subscribe({
        next: (res: any) => {
          this.utilityService.showSuccess(
            res?.message || this.t('info.scannedSuccessfully', `Successfully scanned "${scannedLabel}".`)
          );
          this.lastScannedGhu.set(scannedLabel);

          // Remove scanned items from eligible list
          const idsToMove = new Set(itemsToScan.map(i => i.id));
          this.eligibleConsignments = this.eligibleConsignments.filter(i => !idsToMove.has(i.id));
          this.filteredEligibleConsignments = this.filteredEligibleConsignments.filter(i => !idsToMove.has(i.id));
          this.selectedConsignments = this.selectedConsignments.filter(i => !idsToMove.has(i.id));

          // Prepend to scanned list
          itemsToScan.forEach(row => {
            row.scan = true;
            row.status = row.damage ? 'Damage' : 'Scanned';
            row.selected = false;
            this.scannedConsignments.unshift(row);
          });

          this.scannedConsignments = [...this.scannedConsignments];
          this.cdr.markForCheck();
          resolve();
        },
        error: (err: any) => {
          console.error('Hub loading scan error:', err);
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.scanFailed', 'Failed to scan consignment(s).')
          );
          resolve();
        }
      });
    });
  }

  onScanSelected(): void {
    if (this.isScanning) return;

    const scanTargets = [...(this.selectedConsignments || [])].filter(Boolean);
    if (scanTargets.length === 0) {
      this.utilityService.showWarn('Please select at least one item to scan.');
      return;
    }

    this.isScanning = true;
    this.scanItemsViaApi(scanTargets, `${scanTargets.length} item(s)`).finally(() => {
      this.isScanning = false;
    });
  }

  isGhuNumberBlank(ghu?: string | null): boolean {
    if (ghu === null || ghu === undefined) return true;
    const trimmed = String(ghu).trim();
    return trimmed === '' || trimmed === '-' || trimmed.toLowerCase() === 'unknown' || trimmed.toLowerCase() === 'null';
  }

  // --- DEPS Case Implementation (Same as Trip Execution) ---
  openDepsDialog(row: HubConsignmentRow, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.updateMaxDate();
    const rawGhu = row.ghuNumber || row.packageNumber || '';
    const isBlank = this.isGhuNumberBlank(rawGhu);
    const cleanGhu = isBlank ? '' : String(rawGhu).trim();
    this.selectedGhuForDamage.set(cleanGhu);
    this.isGhuFieldDisabled.set(!isBlank);
    this.selectedCnForDamage.set(row.docNumber || '');
    this.selectedCnIdForDamage.set(row.cnId || row.id || '');
    this.depsType.set('Damage');
    this.depsRemarkReset();
    this.depsImages.set([]);
    this.showDepsDialog.set(true);
    this.fetchGhuDepsHistory(cleanGhu || null, this.selectedCnIdForDamage());
    this.cdr.markForCheck();
  }

  onOpenDepsForSelected(): void {
    if (!this.selectedScannedConsignment) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectConsignmentForDeps', 'Please select a scanned consignment to mark DEPS.')
      );
      return;
    }
    this.openDepsDialog(this.selectedScannedConsignment);
  }

  updateMaxDate(): void {
    this.maxDate = new Date();
  }

  private depsRemarkReset(): void {
    this.damageDialogData = {
      damageRemark: '',
      damageType: '',
      damageSeverity: '',
      incidentDateTime: this.maxDate
    };
  }

  onDepsTypeChange(newType: 'Damage' | 'Pilferage'): void {
    this.depsType.set(newType);
    this.damageDialogData.damageType = '';
    this.damageDialogData.damageSeverity = '';
    this.cdr.markForCheck();
  }

  onDepsImagesChange(files: UploadedFile[]): void {
    this.depsImages.set([...files]);
    this.cdr.markForCheck();
  }

  closeDamageDialog(): void {
    this.showDepsDialog.set(false);
    this.selectedGhuForDamage.set('');
    this.selectedCnForDamage.set('');
    this.selectedCnIdForDamage.set('');
    this.depsImages.set([]);
    this.isGhuFieldDisabled.set(true);
    this.depsRemarkReset();
    this.cdr.markForCheck();
  }

  fetchGhuDepsHistory(ghu: string | null, cnId: string): void {
    this.loadingGhuHistory.set(true);
    this.ghuHistoryList.set([]);
    this.cdr.markForCheck();

    const payload = ghu ? { ghuSerialNo: ghu } : {};

    this.hubService.getGhuDepsHistory(cnId, payload).pipe(
      finalize(() => {
        this.loadingGhuHistory.set(false);
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || res || [];
        const rawList = Array.isArray(data) ? data : (data && typeof data === 'object' ? [data] : []);
        const flattenedList: any[] = [];
        rawList.forEach(item => {
          if (!item) return;
          const incidents = Array.isArray(item.incidents) ? item.incidents : [];
          incidents.forEach((inc: any) => {
            if (!inc) return;
            flattenedList.push({
              caseId: item.id,
              depsCaseNumber: item.depsCaseNumber,
              createdAt: item.createdAt || inc.createdAt || inc.incidentDateTime,
              totalClaimAmount: item.totalClaimAmount,
              incidentId: inc.id,
              depsIncidentNumber: inc.depsIncidentNumber,
              incidentLocation: inc.incidentLocation,
              incidentEvent: inc.incidentEvent,
              incidentDateTime: inc.incidentDateTime,
              incidentReportingDateTime: inc.incidentReportingDateTime,
              damageType: inc.damageType,
              damageSeverity: inc.damageSeverity,
              damageRemark: inc.damageRemark,
              depsType: inc.depsType,
              images: Array.isArray(inc.photosVideos)
                ? inc.photosVideos.map((img: any) => img.signedUrl || img.url)
                : (Array.isArray(inc.images) ? inc.images : [])
            });
          });
        });
        this.ghuHistoryList.set(flattenedList);
      },
      error: (err: any) => {
        console.error('Fetch GHU history error:', err);
      }
    });
  }

  confirmDepsSubmit(): void {
    const cnNumber = this.selectedCnForDamage();
    const ghu = this.selectedGhuForDamage()?.trim();
    const type = this.depsType();

    if (this.isGhuNumberBlank(ghu)) {
      this.utilityService.showWarn(
        this.t('errorMessages.ghuNumberRequired', 'GHU Number is required to save DEPS case.')
      );
      return;
    }
    if (!cnNumber) return;

    if (
      !this.damageDialogData.damageRemark ||
      !this.damageDialogData.damageType ||
      !this.damageDialogData.damageSeverity ||
      !this.damageDialogData.incidentDateTime
    ) {
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return;
    }

    if (this.depsImages().length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.depsImageRequired', 'Please upload at least one document.')
      );
      return;
    }

    const payloadData = {
      cnId: this.selectedCnIdForDamage() || '',
      damagePurpose: 'loading',
      docNumber: cnNumber,
      packageNumber: ghu,
      damageRemark: this.damageDialogData.damageRemark,
      damageType: this.damageDialogData.damageType,
      damageSeverity: this.damageDialogData.damageSeverity,
      incidentDateTime: this.damageDialogData.incidentDateTime
        ? new Date(this.damageDialogData.incidentDateTime).toISOString()
        : null,
      depsType: type
    };

    this.isMarkingDamage = true;
    this.cdr.markForCheck();

    const formData = new FormData();
    formData.append('data', JSON.stringify(payloadData));

    this.depsImages().forEach(file => {
      if (file.originalFile instanceof File) {
        formData.append('files', file.originalFile, file.name);
      }
    });

    this.hubService.markGhuDeps(formData).pipe(
      finalize(() => {
        this.isMarkingDamage = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(
          res?.message || this.t('info.depsMarkedSuccessfully', 'Case marked successfully.')
        );
        this.closeDamageDialog();

        // Update damage state in scanned & eligible lists
        const updateRow = (r: HubConsignmentRow) => {
          if (
            r.docNumber === cnNumber &&
            (r.ghuNumber === ghu || r.packageNumber === ghu)
          ) {
            r.damage = true;
            r.damaged = true;
            r.damageRemarks = this.damageDialogData.damageRemark;
            if (r.status === 'Scanned') {
              r.status = 'Damage';
            }
          }
        };

        this.scannedConsignments.forEach(updateRow);
        this.eligibleConsignments.forEach(updateRow);
        this.filteredEligibleConsignments.forEach(updateRow);
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        console.error('Mark DEPS error:', err);
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.depsMarkFailed', 'Failed to mark case.')
        );
      }
    });
  }

  onLoadTrip(): void {
    if (this.isLoadingTrip) return;

    const branchId = (this.hubLoadingForm.get('branchId')?.value as string) || '';
    if (!branchId) {
      this.utilityService.showWarn(this.t('errorMessages.locationBranchRequired', 'Location (Branch) is required.'));
      return;
    }

    if (this.scannedConsignments.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.scanAtLeastOneBeforeLoading', 'Please scan at least one consignment before loading.'));
      return;
    }

    if (this.hubLoadingForm.invalid) {
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields.'));
      this.hubLoadingForm.markAllAsTouched();
      return;
    }

    const dateTime = this.hubLoadingForm.get('dateTime')?.value;
    const loadingDate = dateTime ? new Date(dateTime).toISOString() : new Date().toISOString();

    const payload: any = {
      branchId,
      destinationBranchId: this.hubLoadingForm.get('destinationBranchId')?.value,
      ownershipType: this.hubLoadingForm.get('ownershipType')?.value,
      vehicleId: this.hubLoadingForm.get('vehicleId')?.value,
      driverId: this.hubLoadingForm.get('driverId')?.value,
      loadingDate,
      totalWeight: this.totalWeight,
      totalVolume: this.totalVolume,
      details: this.scannedConsignments.map(row => ({
        gcId: (row.id || '').toString(),
        docType: (row.docType || '').toString(),
        docNumber: (row.docNumber || '').toString(),
        weight: Number(row.weight ?? 0),
        volume: Number(row.volume ?? 0),
        destination: (row.nextLocationNameCode || '').toString(),
        damaged: Boolean(row.damage ?? row.damaged ?? false)
      }))
    };

    this.isLoadingTrip = true;
    this.hubService.hubLoading(payload).pipe(finalize(() => (this.isLoadingTrip = false))).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || this.t('successMessages.hubLoadingSavedSuccessfully', 'Hub loading saved successfully.'));
        this.resetToInitialState();
      },
      error: (err: any) => {
        console.error('Hub loading error:', err);
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadTrip', 'Failed to load trip.'));
      }
    });
  }
}
