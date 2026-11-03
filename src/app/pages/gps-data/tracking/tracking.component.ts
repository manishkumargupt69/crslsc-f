// src/app/pages/tracking/tracking.component.ts

import {
  Component, OnInit, AfterViewInit, OnDestroy, ChangeDetectionStrategy,
  signal, computed, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

import {
  Vehicle, FilterTab, PlaybackSession, PlaybackProgress,
  PlaybackSpeed, VehicleSummary, TrackingFilter, GpsStatus, VehicleStatus
} from '@/pages/gps-data/tracking/tracking.model';
import { TrackingFacade } from '@/pages/gps-data/tracking/tracking.facade';
import { TrackingMapService } from '@/pages/gps-data/tracking/tracking-map.service';
import { VehicleCardComponent } from '@/pages/gps-data/tracking/components/vehicle-card/vehicle-card.component';
import { PlaybackBarComponent } from '@/pages/gps-data/tracking/components/playback-bar/playback-bar.component';
import { TrackingDetailsPanelComponent } from '@/pages/gps-data/tracking/components/tracking-details-panel/tracking-details-panel.component';

@Component({
  selector: 'app-tracking',
  standalone: true,
  providers: [TrackingMapService, TrackingFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, FormsModule, ScrollingModule,
    ButtonModule, InputTextModule, DropdownModule, CalendarModule,
    TooltipModule, TagModule, ProgressSpinnerModule,
    VehicleCardComponent, PlaybackBarComponent, TrackingDetailsPanelComponent
  ],
  templateUrl: './tracking.component.html',
  styleUrls: ['./tracking.component.scss']
})
export class TrackingComponent implements OnInit, AfterViewInit, OnDestroy {

  private readonly trackingFacade = inject(TrackingFacade);
  private readonly mapService = inject(TrackingMapService);
  private readonly destroy$ = new Subject<void>();
  // Fixed item height for CDK virtual scroll — must match rendered card height
  readonly VEHICLE_CARD_HEIGHT = 320;

  private hasCenteredOnce = false;
  private mapRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private mapInvalidateFrame: number | null = null;
  private vehicleNoCommitTimer: ReturnType<typeof setTimeout> | null = null;
  private detailPanelPreviousWidth: number | null = null;
  // RAF handle for resize throttle — prevents signal storm on every mousemove pixel
  private resizeRafId: number | null = null;
  private readonly excelBorder = {
    top: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
    left: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
    bottom: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
    right: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } }
  };

  // ─── State signals ─────────────────────────────────────────────────────────

  readonly allVehicles = signal<Vehicle[]>([]);
  readonly selectedVehicle = signal<Vehicle | null>(null);
  readonly activeFilter = signal<FilterTab>('All');
  readonly isLive = signal<boolean>(true);
  readonly isLoading = signal<boolean>(true);
  readonly isFilterPanelOpen = signal<boolean>(false);
  readonly isLeftPanelCollapsed = signal<boolean>(false);
  readonly mapType = signal<'map' | 'satellite'>('map');
  readonly detailVehicle = signal<Vehicle | null>(null);
  readonly isDetailsPanelOpen = signal<boolean>(false);

  // ─── Draggable resize ─────────────────────────────────────────────────────

  readonly leftPanelWidth = signal<number>(340);
  isDragging = false;
  private dragStartX = 0;
  private dragStartWidth = 0;
  private readonly MIN_PANEL_WIDTH = 240;
  private readonly MAX_PANEL_WIDTH = 1100;

  // ─── Filter form ───────────────────────────────────────────────────────────

  filter = signal<TrackingFilter>({
    vehicleNo: '', customerName: 'All', owner: 'All',
    gpsProvider: 'All', runningStatus: 'All', vehicleStatus: 'All',
    segment: 'All', fleet: 'All', startDate: null, endDate: null
  });
  readonly vehicleNoInput = signal<string>('');

  readonly ddCustomers = signal<string[]>(['All']);
  readonly ddOwners = signal<string[]>(['All']);
  readonly ddGpsProviders = signal<string[]>(['All']);
  readonly ddSegments = signal<string[]>(['All']);
  readonly ddFleets = signal<string[]>(['All']);
  readonly ddRunningStatus = signal<string[]>(['All']);
  readonly ddVehicleStatus = signal<string[]>(['All']);

  // ─── Playback state ────────────────────────────────────────────────────────

  readonly isPlaybackMode = signal<boolean>(false);
  readonly playbackSession = signal<PlaybackSession | null>(null);
  readonly isPlaybackLoading = signal<boolean>(false);
  readonly isPlaying = signal<boolean>(false);
  readonly playbackProgressData = signal<PlaybackProgress | null>(null);
  readonly playbackSpeed = signal<PlaybackSpeed>(1);
  readonly playbackDateRange = signal<Date[]>([
    new Date(Date.now() - 86400000), new Date()
  ]);

  // ─── Computed ──────────────────────────────────────────────────────────────

  readonly filteredVehicles = computed(() => {
    const f = this.filter();
    const tab = this.activeFilter();
    return this.allVehicles().filter(v => {
      if (tab !== 'All' && v.gpsStatus !== tab) return false;
      if (f.vehicleNo && !v.vehicleNo.toLowerCase().includes(f.vehicleNo.toLowerCase())) return false;
      if (f.customerName !== 'All' && v.customerName !== f.customerName) return false;
      if (f.owner !== 'All' && v.owner !== f.owner) return false;
      if (f.gpsProvider !== 'All' && v.gpsProvider !== f.gpsProvider) return false;
      if (f.runningStatus !== 'All' && v.status !== f.runningStatus) return false;
      if (f.vehicleStatus !== 'All' && v.gpsStatus !== f.vehicleStatus) return false;
      if (f.segment !== 'All' && v.segment !== f.segment) return false;
      if (f.fleet !== 'All' && v.fleet !== f.fleet) return false;
      return true;
    });
  });

  // ── Single-pass stats — one loop instead of 5+8 separate filter() passes ─
  private readonly vehicleStats = computed(() => {
    let running = 0, stopped = 0, noGps = 0, offline = 0, idle = 0, maintenance = 0;
    for (const v of this.allVehicles()) {
      if      (v.gpsStatus === 'Running') running++;
      else if (v.gpsStatus === 'Stopped') stopped++;
      else if (v.gpsStatus === 'No GPS')  noGps++;
      else if (v.gpsStatus === 'Offline') offline++;
      if (v.status === 'Idle')        idle++;
      if (v.status === 'Maintenance') maintenance++;
    }
    const total = this.allVehicles().length;
    return { total, running, stopped, noGps, offline, idle, maintenance, withGps: total - noGps };
  });

  readonly tabCounts = computed(() => {
    const s = this.vehicleStats();
    return { All: s.total, Running: s.running, Stopped: s.stopped, 'No GPS': s.noGps, Offline: s.offline };
  });

  readonly hasActiveFilters = computed(() => {
    const f = this.filter();
    return !!(f.vehicleNo || f.customerName !== 'All' || f.owner !== 'All' ||
      f.gpsProvider !== 'All' || f.runningStatus !== 'All' || f.vehicleStatus !== 'All' ||
      f.segment !== 'All' || f.fleet !== 'All' || f.startDate || f.endDate);
  });

  readonly filterTabs: { label: string; value: FilterTab; color: string; icon: string }[] = [
    { label: 'All', value: 'All', color: '', icon: 'pi-list' },
    { label: 'Running', value: 'Running', color: '#16a34a', icon: 'pi-play' },
    { label: 'Stopped', value: 'Stopped', color: '#dc2626', icon: 'pi-stop-circle' },
    { label: 'No GPS', value: 'No GPS', color: '#64748b', icon: 'pi-ban' },
    { label: 'Offline', value: 'Offline', color: '#d97706', icon: 'pi-times-circle' }
  ];

  readonly today = new Date();

  // ── Derived from single-pass vehicleStats ─────────────────────────────────
  readonly summary = computed<VehicleSummary>(() => {
    const s = this.vehicleStats();
    return {
      totalVehicles: s.total, withGps: s.withGps, withoutGps: s.noGps,
      running: s.running, idle: s.idle, stopped: s.stopped,
      offline: s.offline, onMaintenance: s.maintenance
    };
  });

  readonly summaryTiles = computed(() => {
    const s = this.vehicleStats();
    return [
      { label: 'Total',   count: s.total,   color: '#1d4ed8', icon: 'pi-car',         filterKey: 'All' },
      { label: 'Running', count: s.running,  color: '#16a34a', icon: 'pi-play',        filterKey: 'Running' },
      { label: 'Stopped', count: s.stopped,  color: '#dc2626', icon: 'pi-stop-circle', filterKey: 'Stopped' },
      { label: 'No GPS',  count: s.noGps,    color: '#64748b', icon: 'pi-ban',         filterKey: 'No GPS' },
      { label: 'Offline', count: s.offline,  color: '#d97706', icon: 'pi-times-circle',        filterKey: 'Offline' }
    ];
  });

  // ─── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.setupMapCallbacks();
    this.loadVehicles();
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.mapService.initMap('tracking-map'), 0);
  }

  ngOnDestroy(): void {
    if (this.mapRefreshTimer) {
      clearTimeout(this.mapRefreshTimer);
    }
    if (this.vehicleNoCommitTimer) {
      clearTimeout(this.vehicleNoCommitTimer);
    }
    if (this.mapInvalidateFrame !== null) {
      cancelAnimationFrame(this.mapInvalidateFrame);
    }
    document.removeEventListener('mousemove', this.boundOnDocumentMouseMove);
    document.removeEventListener('mouseup', this.boundOnDocumentMouseUp);
    this.destroy$.next();
    this.destroy$.complete();
    this.mapService.destroy();
  }

  private boundOnDocumentMouseMove = (event: MouseEvent) => this.onDocumentMouseMove(event);
  private boundOnDocumentMouseUp = () => this.onDocumentMouseUp();

  onResizeMouseDown(event: MouseEvent): void {
    event.preventDefault();
    this.isDragging = true;
    this.dragStartX = event.clientX;
    this.dragStartWidth = this.leftPanelWidth();
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', this.boundOnDocumentMouseMove);
    document.addEventListener('mouseup', this.boundOnDocumentMouseUp);
  }

  onDocumentMouseMove(event: MouseEvent): void {
    if (!this.isDragging) return;
    // Throttle to one update per animation frame — prevents OnPush CD storm
    if (this.resizeRafId !== null) return;
    const clientX = event.clientX;
    this.resizeRafId = requestAnimationFrame(() => {
      this.resizeRafId = null;
      const newWidth = Math.max(
        this.MIN_PANEL_WIDTH,
        Math.min(this.MAX_PANEL_WIDTH, this.dragStartWidth + clientX - this.dragStartX)
      );
      this.leftPanelWidth.set(newWidth);
    });
  }

  onDocumentMouseUp(): void {
    if (this.isDragging) {
      this.isDragging = false;
      if (this.resizeRafId !== null) {
        cancelAnimationFrame(this.resizeRafId);
        this.resizeRafId = null;
      }
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', this.boundOnDocumentMouseMove);
      document.removeEventListener('mouseup', this.boundOnDocumentMouseUp);
      this.scheduleMapInvalidate();
    }
  }

  refreshTrackingData(): void {
    this.trackingFacade.refreshLiveTracking().subscribe({
      next: (res) => {
        this.loadVehicles();
      },
      error: (err) => {
        console.error('Error:', err);
      }
    });

  }

  // ─── Data loaders ──────────────────────────────────────────────────────────

  loadVehicles(): void {
    this.isLoading.set(true);
    this.trackingFacade.getVehicles().pipe(takeUntil(this.destroy$)).subscribe({
      next: v => {
        this.allVehicles.set(v);
        this.updateFilterOptionsFromVehicles(v);
        this.isLoading.set(false);
        this.scheduleMapRefresh(100);
        setTimeout(() => {
          if (!this.hasCenteredOnce) {
            this.mapService.fitAllVehicles({ fallbackToIndia: true, maxZoom: 10 });
            this.hasCenteredOnce = true;
          }
        }, 100);
      },
      error: () => this.isLoading.set(false)
    });
  }

  loadPlaybackData(): void {
    const vehicle = this.selectedVehicle();
    const [start, end] = this.playbackDateRange();
    if (!vehicle || !start || !end) return;
    this.isPlaybackLoading.set(true);
    this.playbackSession.set(null);
    this.playbackProgressData.set(null);
    this.mapService.clearPlayback();
    this.trackingFacade.getPlaybackData(vehicle.id, start, end, vehicle.vehicleNo)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: s => {
          this.playbackSession.set(s);
          this.isPlaybackLoading.set(false);
          if (s && s.points && s.points.length > 0) {
            this.mapService.displayPlaybackRoute(s);
          }
        },
        error: (err) => {
          console.error('Failed to load playback data from API:', err);
          this.playbackSession.set(null);
          this.isPlaybackLoading.set(false);
        }
      });
  }

  // ─── Filter handlers ───────────────────────────────────────────────────────

  onFilterChange(tab: FilterTab): void {
    this.activeFilter.set(tab);
    this.filter.update(f => ({ ...f, vehicleStatus: tab === 'All' ? 'All' : tab }));
    this.scheduleMapRefresh();
  }

  onFilterFieldUpdate(field: keyof TrackingFilter, value: any): void {
    this.filter.update(f => ({ ...f, [field]: value }));
    if (field === 'vehicleStatus') {
      this.activeFilter.set(value === 'All' ? 'All' : value as FilterTab);
    }
    if (field === 'runningStatus' && value === 'All' && this.filter().vehicleStatus === 'All') {
      this.activeFilter.set('All');
    }
    this.scheduleMapRefresh(120);
  }

  onVehicleNoInput(value: string): void {
    const rawValue = value ?? '';
    const normalizedValue = rawValue.trim();
    this.vehicleNoInput.set(rawValue);

    if (this.vehicleNoCommitTimer) {
      clearTimeout(this.vehicleNoCommitTimer);
      this.vehicleNoCommitTimer = null;
    }

    if (!normalizedValue) {
      this.commitVehicleNoFilter('');
      return;
    }

    this.vehicleNoCommitTimer = setTimeout(() => {
      this.vehicleNoCommitTimer = null;
      this.commitVehicleNoFilter(normalizedValue);
    }, 180);
  }

  onApplyFilters(): void {
    this.isFilterPanelOpen.set(false);
    this.scheduleMapRefresh();
  }

  onClearFilters(): void {
    if (this.vehicleNoCommitTimer) {
      clearTimeout(this.vehicleNoCommitTimer);
      this.vehicleNoCommitTimer = null;
    }
    this.vehicleNoInput.set('');
    this.filter.set({
      vehicleNo: '', customerName: 'All', owner: 'All',
      gpsProvider: 'All', runningStatus: 'All', vehicleStatus: 'All',
      segment: 'All', fleet: 'All', startDate: null, endDate: null
    });
    this.activeFilter.set('All');
    this.scheduleMapRefresh();
  }

  // ─── Summary tile click — ALL tiles filter ────────────────────────────────

  onSummaryTileClick(filterKey: string): void {
    if (filterKey === 'All') {
      this.activeFilter.set('All');
      this.filter.update(f => ({ ...f, vehicleStatus: 'All', runningStatus: 'All' }));
    } else {
      this.activeFilter.set(filterKey as FilterTab);
      this.filter.update(f => ({ ...f, runningStatus: 'All', vehicleStatus: filterKey }));
    }
    this.scheduleMapRefresh();
  }


  downloadTrackingData(): void {
    void this.exportTrackingData();
  }

  // ─── UI handlers ───────────────────────────────────────────────────────────

  onVehicleSelect(vehicle: Vehicle): void {
    this.selectedVehicle.set(vehicle);
    if (this.isDetailsPanelOpen()) {
      this.detailVehicle.set(vehicle);
    }
    this.mapService.zoomToVehicle(vehicle);
  }

  onOpenDetails(vehicle: Vehicle): void {
    if (this.isPlaybackMode()) {
      this.onClosePlayback();
    }
    
    this.isLeftPanelCollapsed.set(false);
    this.selectedVehicle.set(vehicle);
    this.detailVehicle.set(vehicle);
    if (!this.isDetailsPanelOpen()) {
      this.detailPanelPreviousWidth = this.leftPanelWidth();
    }
    this.isDetailsPanelOpen.set(true);
    if (this.leftPanelWidth() < 760) {
      this.leftPanelWidth.set(760);
      setTimeout(() => this.mapService.invalidateSize(), 310);
    }
    this.mapService.zoomToVehicle(vehicle);
  }

  onCloseDetails(): void {
    this.isDetailsPanelOpen.set(false);
    this.detailVehicle.set(null);
    if (this.detailPanelPreviousWidth !== null) {
      this.leftPanelWidth.set(this.detailPanelPreviousWidth);
      this.detailPanelPreviousWidth = null;
    }
    setTimeout(() => this.mapService.invalidateSize(), 310);
  }

  onFitAll(): void {
    this.selectedVehicle.set(null);
    this.detailVehicle.set(null);
    this.isDetailsPanelOpen.set(false);
    this.detailPanelPreviousWidth = null;
    this.activeFilter.set('All');
    this.filter.update(f => ({ ...f, vehicleStatus: 'All', runningStatus: 'All' }));
    this.mapService.fitAllVehicles({ fallbackToIndia: true });
  }

  onToggleLive(vehicle: Vehicle): void {
    this.isLive.update(v => !v);
    this.selectedVehicle.set(vehicle);
    this.mapService.zoomToVehicle(vehicle);
  }
  onToggleFilterPanel(): void {
    this.isFilterPanelOpen.update(v => !v);
    this.scheduleMapInvalidate();
    setTimeout(() => this.mapService.invalidateSize(), 200);
  }

  onToggleLeftPanel(): void {
    this.isLeftPanelCollapsed.update(v => !v);
    this.scheduleMapInvalidate();
    setTimeout(() => this.mapService.invalidateSize(), 280);
  }

  onMapTypeChange(type: 'map' | 'satellite'): void {
    this.mapType.set(type);
    this.mapService.setMapType(type);
  }

  // ─── Playback handlers ─────────────────────────────────────────────────────

  onOpenPlayback(vehicle: Vehicle): void {
    if (this.isDetailsPanelOpen()) {
      this.onCloseDetails();
    }

    this.selectedVehicle.set(vehicle);
    this.isPlaybackMode.set(true);
    this.mapService.setPlaybackMode(true);
    this.loadPlaybackData();
  }

  onClosePlayback(): void {
    this.isPlaybackMode.set(false);
    this.isPlaying.set(false);
    this.playbackSession.set(null);
    this.playbackProgressData.set(null);
    this.mapService.clearPlayback();
    this.mapService.setPlaybackMode(false);
    this.scheduleMapRefresh();
  }

  onPlaybackPlay(): void {
    const s = this.playbackSession();
    if (!s || s.points.length === 0) return;
    this.isPlaying.set(true);
    this.mapService.startPlayback(s, this.playbackSpeed());
  }

  onPlaybackPause(): void { this.isPlaying.set(false); this.mapService.pausePlayback(); }
  onPlaybackResume(): void { this.isPlaying.set(true); this.mapService.resumePlayback(this.playbackSpeed()); }

  onPlaybackStop(): void {
    this.isPlaying.set(false);
    this.mapService.stopPlayback();
  }

  onPlaybackSeek(progress: number): void { this.mapService.seekPlayback(progress); }

  onPlaybackSpeedChange(speed: PlaybackSpeed): void {
    this.playbackSpeed.set(speed);
    if (this.isPlaying()) { this.mapService.pausePlayback(); this.mapService.resumePlayback(speed); }
  }

  onPlaybackDateRangeChange(dates: Date[]): void { this.playbackDateRange.set(dates); }

  onPlaybackLoad(): void {
    this.isPlaying.set(false);
    this.loadPlaybackData();
  }

  // ─── Map callbacks ─────────────────────────────────────────────────────────

  private setupMapCallbacks(): void {
    this.mapService.onMarkerClick((vehicle: Vehicle) => this.selectedVehicle.set(vehicle));
    this.mapService.onPlaybackProgress((data: PlaybackProgress) => {
      this.playbackProgressData.set(data);
    });
    this.mapService.onPlaybackEnd(() => this.isPlaying.set(false));
  }

  private refreshMapMarkers(): void { this.mapService.addVehicles(this.filteredVehicles()); }

  private scheduleMapRefresh(delay = 0): void {
    if (this.mapRefreshTimer) {
      clearTimeout(this.mapRefreshTimer);
    }
    this.mapRefreshTimer = setTimeout(() => {
      this.mapRefreshTimer = null;
      this.refreshMapMarkers();
    }, delay);
  }

  private scheduleMapInvalidate(): void {
    if (this.mapInvalidateFrame !== null) {
      return;
    }
    this.mapInvalidateFrame = requestAnimationFrame(() => {
      this.mapInvalidateFrame = null;
      this.mapService.invalidateSize();
    });
  }

  private commitVehicleNoFilter(vehicleNo: string): void {
    if (this.filter().vehicleNo === vehicleNo) {
      if (!vehicleNo) {
        this.scheduleMapRefresh();
      }
      return;
    }

    this.filter.update(f => ({ ...f, vehicleNo }));
    this.scheduleMapRefresh(vehicleNo ? 60 : 0);
  }

  private updateFilterOptionsFromVehicles(vehicles: Vehicle[]): void {
    // Single pass over vehicles instead of 7 separate map() calls
    const customers = new Set<string>();
    const owners = new Set<string>();
    const gpsProviders = new Set<string>();
    const segments = new Set<string>();
    const fleets = new Set<string>();
    const statuses = new Set<string>();
    const gpsStatuses = new Set<GpsStatus>();

    for (const v of vehicles) {
      if (v.customerName) customers.add(v.customerName);
      if (v.owner)        owners.add(v.owner);
      if (v.gpsProvider)  gpsProviders.add(v.gpsProvider);
      if (v.segment)      segments.add(v.segment);
      if (v.fleet)        fleets.add(v.fleet);
      if (v.status)       statuses.add(v.status);
      gpsStatuses.add(v.gpsStatus);
    }

    const toArr = (s: Set<string>) => ['All', ...Array.from(s).sort()];
    const gpsOrder: GpsStatus[] = ['Running', 'Stopped', 'No GPS', 'Offline'];

    this.ddCustomers.set(toArr(customers));
    this.ddOwners.set(toArr(owners));
    this.ddGpsProviders.set(toArr(gpsProviders));
    this.ddSegments.set(toArr(segments));
    this.ddFleets.set(toArr(fleets));
    this.ddRunningStatus.set(toArr(statuses));
    this.ddVehicleStatus.set(['All', ...gpsOrder.filter(s => gpsStatuses.has(s))]);
  }

  getTabCount(tab: FilterTab): number {
    return (this.tabCounts() as Record<string, number>)[tab] ?? 0;
  }

  trackByVehicleId(_i: number, v: Vehicle): string { return v.id; }

  private async exportTrackingData(): Promise<void> {
    const ExcelJS = await import('exceljs');
    const vehicles = this.filteredVehicles();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Tracking Report', {
      views: [{ state: 'frozen', ySplit: 4 }]
    });

    const headers = [
      'Vehicle No',
      'Status',
      'GPS Status',
      'Customer',
      'Owner',
      'Segment',
      'Fleet',
      'Vehicle Type',
      'GPS Provider',
      'Driver',
      'Driver Mobile',
      'Speed',
      'Ignition',
      'Trip Status',
      'Address',
      'POI',
      'Last Update',
      'GPS Date Time',
      'Received Date Time',
      'Status Date',
      'Latitude',
      'Longitude',
      'Total Distance',
      'Running Time',
      'Stopped Time'
    ];

    sheet.mergeCells('A1:Y1');
    sheet.getCell('A1').value = 'Tracking Report';
    sheet.getCell('A1').font = { size: 16, bold: true, color: { argb: 'FF0F172A' } };
    sheet.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getCell('A1').fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2E8F0' }
    };
    sheet.getRow(1).height = 26;

    sheet.mergeCells('A2:Y2');
    sheet.getCell('A2').value = `Generated On: ${this.formatExportDate(new Date())}`;
    sheet.getCell('A2').font = { italic: true, color: { argb: 'FF475569' } };
    sheet.getCell('A2').alignment = { horizontal: 'left', vertical: 'middle' };

    sheet.mergeCells('A3:Y3');
    sheet.getCell('A3').value = this.getExportFilterSummary(vehicles.length);
    sheet.getCell('A3').font = { size: 11, color: { argb: 'FF334155' } };
    sheet.getCell('A3').alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    sheet.getRow(3).height = 22;

    const headerRow = sheet.addRow(headers);
    headerRow.height = 24;
    headerRow.eachCell(cell => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1D4ED8' }
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = this.excelBorder;
    });

    vehicles.forEach(vehicle => {
      const row = sheet.addRow([
        vehicle.vehicleNo,
        vehicle.status,
        vehicle.gpsStatus,
        vehicle.customerName,
        vehicle.owner,
        vehicle.segment,
        vehicle.fleet,
        vehicle.vehicleType,
        vehicle.gpsProvider,
        vehicle.driver,
        vehicle.driverMobile,
        vehicle.speed,
        vehicle.ignition ? 'On' : 'Off',
        vehicle.tripStatus,
        vehicle.address,
        vehicle.poi ?? '',
        this.formatExportDate(vehicle.lastUpdate),
        this.formatExportDate(vehicle.gpsDateTime),
        this.formatExportDate(vehicle.receivedDateTime),
        this.formatExportDate(vehicle.statusDate),
        vehicle.lat,
        vehicle.lng,
        vehicle.totalDistance ?? '',
        vehicle.runningTime ?? '',
        vehicle.stoppedTime ?? ''
      ]);

      row.height = 22;
      row.eachCell((cell, colNumber) => {
        cell.border = this.excelBorder;
        cell.alignment = this.getExportAlignment(colNumber);
        if (row.number % 2 === 1) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' }
          };
        }
      });
    });

    if (vehicles.length === 0) {
      const emptyRow = sheet.addRow(['No tracking data found for the current filters.']);
      sheet.mergeCells(`A${emptyRow.number}:Y${emptyRow.number}`);
      emptyRow.height = 24;
      emptyRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
      emptyRow.getCell(1).font = { italic: true, color: { argb: 'FF64748B' } };
      emptyRow.getCell(1).border = this.excelBorder;
    }

    sheet.columns = [
      { width: 16 }, { width: 14 }, { width: 14 }, { width: 20 }, { width: 18 },
      { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 18 },
      { width: 16 }, { width: 10 }, { width: 10 }, { width: 16 }, { width: 36 },
      { width: 18 }, { width: 20 }, { width: 20 }, { width: 20 }, { width: 20 },
      { width: 12 }, { width: 12 }, { width: 14 }, { width: 14 }, { width: 14 }
    ];

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob(
      [buffer],
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
    );
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `tracking-report-${this.getExportFileStamp()}.xlsx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 500);
  }

  private getExportFilterSummary(recordCount: number): string {
    const f = this.filter();
    const appliedFilters = [
      `Tab: ${this.activeFilter()}`,
      f.vehicleNo ? `Vehicle No: ${f.vehicleNo}` : '',
      f.customerName !== 'All' ? `Customer: ${f.customerName}` : '',
      f.owner !== 'All' ? `Owner: ${f.owner}` : '',
      f.gpsProvider !== 'All' ? `GPS Provider: ${f.gpsProvider}` : '',
      f.runningStatus !== 'All' ? `Running Status: ${f.runningStatus}` : '',
      f.vehicleStatus !== 'All' ? `Vehicle Status: ${f.vehicleStatus}` : '',
      f.segment !== 'All' ? `Segment: ${f.segment}` : '',
      f.fleet !== 'All' ? `Fleet: ${f.fleet}` : '',
      f.startDate ? `Start Date: ${this.formatExportDate(f.startDate)}` : '',
      f.endDate ? `End Date: ${this.formatExportDate(f.endDate)}` : '',
      `Records: ${recordCount}`
    ].filter(Boolean);

    return `Applied Filters: ${appliedFilters.join(' | ')}`;
  }

  private getExportAlignment(colNumber: number) {
    if ([12, 21, 22, 23].includes(colNumber)) {
      return { horizontal: 'right' as const, vertical: 'middle' as const };
    }
    if ([2, 3, 12, 13].includes(colNumber)) {
      return { horizontal: 'center' as const, vertical: 'middle' as const };
    }
    return { horizontal: 'left' as const, vertical: 'middle' as const, wrapText: true };
  }

  private formatExportDate(value: string | Date | null | undefined): string {
    if (!value) return '';
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return typeof value === 'string' ? value : '';
    }

    const pad = (num: number) => num.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  private getExportFileStamp(): string {
    const now = new Date();
    const pad = (num: number) => num.toString().padStart(2, '0');
    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  }
}
