import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { of, Subject } from 'rxjs';
import { catchError, takeUntil } from 'rxjs/operators';
import { TranslationService } from '@/core/i18n/translation.service';
import { VisibilityService } from '@/pages/visibility/cn-tracking.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { BOOKING_ENDPOINTS, CUSTOMER_ENDPOINTS } from '@/apiEndPoint';
import {
  OrderTrackingData,
  OrderTrackingCnCard,
  OrderTrackingMilestoneEvent,
  OrderTrackingRouteTrip,
  OrderTrackingTripSegment
} from './booking-tracking.model';

@Component({
  selector: 'app-booking-tracking',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    ButtonModule,
    TooltipModule,
    LazyDropdownComponent
  ],
  providers: [VisibilityService],
  templateUrl: './booking-tracking.component.html',
  styleUrl: './booking-tracking.component.scss'
})
export class BookingTrackingComponent implements OnInit, OnDestroy {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly visibilityService = inject(VisibilityService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  // ── Endpoints ─────────────────────────────────────────────────────────────
  readonly customerEndpoint = CUSTOMER_ENDPOINTS.GET_ALL;
  readonly bookingEndpoint = BOOKING_ENDPOINTS.GET_ALL;

  // ── Customer Dropdown ──────────────────────────────────────────────────────
  customerPayload: any = { sortBy: 'nameCode', sortOrder: 'asc' };
  selectedCustomerId: string | null = null;
  selectedCustomerData: any = null;

  // ── Booking Dropdown ───────────────────────────────────────────────────────
  bookingPayload: any = {
    sortBy: 'brDateTime',
    sortOrder: 'desc',
    select: {
      id: true,
      bookingNo: true,
      customerId: true
    }
  };
  selectedBookingId: string | null = null;
  selectedBookingData: any = null;

  // ── Booking Input ──────────────────────────────────────────────────────────
  bookingNumber = '';
  bookingInputDirty = false;

  // ── Search & State ─────────────────────────────────────────────────────────
  loading = false;
  searched = false;
  noDataFound = false;
  searchPanelCollapsed = false;

  // ── Collapsed Bar Snapshot ─────────────────────────────────────────────────
  searchedBooking = '';
  searchedCustomerLabel = '';

  // ── Results ────────────────────────────────────────────────────────────────
  trackingData: OrderTrackingData | null = null;
  cnFilterText = '';

  // ── Copy Tooltip State ─────────────────────────────────────────────────────
  copiedItem: string | null = null;
  private copyTimeout: ReturnType<typeof setTimeout> | null = null;

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const qNo = params.get('bookingNo') || params.get('bookingNumber') || params.get('number');
      const qId = params.get('id') || params.get('bookingId');
      const isUuid = !!(qId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(qId.trim()));

      if (qNo || qId) {
        if (qNo) {
          this.bookingNumber = qNo.trim();
          this.searchedBooking = this.bookingNumber;
          this.bookingInputDirty = true;
          this.onSearch();
        } else if (isUuid && qId) {
          this.selectedBookingId = qId.trim();
          this.resolveUuidAndSearch(this.selectedBookingId);
        } else if (qId) {
          this.bookingNumber = qId.trim();
          this.searchedBooking = this.bookingNumber;
          this.bookingInputDirty = true;
          this.onSearch();
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.copyTimeout) {
      clearTimeout(this.copyTimeout);
      this.copyTimeout = null;
    }
  }

  // ── Date Formatter ─────────────────────────────────────────────────────────
  fmt(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr.replace(' ', 'T'));
      if (isNaN(d.getTime())) return dateStr;
      const day = d.getDate();
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = monthNames[d.getMonth()];
      const year = d.getFullYear();
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      const secs = String(d.getSeconds()).padStart(2, '0');
      return `${day} ${month} ${year}, ${hours}:${mins}:${secs}`;
    } catch {
      return dateStr;
    }
  }

  fmtShort(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr.replace(' ', 'T'));
      if (isNaN(d.getTime())) return dateStr;
      const day = d.getDate();
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = monthNames[d.getMonth()];
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${day} ${month}, ${hours}:${mins}`;
    } catch {
      return dateStr;
    }
  }

  // ── Dropdown Transforms ────────────────────────────────────────────────────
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
    return rows.map((item: any) => ({
      id: item.id,
      bookingNo: item.bookingNo,
      rawBookingNo: item.bookingNo,
      customerId: item.customerId
    }));
  };

  // ── Customer Handlers ──────────────────────────────────────────────────────
  onCustomerSelect(option: any): void {
    this.selectedCustomerId = option?.id ?? null;
    this.selectedCustomerData = option ?? null;
    this.selectedBookingId = null;
    this.selectedBookingData = null;

    if (!this.bookingInputDirty) {
      this.bookingNumber = '';
    }

    this.bookingPayload = {
      sortBy: 'brDateTime',
      sortOrder: 'desc',
      select: {
        id: true,
        bookingNo: true,
        customerId: true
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

    if (!option) {
      if (!this.bookingInputDirty) {
        this.bookingNumber = '';
      }
      this.cdr.markForCheck();
      return;
    }

    if (!this.selectedCustomerId && option.customerId) {
      this.selectedCustomerId = option.customerId;
    }

    this.bookingNumber = option.rawBookingNo || option.bookingNo || '';
    this.bookingInputDirty = true;
    this.cdr.markForCheck();
  }

  onBookingChange(value: string | null): void {
    if (!value) {
      this.onBookingSelect(null);
    }
  }

  onBookingInput(): void {
    this.bookingInputDirty = !!this.bookingNumber.trim();
    this.selectedBookingId = null;
  }

  onBookingKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      this.onSearch();
    }
  }

  clearBooking(): void {
    this.bookingNumber = '';
    this.bookingInputDirty = false;
    this.selectedBookingId = null;
    this.cdr.markForCheck();
  }

  get canSearch(): boolean {
    return (!!this.bookingNumber.trim() || !!this.selectedBookingId) && !this.loading;
  }

  toggleSearchPanel(): void {
    this.searchPanelCollapsed = !this.searchPanelCollapsed;
    this.cdr.markForCheck();
  }

  resetSearch(): void {
    this.selectedCustomerId = null;
    this.selectedCustomerData = null;
    this.selectedBookingId = null;
    this.selectedBookingData = null;
    this.bookingNumber = '';
    this.bookingInputDirty = false;
    this.bookingPayload = {
      sortBy: 'brDateTime',
      sortOrder: 'desc',
      select: {
        id: true,
        bookingNo: true,
        customerId: true
      }
    };
    this.trackingData = null;
    this.searched = false;
    this.noDataFound = false;
    this.searchPanelCollapsed = false;
    this.searchedBooking = '';
    this.searchedCustomerLabel = '';
    this.cnFilterText = '';

    if (this.route.snapshot.queryParamMap.keys.length > 0) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true
      });
    }

    this.cdr.markForCheck();
  }

  // ── Search Action ──────────────────────────────────────────────────────────
  onSearch(): void {
    const query = this.bookingNumber.trim() || this.selectedBookingData?.rawBookingNo || this.selectedBookingData?.bookingNo || '';
    if (!query && !this.selectedBookingId) return;

    // Check if query is a UUID
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query || this.selectedBookingId || '');
    if (isUuid) {
      this.resolveUuidAndSearch(query || this.selectedBookingId!);
      return;
    }

    this.fetchOrderTracking(query);
  }

  private resolveUuidAndSearch(uuid: string): void {
    this.loading = true;
    this.noDataFound = false;
    this.trackingData = null;
    this.cdr.markForCheck();

    this.visibilityService.searchBooking({
      filters: { id: { equals: uuid } },
      select: { id: true, bookingNo: true, customerId: true }
    }).pipe(
      catchError(() => of(null)),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: any) => {
        const rows = res?.data?.data || res?.data || [];
        const match = rows[0];
        if (match?.bookingNo) {
          this.bookingNumber = match.bookingNo;
          this.fetchOrderTracking(match.bookingNo);
        } else {
          this.handleNoData();
          this.searched = true;
          this.loading = false;
          this.cdr.markForCheck();
        }
      },
      error: () => {
        this.handleNoData();
        this.searched = true;
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private fetchOrderTracking(bookingNumber: string): void {
    const trimmed = bookingNumber.trim();
    if (!trimmed) return;

    this.loading = true;
    this.noDataFound = false;
    this.trackingData = null;
    this.searchedBooking = trimmed;
    this.cdr.markForCheck();

    this.visibilityService.getOrderTrackingInfo({ bookingNumber: trimmed }).pipe(
      catchError(() => of(null)),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: any) => {
        const rawData = res?.data;
        if (res?.status === 'success' && rawData?.bookingBasicInfo) {
          this.processOrderTrackingData(rawData);
          this.noDataFound = false;
        } else {
          this.handleNoData();
        }
        this.searched = true;
        this.loading = false;
        this.searchPanelCollapsed = !this.noDataFound;
        this.cdr.markForCheck();
      },
      error: () => {
        this.handleNoData();
        this.searched = true;
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private handleNoData(): void {
    this.noDataFound = true;
    this.trackingData = null;
    this.searched = true;
    this.loading = false;
    this.searchPanelCollapsed = false;
    this.cdr.markForCheck();
  }

  // ── Process Order Tracking Data ────────────────────────────────────────────
  private processOrderTrackingData(data: OrderTrackingData): void {
    const basicInfo = data.bookingBasicInfo;
    this.bookingNumber = basicInfo.bookingNumber;
    this.searchedBooking = basicInfo.bookingNumber;
    this.searchedCustomerLabel = basicInfo.customerName;

    // 1. Process Booking Milestone Events
    const rawMilestones = Array.isArray(data.bookingMilestoneEvents) ? data.bookingMilestoneEvents : [];
    const latestIndex = rawMilestones.length > 0 ? rawMilestones.length - 1 : 0;
    const latestStatus = rawMilestones.length > 0 ? rawMilestones[latestIndex].status : 'Confirmed';

    const processedMilestones: OrderTrackingMilestoneEvent[] = rawMilestones.map((m, idx) => ({
      status: m.status,
      timeStamp: m.timeStamp,
      sequence: idx + 1,
      formattedTime: this.fmt(m.timeStamp),
      icon: this.getMilestoneIcon(m.status),
      statusType: idx === latestIndex ? 'current' : (idx < latestIndex ? 'completed' : 'upcoming'),
      badgeClass: this.getStatusBadgeClass(m.status)
    }));

    // 2. Process CN Cards
    const rawCnCards = Array.isArray(data.cnCards) ? data.cnCards : [];
    const processedCnCards: OrderTrackingCnCard[] = rawCnCards.map((cn) => {
      const cnMilestones = Array.isArray(cn.milestoneEvents) ? cn.milestoneEvents : [];
      const cnLatestIndex = cnMilestones.length > 0 ? cnMilestones.length - 1 : 0;
      const cnLatestStatus = cnMilestones.length > 0 ? cnMilestones[cnLatestIndex].status : 'Confirmed';

      const processedCnMilestones: OrderTrackingMilestoneEvent[] = cnMilestones.map((cm, cIdx) => ({
        status: cm.status,
        timeStamp: cm.timeStamp,
        sequence: cIdx + 1,
        formattedTime: this.fmt(cm.timeStamp),
        icon: this.getMilestoneIcon(cm.status),
        statusType: cIdx === cnLatestIndex ? 'current' : (cIdx < cnLatestIndex ? 'completed' : 'upcoming'),
        badgeClass: this.getStatusBadgeClass(cm.status)
      }));

      const rawTrips = Array.isArray(cn.routeTrips) ? cn.routeTrips : [];
      const processedTrips: OrderTrackingRouteTrip[] = rawTrips.map((trip) => {
        const rawSegments = Array.isArray(trip.segments) ? trip.segments : [];
        const processedSegments: OrderTrackingTripSegment[] = rawSegments.map((seg) => ({
          sequence: seg.sequence,
          fromHub: seg.fromHub,
          toHub: seg.toHub,
          departureTime: seg.departureTime,
          arrivalTime: seg.arrivalTime,
          status: seg.status,
          formattedDeparture: this.fmt(seg.departureTime),
          formattedArrival: this.fmt(seg.arrivalTime),
          statusBadgeClass: this.getStatusBadgeClass(seg.status)
        }));

        const isCompleted = !!trip.endTime || (processedSegments.length > 0 && processedSegments.every(s => (s.status || '').toLowerCase() === 'completed'));
        const isInProgress = !!trip.startTime || processedSegments.some(s => (s.status || '').toLowerCase() === 'in progress' || (s.status || '').toLowerCase() === 'inprogress');
        const tripStatus = isCompleted ? 'Completed' : (isInProgress ? 'In Progress' : 'Pending');

        return {
          tripNumber: trip.tripNumber,
          driverName: trip.driverName,
          vehicleNumber: trip.vehicleNumber,
          startTime: trip.startTime,
          endTime: trip.endTime,
          startHub: trip.startHub,
          endHub: trip.endHub,
          segments: processedSegments,
          formattedStartTime: this.fmt(trip.startTime),
          formattedEndTime: this.fmt(trip.endTime),
          tripStatus,
          tripStatusBadgeClass: this.getStatusBadgeClass(tripStatus)
        };
      });

      return {
        heading: cn.heading || cn.basicInfo?.cnNumber || 'CN',
        basicInfo: {
          cnNumber: cn.basicInfo?.cnNumber || cn.heading || '',
          customerName: cn.basicInfo?.customerName || basicInfo.customerName || '',
          consignorName: cn.basicInfo?.consignorName || basicInfo.consignorName || '',
          consigneeName: cn.basicInfo?.consigneeName || basicInfo.consigneeName || '',
          packageCount: cn.basicInfo?.packageCount || '1',
          totalWeight: cn.basicInfo?.totalWeight || '—'
        },
        milestoneEvents: processedCnMilestones,
        routeTrips: processedTrips,
        expanded: true,
        currentStatus: cnLatestStatus,
        statusBadgeClass: this.getStatusBadgeClass(cnLatestStatus)
      };
    });

    this.trackingData = {
      bookingBasicInfo: basicInfo,
      bookingMilestoneEvents: processedMilestones,
      cnCards: processedCnCards,
      overallStatus: latestStatus,
      overallStatusBadgeClass: this.getStatusBadgeClass(latestStatus),
      currentMilestoneIndex: latestIndex
    };

    this.cdr.markForCheck();
  }

  // ── Filtered CNs ───────────────────────────────────────────────────────────
  get filteredCns(): OrderTrackingCnCard[] {
    if (!this.trackingData?.cnCards) return [];
    const term = this.cnFilterText.trim().toLowerCase();
    if (!term) return this.trackingData.cnCards;
    return this.trackingData.cnCards.filter(c =>
      c.heading.toLowerCase().includes(term) ||
      c.basicInfo.cnNumber.toLowerCase().includes(term) ||
      (c.currentStatus || '').toLowerCase().includes(term) ||
      c.basicInfo.consignorName.toLowerCase().includes(term) ||
      c.basicInfo.consigneeName.toLowerCase().includes(term)
    );
  }

  // ── Navigation & Actions ───────────────────────────────────────────────────
  trackCn(cnNumber: string): void {
    if (!cnNumber) return;
    this.router.navigate(['/visibility/cn-tracking'], {
      queryParams: { cnNumber }
    });
  }

  trackTrip(tripNumber: string): void {
    if (!tripNumber) return;
    this.router.navigate(['/visibility/trip-tracking'], {
      queryParams: { tripNumber }
    });
  }

  toggleCnExpand(cn: OrderTrackingCnCard): void {
    cn.expanded = !cn.expanded;
    this.cdr.markForCheck();
  }

  copyText(text: string, id: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (!text) return;
    navigator.clipboard.writeText(text);
    this.copiedItem = id;
    this.cdr.markForCheck();

    if (this.copyTimeout) {
      clearTimeout(this.copyTimeout);
    }
    this.copyTimeout = setTimeout(() => {
      this.copiedItem = null;
      this.cdr.markForCheck();
    }, 1800);
  }

  isCopied(id: string): boolean {
    return this.copiedItem === id;
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  getStatusBadgeClass(status: string): string {
    const s = (status || '').toLowerCase().replace(/_/g, ' ');
    if (s.includes('deliver') || s.includes('complete') || s.includes('closed')) return 'status-delivered';
    if (s.includes('transit') || s.includes('tranship') || s.includes('progress') || s.includes('load')) return 'status-transit';
    if (s.includes('confirm') || s.includes('booked') || s.includes('submit') || s.includes('plan')) return 'status-confirmed';
    if (s.includes('due') || s.includes('schedule') || s.includes('pending') || s.includes('draft')) return 'status-due';
    if (s.includes('cancel') || s.includes('fail') || s.includes('delay')) return 'status-exception';
    return 'status-default';
  }

  getMilestoneIcon(status: string): string {
    const s = (status || '').toLowerCase();
    if (s.includes('submit')) return 'pi pi-send';
    if (s.includes('draft')) return 'pi pi-file-edit';
    if (s.includes('confirm')) return 'pi pi-check-circle';
    if (s.includes('trip plan') || s.includes('plan')) return 'pi pi-map';
    if (s.includes('job in progress') || s.includes('progress')) return 'pi pi-spin pi-spinner';
    if (s.includes('load')) return 'pi pi-box';
    if (s.includes('tranship')) return 'pi pi-arrow-right-arrow-left';
    if (s.includes('deliver')) return 'pi pi-home';
    if (s.includes('transit')) return 'pi pi-truck';
    return 'pi pi-circle-fill';
  }
}
