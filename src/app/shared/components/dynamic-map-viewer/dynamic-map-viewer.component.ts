import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, ViewEncapsulation, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { Subscription } from 'rxjs';
import * as L from 'leaflet';
import '@/shared/leaflet-global'; // ensures window.L is set for the markercluster UMD factory
import 'leaflet.markercluster';
import { OlaMapsService } from '@/core/ola-maps/ola-maps.service';

export interface DynamicMapPoint {
  id: string;
  label: string;
  lat: number;
  lng: number;
  pickupWeight?: number;
  deliveryWeight?: number;
  distance?: number;
  duration?: number;
  balanceWeight?: number;
  loadCns?: string[];
  unloadCns?: string[];
  sequenceCode?: string;
}

export interface DynamicMapVehicleMarker {
  lat: number;
  lng: number;
  vehicleNumber?: string;
  address?: string;
  time?: string;
  driverName?: string;
  driverMobile?: string;
  speed?: number;
}

interface OlaRouteSummary {
  distanceKm: number;
  durationSeconds: number;
  coordinates: [number, number][];
}

@Component({
  selector: 'app-dynamic-map-viewer',
  standalone: true,
  imports: [CommonModule, DialogModule, ButtonModule, TableModule],
  templateUrl: './dynamic-map-viewer.component.html',
  styleUrl: './dynamic-map-viewer.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class DynamicMapViewerComponent implements OnChanges, AfterViewInit, OnDestroy {
  @ViewChild('mapContainer') mapContainer!: ElementRef<HTMLDivElement>;
  private olaMapsService = inject(OlaMapsService);

  @Input() visible = false;
  @Input() title = 'Map View';
  @Input() routeName = '';
  @Input() routeKm: number | null = null;
  @Input() routeEta = '';
  @Input() mode: 'single' | 'route' | 'cluster' = 'route';
  @Input() points: DynamicMapPoint[] = [];
  @Input() vehicleMarker?: DynamicMapVehicleMarker | null = null;
  @Input() showRouteList = true;
  @Input() showRouteSummary = true;
  @Input() appendTo: any = 'body';
  @Input() dialogStyle: any = { width: '92vw', maxWidth: '1550px', height: '88vh' };
  @Input() style?: any;
  @Input() draggable = true;
  @Input() keepInViewport = false;

  get hasValidVehicleMarker(): boolean {
    return !!(this.vehicleMarker && this.isValidCoordinatePair(this.vehicleMarker.lat, this.vehicleMarker.lng));
  }

  get computedDialogStyle(): any {
    return this.style || this.dialogStyle || { width: '92vw', maxWidth: '1550px', height: '88vh' };
  }

  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() close = new EventEmitter<void>();
  @Output() pointsReordered = new EventEmitter<DynamicMapPoint[]>();
  @Output() reorderError = new EventEmitter<string>();

  displayPoints: DynamicMapPoint[] = [];
  totalRouteKm = 0;
  private committedDisplayPoints: DynamicMapPoint[] = [];

  private map?: any;
  private markersLayer?: any;
  private vehicleMarkerLayer?: L.Marker;
  private routePolyline?: L.Polyline;
  private routeArrowsLayer?: L.LayerGroup;
  private routeRequestId = 0;
  private routeSubscription?: Subscription;
  private lastPointsSignature = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['points']) {
      const nextSignature = this.getPointsSignature(this.points || []);
      if (nextSignature !== this.lastPointsSignature) {
        this.lastPointsSignature = nextSignature;
        this.displayPoints = [...(this.points || [])];
        this.committedDisplayPoints = [...this.displayPoints];
        // Only re-render if visible AND this is not accompanied by a visibility change
        // (if visible is also changing, onShow() will handle the render)
        if (this.visible && !changes['visible']) {
          setTimeout(() => this.renderMap(), 0);
        }
      }
    }
    if (changes['vehicleMarker']) {
      if (this.visible && !changes['visible']) {
        setTimeout(() => this.renderMap(), 0);
      }
    }
    if (changes['visible'] && this.visible) {
      setTimeout(() => this.initMap(), 0);
    }
  }

  ngAfterViewInit(): void {
    if (this.visible) {
      this.initMap();
    }
  }

  onShow(): void {
    this.displayPoints = [...(this.points || [])];
    this.committedDisplayPoints = [...this.displayPoints];
    this.lastPointsSignature = this.getPointsSignature(this.displayPoints);
    // initMap already called by ngOnChanges visible change — just invalidate size and render
    setTimeout(() => {
      if (this.map) {
        this.map.invalidateSize();
        this.renderMap();
      } else {
        this.initMap();
      }
    }, 120);
  }

  onHide(): void {
    this.visible = false;
    this.visibleChange.emit(false);
    this.close.emit();
  }

  onClose(): void {
    this.onHide();
  }

  onMapContainerResize(): void {
    setTimeout(() => {
      if (this.map) {
        this.map.invalidateSize();
      }
    }, 120);
  }

  onRouteRowsReorder(event: { dragIndex?: number; dropIndex?: number; value?: DynamicMapPoint[] }): void {
    const dragIndex = event?.dragIndex;
    const dropIndex = event?.dropIndex;
    if (dragIndex === undefined || dropIndex === undefined || dragIndex === dropIndex) {
      return;
    }

    const lastIndex = (this.displayPoints?.length || 0) - 1;
    const touchesBoundary = [dragIndex, dropIndex].some((index) => index === 0 || index === lastIndex);
    if (touchesBoundary) {
      this.displayPoints = [...this.committedDisplayPoints];
      this.lastPointsSignature = this.getPointsSignature(this.displayPoints);
      this.reorderError.emit('Source and destination cannot be reordered.');
      return;
    }

    const reorderedPoints = [...(event?.value || this.displayPoints)];
    const validation = this.validateRouteSequence(reorderedPoints);
    if (!validation.valid) {
      this.displayPoints = [...this.committedDisplayPoints];
      this.lastPointsSignature = this.getPointsSignature(this.displayPoints);
      this.reorderError.emit(validation.message);
      return;
    }

    this.displayPoints = reorderedPoints;
    this.committedDisplayPoints = [...this.displayPoints];
    this.lastPointsSignature = this.getPointsSignature(this.displayPoints);
    this.pointsReordered.emit([...this.displayPoints]);
    this.renderMap();
  }

  private validateRouteSequence(points: DynamicMapPoint[]): { valid: boolean; message: string } {
    let runningBalance = 0;
    const loadedCns = new Set<string>();

    for (const point of points || []) {
      const loadCns = this.normalizeCnList(point.loadCns);
      const unloadCns = this.normalizeCnList(point.unloadCns);

      loadCns.forEach((cn) => loadedCns.add(cn));

      for (const cn of unloadCns) {
        if (!loadedCns.has(cn)) {
          return {
            valid: false,
            message: `Invalid route sequence: CN ${cn} cannot be unloaded before it is loaded.`
          };
        }
      }

      const pickupWeight = this.normalizeWeightValue(point.pickupWeight);
      const deliveryWeight = this.normalizeWeightValue(point.deliveryWeight);
      const availableLoad = runningBalance + pickupWeight;
      runningBalance = availableLoad - deliveryWeight;
      if (Math.abs(runningBalance) < 0.0001) {
        runningBalance = 0;
      }
      if (runningBalance < -0.0001) {
        return {
          valid: false,
          message: availableLoad <= 0 && deliveryWeight > 0
            ? ((unloadCns || []).filter(Boolean).length
                ? `Without loading, unloading cannot be done at ${point.label || 'this location'} for CN: ${(unloadCns || []).filter(Boolean).join(', ')}.`
                : `Without loading, unloading cannot be done at ${point.label || 'this location'}.`)
            : ((unloadCns || []).filter(Boolean).length
                ? `Balance weight cannot be negative (${runningBalance.toFixed(3)}) at ${point.label || 'this location'} for CN: ${(unloadCns || []).filter(Boolean).join(', ')}.`
                : `Balance weight cannot be negative (${runningBalance.toFixed(3)}) at ${point.label || 'this location'}.`)
        };
      }
    }

    return { valid: true, message: '' };
  }

  private normalizeCnList(cns: string[] | string | undefined | null): string[] {
    const values = Array.isArray(cns)
      ? cns
      : String(cns || '')
          .split(',')
          .map((entry) => entry.trim())
          .filter(Boolean);

    return Array.from(new Set(values.map((cn) => String(cn || '').trim()).filter(Boolean)));
  }

  private normalizeWeightValue(value: number | string | undefined): number {
    const numeric = Number(value ?? 0);
    return Number.isFinite(numeric) ? numeric : 0;
  }

  private initMap(): void {
    if (!this.mapContainer || !this.mapContainer.nativeElement) {
      return;
    }

    if (!L) {
      return;
    }

    if (!this.map) {
      this.map = L.map(this.mapContainer.nativeElement, {
        center: [20.5937, 78.9629],
        zoom: 5,
        scrollWheelZoom: true,
        zoomControl: true
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
        maxZoom: 19
      }).addTo(this.map);

      // Only render on first map creation — onShow() handles subsequent opens
      this.renderMap();
    }

    setTimeout(() => {
      if (this.map) {
        this.map.invalidateSize();
      }
    }, 120);
  }

  private renderMap(): void {
    if (!this.map) {
      return;
    }

    if (this.markersLayer) {
      this.map.removeLayer(this.markersLayer);
      this.markersLayer = undefined;
    }

    if (this.vehicleMarkerLayer) {
      this.map.removeLayer(this.vehicleMarkerLayer);
      this.vehicleMarkerLayer = undefined;
    }

    if (this.routePolyline) {
      this.map.removeLayer(this.routePolyline);
      this.routePolyline = undefined;
    }

    if (this.routeArrowsLayer) {
      this.map.removeLayer(this.routeArrowsLayer);
      this.routeArrowsLayer = undefined;
    }

    // Clean up canvas arrow overlay
    if (this.mapContainer?.nativeElement) {
      const canvas = this.mapContainer.nativeElement.querySelector('.route-arrow-canvas');
      if (canvas) {
        const drawFn = (canvas as any)._drawArrows;
        if (this.map && drawFn) {
          this.map.off('move zoom moveend zoomend zoomstart', drawFn);
        }
        canvas.remove();
      }
    }

    const hasValidVehicle = !!(
      this.vehicleMarker && this.isValidCoordinatePair(this.vehicleMarker.lat, this.vehicleMarker.lng)
    );

    const validPoints = (this.displayPoints || []).filter((point) =>
      this.isValidCoordinatePair(point?.lat, point?.lng)
    );

    if (!validPoints.length) {
      this.totalRouteKm = 0;
      if (hasValidVehicle) {
        this.renderVehicleMarker();
        this.map.setView([this.vehicleMarker!.lat, this.vehicleMarker!.lng], 13);
      }
      return;
    }

    // Read from window.L — the markercluster UMD plugin mutates the global,
    // not the ES module namespace snapshot created by esbuild.
    const globalL = (window as any).L;
    if (this.mode === 'cluster' && typeof globalL?.markerClusterGroup === 'function') {
      this.markersLayer = globalL.markerClusterGroup();
      validPoints.forEach((point, index) => {
        const marker = L.marker([point.lat, point.lng], { icon: this.getSvgIcon(index, validPoints.length, point) });
        marker.bindPopup(this.buildPopupText(point, index, validPoints.length), { closeButton: false, autoPan: true });
        this.markersLayer.addLayer(marker);
      });
      this.map.addLayer(this.markersLayer);
    } else {
      this.markersLayer = L.layerGroup();
      validPoints.forEach((point, index) => {
        const marker = L.marker([point.lat, point.lng], { icon: this.getSvgIcon(index, validPoints.length, point) });
        marker.bindPopup(this.buildPopupText(point, index, validPoints.length), { closeButton: false, autoPan: true });
        this.markersLayer.addLayer(marker);
      });
      this.markersLayer.addTo(this.map);
    }

    if (this.mode === 'route' && validPoints.length > 1) {
      this.drawRoutedPolyline(validPoints);
    } else {
      this.totalRouteKm = 0;
    }

    // Render vehicle marker if available
    if (hasValidVehicle) {
      this.renderVehicleMarker();
    }

    const allCoords: [number, number][] = validPoints.map((point) => [point.lat, point.lng]);
    if (hasValidVehicle) {
      allCoords.push([this.vehicleMarker!.lat, this.vehicleMarker!.lng]);
    }

    if (allCoords.length > 1) {
      const bounds = L.latLngBounds(allCoords);
      this.map.fitBounds(bounds, { padding: [36, 36] });
    } else if (allCoords.length === 1) {
      this.map.setView(allCoords[0], 13);
    }
  }

  getPointSequenceCode(index: number, total: number, point?: DynamicMapPoint): string {
    if (point?.sequenceCode) {
      return point.sequenceCode;
    }
    if (index === 0) return 'S';
    if (index === total - 1) return 'D';
    return `${index}`;
  }

  private buildPopupText(point: DynamicMapPoint, index: number, total: number): string {
    const seq = this.mode === 'route' ? this.getPointSequenceCode(index, total, point) : '';
    const seqBadge = seq ? `<span class="popup-seq-badge popup-seq-badge--${seq}">${seq}</span> ` : '';
    const isLast = this.mode === 'route' && index === total - 1;
    const etaHtml = isLast ? '' : `<div class="dynamic-map-popup-eta">ETA (Km): ${this.formatPointEtaKm(point, isLast)}</div>`;
    return `
      <div class="dynamic-map-popup-content">
        <strong class="dynamic-map-popup-title">${seqBadge}${point.label || '-'}</strong>
        ${etaHtml}
      </div>
    `;
  }

  formatPointEtaKm(point: DynamicMapPoint, isLast?: boolean): string {
    if (isLast) {
      return '-';
    }
    const eta = this.formatEta(Number(point?.duration || 0));
    const distanceKm = Number(point?.distance || 0) / 1000;
    const distanceLabel = distanceKm > 0
      ? distanceKm.toFixed(2).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1')
      : '0';
    if (eta === '-' && distanceLabel === '0') {
      return '-';
    }
    return `${eta} (${distanceLabel})`;
  }

  private formatEta(seconds: number): string {
    const totalMinutes = Math.round(Number(seconds || 0) / 60);
    if (!(totalMinutes > 0)) {
      return '-';
    }
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours && minutes) {
      return `${hours}h ${minutes}m`;
    }
    if (hours) {
      return `${hours}h`;
    }
    return `${minutes}m`;
  }

  private drawRoutedPolyline(points: DynamicMapPoint[]): void {
    if (!this.map) {
      this.drawFallbackPolyline(points);
      return;
    }

    const requestId = ++this.routeRequestId;
    this.routeSubscription?.unsubscribe();

    this.routeSubscription = this.olaMapsService.getDirectionsBasic({
      origin: this.formatLatLng(points[0]),
      destination: this.formatLatLng(points[points.length - 1]),
      waypoints: points.length > 2 ? points.slice(1, -1).map((point) => this.formatLatLng(point)) : undefined,
      mode: 'driving',
      alternatives: false
    }).subscribe({
      next: (response: unknown) => {
      if (requestId !== this.routeRequestId || !this.map) {
        return;
      }

        const routeSummary = this.extractOlaRouteSummary(response);
        if (!routeSummary) {
        this.drawFallbackPolyline(points);
        return;
      }

        const coordinates = routeSummary.coordinates;
      if (!coordinates.length) {
        this.drawFallbackPolyline(points);
        return;
      }

        this.totalRouteKm = routeSummary.distanceKm > 0
          ? routeSummary.distanceKm
        : this.calculateStraightLineKm(points);

      if (this.routePolyline) {
        this.map.removeLayer(this.routePolyline);
      }

      this.routePolyline = L.polyline(coordinates as any, {
        color: '#0ea5e9',
        weight: 5,
        opacity: 0.95
      }).addTo(this.map);

      setTimeout(() => this.renderDirectionArrows(coordinates as [number, number][]), 200);
      },
      error: () => {
        if (requestId !== this.routeRequestId) {
          return;
        }
        this.drawFallbackPolyline(points);
      }
    });
  }

  private extractOlaRouteSummary(response: unknown): OlaRouteSummary | null {
    const payload = response as Record<string, any>;
    const route = payload?.['routes']?.[0]
      || payload?.['data']?.['routes']?.[0]
      || payload?.['data']?.['data']?.['routes']?.[0];
    if (!route) {
      return null;
    }

    const legs = Array.isArray(route?.legs) ? route.legs : [];
    const distanceMeters = this.sumDistanceFields(legs)
      || this.resolveDistanceMeters(route?.distance)
      || this.resolveDistanceMeters(route?.distanceMeters)
      || this.resolveDistanceMeters(route?.summary?.distance)
      || this.resolveDistanceMeters(route?.summary?.totalDistance);
    const durationSeconds = this.sumDurationFields(legs)
      || this.resolveDurationSeconds(route?.duration)
      || this.resolveDurationSeconds(route?.durationSeconds)
      || this.resolveDurationSeconds(route?.summary?.duration)
      || this.resolveDurationSeconds(route?.summary?.totalDuration);
    const coordinates = this.extractOlaRouteCoordinates(route);

    if (!(distanceMeters > 0) && !coordinates.length && !(durationSeconds > 0)) {
      return null;
    }

    return {
      distanceKm: distanceMeters > 0 ? this.roundKm(distanceMeters / 1000) : 0,
      durationSeconds: durationSeconds > 0 ? durationSeconds : 0,
      coordinates
    };
  }

  private extractOlaRouteCoordinates(route: Record<string, any>): [number, number][] {
    const encodedPolyline =
      route?.['overview_polyline'] ||
      route?.['overviewPolyline'] ||
      route?.['polyline'] ||
      route?.['geometry'] ||
      route?.['encodedPolyline'];
    if (typeof encodedPolyline === 'string' && encodedPolyline.trim()) {
      return this.decodePolyline(encodedPolyline.trim());
    }

    const routeCoordinates = route?.['coordinates'] || route?.['path'] || route?.['geometry']?.['coordinates'];
    if (Array.isArray(routeCoordinates)) {
      return routeCoordinates
        .map((coord: any) => this.normalizeCoordinate(coord))
        .filter((coord: [number, number] | null): coord is [number, number] => !!coord);
    }

    return [];
  }

  private normalizeCoordinate(coord: any): [number, number] | null {
    if (Array.isArray(coord)) {
      const first = Number(coord[0]);
      const second = Number(coord[1]);
      if (this.isValidCoordinatePair(first, second)) {
        return [first, second];
      }
      if (this.isValidCoordinatePair(second, first)) {
        return [second, first];
      }
      return null;
    }

    const lat = Number(coord?.lat ?? coord?.latitude);
    const lng = Number(coord?.lng ?? coord?.lon ?? coord?.longitude);
    return this.isValidCoordinatePair(lat, lng) ? [lat, lng] : null;
  }

  private decodePolyline(encoded: string): [number, number][] {
    const coordinates: [number, number][] = [];
    let index = 0;
    let lat = 0;
    let lng = 0;

    while (index < encoded.length) {
      const latResult = this.decodePolylineValue(encoded, index);
      index = latResult.nextIndex;
      lat += latResult.value;

      const lngResult = this.decodePolylineValue(encoded, index);
      index = lngResult.nextIndex;
      lng += lngResult.value;

      coordinates.push([lat / 1e5, lng / 1e5]);
    }

    return coordinates.filter((coord) => this.isValidCoordinatePair(coord[0], coord[1]));
  }

  private decodePolylineValue(encoded: string, startIndex: number): { value: number; nextIndex: number } {
    let result = 0;
    let shift = 0;
    let index = startIndex;
    let byte = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);

    return {
      value: (result & 1) ? ~(result >> 1) : (result >> 1),
      nextIndex: index
    };
  }

  private sumNumericFields(rows: any[], fields: string[]): number {
    return (rows || []).reduce((sum, row) => {
      const value = fields.reduce((matched, field) => matched || this.resolveNumericValue(row?.[field]), 0);
      return sum + value;
    }, 0);
  }

  private sumDistanceFields(rows: any[]): number {
    return (rows || []).reduce((sum: number, row: any) => (
      sum + this.resolveDistanceMeters(row?.distance ?? row?.distanceMeters ?? row?.distance_meters)
    ), 0);
  }

  private sumDurationFields(rows: any[]): number {
    return (rows || []).reduce((sum: number, row: any) => (
      sum + this.resolveDurationSeconds(row?.duration ?? row?.durationSeconds ?? row?.duration_seconds)
    ), 0);
  }

  private resolveNumericValue(value: any): number {
    const rawValue = typeof value === 'object' && value !== null
      ? value?.value ?? value?.text ?? value?.seconds ?? value?.meters
      : value;
    const numericValue = Number(rawValue);
    return Number.isFinite(numericValue) ? numericValue : 0;
  }

  private resolveDistanceMeters(value: any): number {
    const rawValue = typeof value === 'object' && value !== null
      ? value?.value ?? value?.meters ?? value?.text
      : value;
    const numericValue = Number(rawValue);
    if (Number.isFinite(numericValue)) {
      return numericValue;
    }
    if (typeof rawValue !== 'string') {
      return 0;
    }
    const match = rawValue.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(km|kilometer|kilometers|m|meter|meters)?/i);
    if (!match) {
      return 0;
    }
    const valueNumber = Number(match[1]);
    const unit = String(match[2] || 'm').toLowerCase();
    if (!Number.isFinite(valueNumber)) {
      return 0;
    }
    return unit.startsWith('km') || unit.startsWith('kilometer')
      ? valueNumber * 1000
      : valueNumber;
  }

  private resolveDurationSeconds(value: any): number {
    const rawValue = typeof value === 'object' && value !== null
      ? value?.value ?? value?.seconds ?? value?.text
      : value;
    const numericValue = Number(rawValue);
    if (Number.isFinite(numericValue)) {
      return numericValue;
    }
    if (typeof rawValue !== 'string') {
      return 0;
    }
    const normalized = rawValue.toLowerCase();
    const hours = Number(normalized.match(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours)/)?.[1] || 0);
    const minutes = Number(normalized.match(/(\d+(?:\.\d+)?)\s*(m|min|mins|minute|minutes)/)?.[1] || 0);
    const seconds = Number(normalized.match(/(\d+(?:\.\d+)?)\s*(s|sec|secs|second|seconds)/)?.[1] || 0);
    return Math.round((hours * 3600) + (minutes * 60) + seconds);
  }

  private formatLatLng(point: DynamicMapPoint): string {
    return `${point.lat},${point.lng}`;
  }

  private drawFallbackPolyline(points: DynamicMapPoint[]): void {
    if (!this.map || points.length < 2) {
      this.totalRouteKm = 0;
      return;
    }

    if (this.routePolyline) {
      this.map.removeLayer(this.routePolyline);
    }

    const coordinates = points.map((point) => [point.lat, point.lng]);
    this.totalRouteKm = this.calculateStraightLineKm(points);
    this.routePolyline = L.polyline(coordinates as any, {
      color: '#0ea5e9',
      weight: 5,
      opacity: 0.95,
      dashArray: '6,4'
    }).addTo(this.map);

    setTimeout(() => this.renderDirectionArrows(coordinates as [number, number][]), 200);
  }

  get formattedRouteKm(): string {
    const sourceKm = Number(this.routeKm);
    const effectiveKm = Number.isFinite(sourceKm) && sourceKm > 0
      ? sourceKm
      : this.totalRouteKm;
    return effectiveKm > 0 ? effectiveKm.toFixed(2) : '0.00';
  }

  private calculateStraightLineKm(points: DynamicMapPoint[]): number {
    let distanceKm = 0;
    for (let index = 1; index < points.length; index++) {
      const previous = points[index - 1];
      const current = points[index];
      distanceKm += this.getDistanceBetweenPointsKm(previous.lat, previous.lng, current.lat, current.lng);
    }
    return this.roundKm(distanceKm);
  }

  private getDistanceBetweenPointsKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const toRad = (value: number) => (value * Math.PI) / 180;
    const earthRadiusKm = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return earthRadiusKm * c;
  }

  private isValidCoordinatePair(lat: number, lng: number): boolean {
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return false;
    }
    const inRange = latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
    const isZeroCoordinate = latitude === 0 && longitude === 0;
    return inRange && !isZeroCoordinate;
  }

  private roundKm(value: number): number {
    return Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
  }

  private renderDirectionArrows(coordinates: [number, number][]): void {
    if (!this.map || !coordinates?.length || coordinates.length < 2) {
      return;
    }

    if (this.routeArrowsLayer) {
      this.map.removeLayer(this.routeArrowsLayer);
      this.routeArrowsLayer = undefined;
    }

    // Remove any previously injected canvas overlay
    const existingCanvas = this.mapContainer.nativeElement.querySelector('.route-arrow-canvas');
    if (existingCanvas) {
      existingCanvas.remove();
    }

    const mapEl = this.mapContainer.nativeElement;
    const canvas = document.createElement('canvas');
    canvas.className = 'route-arrow-canvas';
    canvas.style.cssText = `
      position: absolute;
      top: 0; left: 0;
      width: 100%; height: 100%;
      pointer-events: none;
      z-index: 500;
    `;
    canvas.width = mapEl.offsetWidth;
    canvas.height = mapEl.offsetHeight;
    mapEl.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this.routeArrowsLayer = L.layerGroup(); // keep as empty placeholder for cleanup tracking

    const drawArrows = () => {
      const w = mapEl.offsetWidth;
      const h = mapEl.offsetHeight;
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);

      const zoom = this.map.getZoom();
      const ARROW_INTERVAL_PX = zoom >= 15 ? 50 : zoom >= 13 ? 90 : zoom >= 11 ? 160 : zoom >= 9 ? 300 : zoom >= 7 ? 550 : 950;
      const ARROW_SIZE = 8; 

      // Accumulate pixel distance across ALL segments, place arrow when threshold crossed
      let accumulated = 0;

      for (let i = 1; i < coordinates.length; i++) {
        const prev = coordinates[i - 1];
        const curr = coordinates[i];

        const prevPt = this.map.latLngToContainerPoint(L.latLng(prev[0], prev[1]));
        const currPt = this.map.latLngToContainerPoint(L.latLng(curr[0], curr[1]));
        const dx = currPt.x - prevPt.x;
        const dy = currPt.y - prevPt.y;
        const segPx = Math.hypot(dx, dy);

        if (segPx < 0.5) continue;

        const angle = Math.atan2(dy, dx);
        accumulated += segPx;

        while (accumulated >= ARROW_INTERVAL_PX) {
          accumulated -= ARROW_INTERVAL_PX;
          const distIntoSeg = segPx - accumulated;
          const ratio = distIntoSeg / segPx;
          const x = prevPt.x + dx * ratio;
          const y = prevPt.y + dy * ratio;

          if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(angle);

          ctx.beginPath();
          ctx.moveTo(ARROW_SIZE, 0);
          ctx.lineTo(-ARROW_SIZE, -ARROW_SIZE * 0.6);
          ctx.lineTo(-ARROW_SIZE * 0.4, 0);
          ctx.lineTo(-ARROW_SIZE, ARROW_SIZE * 0.6);
          ctx.closePath();

          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = '#0ea5e9';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.restore();
        }
      }
    };

    drawArrows();

    // Redraw on ALL map events including during zoom animation
    this.map.on('move zoom moveend zoomend zoomstart', drawArrows);

    // Store cleanup reference
    (canvas as any)._drawArrows = drawArrows;
    this.routeArrowsLayer = L.layerGroup();
    this.routeArrowsLayer.addTo(this.map);
  }

  private getSvgIcon(index: number, totalPoints: number, point?: DynamicMapPoint): L.DivIcon {
    const isRouteMode = this.mode === 'route';
    const seq = isRouteMode ? this.getPointSequenceCode(index, totalPoints, point) : `${index + 1}`;
    const isSource = isRouteMode && seq === 'S';
    const isDestination = isRouteMode && seq === 'D';
    const color = isSource ? '#16a34a' : isDestination ? '#dc2626' : '#0ea5e9';
    const svg = `
      <svg width="26" height="26" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="${color}" stroke="#ffffff" stroke-width="2"></circle>
        <text x="14" y="14" dominant-baseline="central" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="bold" font-family="sans-serif">${seq}</text>
      </svg>
    `;
    return L.divIcon({
      html: svg,
      className: 'dynamic-map-point-icon',
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
  }

  private getPointsSignature(points: DynamicMapPoint[]): string {
    return (points || [])
      .map((point) => `${point.id}|${point.label}|${Number(point.lat).toFixed(6)}|${Number(point.lng).toFixed(6)}|${Number(point.distance || 0)}|${Number(point.duration || 0)}`)
      .join(';');
  }

  ngOnDestroy(): void {
    this.routeRequestId++;
    this.routeSubscription?.unsubscribe();
    if (this.routePolyline && this.map) {
      this.map.removeLayer(this.routePolyline);
      this.routePolyline = undefined;
    }
    if (this.routeArrowsLayer && this.map) {
      this.map.removeLayer(this.routeArrowsLayer);
      this.routeArrowsLayer = undefined;
    }
    // Clean up canvas overlay and map listeners
    if (this.mapContainer?.nativeElement) {
      const canvas = this.mapContainer.nativeElement.querySelector('.route-arrow-canvas');
      if (canvas) {
        const drawFn = (canvas as any)._drawArrows;
        if (this.map && drawFn) {
          this.map.off('move zoom moveend zoomend zoomstart', drawFn);
        }
        canvas.remove();
      }
    }
    if (this.vehicleMarkerLayer && this.map) {
      this.map.removeLayer(this.vehicleMarkerLayer);
      this.vehicleMarkerLayer = undefined;
    }
    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }
  }

  private renderVehicleMarker(): void {
    if (!this.map || !this.vehicleMarker || !this.isValidCoordinatePair(this.vehicleMarker.lat, this.vehicleMarker.lng)) {
      return;
    }

    const { lat, lng } = this.vehicleMarker;
    const vehicleIcon = this.getVehicleSvgIcon(this.vehicleMarker);
    const marker = L.marker([lat, lng], {
      icon: vehicleIcon,
      zIndexOffset: 1000
    });

    marker.bindPopup(this.buildVehiclePopupText(this.vehicleMarker), {
      maxWidth: 280,
      autoPan: true,
      className: 'dynamic-map-vehicle-leaflet-popup'
    });

    marker.addTo(this.map);
    this.vehicleMarkerLayer = marker;
  }

  private getVehicleSvgIcon(vehicle: DynamicMapVehicleMarker): L.DivIcon {
    const labelText = vehicle.vehicleNumber || 'Vehicle';
    return L.divIcon({
      className: 'dynamic-map-vehicle-marker-container',
      html: `
        <div class="dynamic-map-vehicle-marker-wrap">
          <div class="dynamic-map-vehicle-pulse"></div>
          <div class="dynamic-map-vehicle-marker">
            <i class="pi pi-truck" style="font-size: 15px; color: #ffffff;"></i>
          </div>
          <div class="dynamic-map-vehicle-label">${labelText}</div>
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -18]
    });
  }

  private buildVehiclePopupText(vehicle: DynamicMapVehicleMarker): string {
    const rawAddress = vehicle.address || '';
    const cleanAddress = rawAddress.includes('_') ? rawAddress.replace(/_/g, ' ') : rawAddress;
    const vehicleNum = vehicle.vehicleNumber || 'Vehicle';
    const addressHtml = cleanAddress
      ? `<div class="dynamic-map-vehicle-popup-row"><span class="dynamic-map-vehicle-popup-label">Location:</span> <span class="dynamic-map-vehicle-popup-val">${cleanAddress}</span></div>`
      : '';
    const timeHtml = vehicle.time
      ? `<div class="dynamic-map-vehicle-popup-footer">Last GPS: ${vehicle.time}</div>`
      : '';
    const coordsHtml = `<div class="dynamic-map-vehicle-popup-row"><span class="dynamic-map-vehicle-popup-label">Coordinates:</span> <span class="dynamic-map-vehicle-popup-val">${vehicle.lat.toFixed(6)}, ${vehicle.lng.toFixed(6)}</span></div>`;
    const speedHtml = (vehicle.speed != null && Number(vehicle.speed) > 0)
      ? `<div class="dynamic-map-vehicle-popup-row"><span class="dynamic-map-vehicle-popup-label">Speed:</span> <span class="dynamic-map-vehicle-popup-val">${vehicle.speed} km/h</span></div>`
      : '';
    const driverHtml = vehicle.driverName
      ? `<div class="dynamic-map-vehicle-popup-row"><span class="dynamic-map-vehicle-popup-label">Driver:</span> <span class="dynamic-map-vehicle-popup-val">${vehicle.driverName}</span></div>`
      : '';

    return `
      <div class="dynamic-map-vehicle-popup">
        <div class="dynamic-map-vehicle-popup-header">
          <span class="dynamic-map-vehicle-popup-title">
            <i class="pi pi-truck" style="color: #1e40af;"></i>
            ${vehicleNum}
          </span>
          <span class="dynamic-map-vehicle-popup-badge">Live Location</span>
        </div>
        ${driverHtml}
        ${speedHtml}
        ${addressHtml}
        ${coordsHtml}
        ${timeHtml}
      </div>
    `;
  }

  focusVehicle(): void {
    if (!this.map || !this.vehicleMarker || !this.isValidCoordinatePair(this.vehicleMarker.lat, this.vehicleMarker.lng)) {
      return;
    }
    this.map.setView([this.vehicleMarker.lat, this.vehicleMarker.lng], Math.max(this.map.getZoom(), 14), { animate: true });
    if (this.vehicleMarkerLayer) {
      this.vehicleMarkerLayer.openPopup();
    }
  }
}
