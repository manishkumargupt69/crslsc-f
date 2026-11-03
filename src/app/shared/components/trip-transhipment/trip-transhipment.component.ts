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
import { DynamicMapViewerComponent, DynamicMapPoint, DynamicMapVehicleMarker } from '@/shared/components/dynamic-map-viewer/dynamic-map-viewer.component';
import { TooltipModule } from 'primeng/tooltip';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { ScannerService } from '@/core/services/scanner.service';
import { OlaMapsService } from '@/core/ola-maps/ola-maps.service';
import { TRIP_ENDPOINTS, VEHICLE_ENDPOINTS, DRIVER_MASTER_ENDPOINTS, QUICK_CODE_ENDPOINTS, CITY_ENDPOINTS } from '@/apiEndPoint';
import { TripTranshipmentService, TripTranshipmentPayload } from './trip-transhipment.service';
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
  scannerBuffer = signal<string>('');
  
  private scanQueue: string[] = [];
  private isProcessingScan = false;
  private scannerSubscription: any;
  private bufferSubscription: any;
  private deviceAttachedSubscription: any;
  
  isScannerAttached = signal<boolean>(false);

  visible: boolean = false;
  loading: boolean = false;
  form: FormGroup;
  maxDate: Date = new Date();
  
  balanceGhus: any[] = [];
  shiftedGhus: any[] = [];
  totalBalanceGhuCount: number = 0;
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
  routeVehicleMarker: DynamicMapVehicleMarker | null = null;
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
    select: { id: 1, name: 1, latitude: 1, longitude: 1 },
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
      id: true,
      vehicleNumber: true,
      driverId: true,
      driverName: true,
      ownershipType: true,
      currentGPSStatus: true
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
    this.balanceGhus = (balanceGhus || []).map(g => {
      const serialNum = g.serialNo || g.serialNumber || g.ghuSl || g.ghuNumber || g.number || (typeof g === 'string' ? g : '');
      const ghuName = g.ghuNameCode || g.ghuName || g.name || serialNum;
      return {
        ...g,
        ghuSl: serialNum,
        ghuNumber: serialNum,
        ghuName: ghuName,
        cnNumber: g.cnNumber || ''
      };
    });
    this.shiftedGhus = [];
    this.totalBalanceGhuCount = this.balanceGhus.length;
    this.selectedBalanceGhus = [];
    this.selectedShiftedGhus = [];
    this.toLocation = toLocation || null;
    this.selectedDriverData = null;
    this.routeVehicleMarker = null;
    
    this.updateMaxDate();
    
    const now = new Date();
    now.setSeconds(0, 0);

    const kmValue = currentTravelledDistance !== undefined && currentTravelledDistance !== null
      ? Number((currentTravelledDistance / 1000).toFixed(2))
      : null;

    this.originalRemainingSegments = remainingRouteSegments ? JSON.parse(JSON.stringify(remainingRouteSegments)) : [];
    this.displayRouteSegments = [];
    this.selectedFromCityName = null;
    const totalRemaining = this.originalRemainingSegments.reduce((sum, seg) => sum + Number(seg.distance || 0), 0);
    this.remainingDistance = totalRemaining > 0 ? (totalRemaining > 1000 ? Math.round((totalRemaining / 1000) * 100) / 100 : Math.round(totalRemaining * 100) / 100) : 0;

    if ((!this.toLocation || this.toLocation === '-') && this.originalRemainingSegments.length > 0) {
      const lastSeg = this.originalRemainingSegments[this.originalRemainingSegments.length - 1];
      this.toLocation = lastSeg?.location || lastSeg?.segmentName || (typeof lastSeg?.toLocation === 'object' ? lastSeg.toLocation?.name : lastSeg?.toLocation) || null;
    }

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

    if (!this.bufferSubscription) {
      this.bufferSubscription = this.scannerService.getBufferObservable().subscribe(buf => {
        this.scannerBuffer.set(buf);
        this.cdr.markForCheck();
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
    if (this.bufferSubscription) {
      this.bufferSubscription.unsubscribe();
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
    this.selectedFromCityName = selectedCity?.name || selectedCity?.cityName || selectedCity?.label || null;
    this.selectedFromCityLat = Number(selectedCity?.latitude ?? selectedCity?.lat ?? 0) || null;
    this.selectedFromCityLng = Number(selectedCity?.longitude ?? selectedCity?.lng ?? 0) || null;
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
    if ((!this.displayRouteSegments || !this.displayRouteSegments.length) && !this.routeVehicleMarker) {
      this.utilityService.showWarn(this.t('errorMessages.noRouteLocationsForMap', 'No route locations available to show on map.'), this.t('buttons.close', 'Close'));
      return;
    }
    
    this.updateRouteMapPoints();
    this.routeMapVisible = true;
  }

  private updateRouteMapPoints(): void {
    this.routeMapPoints = (this.displayRouteSegments || []).map((segment, index) => ({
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
      const pickupWeight = Number(point.pickupWeight || 0);
      const deliveryWeight = Number(point.deliveryWeight || 0);
      const availableLoad = runningBalance + pickupWeight;
      runningBalance = availableLoad - deliveryWeight;
      
      if (Math.abs(runningBalance) < 0.0001) {
        runningBalance = 0;
      }
      if (runningBalance < -0.0001) {
        return {
          valid: false,
          message: availableLoad <= 0 && deliveryWeight > 0
            ? ((point.unloadCns || []).filter(Boolean).length
                ? `Without loading, unloading cannot be done at ${point.label || 'this location'} for CN: ${(point.unloadCns || []).filter(Boolean).join(', ')}.`
                : `Without loading, unloading cannot be done at ${point.label || 'this location'}.`)
            : ((point.unloadCns || []).filter(Boolean).length
                ? `Balance weight cannot be negative (${runningBalance.toFixed(3)}) at ${point.label || 'this location'} for CN: ${(point.unloadCns || []).filter(Boolean).join(', ')}.`
                : `Balance weight cannot be negative (${runningBalance.toFixed(3)}) at ${point.label || 'this location'}.`)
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
      const existsInBalance = this.balanceGhus.find(g =>
        g.ghuNumber === input || g.ghuName === input || g.ghuSl === input || g.serialNo === input || g.number === input
      );
      if (existsInBalance) {
        const idToMatch = existsInBalance.ghuSl || existsInBalance.ghuNumber;
        this.balanceGhus = this.balanceGhus.filter(g => (g.ghuSl || g.ghuNumber) !== idToMatch);
        this.shiftedGhus = [...this.shiftedGhus, existsInBalance];
        
        // Remove from selected balance if present
        this.selectedBalanceGhus = this.selectedBalanceGhus.filter(g => (g.ghuSl || g.ghuNumber) !== idToMatch);
        this.updateHeaderCheckboxes();
        this.lastScannedGhu.set(existsInBalance.ghuNumber || existsInBalance.ghuSl || input);
      } else {
        const existsInShifted = this.shiftedGhus.find(g =>
          g.ghuNumber === input || g.ghuName === input || g.ghuSl === input || g.serialNo === input || g.number === input
        );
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
    this.routeVehicleMarker = null;
  }

  onOwnershipClear() {
    const { ownershipType, ...otherFilters } = this.vehiclePayload.filters;
    this.vehiclePayload = {
      ...this.vehiclePayload,
      filters: otherFilters
    };
    this.form.patchValue({ vehicleId: null, driverId: null });
    this.selectedDriverData = null;
    this.routeVehicleMarker = null;
  }

  onVehicleSelect(vehicleData: any): void {
    if (!vehicleData) {
      this.onVehicleClear();
      return;
    }

    this.routeVehicleMarker = this.extractVehicleMarker(vehicleData);
    if (!this.routeVehicleMarker) {
      const vehId = vehicleData?.vehicleId || vehicleData?.id || vehicleData?.vehicle?.id;
      if (vehId) {
        this.fetchVehicleGPS(vehId);
      }
    }

    if (vehicleData.driverId) {
      this.selectedDriverData = vehicleData.driverDetails || { id: vehicleData.driverId, name: vehicleData.driverName };
      this.form.patchValue({ driverId: vehicleData.driverId });
    } else {
      this.selectedDriverData = null;
      this.form.patchValue({ driverId: null });
    }
    this.cdr.markForCheck();
  }

  onVehicleClear(): void {
    this.routeVehicleMarker = null;
    this.selectedDriverData = null;
    this.form.patchValue({ vehicleId: null, driverId: null });
    this.cdr.markForCheck();
  }

  private extractVehicleMarker(rawVehicle: any): DynamicMapVehicleMarker | null {
    if (!rawVehicle) {
      return null;
    }
    const vehicleObj = rawVehicle.data || rawVehicle;
    const innerVehicle = vehicleObj.vehicle || vehicleObj;

    const gpsStatusRaw =
      innerVehicle?.currentGPSStatus ||
      vehicleObj?.currentGPSStatus ||
      rawVehicle?.currentGPSStatus;

    const gpsStatus = Array.isArray(gpsStatusRaw)
      ? (gpsStatusRaw.length > 0 ? gpsStatusRaw[0] : null)
      : (gpsStatusRaw || null);

    const lat = Number(
      gpsStatus?.lat ??
      gpsStatus?.latitude ??
      innerVehicle?.lat ??
      innerVehicle?.latitude ??
      vehicleObj?.lat ??
      vehicleObj?.latitude ??
      0
    );

    const lng = Number(
      gpsStatus?.lng ??
      gpsStatus?.long ??
      gpsStatus?.longitude ??
      innerVehicle?.lng ??
      innerVehicle?.long ??
      innerVehicle?.longitude ??
      vehicleObj?.lng ??
      vehicleObj?.long ??
      vehicleObj?.longitude ??
      0
    );

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return null;
    }

    const vehicleNumber =
      gpsStatus?.vehicleNumber ||
      innerVehicle?.vehicleNumber ||
      vehicleObj?.vehicleNumber ||
      rawVehicle?.vehicleNumber ||
      '';

    const rawAddress =
      gpsStatus?.address ||
      innerVehicle?.address ||
      vehicleObj?.address ||
      '';
    const address = rawAddress ? (rawAddress.includes('_') ? rawAddress.replace(/_/g, ' ') : rawAddress) : '';

    const time =
      gpsStatus?.trackingTime ||
      gpsStatus?.time ||
      gpsStatus?.updatedAt ||
      innerVehicle?.trackingTime ||
      innerVehicle?.gpsLastLocationTime ||
      '';

    const driverName =
      gpsStatus?.driverName ||
      innerVehicle?.driverName ||
      innerVehicle?.drivers?.[0]?.nameCode ||
      vehicleObj?.driver?.nameCode ||
      '';

    const driverMobile =
      gpsStatus?.driverContact ||
      gpsStatus?.driverMobile ||
      innerVehicle?.driverContact ||
      innerVehicle?.driverMobile ||
      '';

    const speed = gpsStatus?.speed != null ? Number(gpsStatus.speed) : undefined;

    return {
      lat,
      lng,
      vehicleNumber,
      address,
      time,
      driverName,
      driverMobile,
      speed
    };
  }

  private fetchVehicleGPS(vehicleId: string): void {
    if (!vehicleId) return;
    this.transhipmentService.getVehicleDetails(vehicleId).subscribe({
      next: (res: any) => {
        const vehicles = res?.data?.data || res?.data || [];
        const veh = Array.isArray(vehicles) ? vehicles[0] : vehicles;
        if (veh) {
          const marker = this.extractVehicleMarker(veh);
          if (marker) {
            this.routeVehicleMarker = marker;
            this.cdr.markForCheck();
          }
        }
      },
      error: () => {}
    });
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
    this.totalBalanceGhuCount = this.balanceGhus.length;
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
    const rowId = row?.ghuSl || row?.ghuNumber;
    if (!rowId) return;
    const idx = this.selectedBalanceGhus.findIndex(g => g && (g.ghuSl || g.ghuNumber) === rowId);
    if (idx >= 0) {
      this.selectedBalanceGhus = this.selectedBalanceGhus.filter(g => g && (g.ghuSl || g.ghuNumber) !== rowId);
    } else {
      this.selectedBalanceGhus = [...this.selectedBalanceGhus, row];
    }
    this.updateHeaderCheckboxes();
  }

  isBalanceSelected(row: any) {
    const rowId = row?.ghuSl || row?.ghuNumber;
    if (!rowId) return false;
    return this.selectedBalanceGhus.some(g => g && (g.ghuSl || g.ghuNumber) === rowId);
  }

  toggleShiftedRow(row: any) {
    const rowId = row?.ghuSl || row?.ghuNumber;
    if (!rowId) return;
    const idx = this.selectedShiftedGhus.findIndex(g => g && (g.ghuSl || g.ghuNumber) === rowId);
    if (idx >= 0) {
      this.selectedShiftedGhus = this.selectedShiftedGhus.filter(g => g && (g.ghuSl || g.ghuNumber) !== rowId);
    } else {
      this.selectedShiftedGhus = [...this.selectedShiftedGhus, row];
    }
    this.updateHeaderCheckboxes();
  }

  isShiftedSelected(row: any) {
    const rowId = row?.ghuSl || row?.ghuNumber;
    if (!rowId) return false;
    return this.selectedShiftedGhus.some(g => g && (g.ghuSl || g.ghuNumber) === rowId);
  }

  private formatDateTime(value: Date | string | null): string {
    if (!value) return '';
    const d = new Date(value);
    if (isNaN(d.getTime())) return typeof value === 'string' ? value : '';
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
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

    if (!this.selectedFromCityName) {
      this.utilityService.showError(this.t('errorMessages.fromCityRequired', 'From City is required.'));
      return;
    }

    const toCity = this.toLocation && this.toLocation !== '-' ? this.toLocation : '';
    if (!toCity) {
      this.utilityService.showError(this.t('errorMessages.toCityRequired', 'To City is required.'));
      return;
    }

    const totalBalanceCount = this.totalBalanceGhuCount ?? (this.balanceGhus.length + this.shiftedGhus.length);
    if (this.shiftedGhus.length !== totalBalanceCount || this.balanceGhus.length > 0) {
      this.utilityService.showError(
        this.t(
          'errorMessages.balanceShiftedGhuCountMismatch',
          'Balance GHU and Shifted GHU count should be equal.'
        )
      );
      return;
    }

    const formValue = this.form.getRawValue();
    const payload: TripTranshipmentPayload = {
      tripId: this.tripId,
      fromCity: this.selectedFromCityName,
      toCity: toCity,
      km: Number(formValue.km),
      vehicleId: formValue.vehicleId,
      driverId: formValue.driverId,
      reason: formValue.reason,
      transhipmentDateTime: this.formatDateTime(formValue.transhipmentDateTime),
      remarks: formValue.remarks?.trim() || '',
      remainingKm: this.remainingDistance != null ? Math.round(Number(this.remainingDistance) * 100) / 100 : 0,
      shiftedGhus: this.shiftedGhus.map(g => ({
        cnNumber: String(g.cnNumber || ''),
        ghuSl: String(g.ghuSl || g.ghuNumber || ''),
        ghuName: String(g.ghuName || '')
      }))
    };

    this.loading = true;
    this.transhipmentService.submitTranshipment(payload).subscribe({
      next: (res: any) => {
        this.loading = false;
        this.utilityService.showSuccess(this.t('common.transhipmentSuccess', 'Trip transhipment submitted successfully.'));
        this.onTranshipmentComplete.emit(res);
        this.close();
      },
      error: (err) => {
        this.loading = false;
        const msg = err?.error?.message || err?.message || this.t('errorMessages.transhipmentError', 'Error submitting trip transhipment.');
        this.utilityService.showError(msg);
      }
    });
  }
}
