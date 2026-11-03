import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { ProgressBarModule } from 'primeng/progressbar';
import { Subject, of } from 'rxjs';
import { catchError, finalize, takeUntil } from 'rxjs/operators';
import { TranslationService } from '@/core/i18n/translation.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TRIP_ENDPOINTS } from '@/apiEndPoint';
import { TripTrackingService } from './trip-tracking.service';
import {
  TripBasicInfo,
  TripDetailsTab,
  TripMilestoneEventRaw,
  TripMilestoneNode,
  TripTrackingApiResponse,
  TripTrackingData,
  ParsedTranshipment
} from './trip-tracking.model';

@Component({
  selector: 'app-trip-tracking',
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
  providers: [TripTrackingService],
  templateUrl: './trip-tracking.component.html',
  styleUrl: './trip-tracking.component.scss'
})
export class TripTrackingComponent implements OnInit, OnDestroy {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly tripTrackingService = inject(TripTrackingService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  // ── Endpoints ─────────────────────────────────────────────────────────────
  readonly tripEndpoint = TRIP_ENDPOINTS.GET_ALL;

  // ── Dropdown Payload & Selection ──────────────────────────────────────────
  tripDropdownPayload: Record<string, unknown> = {
    sortBy: 'createdAt',
    sortOrder: 'desc'
  };
  selectedTripId: string | null = null;
  selectedTripData: Record<string, unknown> | null = null;

  // ── Direct Trip Input ─────────────────────────────────────────────────────
  tripNumber = '';
  tripInputDirty = false;

  // ── Search & State Flags ──────────────────────────────────────────────────
  loading = false;
  searched = false;
  noDataFound = false;
  searchPanelCollapsed = false;

  // ── Collapsed Bar Snapshot ────────────────────────────────────────────────
  searchedTrip = '';
  searchedVehicle = '';
  searchedStatus = '';

  // ── Tracking Results & Active Tab ─────────────────────────────────────────
  trackingData: TripTrackingData | null = null;
  activeTab: TripDetailsTab = 'cns';
  selectedMilestoneIndex = 0;
  copiedKey: string | null = null;
  private copyTimeout: ReturnType<typeof setTimeout> | null = null;

  // ── Search & Filter Text for Sub-lists ────────────────────────────────────
  cnFilterText = '';
  bookingFilterText = '';

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit(): void {
    const handleQueryParams = (params: any) => {
      const queryTrip =
        params?.get('tripNumber') ||
        params?.get('tripNo') ||
        params?.get('trip') ||
        params?.get('number');

      if (queryTrip) {
        this.tripNumber = queryTrip.trim();
        this.tripInputDirty = true;
        this.searchedTrip = this.tripNumber;
        this.cdr.markForCheck();
        this.onSearch();
      }
    };

    handleQueryParams(this.route.snapshot.queryParamMap);

    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const queryTrip =
        params?.get('tripNumber') ||
        params?.get('tripNo') ||
        params?.get('trip') ||
        params?.get('number');

      if (queryTrip && queryTrip.trim() !== this.searchedTrip) {
        this.tripNumber = queryTrip.trim();
        this.tripInputDirty = true;
        this.searchedTrip = this.tripNumber;
        this.cdr.markForCheck();
        this.onSearch();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.copyTimeout) {
      clearTimeout(this.copyTimeout);
    }
  }

  // ── Dropdown Transform & Handlers ─────────────────────────────────────────
  tripTransform = (response: any): Array<{ id: string; tripNumber: string; label: string }> => {
    const rows = response?.data?.data || response?.data || response?.items || [];
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r: any) => r?.tripNumber)
      .map((r: any) => {
        const routeLabel = r.routeName || (r.source && r.destination ? `${r.source} → ${r.destination}` : '');
        return {
          id: r.id || r.tripNumber,
          tripNumber: r.tripNumber,
          label: routeLabel ? `${r.tripNumber} (${routeLabel})` : r.tripNumber,
          ...r
        };
      });
  };

  onTripDropdownSelect(option: any): void {
    this.selectedTripId = option?.id ?? null;
    this.selectedTripData = option ?? null;

    if (option?.tripNumber) {
      this.tripNumber = option.tripNumber;
      this.tripInputDirty = true;
      this.onSearch();
    }
  }

  onTripDropdownChange(value: string | null): void {
    if (!value) {
      this.selectedTripId = null;
      this.selectedTripData = null;
      if (!this.tripInputDirty) {
        this.tripNumber = '';
      }
    }
  }

  // ── Input Handlers ────────────────────────────────────────────────────────
  onTripInput(): void {
    this.tripInputDirty = true;
  }

  onTripKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.onSearch();
    }
  }

  clearTrip(): void {
    this.tripNumber = '';
    this.tripInputDirty = false;
    this.selectedTripId = null;
    this.selectedTripData = null;
    this.cdr.markForCheck();
  }

  get canSearch(): boolean {
    return Boolean(this.tripNumber.trim() || this.selectedTripId);
  }

  // ── Search Action ─────────────────────────────────────────────────────────
  onSearch(): void {
    const searchVal = this.tripNumber.trim();
    if (!searchVal) return;

    this.loading = true;
    this.noDataFound = false;
    this.trackingData = null;
    this.searchedTrip = searchVal;
    this.cdr.markForCheck();

    this.tripTrackingService
      .searchTripTracking({ tripNumber: searchVal })
      .pipe(
        catchError(() => of(null)),
        finalize(() => {
          this.loading = false;
          this.searched = true;
          this.searchPanelCollapsed = !this.noDataFound;
          this.cdr.markForCheck();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res: TripTrackingApiResponse | null) => {
          const rawData = (res as any)?.data?.basicInfo
            ? (res as any).data
            : (res as any)?.data?.data ?? (res as any)?.data ?? null;

          if (rawData && (rawData.basicInfo || rawData.milestoneEvents)) {
            this.processTrackingData(rawData, searchVal);
            this.noDataFound = false;
          } else {
            this.noDataFound = true;
            this.trackingData = null;
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.noDataFound = true;
          this.trackingData = null;
          this.cdr.markForCheck();
        }
      });
  }

  // ── Process Tracking Data into Model ──────────────────────────────────────
  private processTrackingData(rawData: any, searchTrip: string): void {
    const rawBasic = rawData.basicInfo || {};
    const rawEvents: TripMilestoneEventRaw[] = Array.isArray(rawData.milestoneEvents)
      ? rawData.milestoneEvents
      : [];

    // Parse route info into origin and destination
    const routeText = rawBasic.routeInfo || '';
    let origin = '';
    let destination = '';
    if (routeText.includes('->')) {
      const parts = routeText.split('->').map((p: string) => p.trim());
      origin = parts[0] || '';
      destination = parts[1] || '';
    } else if (routeText.includes('-')) {
      const parts = routeText.split('-').map((p: string) => p.trim());
      origin = parts[0] || '';
      destination = parts[1] || '';
    }

    const basicInfo: TripBasicInfo = {
      tripNumber: rawBasic.tripNumber || searchTrip,
      vehicleNumber: rawBasic.vehicleNumber || 'N/A',
      driverName: rawBasic.driverName || 'N/A',
      totalWeight: rawBasic.totalWeight || '0 KG',
      packageCount: rawBasic.packageCount ?? 0,
      totalCns: rawBasic.totalCns ?? 0,
      depsCount: Number(rawBasic.depsCount) || 0,
      fcaNumbers: Array.isArray(rawBasic.fcaNumbers) ? rawBasic.fcaNumbers : [],
      bookingNumbers: Array.isArray(rawBasic.bookingNumbers) ? rawBasic.bookingNumbers : [],
      cnNumbers: Array.isArray(rawBasic.cnNumbers) ? rawBasic.cnNumbers : [],
      routeInfo: routeText || 'Direct Route',
      origin,
      destination
    };

    // Parse Milestone Events into Nodes
    const milestoneNodes: TripMilestoneNode[] = rawEvents.map((evt, idx) => {
      const isLast = idx === rawEvents.length - 1;
      const transhipment = this.parseTranshipmentDetails(evt.status);
      const isTranshipment = Boolean(transhipment);

      let title = evt.status;
      if (isTranshipment) {
        title = this.t('label.transhipment', 'Transhipment');
      } else if (evt.status.toLowerCase().startsWith('created')) {
        title = this.t('label.created', 'Trip Created');
      } else if (evt.status.toLowerCase().includes('start')) {
        title = this.t('label.startTrip', 'Trip Started');
      } else if (evt.status.toLowerCase().includes('transit')) {
        title = this.t('label.inTransit', 'In Transit');
      } else if (evt.status.toLowerCase().includes('end') || evt.status.toLowerCase().includes('close')) {
        title = this.t('label.completed', 'Trip Completed');
      }

      return {
        id: `ms-${idx}`,
        sequence: idx + 1,
        title,
        rawStatus: evt.status,
        statusType: isLast ? 'current' : 'completed',
        timeStamp: evt.timeStamp,
        formattedTime: this.formatDateTime(evt.timeStamp),
        badgeClass: this.getStatusBadgeClass(isTranshipment ? 'Transhipped' : evt.status),
        icon: isTranshipment ? 'pi pi-sync' : (idx === 0 ? 'pi pi-plus-circle' : 'pi pi-truck'),
        isTranshipment,
        transhipmentDetails: transhipment
      };
    });

    // If milestone events are empty, create a baseline created node
    if (milestoneNodes.length === 0) {
      milestoneNodes.push({
        id: 'ms-0',
        sequence: 1,
        title: this.t('label.created', 'Trip Created'),
        rawStatus: 'Created',
        statusType: 'current',
        timeStamp: '',
        formattedTime: '',
        badgeClass: 'status-created',
        icon: 'pi pi-plus-circle',
        isTranshipment: false,
        transhipmentDetails: null
      });
    }

    // Determine overall status
    const latestEvent = milestoneNodes[milestoneNodes.length - 1];
    let overallStatus = 'Active';
    if (latestEvent.isTranshipment) {
      overallStatus = 'Transhipped';
    } else if (latestEvent.rawStatus.toLowerCase().includes('close') || latestEvent.rawStatus.toLowerCase().includes('end')) {
      overallStatus = 'Completed';
    } else if (latestEvent.rawStatus.toLowerCase().includes('start') || latestEvent.rawStatus.toLowerCase().includes('transit')) {
      overallStatus = 'In Transit';
    } else if (latestEvent.rawStatus.toLowerCase().includes('create')) {
      overallStatus = 'Created';
    }

    // Compute progress
    const progressPercent = overallStatus === 'Completed'
      ? 100
      : (overallStatus === 'Created' ? 25 : (overallStatus === 'Transhipped' ? 60 : 75));

    this.trackingData = {
      basicInfo,
      milestoneEvents: milestoneNodes,
      overallStatus,
      overallStatusBadgeClass: this.getStatusBadgeClass(overallStatus),
      progressPercent,
      currentStepIndex: milestoneNodes.length - 1
    };

    this.selectedMilestoneIndex = milestoneNodes.length - 1;
    this.searchedVehicle = basicInfo.vehicleNumber;
    this.searchedStatus = overallStatus;
  }

  // ── Regex Parser for Detailed Transhipment Events ─────────────────────────
  private parseTranshipmentDetails(statusStr: string): ParsedTranshipment | null {
    if (!statusStr || !statusStr.toLowerCase().includes('tranship')) {
      return null;
    }

    const res: ParsedTranshipment = {};

    // Match "from Trip <trip>"
    const fromMatch = statusStr.match(/from\s+Trip\s+([A-Za-z0-9_-]+)/i);
    if (fromMatch) res.fromTrip = fromMatch[1];

    // Match "to Trip <trip>"
    const toMatch = statusStr.match(/to\s+Trip\s+([A-Za-z0-9_-]+)/i);
    if (toMatch) res.toTrip = toMatch[1];

    // Match vehicle in parentheses "(AL01AB1127)"
    const vehMatch = statusStr.match(/\(([^)]+)\)/);
    if (vehMatch) res.vehicleNumber = vehMatch[1];

    // Match "[Details: {...}]"
    const detailsMatch = statusStr.match(/\[Details:\s*(\{.*?\})\]/i);
    if (detailsMatch) {
      try {
        const parsed = JSON.parse(detailsMatch[1]);
        if (parsed.cnNumber) res.cnNumber = parsed.cnNumber;
      } catch {
        // Ignore parse error
      }
    }

    // Remarks extraction (between ")" and "- [Details:")
    const remarksMatch = statusStr.match(/\)\.\s*(.*?)(?:\s*-\s*\[Details:|$)/i);
    if (remarksMatch && remarksMatch[1]?.trim()) {
      res.remarks = remarksMatch[1].trim();
    }

    return res;
  }

  // ── Milestone Rail Placement Helpers ─────────────────────────────────────────
  get selectedMilestone(): TripMilestoneNode | null {
    if (!this.trackingData?.milestoneEvents?.length) return null;
    return this.trackingData.milestoneEvents[this.selectedMilestoneIndex] ?? null;
  }

  get railMinWidth(): number {
    const count = this.trackingData?.milestoneEvents?.length || 0;
    return Math.max(700, count * 150);
  }

  get truckProgressPercent(): number {
    if (!this.trackingData?.milestoneEvents?.length) return 20;
    const count = this.trackingData.milestoneEvents.length;
    if (count === 1) return 25;
    const targetIndex = this.trackingData.currentStepIndex >= 0 ? this.trackingData.currentStepIndex : 0;
    const pct = (targetIndex / (count - 1)) * 100;
    return Math.min(94, Math.max(6, pct));
  }

  getMilestonePositionPercent(index: number): number {
    const total = this.trackingData?.milestoneEvents?.length || 1;
    if (total <= 1) return 50;
    return (index / (total - 1)) * 100;
  }

  selectMilestone(index: number): void {
    this.selectedMilestoneIndex = index;
    this.cdr.markForCheck();
  }

  // ── Panel & UI State Controls ─────────────────────────────────────────────
  toggleSearchPanel(): void {
    this.searchPanelCollapsed = !this.searchPanelCollapsed;
    this.cdr.markForCheck();
  }

  switchTab(tab: TripDetailsTab): void {
    this.activeTab = tab;
    this.cdr.markForCheck();
  }

  resetSearch(): void {
    this.tripNumber = '';
    this.tripInputDirty = false;
    this.selectedTripId = null;
    this.selectedTripData = null;
    this.trackingData = null;
    this.searched = false;
    this.noDataFound = false;
    this.searchPanelCollapsed = false;
    this.searchedTrip = '';
    this.searchedVehicle = '';
    this.searchedStatus = '';
    this.cnFilterText = '';
    this.bookingFilterText = '';
    this.selectedMilestoneIndex = 0;
    this.activeTab = 'cns';

    // Clear route query params
    if (this.route.snapshot.queryParamMap.keys.length > 0) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true
      });
    }

    this.cdr.markForCheck();
  }

  // ── Navigation & Cross-linking Helpers ─────────────────────────────────────
  trackCn(cnNumber: string): void {
    if (!cnNumber) return;
    this.router.navigate(['/visibility/cn-tracking'], {
      queryParams: { cnNumber: cnNumber.trim() }
    });
  }

  trackBooking(bookingNumber: string): void {
    if (!bookingNumber) return;
    this.router.navigate(['/visibility/order'], {
      queryParams: { bookingNumber: bookingNumber.trim() }
    });
  }

  quickTrackTrip(otherTrip: string): void {
    if (!otherTrip) return;
    this.tripNumber = otherTrip.trim();
    this.tripInputDirty = true;
    this.onSearch();
  }

  // ── Clipboard Copy ────────────────────────────────────────────────────────
  copyText(text: string, key: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (!text) return;

    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => { });
    }

    this.copiedKey = key;
    if (this.copyTimeout) {
      clearTimeout(this.copyTimeout);
    }
    this.copyTimeout = setTimeout(() => {
      this.copiedKey = null;
      this.cdr.markForCheck();
    }, 2000);
    this.cdr.markForCheck();
  }

  isCopied(key: string): boolean {
    return this.copiedKey === key;
  }

  // ── Formatting & Badges ───────────────────────────────────────────────────
  getStatusBadgeClass(status: string): string {
    const s = (status || '').toLowerCase().trim();
    if (s.includes('creat')) return 'badge-created';
    if (s.includes('tranship')) return 'badge-transhipped';
    if (s.includes('transit') || s.includes('mov') || s.includes('start')) return 'badge-transit';
    if (s.includes('complet') || s.includes('close') || s.includes('deliver')) return 'badge-completed';
    if (s.includes('cancel')) return 'badge-cancelled';
    return 'badge-default';
  }

  formatDateTime(raw: string): string {
    if (!raw) return '';
    try {
      const d = new Date(raw.replace(' ', 'T'));
      if (isNaN(d.getTime())) return raw;
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return raw;
    }
  }

  // ── Filtered CNs & Bookings ───────────────────────────────────────────────
  get filteredCns(): string[] {
    const cns = this.trackingData?.basicInfo?.cnNumbers || [];
    if (!this.cnFilterText.trim()) return cns;
    const q = this.cnFilterText.toLowerCase().trim();
    return cns.filter((c) => c.toLowerCase().includes(q));
  }

  get filteredBookings(): string[] {
    const bkgs = this.trackingData?.basicInfo?.bookingNumbers || [];
    if (!this.bookingFilterText.trim()) return bkgs;
    const q = this.bookingFilterText.toLowerCase().trim();
    return bkgs.filter((b) => b.toLowerCase().includes(q));
  }
}
