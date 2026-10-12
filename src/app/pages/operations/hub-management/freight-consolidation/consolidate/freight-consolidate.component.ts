import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { HubManagementService } from '../../hub.service';
import { of, Subject } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, finalize, map, switchMap, takeUntil } from 'rxjs/operators';
import { AdminService } from '@/pages/masterData/admin/admin.service';

interface FreightGhuRow {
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
}

interface DamageDialogData {
  damageRemark: string;
  damageType: string;
  damageSeverity: string;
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
    primeNgModules
  ],
  templateUrl: './freight-consolidate.component.html',
  styleUrls: ['./freight-consolidate.component.scss']
})
export class FreightConsolidateComponent implements OnInit, OnDestroy {
  consolidateForm!: FormGroup;

  branchOptions: any[] = [];
  nextLocationOptions: any[] = [];

  hasSearched = false;
  isSearching = false;
  isRefreshing = false;
  isScanning = false;
  isSaving = false;
  layoutMode: 'side' | 'list' = 'side';

  eligibleItems: FreightGhuRow[] = [];
  filteredEligibleItems: FreightGhuRow[] = [];
  selectedEligibleItems: FreightGhuRow[] = [];

  scannedItems: FreightGhuRow[] = [];
  selectedScannedItem: FreightGhuRow | null = null;

  private destroy$ = new Subject<void>();
  private branchTypeahead$ = new Subject<string>();
  private nextLocationTypeahead$ = new Subject<string>();

  showDamageDialog = false;
  isMarkingDamage = false;
  damageDialogData: DamageDialogData = {
    damageRemark: '',
    damageType: '',
    damageSeverity: ''
  };

  damageTypeOptions = [
    { label: 'Package', value: 'Package' },
    { label: 'CN', value: 'CN' }
  ];

  damageSeverityOptions = [
    { label: 'Minor', value: 'Minor' },
    { label: 'Major', value: 'Major' }
  ];

  get canMarkDamage(): boolean {
    return Boolean(this.selectedScannedItem);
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

  constructor(
    private fb: FormBuilder,
    private hubService: HubManagementService,
    private adminService: AdminService,
    private utilityService: UtilityService
  ) { }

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
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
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

    if (scanTargets.length === 0 || this.isScanning) return;

    this.isScanning = true;

    const payload = {
      scanPurpose: 'consolidation',
      items: scanTargets.map(row => ({
        docNumber: row.gcNumber,
        ...(row.packageNumber ? { packageNumber: row.packageNumber } : {})
      }))
    };

    // As per Hub Receipt: use same scan API + payload shape (items: [{docNumber, packageNumber?}])
    this.hubService.scanHubReceipt(payload).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || 'GHU(s) scanned successfully.');
        this.selectedEligibleItems = [];
        this.selectedScannedItem = null;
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

  onMarkDamage(): void {
    if (this.isMarkingDamage || !this.selectedScannedItem) return;
    this.damageDialogData = { damageRemark: '', damageType: '', damageSeverity: '' };
    this.showDamageDialog = true;
  }

  onCancelDamage(): void {
    this.showDamageDialog = false;
    this.damageDialogData = { damageRemark: '', damageType: '', damageSeverity: '' };
  }

  onConfirmDamage(): void {
    const row = this.selectedScannedItem;
    if (!row) return;
    if (!this.damageDialogData.damageRemark || !this.damageDialogData.damageType || !this.damageDialogData.damageSeverity) return;

    this.isMarkingDamage = true;

    const payload: any = {
      damagePurpose: 'consolidation',
      docNumber: row.gcNumber,
      damageRemark: this.damageDialogData.damageRemark,
      damageType: this.damageDialogData.damageType,
      damageSeverity: this.damageDialogData.damageSeverity
    };

    if (row.packageNumber) {
      payload.packageNumber = row.packageNumber;
    }

    this.hubService.hubReceiptDamage(payload).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || 'Damage marked successfully.');
        this.isMarkingDamage = false;
        this.showDamageDialog = false;
        this.refreshBranchGcsLists({ mode: 'refresh' });
      },
      error: (err: any) => {
        this.isMarkingDamage = false;
        console.error('Consolidate mark damage error:', err);
        this.utilityService.showError(err?.error?.message || 'Failed to mark damage.');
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
