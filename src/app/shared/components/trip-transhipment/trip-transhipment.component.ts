import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { DynamicMapViewerComponent, DynamicMapPoint } from '@/shared/components/dynamic-map-viewer/dynamic-map-viewer.component';
import { TooltipModule } from 'primeng/tooltip';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { ScannerService } from '@/core/services/scanner.service';
import { OlaMapsService } from '@/core/ola-maps/ola-maps.service';
import { VEHICLE_ENDPOINTS, DRIVER_MASTER_ENDPOINTS, QUICK_CODE_ENDPOINTS, CITY_ENDPOINTS } from '@/apiEndPoint';
import { TripTranshipmentService } from './trip-transhipment.service';
import { ChangeDetectorRef, signal, WritableSignal, computed, OnDestroy } from '@angular/core';
import { ConfirmationService } from 'primeng/api';

@Component({
  selector: 'app-trip-transhipment',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    DatePickerModule,
    InputTextModule,
    CheckboxModule,
    TagModule,
    ConfirmDialogModule,
    SortableFilterTableComponent,
    LazyDropdownComponent,
    DynamicMapViewerComponent,
    TooltipModule
  ],
  providers: [ConfirmationService],
  templateUrl: './trip-transhipment.component.html',
  styleUrl: './trip-transhipment.component.scss'
})
export class TripTranshipmentComponent implements OnDestroy {
  private fb = inject(FormBuilder);
  private translationService = inject(TranslationService);
  private utilityService = inject(UtilityService);
  private transhipmentService = inject(TripTranshipmentService);
  private scannerService = inject(ScannerService);
  private olaMapsService = inject(OlaMapsService);
  private cdr = inject(ChangeDetectorRef);
  private confirmationService = inject(ConfirmationService);

  @Input() tripId: string | null = null;
  tripNumber: string | null = null;
  @Output() onTranshipmentComplete = new EventEmitter<any>();

  isScanningActive = signal<boolean>(false);
  scannerStatus = signal<string>('Stopped');
  lastScannedGhu = signal<string | null>(null);
  
  private scanQueue: string[] = [];
  private isProcessingScan = false;
  private scannerSubscription: any;
  private deviceAttachedSubscription: any;
  
  isScannerAttached = signal<boolean>(false);

  visible: boolean = false;
  loading: boolean = false;
  form: FormGroup;
  maxDate: Date = new Date();
  
  balanceGhus: any[] = [];
  shiftedGhus: any[] = [];
  selectedBalanceGhus: any[] = [];
  selectedShiftedGhus: any[] = [];
  toLocation: string | null = null;
  remainingRouteSegments: any[] = [];
  displayRouteSegments: any[] = [];
  originalRemainingSegments: any[] = [];
  selectedFromCityName: string | null = null;
  remainingDistance: number | null = null;
  remainingEta: string | null = null;

  routeMapVisible = false;
  routeMapPoints: DynamicMapPoint[] = [];
  isRouteLoading = false;
  waypointRequestId = 0;

  tableColumns: SortableFilterColumn[] = [
    { key: 'select', header: '', sortable: false, filterable: false, minWidth: '40px', type: 'checkbox', showHeaderCheckbox: true, align: 'center' },
    { key: 'ghuSl', header: 'GHU #', sortable: true, filterable: true, minWidth: '100px' },
    { key: 'ghuName', header: 'Name', sortable: true, filterable: true, minWidth: '150px' },
    { key: 'cnNumber', header: 'CN Number', sortable: true, filterable: true, minWidth: '120px' }
  ];

  balanceHeaderChecked = false;
  shiftedHeaderChecked = false;
  
  cityEndpoint = CITY_ENDPOINTS.GET_ALL;
  vehicleEndpoint = VEHICLE_ENDPOINTS.GET_ALL;
  driverEndpoint = DRIVER_MASTER_ENDPOINTS.GET_ALL;
  reasonEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  ownershipEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;

  cityPayload = {
    filters: {},
    select: { id: 1, name: 1 },
    sortBy: 'name',
    sortOrder: 'asc'
  };

  ownershipPayload = {
    sortOrder: 'asc',
    sortBy: 'codeValue',
    page: 1,
    limit: 10,
    filters: { codeType: 'OwnershipType' },
    select: { codeValue: true, id: true }
  };

  vehiclePayload: any = {
    filters: {
      vehicleStatus:{codeValue: { in: ['DNA', 'Available'] }}
    },
    select:{
      id: 1,
      vehicleNumber: 1,
      driverId: 1,
      driverName: 1,
      ownershipType: 1
    },
    sortBy: 'vehicleNumber',
    sortOrder: 'asc'
  };

  driverPayload = {
    filters: {},
    sortBy: 'name',
    sortOrder: 'asc'
  };

  reasonPayload = {
    filters: {
      codeType: 'transhipmentReason'
    },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  selectedDriverData: any = null;

  constructor() {
    this.form = this.fb.group({
      ownershipType: [null],
      fromCityId: [null, Validators.required],
      toCityId: [null],
      km: [null, [Validators.required, Validators.min(0)]],
      vehicleId: [null, Validators.required],
      driverId: [null, Validators.required],
      reason: [null, Validators.required],
      transhipmentDateTime: [new Date(), [Validators.required, this.futureDateValidator()]],
      remarks: [null]
    });
  }

  futureDateValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (!control.value) return null;
      const selectedTime = new Date(control.value).getTime();
      const now = new Date().getTime();
      // Add a 1 minute buffer (60000ms) since the UI doesn't allow selecting seconds
      return selectedTime > now + 60000 ? { futureDate: true } : null;
    };
  }

  t(key: string, fallback: string): string {
    return this.translationService.translate(key, fallback);
  }

  open(tripId: string, tripNumber?: string, balanceGhus?: any[], toLocation?: string, toCityId?: string, currentTravelledDistance?: number, remainingRouteSegments?: any[]) {
    this.tripId = tripId;
    this.tripNumber = tripNumber || null;
    this.balanceGhus = balanceGhus ? [...balanceGhus] : [];
    this.shiftedGhus = [];
    this.selectedBalanceGhus = [];
    this.selectedShiftedGhus = [];
    this.toLocation = toLocation || null;
    this.selectedDriverData = null;
    
    this.updateMaxDate();
    
    const now = new Date();
    now.setSeconds(0, 0);

    const kmValue = currentTravelledDistance !== undefined && currentTravelledDistance !== null
      ? Number((currentTravelledDistance / 1000).toFixed(2))
      : null;

    this.originalRemainingSegments = remainingRouteSegments ? JSON.parse(JSON.stringify(remainingRouteSegments)) : [];
    this.displayRouteSegments = [];
    this.selectedFromCityName = null;
    this.remainingDistance = this.originalRemainingSegments.reduce((sum, seg) => sum + Number(seg.distance || 0), 0);

    this.form.reset({
      ownershipType: null,
      fromCityId: null,
      toCityId: toCityId || null,
      km: kmValue,
      vehicleId: null,
      driverId: null,
      reason: null,
      transhipmentDateTime: now,
      remarks: null
    });
    
    this.onOwnershipClear();
    
    this.isScanningActive.set(false);
    this.scannerStatus.set('Stopped');
    this.lastScannedGhu.set(null);
    this.scanQueue = [];
    this.isProcessingScan = false;

    if (!this.scannerSubscription) {
      this.scannerSubscription = this.scannerService.getScanObservable().subscribe(data => {
        if (data && this.isScanningActive()) {
          this.handleScan(data);
        }
      });
    }

    if (!this.deviceAttachedSubscription) {
      this.deviceAttachedSubscription = this.scannerService.getDeviceAttachedObservable().subscribe(attached => {
        this.isScannerAttached.set(attached);
        if (!attached && this.isScanningActive()) {
          this.isScanningActive.set(false);
          this.scannerStatus.set('Stopped');
          this.cdr.markForCheck();
        }
      });
    }

    this.initForm();
  }

  ngOnDestroy(): void {
    if (this.scannerSubscription) {
      this.scannerSubscription.unsubscribe();
    }
    if (this.deviceAttachedSubscription) {
      this.deviceAttachedSubscription.unsubscribe();
    }
    this.scannerService.stop();
  }

  selectedFromCityLat: number | null = null;
  selectedFromCityLng: number | null = null;

  onFromCitySelect(event: any) {
    const selectedCity = event?.data || event;
    this.selectedFromCityName = selectedCity?.name || null;
    this.selectedFromCityLat = selectedCity?.latitude || selectedCity?.lat || null;
    this.selectedFromCityLng = selectedCity?.longitude || selectedCity?.lng || null;
    this.updateDisplayRouteSegments();
  }

  onFromCityClear() {
    this.selectedFromCityName = null;
    this.selectedFromCityLat = null;
    this.selectedFromCityLng = null;
    this.updateDisplayRouteSegments();
  }

  updateDisplayRouteSegments() {
    if (!this.selectedFromCityName) {
      this.displayRouteSegments = [];
      return;
    }
    
    let segments: any[] = [];
    segments.push({
      location: this.selectedFromCityName,
      sequenceCode: 'S',
      lat: this.selectedFromCityLat,
      lng: this.selectedFromCityLng
    });

    this.originalRemainingSegments.forEach(seg => {
      if (seg.location === this.selectedFromCityName || seg.segmentName === this.selectedFromCityName) {
        return;
      }
      segments.push({...seg});
    });

    segments.forEach((seg, index) => {
      if (index === 0) seg.sequenceCode = 'S';
      else if (index === segments.length - 1) seg.sequenceCode = 'D';
      else seg.sequenceCode = (index).toString();
    });

    this.displayRouteSegments = segments;
    this.syncRouteKmFromOlaDirections(this.displayRouteSegments);
  }

  get routeString(): string {
    if (!this.displayRouteSegments || !this.displayRouteSegments.length) {
      return '';
    }
    return this.displayRouteSegments.map(seg => seg.location || seg.segmentName).join(' -> ');
  }

  onOpenRouteMap(): void {
    if (!this.displayRouteSegments || !this.displayRouteSegments.length) {
      this.utilityService.showWarn(this.t('errorMessages.noRouteLocationsForMap', 'No route locations available to show on map.'), this.t('buttons.close', 'Close'));
      return;
    }
    
    this.updateRouteMapPoints();
    this.routeMapVisible = true;
  }

  private updateRouteMapPoints(): void {
    this.routeMapPoints = this.displayRouteSegments.map((segment, index) => ({
      id: segment.location || segment.segmentName || `segment-${index}`,
      location: segment.location || segment.segmentName,
      lat: Number(segment.lat || 0),
      lng: Number(segment.lng || 0),
      sequence: index,
      distance: Number(segment.distance || 0),
      duration: Number(segment.duration || 0),
      pickupWeight: Number(segment.pickupWeight || 0),
      deliveryWeight: Number(segment.deliveryWeight || 0),
      label: segment.location || segment.segmentName,
      sequenceCode: segment.sequenceCode
    }));
  }

  onRouteMapPointsReordered(points: DynamicMapPoint[]): void {
    if (!(points || []).length) {
      return;
    }
    
    // Boundary validation
    if (points.length >= 2) {
      if (points[0].sequenceCode !== 'S') {
        this.utilityService.showWarn(this.t('errorMessages.sourceCannotChange', 'Source location cannot be changed.'), this.t('buttons.close', 'Close'));
        return;
      }
      if (points[points.length - 1].sequenceCode !== 'D') {
        this.utilityService.showWarn(this.t('errorMessages.destinationCannotChange', 'Destination location cannot be changed.'), this.t('buttons.close', 'Close'));
        return;
      }
    }
    
    const validation = this.validateRouteSequence(points);
    if (!validation.valid) {
      this.utilityService.showWarn(validation.message, this.t('buttons.close', 'Close'));
      return;
    }
    
    // Apply order
    const newSegments = points.map((p, index) => {
      const origSeg = this.displayRouteSegments.find(s => (s.location || s.segmentName) === p.label);
      return {
        ...origSeg,
        sequenceCode: index === 0 ? 'S' : (index === points.length - 1 ? 'D' : index.toString())
      };
    });
    
    this.displayRouteSegments = newSegments;
    this.updateRouteMapPoints();
    this.syncRouteKmFromOlaDirections(this.displayRouteSegments);
  }
  
  private validateRouteSequence(points: DynamicMapPoint[]): { valid: boolean; message: string } {
    let runningBalance = 0;
    
    for (const point of points) {
      runningBalance += Number(point.pickupWeight || 0);
      runningBalance -= Number(point.deliveryWeight || 0);
      
      if (runningBalance < 0) {
        return {
          valid: false,
          message: 'Without loading, unloading cannot be done. Balance weight cannot be negative.'
        };
      }
    }
    
    return { valid: true, message: '' };
  }
  
  private syncRouteKmFromOlaDirections(path: any[]): void {
    const validPath = (path || []).filter((point) => point.lat && point.lng);
    if (validPath.length < 2) {
      return;
    }
    
    const origin = `${validPath[0].lat},${validPath[0].lng}`;
    const destination = `${validPath[validPath.length - 1].lat},${validPath[validPath.length - 1].lng}`;
    const intermediateWaypoints = validPath.slice(1, -1).map((point) => `${point.lat},${point.lng}`);
    
    this.isRouteLoading = true;
    const requestId = ++this.waypointRequestId;
    
    this.olaMapsService.getDirectionsBasic({
      origin,
      destination,
      waypoints: intermediateWaypoints.length > 0 ? intermediateWaypoints : undefined,
      mode: 'driving',
      alternatives: false
    }).subscribe({
      next: (response: any) => {
        if (requestId !== this.waypointRequestId) return;
        this.isRouteLoading = false;
        
        let distanceKm = 0;
        let durationSeconds = 0;
        if (response?.routes?.[0]?.legs) {
          const legs = response.routes[0].legs;
          const distanceMeters = legs.reduce((sum: number, leg: any) => sum + Number(leg.distance || 0), 0);
          durationSeconds = legs.reduce((sum: number, leg: any) => sum + Number(leg.duration || 0), 0);
          distanceKm = Math.round((distanceMeters / 1000) * 100) / 100;
          
          this.displayRouteSegments = this.displayRouteSegments.map((segment, index) => {
            if (index < this.displayRouteSegments.length - 1) {
              const leg = legs[index];
              return {
                ...segment,
                distance: leg ? Number(leg.distance || 0) : 0,
                duration: leg ? Number(leg.duration || 0) : 0
              };
            }
            return { ...segment, distance: 0, duration: 0 };
          });
          this.updateRouteMapPoints();
        }
        
        if (distanceKm > 0) {
          this.remainingDistance = distanceKm;
          this.remainingEta = this.formatDuration(durationSeconds);
        }
        this.cdr.markForCheck();
      },
      error: (e: any) => {
        if (requestId !== this.waypointRequestId) return;
        this.isRouteLoading = false;
        console.error('Failed to fetch route from Ola Maps API', e);
        this.cdr.markForCheck();
      }
    });
  }

  private formatDuration(seconds: number): string {
    if (!seconds) return '0 hrs 0 mins';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) {
      return `${h} hrs ${m} mins`;
    }
    return `${m} mins`;
  }

  async toggleScanner(): Promise<void> {
    if (this.isScanningActive()) {
      this.scannerService.stop();
      this.isScanningActive.set(false);
      this.scannerStatus.set('Stopped');
      this.cdr.markForCheck();
      
      if (this.isScannerAttached()) {
        this.confirmationService.confirm({
          key: 'transhipmentConfirm',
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
      const existsInBalance = this.balanceGhus.find(g => g.ghuNumber === input || g.ghuName === input || g.ghuSl === input);
      if (existsInBalance) {
        this.balanceGhus = this.balanceGhus.filter(g => g.ghuSl !== existsInBalance.ghuSl);
        this.shiftedGhus = [...this.shiftedGhus, existsInBalance];
        
        // Remove from selected balance if present
        this.selectedBalanceGhus = this.selectedBalanceGhus.filter(g => g.ghuSl !== existsInBalance.ghuSl);
        this.updateHeaderCheckboxes();
        this.lastScannedGhu.set(existsInBalance.ghuNumber || existsInBalance.ghuSl || input);
      } else {
        const existsInShifted = this.shiftedGhus.find(g => g.ghuNumber === input || g.ghuName === input || g.ghuSl === input);
        if (existsInShifted) {
          this.utilityService.showWarn(this.t('errorMessages.ghuAlreadyScanned', `GHU ${input} is already scanned (shifted).`));
        } else {
          this.utilityService.showWarn(this.t('errorMessages.ghuNotFound', `GHU ${input} not found in balance list.`));
        }
      }
    }

    await new Promise(resolve => setTimeout(resolve, 50));
    this.processNextScan();
  }

  close() {
    this.visible = false;
  }

  initForm() {
    this.visible = true;
  }

  updateMaxDate() {
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    this.maxDate = endOfDay;
  }

  onOwnershipSelect(event: any) {
    const selectedData = event?.data || event;
    const ownershipLabel = selectedData?.codeValue;
    if (ownershipLabel) {
      this.vehiclePayload = {
        ...this.vehiclePayload,
        filters: {
          ...this.vehiclePayload.filters,
          ownershipType: ownershipLabel
        }
      };
    } else {
      this.onOwnershipClear();
    }
    // Reset vehicle and driver selection
    this.form.patchValue({ vehicleId: null, driverId: null });
    this.selectedDriverData = null;
  }

  onOwnershipClear() {
    const { ownershipType, ...otherFilters } = this.vehiclePayload.filters;
    this.vehiclePayload = {
      ...this.vehiclePayload,
      filters: otherFilters
    };
    this.form.patchValue({ vehicleId: null, driverId: null });
    this.selectedDriverData = null;
  }

  onVehicleSelect(vehicleData: any) {
    if (vehicleData && vehicleData.driverId) {
      // Assuming vehicleData returns driver object or ID. 
      // If driver details are populated on vehicle:
      this.selectedDriverData = vehicleData.driverDetails || { id: vehicleData.driverId, name: vehicleData.driverName };
      this.form.patchValue({ driverId: vehicleData.driverId });
    } else {
      this.selectedDriverData = null;
      this.form.patchValue({ driverId: null });
    }
  }

  moveToShifted() {
    if (!this.selectedBalanceGhus.length) return;
    this.shiftedGhus = [...this.shiftedGhus, ...this.selectedBalanceGhus];
    this.balanceGhus = this.balanceGhus.filter(g => !this.selectedBalanceGhus.includes(g));
    this.selectedBalanceGhus = [];
    this.updateHeaderCheckboxes();
  }

  moveToBalance() {
    if (!this.selectedShiftedGhus.length) return;
    this.balanceGhus = [...this.balanceGhus, ...this.selectedShiftedGhus];
    this.shiftedGhus = this.shiftedGhus.filter(g => !this.selectedShiftedGhus.includes(g));
    this.selectedShiftedGhus = [];
    this.updateHeaderCheckboxes();
  }

  moveAllToShifted() {
    if (!this.balanceGhus.length) return;
    this.shiftedGhus = [...this.shiftedGhus, ...this.balanceGhus];
    this.balanceGhus = [];
    this.selectedBalanceGhus = [];
    this.updateHeaderCheckboxes();
  }

  moveAllToBalance() {
    if (!this.shiftedGhus.length) return;
    this.balanceGhus = [...this.balanceGhus, ...this.shiftedGhus];
    this.shiftedGhus = [];
    this.selectedShiftedGhus = [];
    this.updateHeaderCheckboxes();
  }

  updateHeaderCheckboxes() {
    this.balanceHeaderChecked = this.selectedBalanceGhus.length === this.balanceGhus.length && this.balanceGhus.length > 0;
    this.shiftedHeaderChecked = this.selectedShiftedGhus.length === this.shiftedGhus.length && this.shiftedGhus.length > 0;
  }

  toggleAllBalance(checked: boolean) {
    this.balanceHeaderChecked = checked;
    if (checked) {
      this.selectedBalanceGhus = [...this.balanceGhus];
    } else {
      this.selectedBalanceGhus = [];
    }
  }

  toggleAllShifted(checked: boolean) {
    this.shiftedHeaderChecked = checked;
    if (checked) {
      this.selectedShiftedGhus = [...this.shiftedGhus];
    } else {
      this.selectedShiftedGhus = [];
    }
  }

  toggleBalanceRow(row: any) {
    if (!row || !row.ghuSl) return;
    const idx = this.selectedBalanceGhus.findIndex(g => g && g.ghuSl === row.ghuSl);
    if (idx >= 0) {
      this.selectedBalanceGhus = this.selectedBalanceGhus.filter(g => g && g.ghuSl !== row.ghuSl);
    } else {
      this.selectedBalanceGhus = [...this.selectedBalanceGhus, row];
    }
    this.updateHeaderCheckboxes();
  }

  isBalanceSelected(row: any) {
    if (!row || !row.ghuSl) return false;
    return this.selectedBalanceGhus.some(g => g && g.ghuSl === row.ghuSl);
  }

  toggleShiftedRow(row: any) {
    if (!row || !row.ghuSl) return;
    const idx = this.selectedShiftedGhus.findIndex(g => g && g.ghuSl === row.ghuSl);
    if (idx >= 0) {
      this.selectedShiftedGhus = this.selectedShiftedGhus.filter(g => g && g.ghuSl !== row.ghuSl);
    } else {
      this.selectedShiftedGhus = [...this.selectedShiftedGhus, row];
    }
    this.updateHeaderCheckboxes();
  }

  isShiftedSelected(row: any) {
    if (!row || !row.ghuSl) return false;
    return this.selectedShiftedGhus.some(g => g && g.ghuSl === row.ghuSl);
  }

  onSubmit() {
    this.form.get('transhipmentDateTime')?.updateValueAndValidity();
    
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (!this.tripId) {
      this.utilityService.showError(this.t('errorMessages.tripIdMissing', 'Trip ID is missing.'));
      return;
    }

    const formValue = this.form.getRawValue();
    const payload = {
      tripId: this.tripId,
      fromCity: this.selectedFromCityName,
      toCity: this.toLocation,
      km: formValue.km,
      vehicleId: formValue.vehicleId,
      driverId: formValue.driverId,
      reason: formValue.reason,
      transhipmentDateTime: formValue.transhipmentDateTime,
      remarks: formValue.remarks,
      remainingKm: this.remainingDistance,
      remainingRouteSegments: this.displayRouteSegments.length > 0 ? this.displayRouteSegments : this.originalRemainingSegments,
      shiftedGhus: this.shiftedGhus.map(g => ({
        cnNumber: g.cnNumber,
        ghuSl: g.ghuSl,
        ghuName: g.ghuName
      }))
    };

    this.loading = true;
    this.transhipmentService.submitTranshipment(payload).subscribe({
      next: (res: any) => {
        this.loading = false;
        this.utilityService.showSuccess(this.t('successMessages.transhipmentSuccess', 'Trip transhipment submitted successfully.'));
        this.onTranshipmentComplete.emit(res);
        this.close();
      },
      error: (err) => {
        this.loading = false;
        this.utilityService.showError(this.t('errorMessages.transhipmentError', 'Error submitting trip transhipment.'));
      }
    });
  }
}
