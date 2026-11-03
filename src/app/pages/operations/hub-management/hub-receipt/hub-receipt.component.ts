import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { TextareaModule } from 'primeng/textarea';
import { MultiSelectModule } from 'primeng/multiselect';
import { primeNgModules } from '@/importPrimeNg';
import { HubManagementService } from '../hub.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { of, Subject } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, finalize, map, switchMap, takeUntil } from 'rxjs/operators';
import { FleetService } from '@/pages/masterData/fleet/fleet.service';
import { AdminService } from '@/pages/masterData/admin/admin.service';

interface ConsignmentRow {
  id: string;
  gcId: string;
  docType: string;
  docNumber: string;
  packageNumber: string;
  branchName: string;
  nextLocationName: string;
  weight: number;
  volume: number;
  totalWeight: number;
  totalVolume: number;
  quantity: number;
  ghuSrNo: string;
  ghuName: string;
  status: string;
  damaged: boolean;
  gcNumber: string;
  gcDate?: string;
  deliveryBranch?: string;
  transactionId?: string;
  isScanned?: boolean;
}

interface DamageDialogData {
  damageRemark: string;
  damageType: string;
  damageSeverity: string;
}

@Component({
  selector: 'app-hub-receipt',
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
    DatePickerModule,
    DialogModule,
    TextareaModule,
    primeNgModules
  ],
  templateUrl: './hub-receipt.component.html',
  styleUrls: ['./hub-receipt.component.scss']
})
export class HubReceiptComponent implements OnInit, OnDestroy {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  hubReceiptForm!: FormGroup;

  tripOptions: any[] = [];
  branchOptions: any[] = [];
  nextLocationOptions: any[] = [];

  hasSearched = false;
  isSearching = false;
  isRefreshing = false;
  layoutMode: 'side' | 'list' = 'side';

  expectedConsignments: ConsignmentRow[] = [];
  filteredExpectedConsignments: ConsignmentRow[] = [];
  selectedExpectedConsignments: ConsignmentRow[] = [];
  scannedConsignments: ConsignmentRow[] = [];
  selectedScannedConsignment: ConsignmentRow | null = null;

  private destroy$ = new Subject<void>();
  private branchTypeahead$ = new Subject<string>();
  private nextLocationTypeahead$ = new Subject<string>();
  private tripTypeahead$ = new Subject<string>();

  isScanning = false;
  isMarkingDamage = false;
  showDamageDialog = false;
  damageDialogData: DamageDialogData = {
    damageRemark: '',
    damageType: '',
    damageSeverity: ''
  };

  get damageTypeOptions() {
    return [
      { label: this.t('label.package', 'Package'), value: 'Package' },
      { label: this.t('label.cn', 'CN'), value: 'CN' }
    ];
  }

  get damageSeverityOptions() {
    return [
      { label: this.t('label.minor', 'Minor'), value: 'Minor' },
      { label: this.t('label.major', 'Major'), value: 'Major' }
    ];
  }

  get totalWeight(): number {
    return this.scannedConsignments.reduce((sum, c) => sum + (c.totalWeight || 0), 0);
  }

  get totalVolume(): number {
    return this.scannedConsignments.reduce((sum, c) => sum + (c.totalVolume || 0), 0);
  }

  get eligibleTotalWeight(): number {
    return this.filteredExpectedConsignments.reduce((sum, c) => sum + (c.totalWeight || 0), 0);
  }

  get eligibleTotalVolume(): number {
    return this.filteredExpectedConsignments.reduce((sum, c) => sum + (c.totalVolume || 0), 0);
  }

  get scannedTotalWeight(): number {
    return this.totalWeight;
  }

  get scannedTotalVolume(): number {
    return this.totalVolume;
  }

  get canScan(): boolean {
    return this.selectedExpectedConsignments.length > 0 && !this.isScanning;
  }

  get canMarkDamage(): boolean {
    return !!this.selectedScannedConsignment && !this.isMarkingDamage;
  }

  constructor(
    private fb: FormBuilder,
    private hubManagementService: HubManagementService,
    private fleetService: FleetService,
    private adminService: AdminService,
    private utilityService: UtilityService
  ) { }

  ngOnInit(): void {
    this.initForm();
    this.loadNextLocations();
    this.initTypeahead();

    const initialBranchId = (this.hubReceiptForm.get('branchId')?.value as string) || '';
    this.loadBranchOptions(initialBranchId, !!initialBranchId);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  initForm(): void {
    const storedBranchId = localStorage.getItem('selectBranchId') || '';
    this.hubReceiptForm = this.fb.group({
      branchId: [storedBranchId, Validators.required],
      tripId: ['', Validators.required],
      nextLocationIds: [[]],
      vehicleNumber: [{ value: '', disabled: true }],
      driverName: [{ value: '', disabled: true }],
      receivingDate: [new Date(), Validators.required],
      scanInput: ['']
    });

    this.hubReceiptForm.get('branchId')?.valueChanges
      .pipe(distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((branchId: string) => {
        this.onBranchChanged(branchId);
      });

    this.hubReceiptForm.get('tripId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((tripId: string) => {
        const selectedTrip = this.tripOptions.find(t => t.id === tripId);
        if (selectedTrip) {
          this.hubReceiptForm.patchValue({
            vehicleNumber: selectedTrip.vehicleNumber || '',
            driverName: selectedTrip.driverName || ''
          });
        } else {
          this.hubReceiptForm.patchValue({
            vehicleNumber: '',
            driverName: ''
          });
        }
      });

    this.hubReceiptForm.get('scanInput')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value: string) => {
        this.filterExpectedConsignments(value || '');
      });
  }

  onBranchTypeahead(searchText: string): void {
    this.branchTypeahead$.next(searchText || '');
  }

  onNextLocationTypeahead(searchText: string): void {
    this.nextLocationTypeahead$.next(searchText || '');
  }

  onTripTypeahead(searchText: string): void {
    this.tripTypeahead$.next(searchText || '');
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
          // fallback to current branch only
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
          // Preserve currently selected options so selected values don't become null
          const selectedIds = this.getSelectedNextLocationIds();
          const preserved = (this.nextLocationOptions || []).filter((o: any) => selectedIds.includes(o.id));
          const merged = new Map<string, any>();
          [...preserved, ...options].forEach(o => merged.set(o.id, o));
          this.nextLocationOptions = Array.from(merged.values());
        } else {
          this.loadNextLocations();
        }
      });

    this.tripTypeahead$
      .pipe(
        debounceTime(300),
        map(v => (v || '').trim()),
        distinctUntilChanged(),
        switchMap((term) => this.fetchTripOptions(term).pipe(catchError(() => of([])))),
        takeUntil(this.destroy$)
      )
      .subscribe((options) => {
        this.tripOptions = options || [];
      });
  }

  loadTrips(): void {
    const branchId = (this.hubReceiptForm.get('branchId')?.value as string) || '';
    if (!branchId) {
      this.tripOptions = [];
      return;
    }

    const branchName = this.getSelectedBranchNameForTrip();
    if (!branchName) {
      this.tripOptions = [];
      return;
    }

    const payload: any = {
      page: 1,
      limit: 1000,
      ...(branchName
        ? {
          filters: {
            OR: [
              { destination: { contains: branchName } },
              { via: { contains: branchName } }
            ]
          }
        }
        : {})
    };

    this.fleetService.getTrip(payload).subscribe({
      next: (res: any) => {
        const trips = res?.data?.data || [];
        if (!branchName) {
          this.tripOptions = trips;
          return;
        }

        this.tripOptions = trips.filter((t: any) => {
          const dest = (t?.destination || '').toString();
          const via = t?.via;
          const viaMatch = Array.isArray(via)
            ? via.some((v: any) => (v || '').toString().includes(branchName))
            : (via || '').toString().includes(branchName);
          return dest.includes(branchName) || viaMatch;
        });
      },
      error: (err: any) => {
        console.error('Trip load error:', err);
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadTrips', 'Failed to load trips.'));
      }
    });
  }

  loadLocations(): void {
    // deprecated: kept to avoid breaking older calls if any
    this.loadNextLocations();
  }

  loadBranchOptions(branchId?: string, loadTripsAfter = false): void {
    const selectedBranchId = (branchId || (this.hubReceiptForm.get('branchId')?.value as string) || '').toString();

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

        if (selectedBranchId && !this.hubReceiptForm.get('branchId')?.value) {
          const match = this.branchOptions.find((b: any) => b?.id === selectedBranchId);
          if (match?.id) {
            this.hubReceiptForm.patchValue({ branchId: match.id });
          }
        }

        if (loadTripsAfter) {
          this.loadTrips();
        }
      },
      error: (err: any) => {
        console.error('Branch load error:', err);
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadBranch', 'Failed to load branch.'));
      }
    });
  }

  loadNextLocations(): void {
    this.adminService.getLocation({ page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' }).subscribe({
      next: (res: any) => {
        this.nextLocationOptions = res?.data?.data || [];
      },
      error: (err: any) => {
        console.error('Next location load error:', err);
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadLocations', 'Failed to load locations.'));
      }
    });
  }

  private fetchBranchOptions(term: string) {
    const search = (term || '').trim();

    // If user hasn't typed enough, keep default (current branch only)
    if (!search || search.length < 2) {
      return of([]);
    }

    // Typeahead search should NOT restrict by current branch id (user can search any branch)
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

  private fetchTripOptions(term: string) {
    const branchId = (this.hubReceiptForm.get('branchId')?.value as string) || '';
    if (!branchId) return of([]);

    const branchName = this.getSelectedBranchNameForTrip();
    if (!branchName) return of([]);
    const search = (term || '').trim();

    const payload: any = {
      page: 1,
      limit: 50,
      ...(search && search.length >= 2 ? { search: { name: search } } : {}),
      ...(branchName
        ? {
          filters: {
            OR: [
              { destination: { contains: branchName } },
              { via: { contains: branchName } }
            ]
          }
        }
        : {})
    };

    return this.fleetService.getTrip(payload).pipe(
      map((res: any) => res?.data?.data || []),
      map((trips: any[]) => {
        if (!branchName) return trips;
        return trips.filter((t: any) => {
          const dest = (t?.destination || '').toString();
          const via = t?.via;
          const viaMatch = Array.isArray(via)
            ? via.some((v: any) => (v || '').toString().includes(branchName))
            : (via || '').toString().includes(branchName);
          return dest.includes(branchName) || viaMatch;
        });
      })
    );
  }

  onSearch(): void {
    if (this.isSearching) return;

    const branchId = (this.hubReceiptForm.get('branchId')?.value as string) || '';
    const tripId = (this.hubReceiptForm.get('tripId')?.value as string) || '';
    if (!branchId || !tripId) {
      this.hubReceiptForm.get('branchId')?.markAsTouched();
      this.hubReceiptForm.get('tripId')?.markAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.branchAndTripMandatory', 'Location (Branch) and Trip are mandatory to search.'));
      return;
    }

    this.hasSearched = true;

    this.expectedConsignments = [];
    this.filteredExpectedConsignments = [];
    this.selectedExpectedConsignments = [];
    this.scannedConsignments = [];
    this.selectedScannedConsignment = null;
    this.hubReceiptForm.get('scanInput')?.setValue('', { emitEvent: true });

    this.refreshTripGcsLists({ mode: 'search', clearScanInput: true });
  }

  onClearFilters(): void {
    if (this.isSearching) return;

    const branchId = (this.hubReceiptForm.get('branchId')?.value as string) || '';
    this.hubReceiptForm.reset({
      receivingDate: new Date(),
      branchId,
      tripId: '',
      nextLocationIds: [],
      vehicleNumber: '',
      driverName: '',
      scanInput: ''
    });
    this.hubReceiptForm.get('vehicleNumber')?.disable({ emitEvent: false });
    this.hubReceiptForm.get('driverName')?.disable({ emitEvent: false });

    this.hasSearched = false;
    this.expectedConsignments = [];
    this.filteredExpectedConsignments = [];
    this.selectedExpectedConsignments = [];
    this.scannedConsignments = [];
    this.selectedScannedConsignment = null;

    if (branchId) {
      this.loadTrips();
    }
  }

  filterExpectedConsignments(searchValue: string): void {
    const searchText = searchValue.trim().toLowerCase();

    if (!searchText) {
      this.filteredExpectedConsignments = [...this.expectedConsignments];
      return;
    }

    this.filteredExpectedConsignments = this.expectedConsignments.filter(row => {
      const ghuSrNo = (row.ghuSrNo || row.packageNumber || '').toString().toLowerCase();
      const gcNumber = (row.gcNumber || row.docNumber || '').toString().toLowerCase();
      return ghuSrNo.includes(searchText) || gcNumber.includes(searchText);
    });
  }

  onScan(): void {
    const tripId = (this.hubReceiptForm.get('tripId')?.value as string) || '';
    const branchId = (this.hubReceiptForm.get('branchId')?.value as string) || '';
    if (!this.hasSearched || !tripId || !branchId) {
      this.utilityService.showWarn(this.t('errorMessages.searchBranchAndTripBeforeScanning', 'Please search with Location (Branch) and Trip before scanning.'));
      return;
    }

    let scanTargets: ConsignmentRow[] = [];

    if (this.selectedExpectedConsignments.length > 0) {
      scanTargets = [...this.selectedExpectedConsignments];
    } else {
      const scanValue = (this.hubReceiptForm.get('scanInput')?.value || '').trim().toLowerCase();
      if (scanValue) {
        const ghuMatch = this.expectedConsignments.find(row => {
          const ghuSrNo = (row.ghuSrNo || row.packageNumber || '').toString().toLowerCase();
          return ghuSrNo === scanValue;
        });

        if (ghuMatch) {
          scanTargets = [ghuMatch];
        } else {
          const gcMatches = this.expectedConsignments.filter(row => {
            const gcNumber = (row.gcNumber || row.docNumber || '').toString().toLowerCase();
            return gcNumber === scanValue;
          });
          if (gcMatches.length) scanTargets = [...gcMatches];
        }
      }
    }

    if (scanTargets.length === 0 || this.isScanning) {
      return;
    }
    this.isScanning = true;
    const payload = {
      scanPurpose: 'receipt',
      items: scanTargets.map(row => ({
        docNumber: row.gcNumber,
        ...(row.packageNumber ? { packageNumber: row.packageNumber } : {})
      }))
    };

    this.hubManagementService.scanHubReceipt(payload).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || this.t('successMessages.consignmentsScannedSuccessfully', 'Consignment(s) scanned successfully.'));

        this.selectedExpectedConsignments = [];
        this.selectedScannedConsignment = null;
        this.hubReceiptForm.get('scanInput')?.setValue('');
        this.filterExpectedConsignments('');
        this.isScanning = false;

        this.refreshTripGcsLists({ mode: 'refresh', clearScanInput: true });
      },
      error: (err: any) => {
        this.isScanning = false;
        console.error('Scan error:', err);
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToScanConsignments', 'Failed to scan consignment(s).'));
      }
    });
  }

  onMarkDamage(): void {
    if (this.isMarkingDamage || !this.selectedScannedConsignment) return;
    this.damageDialogData = { damageRemark: '', damageType: '', damageSeverity: '' };
    this.showDamageDialog = true;
  }

  onConfirmDamage(): void {
    const row = this.selectedScannedConsignment;
    if (!row) return;

    if (!this.damageDialogData.damageRemark || !this.damageDialogData.damageType || !this.damageDialogData.damageSeverity) {
      return;
    }

    this.isMarkingDamage = true;

    const payload: any = {
      damagePurpose: 'receipt',
      docNumber: row.gcNumber,
      damageRemark: this.damageDialogData.damageRemark,
      damageType: this.damageDialogData.damageType,
      damageSeverity: this.damageDialogData.damageSeverity
    };

    if (row.packageNumber) {
      payload.packageNumber = row.packageNumber;
    }

    this.hubManagementService.hubReceiptDamage(payload).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || this.t('successMessages.damageMarkedSuccessfully', 'Damage marked successfully.'));
        this.isMarkingDamage = false;
        this.showDamageDialog = false;

        this.refreshTripGcsLists({ mode: 'refresh' });
      },
      error: (err: any) => {
        this.isMarkingDamage = false;
        console.error('Mark damage error:', err);
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToMarkDamage', 'Failed to mark damage.'));
      }
    });
  }

  onCancelDamage(): void {
    this.showDamageDialog = false;
    this.damageDialogData = { damageRemark: '', damageType: '', damageSeverity: '' };
  }

  onSubmit(): void {
    if (this.hubReceiptForm.invalid) {
      this.hubReceiptForm.markAllAsTouched();
      return;
    }

    if (this.scannedConsignments.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.scanAtLeastOneBeforeReceiving', 'Please scan at least one item before receiving.'));
      return;
    }

    const formVal = this.hubReceiptForm.getRawValue();

    const payload = {
      tripId: formVal.tripId,
      branchId: formVal.branchId,
      vehicleNumber: formVal.vehicleNumber,
      driverName: formVal.driverName,
      receivingDate: formVal.receivingDate instanceof Date
        ? formVal.receivingDate.toISOString()
        : formVal.receivingDate,
      nextLocationIds: Array.isArray(formVal.nextLocationIds) ? formVal.nextLocationIds : [],
      totalWeight: this.totalWeight,
      totalVolume: this.totalVolume,
      details: this.scannedConsignments.map(c => ({
        gcId: c.gcId,
        docType: c.docType,
        docNumber: c.docNumber,
        gcNumber: c.gcNumber,
        weight: c.weight,
        volume: c.volume,
        damaged: c.damaged,
        status: c.status
      }))
    };

    this.hubManagementService.addHubReceipt(payload).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || this.t('successMessages.hubReceiptReceivedSuccessfully', 'Hub receipt received successfully.'));
        this.resetForm();
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToSaveHubReceipt', 'Failed to save hub receipt.'));
      }
    });
  }

  resetForm(): void {
    const branchId = (this.hubReceiptForm.get('branchId')?.value as string) || (localStorage.getItem('selectBranchId') || '');
    this.hubReceiptForm.reset({ receivingDate: new Date(), branchId, tripId: '', nextLocationIds: [] });
    this.hubReceiptForm.get('vehicleNumber')?.disable({ emitEvent: false });
    this.hubReceiptForm.get('driverName')?.disable({ emitEvent: false });
    this.expectedConsignments = [];
    this.filteredExpectedConsignments = [];
    this.scannedConsignments = [];
    this.selectedExpectedConsignments = [];
    this.selectedScannedConsignment = null;
    this.isScanning = false;
    this.hasSearched = false;
    if (branchId) {
      this.loadTrips();
    }
  }

  private onBranchChanged(branchId: string): void {
    this.tripOptions = [];
    this.branchOptions = [];
    this.hubReceiptForm.patchValue(
      {
        tripId: '',
        vehicleNumber: '',
        driverName: '',
        nextLocationIds: [],
        scanInput: ''
      },
      { emitEvent: false }
    );

    this.hasSearched = false;
    this.expectedConsignments = [];
    this.filteredExpectedConsignments = [];
    this.selectedExpectedConsignments = [];
    this.scannedConsignments = [];
    this.selectedScannedConsignment = null;

    if (branchId) {
      this.loadBranchOptions(branchId, true);
    }
  }

  private getSelectedBranchNameForTrip(): string {
    const branchId = (this.hubReceiptForm.get('branchId')?.value as string) || '';
    const match = (this.branchOptions || []).find((l: any) => l?.id === branchId);

    const directName = (match?.branchName || match?.branch?.branchName || match?.name || '').toString().trim();
    if (directName) return directName;

    const nameCode = (match?.nameCode || '').toString().trim();
    if (!nameCode) return '';

    // common pattern: "BRANCH NAME (CODE)" -> "BRANCH NAME"
    const idx = nameCode.indexOf(' (');
    return idx > 0 ? nameCode.slice(0, idx) : nameCode;
  }

  private getSelectedNextLocationIds(): string[] {
    const raw = this.hubReceiptForm.get('nextLocationIds')?.value;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter(Boolean);
    return [raw].filter(Boolean);
  }

  private mapReceiptResponseToRows(res: any): ConsignmentRow[] {
    const list = (res?.data?.data || res?.data || res || []) as any[];
    if (!Array.isArray(list)) return [];

    const rows: ConsignmentRow[] = [];
    list.forEach((item: any) => {
      const docNumber = item?.docNumber || item?.gcNumber || item?.docNo || '';
      const branchName = item?.branch?.nameCode || item?.bookingBranch?.nameCode || item?.branchName || '-';
      const nextLocationName = item?.nextLocation?.nameCode || item?.deliveryBranch?.nameCode || item?.nextLocationName || '-';

      const transactions = Array.isArray(item?.transactions) ? item.transactions : null;
      if (transactions && transactions.length > 0) {
        transactions.forEach((tx: any) => {
          const damaged = Boolean(tx?.damage ?? item?.damage ?? false);
          rows.push({
            id: tx?.id || item?.id || `${item?.id || docNumber}-${tx?.packageNumber || ''}`,
            transactionId: tx?.id || '',
            gcId: item?.gcId || item?.id || '',
            docType: item?.docType || '',
            docNumber: (tx?.docNumber || docNumber || '').toString(),
            gcNumber: (tx?.docNumber || docNumber || '').toString(),
            packageNumber: tx?.packageNumber || item?.packageNumber || '',
            branchName: branchName || '-',
            nextLocationName: nextLocationName || '-',
            gcDate: item?.gcDate || item?.createdAt || '-',
            deliveryBranch: nextLocationName || '-',
            weight: tx?.weight || item?.weight || 0,
            volume: tx?.volume || item?.volume || 0,
            totalWeight: tx?.weight || item?.weight || 0,
            totalVolume: tx?.volume || item?.volume || 0,
            quantity: tx?.quantity || item?.quantity || 0,
            ghuSrNo: tx?.packageNumber || item?.packageNumber || '',
            ghuName: tx?.ghuName || item?.ghuName || '',
            status: damaged ? 'Damage' : (item?.status?.codeValue || tx?.activityType || item?.gcStatus?.codeValue || item?.status || ''),
            damaged
          });
        });
      } else {
        const damaged = Boolean(item?.damage ?? false);
        rows.push({
          id: item?.id || docNumber || '',
          gcId: item?.gcId || item?.id || '',
          docType: item?.docType || '',
          docNumber: docNumber || '',
          gcNumber: docNumber || '',
          packageNumber: item?.packageNumber || '',
          branchName: branchName || '-',
          nextLocationName: nextLocationName || '-',
          gcDate: item?.gcDate || item?.createdAt || '-',
          deliveryBranch: nextLocationName || '-',
          weight: item?.weight || 0,
          volume: item?.volume || 0,
          totalWeight: item?.weight || 0,
          totalVolume: item?.volume || 0,
          quantity: item?.quantity || 0,
          ghuSrNo: item?.packageNumber || '',
          ghuName: item?.ghuName || '',
          status: damaged ? 'Damage' : (item?.status?.codeValue || item?.gcStatus?.codeValue || item?.status || ''),
          damaged
        });
      }
    });

    return rows;
  }

  private mapTripGcsResponseToEligibleAndScanned(res: any): { eligible: ConsignmentRow[]; scanned: ConsignmentRow[] } {
    const selectedBranchId = (this.hubReceiptForm.get('branchId')?.value as string) || '';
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
      const fallbackRows = this.mapReceiptResponseToRows(res);
      return { eligible: fallbackRows, scanned: [] };
    }

    const allRows: ConsignmentRow[] = [];

    gcs.forEach((gc: any) => {
      const gcId = (gc?.gcId || gc?.id || '') as string;
      const gcNumber = (gc?.gcNumber || '') as string;
      const nextLocationName = (gc?.nextLocationName || gc?.nextLocation?.nameCode || '-') as string;
      const gcDate = (gc?.gcDate || gc?.createdAt || '-') as string;

      const details = Array.isArray(gc?.details) ? gc.details : [];
      if (details.length === 0) {
        return;
      }

      details.forEach((d: any) => {
        const packageNumber = (d?.ghuSrNo || d?.ghuCode || '') as string;
        const isScanned = Boolean(d?.scan);
        const totalWeight = Number(d?.totalWeight ?? d?.weight ?? 0);
        const totalVolume = Number(d?.totalVolume ?? 0);
        const damaged = Boolean(d?.damage ?? gc?.damage ?? false);

        allRows.push({
          id: (d?.id || `${gcId || gcNumber}-${d?.ghuid || packageNumber}` || '') as string,
          transactionId: (d?.id || '') as string,
          gcId: gcId || '',
          docType: 'CN',
          docNumber: gcNumber || '',
          gcNumber: gcNumber || '',
          packageNumber: packageNumber || '',
          branchName: branchName || '-',
          nextLocationName: nextLocationName || '-',
          gcDate,
          deliveryBranch: nextLocationName || '-',
          weight: totalWeight,
          volume: totalVolume,
          totalWeight,
          totalVolume,
          quantity: Number(d?.quantity ?? 0),
          ghuSrNo: packageNumber || '',
          ghuName: (d?.ghuName || '') as string,
          status: isScanned ? (damaged ? 'Damage' : 'Scanned') : 'Eligible',
          damaged,
          isScanned
        });
      });
    });

    return {
      eligible: allRows.filter(r => !r.isScanned),
      scanned: allRows.filter(r => !!r.isScanned)
    };
  }

  private refreshTripGcsLists(options: { mode: 'search' | 'refresh'; clearScanInput?: boolean }): void {
    if (!this.hasSearched) return;
    if (options.mode === 'search' && this.isSearching) return;
    if (options.mode === 'refresh' && (this.isRefreshing || this.isSearching)) return;

    const payload = this.buildTripGcsPayload();
    if (!payload) return;

    if (options.clearScanInput) {
      this.hubReceiptForm.get('scanInput')?.setValue('', { emitEvent: true });
    }

    if (options.mode === 'search') {
      this.isSearching = true;
    } else {
      this.isRefreshing = true;
    }

    this.hubManagementService
      .getTripGcs(payload)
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
          const mapped = this.mapTripGcsResponseToEligibleAndScanned(res);
          this.expectedConsignments = mapped.eligible;
          this.scannedConsignments = mapped.scanned;

          const scanText = (this.hubReceiptForm.get('scanInput')?.value || '').toString();
          this.filterExpectedConsignments(scanText);
        },
        error: (err: any) => {
          console.error('Hub receipt search error:', err);
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToSearchHubReceiptItems', 'Failed to search hub receipt items.'));
          this.expectedConsignments = [];
          this.filteredExpectedConsignments = [];
          this.scannedConsignments = [];
          this.selectedExpectedConsignments = [];
          this.selectedScannedConsignment = null;
        }
      });
  }

  private buildTripGcsPayload(): any | null {
    const tripId = (this.hubReceiptForm.get('tripId')?.value as string) || '';
    if (!tripId) return null;

    const nextLocationIds = this.getSelectedNextLocationIds();

    return {
      page: 1,
      limit: 1000,
      tripId,
      ...(nextLocationIds.length ? { nextLocationId: { in: nextLocationIds } } : {})
    };
  }
}
