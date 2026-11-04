import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { ProgressBarModule } from 'primeng/progressbar';
import { of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { TranslationService } from '@/core/i18n/translation.service';
import { VisibilityService } from '@/pages/visibility/cn-tracking.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { BOOKING_ENDPOINTS, CUSTOMER_ENDPOINTS } from '@/apiEndPoint';
import { CnTrackingModel } from '@/pages/visibility/cn-tracking-ui/cn-tracking-ui.component';
import {
  TelemetryData,
  TelemetryJobStep,
  TelemetryTrip,
  TelemetryStagedCn,
  TelemetryGhuManifestItem,
  TelemetryDeclaredArticle
} from '../order-tracking.model';

export interface TrackingRouteStop {
  id: string | number;
  sequence: number;
  title: string;
  location: string;
  dateTime?: string;
  status: 'completed' | 'current' | 'upcoming';
  description?: string;
  actionType?: string;
  distance?: string;
  isTruckHere?: boolean;
}

export interface CoExistingCn {
  cnNumber: string;
  status: string;
  packages: number;
  weight: string;
  isCurrent: boolean;
  pickupLocation: string;
  destinationLocation: string;
}

export type DetailsTab = 'addresses' | 'articles' | 'docs';

@Component({
  selector: 'app-order-tracking',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    ButtonModule,
    TooltipModule,
    DialogModule,
    ProgressBarModule,
    LazyDropdownComponent
  ],
  providers: [VisibilityService],
  templateUrl: './order-tracking.component.html',
  styleUrl: './order-tracking.component.scss'
})
export class OrderTrackingComponent implements OnInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly visibilityService = inject(VisibilityService);
  private readonly utilityService = inject(UtilityService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  // ── Endpoints ─────────────────────────────────────────────────────────────
  readonly customerEndpoint = CUSTOMER_ENDPOINTS.GET_ALL;
  readonly bookingEndpoint = BOOKING_ENDPOINTS.GET_ALL;

  // ── Customer ───────────────────────────────────────────────────────────────
  customerPayload: any = { sortBy: 'nameCode', sortOrder: 'asc' };
  selectedCustomerId: string | null = null;
  selectedCustomerData: any = null;

  // ── Booking ────────────────────────────────────────────────────────────────
  bookingPayload: any = {
    sortBy: 'brDateTime',
    sortOrder: 'desc',
    include: {
      gcs: {
        select: {
          id: true,
          gcNumber: true
        }
      }
    }
  };
  selectedBookingId: string | null = null;
  selectedBookingData: any = null;
  bookingCnOptions: Array<{ label: string; value: string; id?: string }> = [];
  selectedCnId: string | null = null;

  // ── CN input ───────────────────────────────────────────────────────────────
  cnNumber = '';
  cnInputDirty = false;

  // ── Search & Panel State ───────────────────────────────────────────────────
  loading = false;
  searched = false;
  noDataFound = false;
  searchPanelCollapsed = false;

  // ── Collapsed bar snapshot ─────────────────────────────────────────────────
  searchedCn = '';
  searchedCustomerLabel = '';
  searchedBookingLabel = '';

  // ── Tracking Result Data ───────────────────────────────────────────────────
  trackingData: CnTrackingModel | null = null;
  telemetryData: TelemetryData | null = null;
  routeStops: TrackingRouteStop[] = [];
  activeJobIndex = 0;       // Stop currently selected for inspection
  truckStopIndex = 0;       // Stop where truck physically resides
  coExistingCns: CoExistingCn[] = [];

  // ── Collapsible Card State ─────────────────────────────────────────────────
  detailsExpanded = true;   // Expanded by default to show route and articles
  activeDetailsTab: DetailsTab = 'addresses';
  copiedCn = false;

  // ── Article Search in Details ──────────────────────────────────────────────
  articleSearch = '';

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  ngOnInit(): void {
    const handleQueryParams = (params: any) => {
      const queryCn =
        params?.get('cnNumber') ||
        params?.get('gcNumber') ||
        params?.get('cn') ||
        params?.get('number');

      if (queryCn) {
        this.cnNumber = queryCn.trim();
        this.cnInputDirty = true;
        this.searchedCn = this.cnNumber;
        const queryId = params?.get('id') || params?.get('gcId');
        if (queryId) {
          this.selectedCnId = queryId;
        }
        this.cdr.markForCheck();
        this.onSearch();
      } else if (!this.searched) {
        this.resetSearch();
      }
    };

    handleQueryParams(this.route.snapshot.queryParamMap);

    this.route.queryParamMap.subscribe(params => {
      const queryCn =
        params?.get('cnNumber') ||
        params?.get('gcNumber') ||
        params?.get('cn') ||
        params?.get('number');

      if (queryCn && queryCn.trim() !== this.searchedCn) {
        handleQueryParams(params);
      }
    });
  }

  // ── Response Transforms ────────────────────────────────────────────────────
  customerTransform = (res: any): any[] => {
    const rows = res?.data?.data || [];
    return rows.map((item: any) => ({
      id: item.id,
      nameCode: item.nameCode || `${item.name} (${item.code})`,
      code: item.code,
      name: item.name
    }));
  };

  bookingTransform = (res: any): any[] => {
    const rows = res?.data?.data || [];
    return rows.map((item: any) => {
      const gcs: Array<{ id: string; gcNumber: string }> = [];
      if (Array.isArray(item.gcs)) {
        for (const g of item.gcs) {
          const num = (typeof g === 'string' ? g : (g?.gcNumber || g?.number || g?.cnNumber || ''))?.trim();
          const gId = typeof g === 'object' && g ? (g.id || '') : '';
          if (num && !gcs.some(x => x.gcNumber === num)) {
            gcs.push({ id: gId, gcNumber: num });
          }
        }
      }
      if (item.gcNumber) {
        const parts = String(item.gcNumber).split(',').map((s: string) => s.trim()).filter(Boolean);
        for (const p of parts) {
          if (!gcs.some(x => x.gcNumber === p)) {
            gcs.push({ id: '', gcNumber: p });
          }
        }
      }
      const cnSuffix = gcs.length === 1 ? ` — ${gcs[0].gcNumber}` : (gcs.length > 1 ? ` — ${gcs.length} CNs (${gcs[0].gcNumber}…)` : '');
      return {
        id: item.id,
        bookingNo: `${item.bookingNo}${cnSuffix}`,
        rawBookingNo: item.bookingNo,
        gcNumber: gcs[0]?.gcNumber || item.gcNumber || '',
        gcs,
        customerId: item.customerId
      };
    });
  };

  // ── Customer Handlers ──────────────────────────────────────────────────────
  onCustomerSelect(option: any): void {
    this.selectedCustomerId = option?.id ?? null;
    this.selectedCustomerData = option ?? null;
    this.selectedBookingId = null;
    this.selectedBookingData = null;
    this.bookingCnOptions = [];
    this.selectedCnId = null;
    if (!this.cnInputDirty) {
      this.cnNumber = '';
    }

    this.bookingPayload = {
      sortBy: 'brDateTime',
      sortOrder: 'desc',
      include: {
        gcs: {
          select: {
            id: true,
            gcNumber: true
          }
        }
      },
      ...(this.selectedCustomerId ? { filters: { customerId: { equals: this.selectedCustomerId } } } : {})
    };

    this.cdr.markForCheck();
  }

  onCustomerChange(value: string | null): void {
    if (!value) {
      this.onCustomerSelect(null);
    }
  }

  // ── Booking Handlers ───────────────────────────────────────────────────────
  onBookingSelect(option: any): void {
    this.selectedBookingId = option?.id ?? null;
    this.selectedBookingData = option ?? null;
    this.bookingCnOptions = [];
    this.selectedCnId = null;

    if (!option) {
      if (!this.cnInputDirty) {
        this.cnNumber = '';
      }
      this.cdr.markForCheck();
      return;
    }

    if (!this.selectedCustomerId && option.customerId) {
      this.selectedCustomerId = option.customerId;
    }

    const gcs: Array<{ id: string; gcNumber: string }> = Array.isArray(option.gcs) && option.gcs.length
      ? option.gcs
      : (option.gcNumber ? [{ id: '', gcNumber: option.gcNumber }] : []);

    this.bookingCnOptions = gcs.map(g => ({
      label: g.gcNumber,
      value: g.gcNumber,
      id: g.id
    }));

    if (gcs.length > 0) {
      this.cnNumber = gcs[0].gcNumber;
      this.selectedCnId = gcs[0].id || null;
    } else {
      this.cnNumber = '';
      this.selectedCnId = null;
    }

    this.cdr.markForCheck();
  }

  onBookingChange(value: string | null): void {
    if (!value) {
      this.onBookingSelect(null);
    }
  }

  onBookingCnSelect(val: any): void {
    const rawVal = typeof val === 'string' ? val : (val?.value || '');
    this.cnNumber = rawVal;
    const match = this.bookingCnOptions.find(o => o.value === rawVal || o.label === rawVal);
    this.selectedCnId = match?.id || null;
    this.cdr.markForCheck();
  }

  onCnInput(): void {
    this.cnInputDirty = !!this.cnNumber.trim();
    this.selectedCnId = null;
  }

  onCnKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') this.onSearch();
  }

  clearCn(): void {
    this.cnNumber = '';
    this.cnInputDirty = false;
    this.selectedCnId = null;
    this.cdr.markForCheck();
  }

  get canSearch(): boolean {
    return !!this.cnNumber.trim() && !this.loading;
  }

  toggleSearchPanel(): void {
    this.searchPanelCollapsed = !this.searchPanelCollapsed;
    this.cdr.markForCheck();
  }

  quickTrack(cn: string): void {
    this.cnNumber = cn;
    this.cnInputDirty = true;
    this.onSearch();
  }

  resetSearch(): void {
    this.selectedCustomerId = null;
    this.selectedCustomerData = null;
    this.selectedBookingId = null;
    this.selectedBookingData = null;
    this.bookingCnOptions = [];
    this.selectedCnId = null;
    this.cnNumber = '';
    this.cnInputDirty = false;
    this.bookingPayload = {
      sortBy: 'brDateTime',
      sortOrder: 'desc',
      include: {
        gcs: {
          select: {
            id: true,
            gcNumber: true
          }
        }
      }
    };
    this.trackingData = null;
    this.telemetryData = null;
    this.routeStops = [];
    this.coExistingCns = [];
    this.searched = false;
    this.noDataFound = false;
    this.searchPanelCollapsed = false;
    this.searchedCn = '';
    this.searchedCustomerLabel = '';
    this.searchedBookingLabel = '';
    this.articleSearch = '';
    this.activeJobIndex = 0;
    this.truckStopIndex = 0;
    this.detailsExpanded = true;

    // Clear any route query params to avoid re-triggering search on reload
    if (this.route.snapshot.queryParamMap.keys.length > 0) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true
      });
    }

    this.cdr.markForCheck();
  }

  // ── CN Tracking API Search ─────────────────────────────────────────────────
  onSearch(): void {
    const cn = this.cnNumber.trim();
    if (!cn) return;

    this.loading = true;
    this.noDataFound = false;
    this.trackingData = null;
    this.telemetryData = null;
    this.routeStops = [];
    this.coExistingCns = [];
    this.cdr.markForCheck();

    this.searchedCn = cn;
    this.searchedCustomerLabel = this.selectedCustomerData?.nameCode || this.selectedCustomerData?.name || '';
    this.searchedBookingLabel = this.selectedBookingData?.bookingNo || '';

    // Directly call CN Tracking API (cnTracking/search-cnTracking)
    this.visibilityService.getCnTrackingInfo({ cnNumber: cn }).pipe(
      catchError(() => of(null)),
      finalize(() => {
        this.loading = false;
        this.searched = true;
        this.searchPanelCollapsed = !this.noDataFound;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (trackingRes: any) => {
        const trackingRaw = trackingRes?.data?.cn
          ? trackingRes.data
          : (trackingRes?.data?.data ?? trackingRes?.data ?? null);

        if (trackingRaw && (trackingRaw.cn || trackingRaw.route || trackingRaw.journey)) {
          this.processTrackingData(trackingRaw, cn);
          this.noDataFound = false;
        } else {
          this.noDataFound = true;
          this.trackingData = null;
          this.telemetryData = null;
          this.routeStops = [];
          this.coExistingCns = [];
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.noDataFound = true;
        this.trackingData = null;
        this.telemetryData = null;
        this.routeStops = [];
        this.coExistingCns = [];
        this.cdr.markForCheck();
      }
    });
  }

  // ── Process Tracking Data from CN Tracking API ────────────────────────────
  processTrackingData(trackingRaw: any, searchCn: string): void {
    this.trackingData = this.mapToTrackingModel(trackingRaw, searchCn);
    this.telemetryData = this.mapRawToTelemetry(trackingRaw, searchCn);

    // Build the visual route stops from journey milestones
    this.routeStops = this.buildRouteStops(trackingRaw);

    // Determine current truck position
    const currentIdx = this.routeStops.findIndex(s => s.status === 'current');
    if (currentIdx !== -1) {
      this.truckStopIndex = currentIdx;
    } else {
      const upcomingIdx = this.routeStops.findIndex(s => s.status === 'upcoming');
      if (upcomingIdx > 0) {
        this.truckStopIndex = upcomingIdx - 1;
      } else if (this.routeStops.length > 0) {
        this.truckStopIndex = this.routeStops.length - 1;
      } else {
        this.truckStopIndex = 0;
      }
    }
    this.activeJobIndex = this.truckStopIndex;

    // Build list of co-existing customer CNs on this vehicle/booking
    this.coExistingCns = this.buildCoExistingCns(trackingRaw, searchCn);

    // Update customer filter display if not already set
    const custName = (trackingRaw?.cn?.customer || '').trim();
    const custCode = (trackingRaw?.cn?.customerCode || '').trim();
    if (custName && !this.selectedCustomerData) {
      this.selectedCustomerData = {
        id: '',
        nameCode: custCode ? `${custName} (${custCode})` : custName,
        name: custName,
        code: custCode
      };
      if (!this.searchedCustomerLabel) {
        this.searchedCustomerLabel = this.selectedCustomerData.nameCode;
      }
    }

    this.cnNumber = searchCn;
    this.cnInputDirty = true;
    this.searchedCn = searchCn;

    this.cdr.markForCheck();
  }

  // Legacy alias for compatibility
  processCombinedData(trackingRaw: any, gcRaw: any, searchCn: string): void {
    this.processTrackingData(trackingRaw, searchCn);
  }

  // ── Stepper Route Stops Builder ────────────────────────────────────────────
  private buildRouteStops(trackingRaw: any): TrackingRouteStop[] {
    const stops: TrackingRouteStop[] = [];

    // If trackingRaw has a journey array, use real journey steps
    if (Array.isArray(trackingRaw?.journey) && trackingRaw.journey.length > 0) {
      trackingRaw.journey.forEach((step: any, idx: number) => {
        stops.push({
          id: step.id ?? `step-${idx + 1}`,
          sequence: idx + 1,
          title: step.title || `Milestone ${idx + 1}`,
          location: step.location || '',
          dateTime: this.fmt(step.dateTime || step.timestamp),
          status: step.status || 'upcoming',
          actionType: step.actionType || (step.status === 'completed' ? 'CHECKPOINT' : (step.status === 'current' ? 'IN TRANSIT' : 'PLANNED')),
          description: step.description || '',
          isTruckHere: step.status === 'current'
        });
      });
      return stops;
    }

    // Default route progression from actual Tracking data
    const originLocation = trackingRaw?.route?.bookingBranch?.name || 'Origin';
    stops.push({
      id: 'stop-origin',
      sequence: 1,
      title: 'Booking & Dispatch',
      location: originLocation,
      dateTime: this.fmt(trackingRaw?.cn?.bookingDate),
      status: 'completed',
      actionType: 'BOOKING',
      description: 'Consignment booked and confirmed at origin branch.'
    });

    const transitLoc = trackingRaw?.currentMovement?.currentLocation || trackingRaw?.route?.currentLocation?.name || originLocation;
    const isCompleted = trackingRaw?.cn?.status?.toLowerCase() === 'delivered';
    stops.push({
      id: 'stop-transit',
      sequence: 2,
      title: trackingRaw?.currentMovement?.status || 'In Transit',
      location: transitLoc,
      dateTime: this.fmt(trackingRaw?.currentMovement?.lastUpdated),
      status: isCompleted ? 'completed' : 'current',
      actionType: 'TRANSIT',
      description: `Movement status: ${trackingRaw?.currentMovement?.status || 'Active'}`,
      isTruckHere: !isCompleted
    });

    const destBranch = trackingRaw?.route?.destinationBranch?.name || 'Delivery Branch';
    stops.push({
      id: 'stop-dest',
      sequence: 3,
      title: 'Final Delivery',
      location: destBranch,
      dateTime: this.fmt(trackingRaw?.currentMovement?.eta || trackingRaw?.delivery?.edd),
      status: isCompleted ? 'completed' : 'upcoming',
      actionType: 'DELIVERY',
      description: 'Scheduled final arrival and delivery.',
      isTruckHere: isCompleted
    });

    return stops;
  }

  // ── Co-Existing CNs Builder ────────────────────────────────────────────────
  private buildCoExistingCns(trackingRaw: any, searchCn: string): CoExistingCn[] {
    const list: CoExistingCn[] = [];
    const currentUpper = searchCn.toUpperCase();

    // Primary searched CN locations
    const primOrigin = trackingRaw?.route?.bookingBranch?.name || 'Origin';
    const primDest = trackingRaw?.route?.destinationBranch?.name || 'Destination';

    // Primary searched CN
    const primCn = trackingRaw?.cn?.cnNumber || searchCn;
    const primPkgs = Number(trackingRaw?.shipment?.totalPackages ?? 1);
    const primWt = `${trackingRaw?.shipment?.totalWeight ?? 0} ${trackingRaw?.shipment?.weightUom || 'KG'}`;
    const primStatus = trackingRaw?.currentMovement?.status || trackingRaw?.cn?.status || 'Confirmed';

    list.push({
      cnNumber: primCn,
      status: primStatus,
      packages: primPkgs,
      weight: primWt,
      isCurrent: primCn.toUpperCase() === currentUpper,
      pickupLocation: primOrigin,
      destinationLocation: primDest
    });

    // Check if coExistingCns or coLoadedCns are provided in the tracking response
    const coLoaded = trackingRaw?.coExistingCns || trackingRaw?.coLoadedCns || [];
    if (Array.isArray(coLoaded)) {
      coLoaded.forEach((c: any) => {
        const cNum = c.cnNumber || c.gcNumber || '';
        if (cNum && !list.some(item => item.cnNumber.toUpperCase() === cNum.toUpperCase())) {
          list.push({
            cnNumber: cNum,
            status: c.status || 'In Transit',
            packages: Number(c.packages || c.totalPackages || 1),
            weight: c.weight || 'N/A',
            isCurrent: cNum.toUpperCase() === currentUpper,
            pickupLocation: c.pickupLocation || primOrigin,
            destinationLocation: c.destinationLocation || primDest
          });
        }
      });
    }

    // Identify co-existing CNs from booking options if selected
    if (Array.isArray(this.bookingCnOptions)) {
      this.bookingCnOptions.forEach(opt => {
        if (opt.value && !list.some(item => item.cnNumber.toUpperCase() === opt.value.toUpperCase())) {
          list.push({
            cnNumber: opt.value,
            status: 'In Transit',
            packages: 1,
            weight: 'N/A',
            isCurrent: opt.value.toUpperCase() === currentUpper,
            pickupLocation: primOrigin,
            destinationLocation: primDest
          });
        }
      });
    }

    list.forEach(item => {
      item.isCurrent = item.cnNumber.toUpperCase() === currentUpper;
    });

    return list;
  }

  // ── Stepper UI Helpers ─────────────────────────────────────────────────────
  getStopPositionPercent(index: number): number {
    if (this.routeStops.length <= 1) return 0;
    return (index / (this.routeStops.length - 1)) * 100;
  }

  get truckProgressPercent(): number {
    if (!this.routeStops.length) return 20;
    if (this.routeStops.length === 1) return 50;
    const targetIndex = this.truckStopIndex >= 0 ? this.truckStopIndex : 0;
    const pct = (targetIndex / (this.routeStops.length - 1)) * 100;
    return Math.min(94, Math.max(6, pct));
  }

  selectStop(index: number): void {
    this.activeJobIndex = index;
    this.cdr.markForCheck();
  }

  switchCn(cnNumber: string): void {
    if (!cnNumber || cnNumber.toUpperCase() === this.searchedCn.toUpperCase()) return;
    this.cnNumber = cnNumber;
    this.onSearch();
  }

  // ── Vehicle Details & Capacity Modal ──────────────────────────────────────
  vehicleDetailsDialogVisible = false;

  openVehicleDetails(): void {
    this.vehicleDetailsDialogVisible = true;
    this.cdr.markForCheck();
  }

  closeVehicleDetails(): void {
    this.vehicleDetailsDialogVisible = false;
    this.cdr.markForCheck();
  }

  // ── Trip Sheet & Co-Existing Consignments Modal ───────────────────────────
  tripManifestDialogVisible = false;

  openTripManifest(): void {
    this.tripManifestDialogVisible = true;
    this.cdr.markForCheck();
  }

  closeTripManifest(): void {
    this.tripManifestDialogVisible = false;
    this.cdr.markForCheck();
  }

  switchCnFromTripManifest(cnNumber: string): void {
    this.tripManifestDialogVisible = false;
    this.switchCn(cnNumber);
  }

  toggleDetails(): void {
    this.detailsExpanded = !this.detailsExpanded;
    this.cdr.markForCheck();
  }

  setDetailsTab(tab: DetailsTab): void {
    this.activeDetailsTab = tab;
    this.cdr.markForCheck();
  }

  copyCn(cnNumber: string): void {
    if (!cnNumber) return;
    navigator.clipboard?.writeText(cnNumber).then(() => {
      this.copiedCn = true;
      this.cdr.markForCheck();
      setTimeout(() => {
        this.copiedCn = false;
        this.cdr.markForCheck();
      }, 2000);
    }).catch(() => { });
  }

  getStatusBadgeClass(status?: string | null): string {
    if (!status) return 'status-default';
    const s = status.toLowerCase();
    if (s.includes('delivered')) return 'status-delivered';
    if (s.includes('exception') || s.includes('skipped')) return 'status-exception';
    if (s.includes('transit') || s.includes('progress') || s.includes('linehaul') || s.includes('planned')) return 'status-transit';
    if (s.includes('confirmed') || s.includes('staged') || s.includes('created')) return 'status-confirmed';
    return 'status-default';
  }

  isDelivered(status?: string | null): boolean {
    return !!status && status.toLowerCase().includes('delivered');
  }

  // ── Template Getters ───────────────────────────────────────────────────────
  get currentStop(): TrackingRouteStop | null {
    return this.routeStops[this.activeJobIndex] || this.routeStops[0] || null;
  }

  get customerName(): string {
    return (this.trackingData?.cn?.customer || '').trim() || this.telemetryData?.booking?.customer?.name || '';
  }

  get customerCode(): string {
    return (this.trackingData?.cn?.customerCode || '').trim() || this.telemetryData?.booking?.customer?.code || '';
  }

  get bookingNo(): string {
    return (this.trackingData as any)?.booking?.bookingNo
      || (this.trackingData as any)?.bookingNo
      || (this.trackingData?.cn as any)?.bookingNo
      || (this.trackingData?.cn as any)?.bookingNumber
      || this.selectedBookingData?.rawBookingNo
      || '-';
  }

  get commercialType(): string {
    return this.trackingData?.cn?.cnType || 'Commercial';
  }

  get totalPackages(): number {
    return Number(this.trackingData?.shipment?.totalPackages ?? 1);
  }

  get totalWeight(): number {
    const wt = this.trackingData?.shipment?.totalWeight ?? 0;
    return typeof wt === 'number' ? wt : parseFloat(String(wt)) || 0;
  }

  get weightUom(): string {
    return this.trackingData?.shipment?.weightUom || 'KG';
  }

  get totalVolume(): number {
    return Number(this.trackingData?.shipment?.totalVolume ?? 0);
  }

  get articleCount(): number {
    return Number(this.trackingData?.shipment?.articleCount ?? this.trackingData?.articles?.length ?? 1);
  }

  get totalDistance(): string {
    const d = this.trackingData?.route?.totalDistance || '';
    if (!d) return 'N/A';
    return String(d).includes('KM') ? String(d) : `${d} KM`;
  }

  get journeyProgress(): number {
    return typeof this.trackingData?.route?.journeyProgress === 'number'
      ? this.trackingData.route.journeyProgress
      : (parseFloat(String(this.trackingData?.route?.journeyProgress)) || 100);
  }

  get progressLabel(): string {
    return this.trackingData?.route?.progressLabel || '100% of route completed';
  }

  get overallStatus(): string {
    return this.trackingData?.currentMovement?.status || this.trackingData?.cn?.status || 'Confirmed';
  }

  get movementStatus(): string {
    return this.trackingData?.currentMovement?.status || this.trackingData?.cn?.status || 'In Transit';
  }

  get vehicleNumber(): string {
    return this.trackingData?.currentMovement?.vehicle?.number || 'N/A';
  }

  get vehicleType(): string {
    return this.trackingData?.currentMovement?.vehicle?.type || 'N/A';
  }

  get driverName(): string {
    return this.trackingData?.currentMovement?.deliveryExecutive?.name || 'N/A';
  }

  get driverPhone(): string {
    return this.trackingData?.currentMovement?.deliveryExecutive?.contact || '';
  }

  get tripNumber(): string {
    return this.trackingData?.currentMovement?.tripNumber || 'N/A';
  }

  get nextDestination(): string {
    return this.trackingData?.currentMovement?.nextDestination || this.trackingData?.route?.destinationBranch?.name || 'N/A';
  }

  get deliveryEta(): string {
    return this.trackingData?.currentMovement?.eta || this.trackingData?.delivery?.edd || this.trackingData?.delivery?.rdd || 'N/A';
  }

  get originName(): string {
    return this.trackingData?.route?.bookingBranch?.name || 'N/A';
  }

  get bookingBranchName(): string {
    return this.trackingData?.route?.bookingBranch?.name || 'N/A';
  }

  get bookingBranchType(): string {
    return this.trackingData?.route?.bookingBranch?.type || 'Booking Branch';
  }

  get currentLocationName(): string {
    return this.trackingData?.route?.currentLocation?.name
      || this.trackingData?.currentMovement?.currentLocation
      || this.trackingData?.route?.bookingBranch?.name
      || 'N/A';
  }

  get currentLocationType(): string {
    return this.trackingData?.route?.currentLocation?.type || 'Transit Hub';
  }

  get destinationName(): string {
    return this.trackingData?.route?.destinationBranch?.name || 'N/A';
  }

  get destinationBranchName(): string {
    return this.trackingData?.route?.destinationBranch?.name || 'N/A';
  }

  get destinationBranchType(): string {
    return this.trackingData?.route?.destinationBranch?.type || 'Delivery Branch';
  }

  get declaredArticlesList(): TelemetryDeclaredArticle[] {
    const list = this.telemetryData?.declaredArticles || [];
    if (!list.length) return [];
    const q = this.articleSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(a =>
      (a.name || '').toLowerCase().includes(q) ||
      (a.articleCode || '').toLowerCase().includes(q) ||
      (a.category || '').toLowerCase().includes(q)
    );
  }

  get documentsList(): any[] {
    return this.trackingData?.documents || [];
  }

  get supportInfo(): any {
    const s = this.trackingData?.support;
    return s && (s.contactName || s.phone || s.email) ? s : null;
  }

  get edd(): string {
    return this.trackingData?.delivery?.edd || '';
  }

  get rdd(): string {
    return this.trackingData?.delivery?.rdd || '';
  }

  get podStatus(): string {
    return this.trackingData?.delivery?.podStatus || 'Pending';
  }

  // ── Mapping Helpers ────────────────────────────────────────────────────────
  private mapToTrackingModel(raw: any, fallbackCn: string): CnTrackingModel {
    const cnObj = raw?.cn || {};
    const routeObj = raw?.route || {};
    const shipmentObj = raw?.shipment || {};
    const deliveryObj = raw?.delivery || {};
    const movementObj = raw?.currentMovement || {};

    const cnNumber = cnObj.cnNumber || raw?.cnNumber || raw?.gcNumber || fallbackCn || '';
    const customer = (cnObj.customer || raw?.customer?.name || raw?.customerName || '').trim();
    const customerCode = (cnObj.customerCode || raw?.customer?.code || raw?.customerCode || '').trim();
    const cnType = cnObj.cnType || raw?.gcType?.codeValue || 'Commercial';
    const bookingDate = this.fmt(cnObj.bookingDate || raw?.gcDate || raw?.booking?.brDateTime);
    const service = cnObj.service || raw?.transportServiceType?.nameCode || raw?.transportServiceType?.description || '';

    const status = cnObj.status || movementObj?.status || raw?.gcStatus?.codeValue || 'Confirmed';

    const bookingBranchName = routeObj?.bookingBranch?.name || raw?.bookingBranch?.nameCode || raw?.bookingBranch?.city?.name || 'N/A';
    const destinationBranchName = routeObj?.destinationBranch?.name || raw?.deliveryBranch?.nameCode || raw?.deliveryBranch?.name || 'N/A';
    const currentLocationName = routeObj?.currentLocation?.name || movementObj?.currentLocation || raw?.servingBranch?.nameCode || bookingBranchName;
    const totalDistance = routeObj?.totalDistance || (raw?.totalDistance ? `${raw.totalDistance} KM` : 'N/A');

    const totalPackages = shipmentObj?.totalPackages ?? raw?.totalPackages ?? 1;
    const totalWeight = shipmentObj?.totalWeight ?? raw?.totalWeight ?? 0;
    const weightUom = shipmentObj?.weightUom || raw?.loadWeightUom || 'KG';
    const totalVolume = shipmentObj?.totalVolume ?? raw?.totalVolume ?? 0;
    const articleCount = shipmentObj?.articleCount ?? (Array.isArray(raw?.articles) ? raw.articles.length : 0);

    const rdd = this.fmt(deliveryObj?.rdd || raw?.rdd);
    const edd = this.fmt(deliveryObj?.edd || raw?.edd);

    const tripNumber = movementObj?.tripNumber || raw?.tripNumber || 'N/A';
    const vehicleNumber = movementObj?.vehicle?.number || raw?.vehicle?.number || raw?.vehicleNumber || 'N/A';
    const vehicleType = movementObj?.vehicle?.type || raw?.vehicleType?.vehicleType || 'N/A';
    const executiveName = movementObj?.deliveryExecutive?.name || raw?.driver?.name || 'N/A';
    const executiveContact = movementObj?.deliveryExecutive?.contact || raw?.driver?.mobile || '';

    return {
      cn: { cnNumber, cnType, status, customer, customerCode, bookingDate, service },
      route: {
        bookingBranch: {
          name: bookingBranchName,
          type: routeObj?.bookingBranch?.type || 'Booking Branch'
        },
        currentLocation: {
          name: currentLocationName,
          type: routeObj?.currentLocation?.type || 'Transit Hub'
        },
        destinationBranch: {
          name: destinationBranchName,
          type: routeObj?.destinationBranch?.type || 'Delivery Branch'
        },
        totalDistance,
        journeyProgress: typeof routeObj?.journeyProgress === 'number' ? routeObj.journeyProgress : (parseFloat(String(routeObj?.journeyProgress)) || 100),
        progressLabel: routeObj?.progressLabel || 'Route progress'
      },
      shipment: { totalPackages, totalWeight, weightUom, totalVolume, articleCount },
      delivery: { rdd, edd, podStatus: deliveryObj?.podStatus || null },
      currentMovement: {
        tripNumber,
        status: movementObj?.status || status,
        vehicle: { number: vehicleNumber, type: vehicleType },
        deliveryExecutive: { name: executiveName, contact: executiveContact },
        currentLocation: movementObj?.currentLocation || currentLocationName,
        nextDestination: movementObj?.nextDestination || destinationBranchName,
        eta: movementObj?.eta || edd,
        lastUpdated: this.fmt(movementObj?.lastUpdated || raw?.lastUpdated)
      },
      journey: Array.isArray(raw?.journey) ? raw.journey.map((j: any) => ({
        id: j.id,
        title: j.title || '',
        location: j.location || '',
        dateTime: this.fmt(j.dateTime || j.timestamp),
        status: j.status || 'upcoming',
        description: j.description || ''
      })) : [],
      articles: Array.isArray(raw?.articles) ? raw.articles.map((a: any, i: number) => ({
        articleNumber: a.articleNumber || a.articleName || a.articleCode || `ART-${i + 1}`,
        description: a.description || a.articleName || '',
        articleCategory: a.articleCategory?.codeValue || a.articleCategory || '',
        quantity: a.quantity || 1,
        unitPrice: typeof a.unitPrice === 'number' ? a.unitPrice : (parseFloat(String(a.unitPrice).replace(/[^0-9.]/g, '')) || 0),
        totalPrice: typeof a.totalPrice === 'number' ? a.totalPrice : (parseFloat(String(a.totalPrice).replace(/[^0-9.]/g, '')) || 0)
      })) : [],
      documents: Array.isArray(raw?.documents) ? raw.documents.map((d: any, i: number) => ({
        id: d.id ?? i + 1,
        name: d.name || 'Document',
        type: d.type || 'General',
        documentNumber: d.documentNumber || '-',
        status: d.status || 'Available',
        date: this.fmt(d.date)
      })) : [],
      support: {
        contactName: raw?.support?.contactName || '',
        phone: raw?.support?.phone || '',
        email: raw?.support?.email || '',
        options: raw?.support?.options || []
      },
      lastUpdated: this.fmt(raw?.lastUpdated)
    };
  }

  private mapRawToTelemetry(raw: any, fallbackCn: string): TelemetryData {
    const tracking = this.mapToTrackingModel(raw, fallbackCn);
    return {
      booking: {
        bookingId: raw?.booking?.id || raw?.bookingId || '',
        bookingNo: raw?.booking?.bookingNo || (raw?.documents || []).find((d: any) => d.type === 'Transport')?.documentNumber || tracking.cn.cnNumber || '',
        bookingDate: raw?.booking?.bookingDate || tracking.cn.bookingDate,
        source: raw?.booking?.source || 'Online',
        customer: {
          id: raw?.customer?.id || '',
          code: tracking.cn.customerCode,
          name: tracking.cn.customer,
          billingParty: {
            id: raw?.billingParty?.id || '',
            code: raw?.billingParty?.customerCode || tracking.cn.customerCode,
            name: raw?.billingParty?.name || tracking.cn.customer
          }
        },
        serviceDetails: {
          serviceType: tracking.cn.service,
          serviceCode: raw?.transportServiceType?.serviceCode || '',
          deliveryMode: 'Door to Door',
          dropByConsignor: true,
          pickupByConsignee: false
        }
      },
      cn: {
        id: raw?.id || raw?.cn?.id || tracking.cn.cnNumber,
        cnNumber: tracking.cn.cnNumber,
        cnDate: tracking.cn.bookingDate,
        cnType: tracking.cn.cnType,
        status: tracking.cn.status,
        statusDescription: raw?.statusDescription || tracking.cn.status,
        rdd: tracking.delivery.rdd,
        edd: tracking.delivery.edd,
        totalPackages: Number(tracking.shipment.totalPackages) || 1,
        totalWeightKg: typeof tracking.shipment.totalWeight === 'number' ? tracking.shipment.totalWeight : (parseFloat(String(tracking.shipment.totalWeight)) || 0),
        totalVolumeCft: Number(tracking.shipment.totalVolume) || 0,
        totalDistanceKm: tracking.route.totalDistance,
        routing: {
          origin: {
            code: raw?.consignor?.code || '',
            name: raw?.consignor?.name || tracking.cn.customer,
            hubName: tracking.route.bookingBranch.name,
            address: raw?.consignor?.address || `${tracking.route.bookingBranch.name} (${tracking.route.bookingBranch.type})`,
            contactPerson: raw?.consignor?.contactPerson || '',
            contactPhone: raw?.consignor?.contactPhone || '',
            contactEmail: raw?.consignor?.contactEmail || ''
          },
          destination: {
            code: raw?.consignee?.code || '',
            name: raw?.consignee?.name || tracking.cn.customer,
            hubName: tracking.route.destinationBranch.name,
            address: raw?.consignee?.address || `${tracking.route.destinationBranch.name} (${tracking.route.destinationBranch.type})`,
            contactPerson: raw?.consignee?.contactPerson || '',
            contactPhone: raw?.consignee?.contactPhone || '',
            contactEmail: raw?.consignee?.contactEmail || ''
          }
        }
      },
      currentPosition: {
        activeJobSequence: 1,
        activeJobId: 'job-1',
        activeJobName: tracking.currentMovement.status,
        currentLocation: tracking.route.currentLocation.name,
        subLocation: tracking.currentMovement.currentLocation,
        progressPercentage: tracking.route.journeyProgress
      },
      jobPlanAndTrips: [
        {
          sequence: 1,
          jobId: 'job-transit',
          jobName: 'Transit Movement',
          jobType: 'LINEHAUL',
          legBehavior: 'Linehaul',
          status: tracking.currentMovement.status,
          fromLocation: tracking.route.bookingBranch.name,
          toLocation: tracking.route.destinationBranch.name,
          distanceKm: parseFloat(String(tracking.route.totalDistance)) || 0,
          startScheduled: tracking.cn.bookingDate,
          endScheduled: tracking.delivery.edd,
          actualStart: tracking.cn.bookingDate,
          actualEnd: null,
          trip: {
            tripNumber: tracking.currentMovement.tripNumber,
            status: tracking.currentMovement.status,
            driver: {
              name: tracking.currentMovement.deliveryExecutive.name,
              contact: tracking.currentMovement.deliveryExecutive.contact,
              licenseNumber: raw?.driver?.licenseNumber || 'N/A'
            },
            vehicle: {
              number: tracking.currentMovement.vehicle.number,
              type: tracking.currentMovement.vehicle.type,
              capacityWeightKg: raw?.vehicle?.capacityWeight || raw?.vehicleType?.capacityWeight || 1000,
              utilizedWeightKg: typeof tracking.shipment.totalWeight === 'number' ? tracking.shipment.totalWeight : (parseFloat(String(tracking.shipment.totalWeight)) || 0),
              capacityVolumeCft: raw?.vehicle?.capacityVolume || raw?.vehicleType?.capacityVolume || 10000,
              utilizedVolumeCft: typeof tracking.shipment.totalVolume === 'number' ? tracking.shipment.totalVolume : (parseFloat(String(tracking.shipment.totalVolume)) || 0)
            },
            targetCnGhuCargoManifest: []
          }
        }
      ],
      declaredArticles: (tracking.articles || []).map((a: any) => ({
        articleCode: a.articleNumber || a.articleCode || '',
        name: a.description || a.articleName || '',
        category: a.articleCategory || '',
        assignedRoom: a.assignedRoom || '',
        packingRequired: true,
        quantity: a.quantity || 1,
        unitPrice: typeof a.unitPrice === 'number' ? a.unitPrice : (parseFloat(String(a.unitPrice).replace(/[^0-9.]/g, '')) || 0),
        totalPrice: typeof a.totalPrice === 'number' ? a.totalPrice : (parseFloat(String(a.totalPrice).replace(/[^0-9.]/g, '')) || 0)
      }))
    };
  }

  fmt(val: any): string {
    if (!val) return '-';
    const str = String(val).trim();
    if (!str || str === '-' || str.toLowerCase() === 'null' || str.toLowerCase() === 'undefined') return '-';
    if (/^\d{1,2}\s+[A-Za-z]{3}\s+\d{4}/.test(str)) return str;
    try {
      const d = new Date(val);
      if (isNaN(d.getTime())) return str;
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      let h = d.getHours();
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}, ${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${ampm}`;
    } catch { return str; }
  }
}
