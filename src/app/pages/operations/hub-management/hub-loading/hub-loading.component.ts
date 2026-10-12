

import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { primeNgModules } from '@/importPrimeNg';
import { HubManagementService } from '../hub.service';
import { UtilityService } from '@/layout/service/utility.service';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { FleetService } from '@/pages/masterData/fleet/fleet.service';
import { AdminService } from '@/pages/masterData/admin/admin.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { VENDOR_ENDPOINTS, VEHICLE_ENDPOINTS, DRIVER_MASTER_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

interface HubConsignmentRow {
  id: string;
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

interface DamageDialogData {
  damageRemark: string;
  damageType: string;
  damageSeverity: string;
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
    LazyDropdownComponent,
    primeNgModules
  ],
  templateUrl: './hub-loading.component.html',
  styleUrls: ['./hub-loading.component.scss']
})
export class HubLoadingComponent implements OnInit, OnDestroy {
  // Handles select all/deselect all from header checkbox in eligible consignment table
  onSelectAllEligible(event: any) {
    const checked = Boolean(event?.checked);
    if (checked) {
      this.selectedConsignments = [...this.filteredEligibleConsignments];
      this.filteredEligibleConsignments.forEach(item => (item.selected = true));
    } else {
      this.selectedConsignments = [];
      this.filteredEligibleConsignments.forEach(item => (item.selected = false));
    }
  }

  onRowClick(event: any, row: HubConsignmentRow & { selected?: boolean }) {
    row.selected = !row.selected;
    event.checked = row.selected;
    this.onRowSelect(event, row);
  }

  onRowSelect(event: any, row: HubConsignmentRow & { selected?: boolean }) {
    const checked = Boolean(event?.checked);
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
    // Keep UI in sync
    this.selectedConsignments = [...this.selectedConsignments];
    this.filteredEligibleConsignments = [...this.filteredEligibleConsignments];
  }

  hubLoadingForm!: FormGroup;

  branchOptions: any[] = [];
  ownershipOptions: any[] = [];
  vehicleOptions: any[] = [];
  driverOptions: any[] = [];
  
  selectedVehicleCapacity: number | null = null;
  
  // Endpoint definitions for lazy dropdowns
  VEHICLE_ENDPOINTS = VEHICLE_ENDPOINTS;
  DRIVER_MASTER_ENDPOINTS = DRIVER_MASTER_ENDPOINTS;
  
  // Keep track of ownershipType for vehicle filtering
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

  showDamageDialog = false;
  damageDialogData: DamageDialogData = {
    damageRemark: '',
    damageType: '',
    damageSeverity: ''
  };

  private destroy$ = new Subject<void>();

  damageTypeOptions = [
    { label: 'Package', value: 'Package' },
    { label: 'CN', value: 'CN' }
  ];

  damageSeverityOptions = [
    { label: 'Minor', value: 'Minor' },
    { label: 'Major', value: 'Major' }
  ];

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

  constructor(
    private fb: FormBuilder,
    private hubService: HubManagementService,
    private fleetService: FleetService,
    private adminService: AdminService,
    private utilityService: UtilityService
  ) { }

  ngOnInit(): void {
    this.initForm();
    this.loadBranches({ reloadTripsAfterLoad: false });
    this.loadOwnershipTypes();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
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

    this.showDamageDialog = false;
    this.damageDialogData = {
      damageRemark: '',
      damageType: '',
      damageSeverity: ''
    };

    if (storedBranchId) {
      // Branch selected logic if any
    }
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
          this.utilityService.showWarn('Destination Location cannot be same as Current Location.');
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

  onDriverSelected(option: any): void {
    // Driver selected logic if any
  }

  private onBranchChanged(branchId: string): void {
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

    if (branchId) {
      // Branch changed logic if any
    }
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
        this.utilityService.showError(err?.error?.message || 'Failed to load branch.');
      }
    });
  }

  searchInventory(): void {
    const branchId = this.hubLoadingForm.get('branchId')?.value;
    if (!branchId) {
      this.utilityService.showWarn('Please select a Location (Branch) first.');
      return;
    }

    this.isSearching = true;
    const payload = {
      filters: {
        "status":"received",
        "branchId": branchId
      },
      "select": {
          "id": true,
          "docNumber": true,
          "fcNumber": true,
          "ghuName": true,
          "docType": true,
          "scan": true,
          "damage": true,
          "damageRemarks": true,
          "customerName": true,
          "consignorName": true,
          "consigneeName": true,
          "consignorAddress": true,
          "consigneeAddress": true,
          "sourceBranchName": true,
          "totalPackages": true,
          "totalVolume": true,
          "totalWeight": true,
          "destinationBranchName": true,
          "transactions": {
            "select": {
              "id": true,
              "packageNumber": true,
              "weight": true,
              "volume": true,
              "scan": true,
              "activityType": true,
              "remarks": true,
              "damage": true,
              "damageRemarks": true,
              "bayNumberId": true
            }
          },
          "branch": {
            "select": {"nameCode": true}
          },
          "nextLocation": {
            "select": {"nameCode": true}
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
        },
        error: (err: any) => {
          console.error('Hub loading inventory fetch error:', err);
          this.utilityService.showError(err?.error?.message || 'Failed to fetch inventory for selected trip.');
          this.eligibleConsignments = [];
          this.scannedConsignments = [];
          this.filteredEligibleConsignments = [];
          this.selectedConsignments = [];
          this.selectedScannedConsignment = null;
          this.hasSearched = true;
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
          (row.ghuNumber || '').toLowerCase().includes(term)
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
        // Split at transaction (package) level based on each transaction's scan flag
        transactions.forEach((txn: any) => {
          const scan = Boolean(txn?.scan);
          const damage = Boolean(txn?.damage);
          const status = scan ? (damage ? 'Damage' : 'Scanned') : 'Eligible';

          const row: HubConsignmentRow & { selected?: boolean } = {
            id: txn?.id || `${item?.id}-${txn?.packageNumber}`,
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
        // No transactions — fall back to CN-level scan flag
        const scan = Boolean(item?.scan);
        const damage = Boolean(item?.damage);
        const status = scan ? (damage ? 'Damage' : 'Scanned') : 'Eligible';

        const row: HubConsignmentRow & { selected?: boolean } = {
          id: item?.id || item?.docNumber || '',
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

  onScanSelected(): void {
    if (this.isScanning) return;

    const scanTargets = [...(this.selectedConsignments || [])].filter(Boolean);
    if (scanTargets.length === 0) {
      this.utilityService.showWarn('Please select at least one item to scan.');
      return;
    }

    this.isScanning = true;

    const payload = {
      scanPurpose: 'loading',
      items: scanTargets.map(row => ({
        docNumber: row.docNumber,
        ...(row.packageNumber ? { packageNumber: row.packageNumber } : {})
      }))
    };

    this.hubService.scanHubReceipt(payload).pipe(finalize(() => (this.isScanning = false))).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || 'Consignment(s) scanned successfully.');
        // Re-fetch inventory from API to reflect updated scan state
        this.searchInventory();
      },
      error: (err: any) => {
        console.error('Hub loading scan error:', err);
        this.utilityService.showError(err?.error?.message || 'Failed to scan consignment(s).');
      }
    });
  }

  onMarkDamage(): void {
    if (this.isMarkingDamage || !this.selectedScannedConsignment) return;
    this.damageDialogData = { damageRemark: '', damageType: '', damageSeverity: '' };
    this.showDamageDialog = true;
  }

  onCancelDamage(): void {
    this.showDamageDialog = false;
    this.damageDialogData = { damageRemark: '', damageType: '', damageSeverity: '' };
  }

  onConfirmDamage(): void {
    const row = this.selectedScannedConsignment;
    if (!row) return;

    if (!this.damageDialogData.damageRemark || !this.damageDialogData.damageType || !this.damageDialogData.damageSeverity) {
      return;
    }

    this.isMarkingDamage = true;

    const payload: any = {
      damagePurpose: 'loading',
      docNumber: row.docNumber,
      damageRemark: this.damageDialogData.damageRemark,
      damageType: this.damageDialogData.damageType,
      damageSeverity: this.damageDialogData.damageSeverity
    };

    if (row.packageNumber) {
      payload.packageNumber = row.packageNumber;
    }

    this.hubService.hubReceiptDamage(payload).pipe(finalize(() => (this.isMarkingDamage = false))).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(res?.message || 'Damage marked successfully.');
        this.showDamageDialog = false;
        this.selectedScannedConsignment = null;
        // Re-fetch inventory from API to reflect updated damage state
        this.searchInventory();
      },
      error: (err: any) => {
        console.error('Hub loading mark damage error:', err);
        this.utilityService.showError(err?.error?.message || 'Failed to mark damage.');
      }
    });
  }

  onLoadTrip(): void {
    if (this.isLoadingTrip) return;

    const branchId = (this.hubLoadingForm.get('branchId')?.value as string) || '';
    if (!branchId) {
      this.utilityService.showWarn('Location (Branch) is required.');
      return;
    }

    if (this.scannedConsignments.length === 0) {
      this.utilityService.showWarn('Please scan at least one consignment before loading.');
      return;
    }

    if (this.hubLoadingForm.invalid) {
      this.utilityService.showWarn('Please fill all required fields.');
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
        this.utilityService.showSuccess(res?.message || 'Hub loading saved successfully.');
        this.resetToInitialState();
      },
      error: (err: any) => {
        console.error('Hub loading error:', err);
        this.utilityService.showError(err?.error?.message || 'Failed to load trip.');
      }
    });
  }

}
