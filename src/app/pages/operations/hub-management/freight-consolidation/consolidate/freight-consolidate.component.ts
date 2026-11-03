import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { HubManagementService } from '../../hub.service';
import { of, Subject, Subscription } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, finalize, map, switchMap, takeUntil } from 'rxjs/operators';
import { AdminService } from '@/pages/masterData/admin/admin.service';
import { ScannerService } from '@/core/services/scanner.service';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SimpleDocumentUploadComponent } from '@/shared/components/simple-document-upload/simple-document-upload.component';
import { FileUploadConfig, UploadedFile } from '@/shared/components/file-upload';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

export interface FreightGhuRow {
  id: string;
  gcId: string;
  docNumber: string;
  packageNumber: string;
  branchName: string;
  nextLocationName: string;
  totalWeight: number;
  totalVolume: number;
  quantity: number;
  ghuSrNo: string;
  ghuName: string;
  status: string;
  damaged: boolean;
  gcNumber: string;
  transactionId?: string;
  isConsolidated?: boolean;
  isScanned?: boolean;
  damageRemarks?: string;
}

export interface DamageDialogData {
  damageRemark: string;
  damageType: string;
  damageSeverity: string;
  incidentDateTime?: Date | null;
}

@Component({
  selector: 'app-freight-consolidate',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TableModule,
    DropdownModule,
    MultiSelectModule,
    ButtonModule,
    InputTextModule,
    DialogModule,
    TextareaModule,
    DatePickerModule,
    TooltipModule,
    TagModule,
    CheckboxModule,
    ConfirmDialogModule,
    SortableFilterTableComponent,
    LazyDropdownComponent,
    SimpleDocumentUploadComponent,
    primeNgModules
  ],
  providers: [ConfirmationService],
  templateUrl: './freight-consolidate.component.html',
  styleUrls: ['./freight-consolidate.component.scss']
})
export class FreightConsolidateComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private hubService = inject(HubManagementService);
  private adminService = inject(AdminService);
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);
  private scannerService = inject(ScannerService);
  private cdr = inject(ChangeDetectorRef);
  private confirmationService = inject(ConfirmationService);

  readonly t = this.translationService.translate.bind(this.translationService);
  quickCodeUrl = QUICK_CODE_ENDPOINTS.GET_ALL;

  consolidateForm!: FormGroup;

  branchOptions: any[] = [];
  nextLocationOptions: any[] = [];

  hasSearched = false;
  isSearching = false;
  isRefreshing = false;
  isScanning = false;
  isSaving = false;
  layoutMode: 'side' | 'list' = 'side';

  toggleLayoutMode(): void {
    this.layoutMode = this.layoutMode === 'side' ? 'list' : 'side';
  }

  eligibleItems: FreightGhuRow[] = [];
  filteredEligibleItems: FreightGhuRow[] = [];
  selectedEligibleItems: FreightGhuRow[] = [];

  scannedItems: FreightGhuRow[] = [];
  selectedScannedItem: FreightGhuRow | null = null;

  private destroy$ = new Subject<void>();
  private branchTypeahead$ = new Subject<string>();
  private nextLocationTypeahead$ = new Subject<string>();

  // Scanner state (similar to trip-transhipment)
  isScanningActive = signal<boolean>(false);
  scannerStatus = signal<'Stopped' | 'Ready' | 'Processing'>('Stopped');
  lastScannedGhu = signal<string | null>(null);
  scannerBuffer = signal<string>('');
  isScannerAttached = signal<boolean>(false);

  private scanQueue: string[] = [];
  private isProcessingScan = false;
  private scannerSubscription: Subscription | null = null;
  private bufferSubscription: Subscription | null = null;
  private deviceAttachedSubscription: Subscription | null = null;

  // Table columns for SortableFilterTable
  tableColumnsEligible: SortableFilterColumn[] = [
    { key: 'select', header: '', sortable: false, filterable: false, width: '40px', minWidth: '40px', type: 'checkbox', showHeaderCheckbox: true, align: 'center' },
    { key: 'gcNumber', header: 'CN Number', sortable: true, filterable: true, minWidth: '120px' },
    { key: 'ghuSrNo', header: 'GHU Sr No', sortable: true, filterable: true, minWidth: '110px' },
    { key: 'ghuName', header: 'GHU Name', sortable: true, filterable: true, minWidth: '140px' },
    { key: 'quantity', header: 'Qty', sortable: true, filterable: false, width: '65px', minWidth: '55px', align: 'right' },
    { key: 'totalVolume', header: 'Vol', sortable: true, filterable: false, width: '70px', minWidth: '60px', align: 'right' },
    { key: 'totalWeight', header: 'Wt', sortable: true, filterable: false, width: '70px', minWidth: '60px', align: 'right' },
    { key: 'nextLocationName', header: 'Next Location', sortable: true, filterable: true, minWidth: '130px' },
    { key: 'status', header: 'Status', sortable: true, filterable: true, width: '90px', minWidth: '80px', align: 'center' }
  ];

  tableColumnsScanned: SortableFilterColumn[] = [
    { key: 'select', header: '', sortable: false, filterable: false, width: '40px', minWidth: '40px', type: 'checkbox', showHeaderCheckbox: true, align: 'center' },
    { key: 'action', header: 'Action', sortable: false, filterable: false, width: '50px', minWidth: '45px', align: 'center' },
    { key: 'gcNumber', header: 'CN Number', sortable: true, filterable: true, minWidth: '120px' },
    { key: 'ghuSrNo', header: 'GHU Sr No', sortable: true, filterable: true, minWidth: '110px' },
    { key: 'ghuName', header: 'GHU Name', sortable: true, filterable: true, minWidth: '140px' },
    { key: 'quantity', header: 'Qty', sortable: true, filterable: false, width: '65px', minWidth: '55px', align: 'right' },
    { key: 'totalVolume', header: 'Vol', sortable: true, filterable: false, width: '70px', minWidth: '60px', align: 'right' },
    { key: 'totalWeight', header: 'Wt', sortable: true, filterable: false, width: '70px', minWidth: '60px', align: 'right' },
    { key: 'nextLocationName', header: 'Next Location', sortable: true, filterable: true, minWidth: '130px' },
    { key: 'status', header: 'Status', sortable: true, filterable: true, width: '90px', minWidth: '80px', align: 'center' }
  ];

  eligibleHeaderChecked = false;
  isScannedHeaderChecked = false;

  // DEPS Dialog State (Incident creation matching hub-loading / trip execution)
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
  isMarkingDamage = false;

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
    showPreview: true
  };

  get canMarkDamage(): boolean {
    return Boolean(this.selectedScannedItem) && !this.isMarkingDamage;
  }

  get eligibleTotalWeight(): number {
    return this.filteredEligibleItems.reduce((sum, c) => sum + (c.totalWeight || 0), 0);
  }

  get eligibleTotalVolume(): number {
    return this.filteredEligibleItems.reduce((sum, c) => sum + (c.totalVolume || 0), 0);
  }

  get consolidateTotalWeight(): number {
    return this.scannedItems.reduce((sum, c) => sum + (c.totalWeight || 0), 0);
  }

  get consolidateTotalVolume(): number {
    return this.scannedItems.reduce((sum, c) => sum + (c.totalVolume || 0), 0);
  }

  ngOnInit(): void {
    const storedBranchId = localStorage.getItem('selectBranchId') || '';

    this.consolidateForm = this.fb.group({
      branchId: [storedBranchId || '', Validators.required],
      nextLocationIds: [[], Validators.required],
      scanInput: ['']
    });

    this.initTypeahead();

    this.loadBranchOptions(storedBranchId);
    this.loadNextLocations();

    this.consolidateForm.get('scanInput')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value: string) => {
        this.filterEligible(value || '');
      });

    // Scanner subscriptions matching trip-transhipment
    this.scannerSubscription = this.scannerService.getScanObservable().subscribe(data => {
      if (data && this.isScanningActive()) {
        this.handleScan(data);
      }
    });

    this.bufferSubscription = this.scannerService.getBufferObservable().subscribe(buf => {
      this.scannerBuffer.set(buf);
      this.cdr.markForCheck();
    });

    this.deviceAttachedSubscription = this.scannerService.getDeviceAttachedObservable().subscribe(attached => {
      this.isScannerAttached.set(attached);
      if (!attached && this.isScanningActive()) {
        this.isScanningActive.set(false);
        this.scannerStatus.set('Stopped');
        this.cdr.markForCheck();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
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
  }

  // --- Scanner Control (trip-transhipment style) ---
  async toggleScanner(): Promise<void> {
    if (this.isScanningActive()) {
      this.scannerService.stop();
      this.isScanningActive.set(false);
      this.scannerStatus.set('Stopped');
      this.cdr.markForCheck();

      if (this.isScannerAttached()) {
        this.confirmationService.confirm({
          key: 'consolidateConfirm',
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
          this.utilityService.showWarn(this.t('errorMessages.scannerNotConnected', 'Scanner is not connected. Please connect a scanner first.'));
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

  private async processNextScan(): Promise<void> {
    if (this.scanQueue.length === 0) {
      this.isProcessingScan = false;
      this.scannerStatus.set('Ready');
      this.cdr.markForCheck();
      return;
    }

    this.isProcessingScan = true;
    this.scannerStatus.set('Processing');
    this.cdr.markForCheck();

    const input = this.scanQueue.shift();
    if (input) {
      this.lastScannedGhu.set(input);
      this.consolidateForm.get('scanInput')?.setValue(input);
      this.onScan();
    }

    await new Promise(resolve => setTimeout(resolve, 300));
    this.processNextScan();
  }

  onBranchTypeahead(searchText: string): void {
    this.branchTypeahead$.next(searchText || '');
  }

  onNextLocationTypeahead(searchText: string): void {
    this.nextLocationTypeahead$.next(searchText || '');
  }

  onClearFilters(): void {
    const storedBranchId = localStorage.getItem('selectBranchId') || '';
    this.consolidateForm.reset({
      branchId: storedBranchId || '',
      nextLocationIds: [],
      scanInput: ''
    });

    this.hasSearched = false;
    this.eligibleItems = [];
    this.filteredEligibleItems = [];
    this.selectedEligibleItems = [];
    this.scannedItems = [];
    this.selectedScannedItem = null;
    this.eligibleHeaderChecked = false;
    this.isScannedHeaderChecked = false;
    this.lastScannedGhu.set(null);
  }

  onSearch(): void {
    if (this.isSearching) return;

    const branchId = (this.consolidateForm.get('branchId')?.value as string) || '';
    const nextLocationIds = this.getSelectedNextLocationIds();

    if (!branchId || nextLocationIds.length === 0) {
      this.consolidateForm.get('branchId')?.markAsTouched();
      this.consolidateForm.get('nextLocationIds')?.markAsTouched();
      this.utilityService.showWarn('Location (Branch) and Next Location are mandatory to search.');
      return;
    }

    this.hasSearched = true;
    this.selectedEligibleItems = [];
    this.selectedScannedItem = null;
    this.eligibleHeaderChecked = false;
    this.isScannedHeaderChecked = false;

    this.refreshBranchGcsLists({ mode: 'search', clearScanInput: true });
  }

  onScan(): void {
    const branchId = (this.consolidateForm.get('branchId')?.value as string) || '';
    const nextLocationIds = this.getSelectedNextLocationIds();
    if (!this.hasSearched || !branchId || nextLocationIds.length === 0) {
      this.utilityService.showWarn('Please search with Location (Branch) and Next Location before scanning.');
      return;
    }

    let scanTargets: FreightGhuRow[] = [];

    if (this.selectedEligibleItems.length > 0) {
      scanTargets = [...this.selectedEligibleItems];
    } else {
      const scanValue = (this.consolidateForm.get('scanInput')?.value || '').trim().toLowerCase();
      if (scanValue) {
        const ghuMatch = this.eligibleItems.find(row => {
          const ghuSrNo = (row.ghuSrNo || row.packageNumber || '').toString().toLowerCase();
          return ghuSrNo === scanValue;
        });

        if (ghuMatch) {
          scanTargets = [ghuMatch];
        } else {
          const gcMatches = this.eligibleItems.filter(row => {
            const gcNumber = (row.gcNumber || row.docNumber || '').toString().toLowerCase();
            return gcNumber === scanValue;
          });
          if (gcMatches.length) scanTargets = [...gcMatches];
        }
      }
    }

    if (scanTargets.length === 0) {
      const scanVal = (this.consolidateForm.get('scanInput')?.value || '').trim();
      if (scanVal) {
        const alreadyScanned = this.scannedItems.some(row => {
          const ghuSrNo = (row.ghuSrNo || row.packageNumber || '').toString().toLowerCase();
          const gcNumber = (row.gcNumber || row.docNumber || '').toString().toLowerCase();
          return ghuSrNo === scanVal.toLowerCase() || gcNumber === scanVal.toLowerCase();
        });
        if (alreadyScanned) {
          this.utilityService.showWarn(`Item ${scanVal} is already scanned.`);
        } else {
          this.utilityService.showWarn(`Item ${scanVal} not found in eligible list.`);
        }
      }
      return;
    }

    if (this.isScanning) return;

    this.isScanning = true;

    const payload = {
      scanPurpose: 'consolidation',
      items: scanTargets.map(row => ({
        docNumber: row.gcNumber,
        ...(row.packageNumber ? { packageNumber: row.packageNumber } : {})
      }))
    };

    this.hubService.scanHubReceipt(payload).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || 'GHU(s) scanned successfully.');
        this.selectedEligibleItems = [];
        this.selectedScannedItem = null;
        this.eligibleHeaderChecked = false;
        this.isScannedHeaderChecked = false;
        this.consolidateForm.get('scanInput')?.setValue('');
        this.filterEligible('');
        this.isScanning = false;
        this.refreshBranchGcsLists({ mode: 'refresh', clearScanInput: true });
      },
      error: (err: any) => {
        this.isScanning = false;
        console.error('Consolidate scan error:', err);
        this.utilityService.showError(err?.error?.message || 'Failed to scan GHU(s).');
      }
    });
  }

  // --- Selection helpers for SortableFilterTable ---
  toggleAllEligible(checked: boolean): void {
    this.eligibleHeaderChecked = checked;
    if (checked) {
      this.selectedEligibleItems = [...this.filteredEligibleItems];
    } else {
      this.selectedEligibleItems = [];
    }
  }

  isEligibleSelected(row: FreightGhuRow): boolean {
    return this.selectedEligibleItems.some(r => r.id === row.id);
  }

  toggleEligibleRow(row: FreightGhuRow): void {
    const idx = this.selectedEligibleItems.findIndex(r => r.id === row.id);
    if (idx >= 0) {
      this.selectedEligibleItems = this.selectedEligibleItems.filter(r => r.id !== row.id);
    } else {
      this.selectedEligibleItems = [...this.selectedEligibleItems, row];
    }
    this.eligibleHeaderChecked =
      this.selectedEligibleItems.length === this.filteredEligibleItems.length && this.filteredEligibleItems.length > 0;
  }

  toggleAllScanned(checked: boolean): void {
    this.isScannedHeaderChecked = checked;
    if (checked && this.scannedItems.length > 0) {
      this.selectedScannedItem = this.scannedItems[0];
    } else {
      this.selectedScannedItem = null;
    }
  }

  isScannedSelected(row: FreightGhuRow): boolean {
    return this.selectedScannedItem?.id === row.id;
  }

  toggleScannedRow(row: FreightGhuRow): void {
    if (this.selectedScannedItem?.id === row.id) {
      this.selectedScannedItem = null;
    } else {
      this.selectedScannedItem = row;
    }
    this.isScannedHeaderChecked = Boolean(this.selectedScannedItem);
  }

  // --- DEPS Dialog Implementation (same as hub-loading / trip execution) ---
  isGhuNumberBlank(ghu?: string | null): boolean {
    if (ghu === null || ghu === undefined) return true;
    const trimmed = String(ghu).trim();
    return trimmed === '' || trimmed === '-' || trimmed.toLowerCase() === 'unknown' || trimmed.toLowerCase() === 'null';
  }

  openDepsDialog(row: FreightGhuRow, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.updateMaxDate();
    const rawGhu = row.ghuSrNo || row.packageNumber || '';
    const isBlank = this.isGhuNumberBlank(rawGhu);
    const cleanGhu = isBlank ? '' : String(rawGhu).trim();
    this.selectedGhuForDamage.set(cleanGhu);
    this.isGhuFieldDisabled.set(!isBlank);
    this.selectedCnForDamage.set(row.docNumber || row.gcNumber || '');
    this.selectedCnIdForDamage.set(row.gcId || row.id || '');
    this.depsType.set('Damage');
    this.depsRemarkReset();
    this.depsImages.set([]);
    this.showDepsDialog.set(true);
    this.fetchGhuDepsHistory(cleanGhu || null, this.selectedCnIdForDamage());
    this.cdr.markForCheck();
  }

  onOpenDepsForSelected(): void {
    if (!this.selectedScannedItem) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectConsignmentForDeps', 'Please select a scanned item to mark DEPS.')
      );
      return;
    }
    this.openDepsDialog(this.selectedScannedItem);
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
      damagePurpose: 'consolidation',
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

        // Update damage state in lists
        const updateRow = (r: FreightGhuRow) => {
          if (
            (r.gcNumber === cnNumber || r.docNumber === cnNumber) &&
            (r.ghuSrNo === ghu || r.packageNumber === ghu)
          ) {
            r.damaged = true;
            r.status = 'Damage';
          }
        };

        this.scannedItems.forEach(updateRow);
        this.eligibleItems.forEach(updateRow);
        this.filteredEligibleItems.forEach(updateRow);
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

  onConsolidate(): void {
    if (this.isSaving) return;

    if (this.consolidateForm.invalid) {
      this.consolidateForm.markAllAsTouched();
      this.utilityService.showWarn('Please fill mandatory filters.');
      return;
    }

    if (this.scannedItems.length === 0) {
      this.utilityService.showWarn('Please scan at least one GHU to consolidate.');
      return;
    }

    const branchId = (this.consolidateForm.get('branchId')?.value as string) || '';
    const nextLocationIds = this.getSelectedNextLocationIds();

    const nextLocationKeySet = new Set<string>();
    this.scannedItems.forEach((row) => {
      const raw = (row.nextLocationName || '').toString().trim();
      const key = raw && raw !== '-' ? raw : 'UNKNOWN';
      nextLocationKeySet.add(key);
    });

    if (nextLocationKeySet.size !== 1) {
      const values = Array.from(nextLocationKeySet).filter(v => v !== 'UNKNOWN');
      const display = values.length ? values.join(', ') : 'Unknown';
      this.utilityService.showWarn(`All scanned items must have the same Next Location. Found: ${display}.`);
      return;
    }

    const onlyNextLocationName = Array.from(nextLocationKeySet)[0];
    if (onlyNextLocationName === 'UNKNOWN') {
      this.utilityService.showWarn('Next Location is missing for scanned items. Please re-search and try again.');
      return;
    }

    const destinationFromOptions =
      (this.nextLocationOptions || []).find((o: any) => (o?.nameCode || '').toString().trim().toLowerCase() === onlyNextLocationName.toLowerCase())
      || (this.nextLocationOptions || []).find((o: any) => (o?.name || '').toString().trim().toLowerCase() === onlyNextLocationName.toLowerCase());

    const destination = (destinationFromOptions?.id || nextLocationIds[0] || '').toString();
    if (!destination) {
      this.utilityService.showWarn('Destination is mandatory to consolidate.');
      return;
    }

    const payload: any = {
      branchId,
      fcDate: new Date().toISOString(),
      fcNumber: '',
      outputGHUType: 'FC',
      outputGHUNumber: '',
      destination,
      details: this.scannedItems.map(i => ({
        docNumber: (i.packageNumber || i.ghuSrNo || i.gcNumber || i.docNumber || '').toString(),
        inputType: i.packageNumber ? 'GHU' : 'CN',
        weight: Number(i.totalWeight ?? 0),
        volume: Number(i.totalVolume ?? 0),
        origin: branchId,
        destination
      }))
    };

    this.isSaving = true;

    this.hubService.createFcaConsolidation(payload)
      .pipe(
        finalize(() => (this.isSaving = false)),
        catchError((err: any) => {
          console.error('Consolidate save error:', err);
          this.utilityService.showError(err?.error?.message || 'Failed to consolidate.');
          return of(null);
        })
      )
      .subscribe((res: any) => {
        if (!res) return;
        const fcNumber = res?.data?.fcNumber || res?.data?.fcaNumber || res?.fcNumber || res?.fcaNumber || '';
        this.utilityService.showSuccess(fcNumber ? `Consolidated successfully. FC: ${fcNumber}` : 'Consolidated successfully.');
        this.onClearFilters();
      });
  }

  private initTypeahead(): void {
    this.branchTypeahead$
      .pipe(
        debounceTime(300),
        map(v => (v || '').trim()),
        distinctUntilChanged(),
        switchMap((term) => this.fetchBranchOptions(term).pipe(catchError(() => of([])))),
        takeUntil(this.destroy$)
      )
      .subscribe((options) => {
        if (options && options.length) {
          this.branchOptions = options;
        } else {
          this.loadBranchOptions();
        }
      });

    this.nextLocationTypeahead$
      .pipe(
        debounceTime(300),
        map(v => (v || '').trim()),
        distinctUntilChanged(),
        switchMap((term) => this.fetchNextLocationOptions(term).pipe(catchError(() => of([])))),
        takeUntil(this.destroy$)
      )
      .subscribe((options) => {
        if (options && options.length) {
          const selectedIds = this.getSelectedNextLocationIds();
          const preserved = (this.nextLocationOptions || []).filter((o: any) => selectedIds.includes(o.id));
          const merged = new Map<string, any>();
          [...preserved, ...options].forEach(o => merged.set(o.id, o));
          this.nextLocationOptions = Array.from(merged.values());
        } else {
          this.loadNextLocations();
        }
      });
  }

  private loadBranchOptions(branchId?: string): void {
    const selectedBranchId = (branchId || (this.consolidateForm.get('branchId')?.value as string) || '').toString();

    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      ...(selectedBranchId ? { filters: { id: selectedBranchId } } : {})
    };

    this.adminService.getLocation(payload).subscribe({
      next: (res: any) => {
        this.branchOptions = res?.data?.data || [];
        if (selectedBranchId && !this.consolidateForm.get('branchId')?.value) {
          const match = this.branchOptions.find((b: any) => b?.id === selectedBranchId);
          if (match?.id) {
            this.consolidateForm.patchValue({ branchId: match.id });
          }
        }
      },
      error: (err: any) => {
        console.error('Branch load error:', err);
        this.utilityService.showError(err?.error?.message || 'Failed to load branch.');
      }
    });
  }

  private loadNextLocations(): void {
    this.adminService.getLocation({ page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' }).subscribe({
      next: (res: any) => {
        this.nextLocationOptions = res?.data?.data || [];
      },
      error: (err: any) => {
        console.error('Next location load error:', err);
        this.utilityService.showError(err?.error?.message || 'Failed to load locations.');
      }
    });
  }

  private fetchBranchOptions(term: string) {
    const search = (term || '').trim();
    if (!search || search.length < 2) {
      return of([]);
    }
    const payload: any = {
      page: 1,
      limit: 50,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      search: { name: search }
    };
    return this.adminService.getLocation(payload).pipe(map((res: any) => res?.data?.data || []));
  }

  private fetchNextLocationOptions(term: string) {
    const search = (term || '').trim();
    if (!search || search.length < 2) {
      return of([]);
    }
    const payload: any = {
      page: 1,
      limit: 50,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      search: { name: search }
    };
    return this.adminService.getLocation(payload).pipe(map((res: any) => res?.data?.data || []));
  }

  getSelectedNextLocationIds(): string[] {
    const raw = this.consolidateForm.get('nextLocationIds')?.value;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter(Boolean);
    return [raw].filter(Boolean);
  }

  private filterEligible(term: string): void {
    const t = (term || '').toString().trim().toLowerCase();
    if (!t) {
      this.filteredEligibleItems = [...this.eligibleItems];
      return;
    }

    this.filteredEligibleItems = this.eligibleItems.filter((r) => {
      const haystack = `${r.gcNumber} ${r.docNumber} ${r.ghuSrNo} ${r.packageNumber} ${r.ghuName} ${r.nextLocationName}`.toLowerCase();
      return haystack.includes(t);
    });
  }

  private refreshBranchGcsLists(options: { mode: 'search' | 'refresh'; clearScanInput?: boolean }): void {
    if (!this.hasSearched) return;
    if (options.mode === 'search' && this.isSearching) return;
    if (options.mode === 'refresh' && (this.isRefreshing || this.isSearching)) return;

    const payload = this.buildBranchGcsPayload();
    if (!payload) return;

    if (options.clearScanInput) {
      this.consolidateForm.get('scanInput')?.setValue('', { emitEvent: true });
    }

    if (options.mode === 'search') {
      this.isSearching = true;
    } else {
      this.isRefreshing = true;
    }

    this.hubService
      .getFreightConsolidateBranchGcs(payload)
      .pipe(
        finalize(() => {
          if (options.mode === 'search') {
            this.isSearching = false;
          } else {
            this.isRefreshing = false;
          }
        })
      )
      .subscribe({
        next: (res: any) => {
          const mapped = this.mapBranchGcsResponseToEligibleAndScanned(res);
          this.eligibleItems = mapped.eligible.filter(r => !r.isConsolidated);
          this.scannedItems = mapped.scanned.filter(r => !r.isConsolidated);

          const scanText = (this.consolidateForm.get('scanInput')?.value || '').toString();
          this.filterEligible(scanText);
        },
        error: (err: any) => {
          console.error('Consolidate search error:', err);
          this.utilityService.showError(err?.error?.message || 'Failed to load eligible GHUs.');
          this.eligibleItems = [];
          this.filteredEligibleItems = [];
          this.scannedItems = [];
          this.selectedEligibleItems = [];
          this.selectedScannedItem = null;
        }
      });
  }

  private buildBranchGcsPayload(extra?: any): any | null {
    const branchId = (this.consolidateForm.get('branchId')?.value as string) || '';
    if (!branchId) return null;

    const nextLocationIds = this.getSelectedNextLocationIds();
    if (nextLocationIds.length === 0) return null;

    return {
      branchId,
      nextLocationId: nextLocationIds[0],
      nextLocationIds,
      ...(extra || {})
    };
  }

  private mapBranchGcsResponseToEligibleAndScanned(res: any): { eligible: FreightGhuRow[]; scanned: FreightGhuRow[] } {
    const selectedBranchId = (this.consolidateForm.get('branchId')?.value as string) || '';
    const selectedBranch = (this.branchOptions || []).find((b: any) => b?.id === selectedBranchId);
    const branchName =
      selectedBranch?.nameCode
      || selectedBranch?.branch?.nameCode
      || selectedBranch?.branchName
      || selectedBranch?.branch?.branchName
      || '-';

    const responseData = res?.data || res;
    const gcs = responseData?.gcs;
    if (!Array.isArray(gcs)) {
      const fallbackRows = this.mapGenericResponseToRows(res);
      return { eligible: fallbackRows, scanned: [] };
    }

    const allRows: FreightGhuRow[] = [];

    gcs.forEach((gc: any) => {
      const gcId = (gc?.gcId || gc?.id || '') as string;
      const gcNumber = (gc?.gcNumber || '') as string;
      const nextLocationName = (gc?.nextLocationName || gc?.nextLocation?.nameCode || '-') as string;
      const details = Array.isArray(gc?.details) ? gc.details : [];
      if (details.length === 0) return;

      details.forEach((d: any) => {
        const packageNumber = (d?.ghuSrNo || d?.ghuCode || d?.packageNumber || '') as string;
        const isScanned = Boolean(d?.scan);
        const totalWeight = Number(d?.totalWeight ?? d?.weight ?? 0);
        const totalVolume = Number(d?.totalVolume ?? d?.volume ?? 0);
        const damaged = Boolean(d?.damage ?? gc?.damage ?? false);
        const isConsolidated = Boolean(d?.isConsolidated ?? gc?.isConsolidated ?? false);

        allRows.push({
          id: (d?.id || `${gcId || gcNumber}-${d?.ghuid || packageNumber}` || '') as string,
          transactionId: (d?.id || '') as string,
          gcId: gcId || '',
          docNumber: gcNumber || '',
          gcNumber: gcNumber || '',
          packageNumber: packageNumber || '',
          branchName: branchName || '-',
          nextLocationName: nextLocationName || '-',
          totalWeight,
          totalVolume,
          quantity: Number(d?.quantity ?? 0),
          ghuSrNo: packageNumber || '',
          ghuName: (d?.ghuName || '') as string,
          status: isScanned ? (damaged ? 'Damage' : 'Scanned') : 'Eligible',
          damaged,
          isScanned,
          isConsolidated
        });
      });
    });

    return {
      eligible: allRows.filter(r => !r.isScanned),
      scanned: allRows.filter(r => !!r.isScanned)
    };
  }

  private mapGenericResponseToRows(res: any): FreightGhuRow[] {
    const list = (res?.data?.data || res?.data || res || []) as any[];
    if (!Array.isArray(list)) return [];

    const rows: FreightGhuRow[] = [];
    list.forEach((item: any) => {
      const docNumber = item?.docNumber || item?.gcNumber || item?.docNo || '';
      const branchName = item?.branch?.nameCode || item?.bookingBranch?.nameCode || item?.branchName || '-';
      const nextLocationName = item?.nextLocation?.nameCode || item?.deliveryBranch?.nameCode || item?.nextLocationName || '-';

      const transactions = Array.isArray(item?.transactions) ? item.transactions : null;
      if (transactions && transactions.length > 0) {
        transactions.forEach((tx: any) => {
          const damaged = Boolean(tx?.damage ?? item?.damage ?? false);
          const isConsolidated = Boolean(tx?.isConsolidated ?? item?.isConsolidated ?? false);
          rows.push({
            id: tx?.id || item?.id || `${item?.id || docNumber}-${tx?.packageNumber || ''}`,
            transactionId: tx?.id || '',
            gcId: item?.gcId || item?.id || '',
            docNumber: (tx?.docNumber || docNumber || '').toString(),
            gcNumber: (tx?.docNumber || docNumber || '').toString(),
            packageNumber: tx?.packageNumber || item?.packageNumber || '',
            branchName: branchName || '-',
            nextLocationName: nextLocationName || '-',
            totalWeight: Number(tx?.weight ?? item?.weight ?? 0),
            totalVolume: Number(tx?.volume ?? item?.volume ?? 0),
            quantity: Number(tx?.quantity ?? item?.quantity ?? 0),
            ghuSrNo: tx?.packageNumber || item?.packageNumber || '',
            ghuName: tx?.ghuName || item?.ghuName || '',
            status: damaged ? 'Damage' : (item?.status?.codeValue || tx?.activityType || item?.gcStatus?.codeValue || item?.status || ''),
            damaged,
            isConsolidated
          });
        });
      } else {
        const damaged = Boolean(item?.damage ?? false);
        const isConsolidated = Boolean(item?.isConsolidated ?? false);
        rows.push({
          id: item?.id || docNumber || '',
          gcId: item?.gcId || item?.id || '',
          docNumber: docNumber || '',
          gcNumber: docNumber || '',
          packageNumber: item?.packageNumber || '',
          branchName: branchName || '-',
          nextLocationName: nextLocationName || '-',
          totalWeight: Number(item?.weight ?? 0),
          totalVolume: Number(item?.volume ?? 0),
          quantity: Number(item?.quantity ?? 0),
          ghuSrNo: item?.packageNumber || '',
          ghuName: item?.ghuName || '',
          status: damaged ? 'Damage' : (item?.status?.codeValue || item?.gcStatus?.codeValue || item?.status || ''),
          damaged,
          isConsolidated
        });
      }
    });

    return rows;
  }
}
