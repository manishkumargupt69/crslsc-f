// src/app/pages/tracking/tracking-map.service.ts

import { Injectable, NgZone } from '@angular/core';
import * as L from 'leaflet';
import '@/shared/leaflet-global'; // ensures window.L is set for the markercluster UMD factory
import 'leaflet.markercluster';
import {
  Vehicle, PlaybackSession, TrackPoint,
  STATUS_COLORS, PlaybackSpeed,
  PlaybackProgress, buildCumulativeDistances, haversineKm
} from '@/pages/gps-data/tracking/tracking.model';

@Injectable()
export class TrackingMapService {
  private map: L.Map | null = null;
  private clusterGroup: any = null;
  private tileLayer: L.TileLayer | null = null;
  private markers = new Map<string, L.Marker>();
  private vehicleDataMap = new Map<string, Vehicle>();

  // ── Playback
  private playbackMarker: L.Marker | null = null;
  private playbackPolylineFull: L.Polyline | null = null;
  private playbackPolylineCovered: L.Polyline | null = null;
  private startPointMarker: L.Marker | null = null;
  private endPointMarker: L.Marker | null = null;
  private arrowMarkers: L.Marker[] = [];
  private playbackTimer: ReturnType<typeof setInterval> | null = null;
  private currentPointIndex = 0;
  private playbackSession: PlaybackSession | null = null;
  private cumulativeDistances: number[] = [];

  // ── Callbacks
  private onMarkerClickCb?: (vehicle: Vehicle) => void;
  private onPlaybackProgressCb?: (data: PlaybackProgress) => void;
  private onPlaybackEndCb?: () => void;
  private readonly INDIA_BOUNDS = L.latLngBounds(
    [6.5546, 68.1114],
    [35.6745, 97.3956]
  );

  private readonly TILE_LAYERS = {
    map: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
  };

  private resizeObserver?: ResizeObserver;

  constructor(private ngZone: NgZone) {}

  // ─── Init ──────────────────────────────────────────────────────────────────

  initMap(containerId: string): void {
    if (this.map) { this.map.remove(); }

    const containerEl = document.getElementById(containerId);
    if (!containerEl) return;

    this.map = L.map(containerEl, {
      center: [22.5, 79],
      zoom: 5,
      zoomControl: true,
      attributionControl: false
    });

    this.tileLayer = this.createTileLayer('map').addTo(this.map);

    L.control.attribution({ position: 'bottomright', prefix: false }).addTo(this.map);
    this.initClusterGroup();
    this.fitIndia();

    // Auto-sync Leaflet bounds with container resizes to prevent grey unloaded zones
    this.setupResizeObserver(containerEl);

    // Initial resize syncs once layout settles
    setTimeout(() => this.invalidateSize(), 100);
    setTimeout(() => this.invalidateSize(), 350);
  }

  private setupResizeObserver(containerEl: HTMLElement): void {
    this.resizeObserver?.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      let rafId: number | null = null;
      this.resizeObserver = new ResizeObserver(() => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          rafId = null;
          this.invalidateSize();
        });
      });
      this.resizeObserver.observe(containerEl);
    }
  }

  private createTileLayer(type: 'map' | 'satellite'): L.TileLayer {
    const isSatellite = type === 'satellite';
    const url = isSatellite ? this.TILE_LAYERS.satellite : this.TILE_LAYERS.map;

    const layer = L.tileLayer(url, {
      maxZoom: 19,
      maxNativeZoom: isSatellite ? 18 : 19,
      keepBuffer: 8,
      updateWhenIdle: false,
      updateWhenZooming: false,
      crossOrigin: true,
      subdomains: isSatellite ? ['server', 'services'] : ['a', 'b', 'c'],
      attribution: isSatellite
        ? '© Esri, Maxar, Earthstar Geographics'
        : '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'
    });

    // Automatic fallback & retry on tile loading errors (rate limit 429, timeouts)
    layer.on('tileerror', (event: any) => {
      const tile = event?.tile as HTMLImageElement;
      if (!tile) return;

      const currentRetry = Number(tile.dataset['retryCount'] || '0');
      if (currentRetry < 2) {
        tile.dataset['retryCount'] = String(currentRetry + 1);

        const coords = event.coords;
        if (!isSatellite && coords) {
          // If OpenStreetMap drops a tile, seamlessly fallback to high-availability CartoDB Voyager mirror
          const sub = ['a', 'b', 'c', 'd'][Math.floor(Math.random() * 4)];
          const fallbackUrl = `https://${sub}.basemaps.cartocdn.com/rastertiles/voyager/${coords.z}/${coords.x}/${coords.y}.png`;
          setTimeout(() => {
            tile.src = fallbackUrl;
          }, 200);
        } else {
          const originalSrc = tile.src;
          setTimeout(() => {
            tile.src = originalSrc;
          }, 300);
        }
      }
    });

    return layer;
  }

  private initClusterGroup(): void {
    // The markercluster UMD plugin attaches to window.L (the global it mutates),
    // not to the ES module namespace that esbuild snapshots before the plugin runs.
    const globalL = (window as any).L;
    if (typeof globalL?.markerClusterGroup !== 'function') {
      console.warn('MarkerCluster not available — using plain layer group fallback');
      this.clusterGroup = L.layerGroup().addTo(this.map!);
      return;
    }

    this.clusterGroup = globalL.markerClusterGroup({
      chunkedLoading: true,
      maxClusterRadius: 20,
      disableClusteringAtZoom: 16,   // show individual only at very high zoom
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      iconCreateFunction: (cluster: any) => this.buildClusterIcon(cluster)
    });

    this.map!.addLayer(this.clusterGroup);
  }

  // ─── Callbacks ────────────────────────────────────────────────────────────

  onMarkerClick(cb: (v: Vehicle) => void): void { this.onMarkerClickCb = cb; }
  onPlaybackProgress(cb: (d: PlaybackProgress) => void): void { this.onPlaybackProgressCb = cb; }
  onPlaybackEnd(cb: () => void): void { this.onPlaybackEndCb = cb; }

  // ─── Vehicle Markers ──────────────────────────────────────────────────────

  addVehicles(vehicles: Vehicle[]): void {
    if (!this.clusterGroup) return;

    // ── Fast path: empty set → clear everything
    if (vehicles.length === 0) {
      if (typeof this.clusterGroup.clearLayers === 'function') {
        this.clusterGroup.clearLayers();
      }
      this.markers.clear();
      this.vehicleDataMap.clear();
      return;
    }

    // ── Diff-based update: only add/remove what changed
    const incomingIds = new Set(vehicles.map(v => v.id));

    // Collect markers that are no longer in the filtered set
    const toRemove: L.Marker[] = [];
    for (const [id, marker] of this.markers) {
      if (!incomingIds.has(id)) {
        toRemove.push(marker);
        this.markers.delete(id);
        this.vehicleDataMap.delete(id);
      }
    }

    // Collect new markers that are not yet on the map
    const toAdd: L.Marker[] = [];
    for (const v of vehicles) {
      if (!this.markers.has(v.id)) {
        const marker = this.buildVehicleMarker(v);
        this.markers.set(v.id, marker);
        this.vehicleDataMap.set(v.id, v);
        toAdd.push(marker);
      }
    }

    // Batch remove — much faster than individual removeLayer calls
    if (toRemove.length > 0) {
      if (typeof this.clusterGroup.removeLayers === 'function') {
        this.clusterGroup.removeLayers(toRemove);
      } else {
        toRemove.forEach(m => this.clusterGroup.removeLayer(m));
      }
    }

    // Batch add — markercluster addLayers() is orders of magnitude faster
    // than individual addLayer() for large sets
    if (toAdd.length > 0) {
      if (typeof this.clusterGroup.addLayers === 'function') {
        this.clusterGroup.addLayers(toAdd);
      } else {
        toAdd.forEach(m => this.clusterGroup.addLayer(m));
      }
    }
  }

  zoomToVehicle(vehicle: Vehicle): void {
    if (!this.map) return;
    this.map.flyTo([vehicle.lat, vehicle.lng], 16, { animate: true, duration: 1.2 });
    setTimeout(() => {
      const marker = this.markers.get(vehicle.id);
      if (marker) marker.openPopup();
    }, 1300);
  }

  fitAllVehicles(options: { fallbackToIndia?: boolean; maxZoom?: number } = {}): void {
    if (!this.map) return;
    if (this.markers.size > 0) {
      const latlngs = Array.from(this.markers.values()).map(m => m.getLatLng());
      this.map.fitBounds(L.latLngBounds(latlngs), {
        padding: [50, 50],
        maxZoom: options.maxZoom ?? 14
      });
      return;
    }
    if (options.fallbackToIndia) {
      this.fitIndia();
    }
  }

  fitIndia(): void {
    if (!this.map) return;
    this.map.fitBounds(this.INDIA_BOUNDS, { padding: [50, 50], maxZoom: 6 });
  }

  // ─── Map Type ─────────────────────────────────────────────────────────────

  setMapType(type: 'map' | 'satellite'): void {
    if (!this.map) return;
    if (this.tileLayer) {
      this.map.removeLayer(this.tileLayer);
    }
    this.tileLayer = this.createTileLayer(type).addTo(this.map);
    this.tileLayer.bringToBack();
  }

  // ─── Playback ─────────────────────────────────────────────────────────────

  displayPlaybackRoute(session: PlaybackSession): void {
    this.pausePlayback();
    this.clearPlaybackLayers();
    this.playbackSession = session;
    this.currentPointIndex = 0;

    if (!this.map || !session.points || session.points.length === 0) return;

    this.cumulativeDistances = buildCumulativeDistances(session.points);
    const totalKm = this.cumulativeDistances[this.cumulativeDistances.length - 1];

    const latlngs: [number, number][] = session.points.map(p => [p.lat, p.lng]);

    // Full route — light dashed grey
    this.playbackPolylineFull = L.polyline(latlngs, {
      color: '#9ca3af', weight: 3, opacity: 0.5, dashArray: '7,7'
    }).addTo(this.map);

    // Covered route — thick dark blue
    this.playbackPolylineCovered = L.polyline([], {
      color: '#1d4ed8', weight: 5, opacity: 0.95
    }).addTo(this.map);

    if (this.map && this.playbackPolylineFull) {
      setTimeout(() => {
        if (!this.map || !this.playbackPolylineFull) return;
        this.map.invalidateSize();
        this.map.fitBounds(this.playbackPolylineFull.getBounds(), { padding: [60, 60] });
      }, 250);
    }

    // Arrow markers along route
    this.addRouteArrows(session.points);

    const firstPt = session.points[0];
    const lastPt = session.points[session.points.length - 1];

    this.startPointMarker = L.marker([firstPt.lat, firstPt.lng], {
      icon: this.buildEndpointIcon('start', '#16a34a'), // Green
      zIndexOffset: 200,
      interactive: false
    }).addTo(this.map);

    this.endPointMarker = L.marker([lastPt.lat, lastPt.lng], {
      icon: this.buildEndpointIcon('end', '#dc2626'), // Red
      zIndexOffset: 200,
      interactive: false
    }).addTo(this.map);

    const nextPt = session.points[Math.min(1, session.points.length - 1)];
    const angle = this.bearing(firstPt.lat, firstPt.lng, nextPt.lat, nextPt.lng);

    this.playbackMarker = L.marker([firstPt.lat, firstPt.lng], {
      icon: this.buildPlaybackTruckIcon(firstPt.speed, firstPt.eventType, angle),
      zIndexOffset: 1000
    }).addTo(this.map);

    this.ngZone.run(() => this.onPlaybackProgressCb?.({
      progress: 0,
      point: firstPt,
      coveredKm: 0,
      remainingKm: parseFloat(totalKm.toFixed(2)),
      totalKm: parseFloat(totalKm.toFixed(2))
    }));
  }

  startPlayback(session: PlaybackSession, speed: PlaybackSpeed): void {
    if (!this.playbackSession || this.playbackSession !== session || !this.playbackMarker) {
      this.displayPlaybackRoute(session);
    } else if (this.currentPointIndex >= session.points.length - 1) {
      this.stopPlayback();
    }

    const totalKm = this.cumulativeDistances[this.cumulativeDistances.length - 1] ?? 0;
    this.runPlaybackInterval(speed, totalKm);
  }

  private addRouteArrows(points: TrackPoint[]): void {
    if (!this.map) return;
    const step = Math.max(1, Math.floor(points.length / 12));
    for (let i = step; i < points.length - 1; i += step) {
      const p1 = points[i];
      const p2 = points[i + 1] ?? points[i];
      const angle = this.bearing(p1.lat, p1.lng, p2.lat, p2.lng);
      const arrow = L.marker([p1.lat, p1.lng], {
        icon: this.buildArrowIcon(angle),
        interactive: false,
        zIndexOffset: 500
      }).addTo(this.map);
      this.arrowMarkers.push(arrow);
    }
  }

  private bearing(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const toRad = (d: number) => d * Math.PI / 180;
    const dLng = toRad(lng2 - lng1);
    const y = Math.sin(dLng) * Math.cos(toRad(lat2));
    const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
      Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }

  private buildArrowIcon(angleDeg: number): L.DivIcon {
    return L.divIcon({
      html: `<div style="
        width:0; height:0;
        border-left: 5px solid transparent;
        border-right: 5px solid transparent;
        border-bottom: 11px solid #1d4ed8;
        transform: rotate(${angleDeg}deg);
        opacity: 0.85;
      "></div>`,
      iconSize: [10, 11],
      iconAnchor: [5, 5],
      className: 'route-arrow-icon'
    });
  }

  private runPlaybackInterval(speed: PlaybackSpeed, totalKm: number): void {
    this.pausePlayback();
    const intervalMs = Math.max(80, 400 / speed);

    this.ngZone.runOutsideAngular(() => {
      this.playbackTimer = setInterval(() => {
        if (!this.playbackSession) { this.stopPlayback(); return; }

        const len = this.playbackSession.points.length;
        if (this.currentPointIndex >= len - 1) {
          this.currentPointIndex = len - 1;
          this.pausePlayback();
          this.ngZone.run(() => this.onPlaybackEndCb?.());
          return;
        }

        const pt = this.playbackSession.points[this.currentPointIndex];
        const nextPt = this.playbackSession.points[Math.min(this.currentPointIndex + 1, len - 1)];

        this.playbackMarker?.setLatLng([pt.lat, pt.lng]);

        // heading for rotation
        const angle = this.bearing(pt.lat, pt.lng, nextPt.lat, nextPt.lng);
        this.playbackMarker?.setIcon(this.buildPlaybackTruckIcon(pt.speed, pt.eventType, angle));

        // Covered polyline
        const traveled: [number, number][] = this.playbackSession.points
          .slice(0, this.currentPointIndex + 1).map(p => [p.lat, p.lng]);
        this.playbackPolylineCovered?.setLatLngs(traveled);

        const coveredKm = parseFloat((this.cumulativeDistances[this.currentPointIndex] ?? 0).toFixed(2));
        const remainingKm = parseFloat((totalKm - coveredKm).toFixed(2));
        const progress = Math.round((this.currentPointIndex / (len - 1)) * 100);

        this.ngZone.run(() => this.onPlaybackProgressCb?.({
          progress, point: pt,
          coveredKm, remainingKm, totalKm: parseFloat(totalKm.toFixed(2))
        }));

        this.currentPointIndex++;
      }, intervalMs);
    });
  }

  pausePlayback(): void {
    if (this.playbackTimer) { clearInterval(this.playbackTimer); this.playbackTimer = null; }
  }

  resumePlayback(speed: PlaybackSpeed): void {
    const totalKm = this.cumulativeDistances[this.cumulativeDistances.length - 1] ?? 0;
    this.runPlaybackInterval(speed, totalKm);
  }

  stopPlayback(): void {
    this.pausePlayback();
    this.currentPointIndex = 0;

    if (!this.playbackSession || !this.playbackSession.points || this.playbackSession.points.length === 0) return;

    const firstPt = this.playbackSession.points[0];
    const nextPt = this.playbackSession.points[Math.min(1, this.playbackSession.points.length - 1)];
    const angle = this.bearing(firstPt.lat, firstPt.lng, nextPt.lat, nextPt.lng);

    this.playbackMarker?.setLatLng([firstPt.lat, firstPt.lng]);
    this.playbackMarker?.setIcon(this.buildPlaybackTruckIcon(firstPt.speed, firstPt.eventType, angle));
    this.playbackPolylineCovered?.setLatLngs([]);

    const totalKm = this.cumulativeDistances[this.cumulativeDistances.length - 1] ?? 0;

    this.ngZone.run(() => this.onPlaybackProgressCb?.({
      progress: 0,
      point: firstPt,
      coveredKm: 0,
      remainingKm: parseFloat(totalKm.toFixed(2)),
      totalKm: parseFloat(totalKm.toFixed(2))
    }));
  }

  clearPlayback(): void {
    this.pausePlayback();
    this.currentPointIndex = 0;
    this.clearPlaybackLayers();
    this.playbackSession = null;
    this.cumulativeDistances = [];
  }

  seekPlayback(progressPct: number): void {
    if (!this.playbackSession) return;
    const idx = Math.floor((progressPct / 100) * (this.playbackSession.points.length - 1));
    this.currentPointIndex = idx;
    const pt = this.playbackSession.points[idx];
    const totalKm = this.cumulativeDistances[this.cumulativeDistances.length - 1] ?? 0;
    const coveredKm = parseFloat((this.cumulativeDistances[idx] ?? 0).toFixed(2));

    const nextPt = this.playbackSession.points[Math.min(idx + 1, this.playbackSession.points.length - 1)];
    const angle = this.bearing(pt.lat, pt.lng, nextPt.lat, nextPt.lng);

    this.playbackMarker?.setLatLng([pt.lat, pt.lng]);
    this.playbackMarker?.setIcon(this.buildPlaybackTruckIcon(pt.speed, pt.eventType, angle));

    const traveled: [number, number][] = this.playbackSession.points
      .slice(0, idx + 1).map(p => [p.lat, p.lng]);
    this.playbackPolylineCovered?.setLatLngs(traveled);

    this.ngZone.run(() => this.onPlaybackProgressCb?.({
      progress: progressPct, point: pt,
      coveredKm, remainingKm: parseFloat((totalKm - coveredKm).toFixed(2)),
      totalKm: parseFloat(totalKm.toFixed(2))
    }));
  }

  setPlaybackMode(isPlayback: boolean): void {
    if (isPlayback) {
      if (typeof this.clusterGroup.clearLayers === 'function') this.clusterGroup.clearLayers();
    } else {
      this.markers.forEach(marker => this.clusterGroup?.addLayer(marker));
    }
  }

  private clearPlaybackLayers(): void {
    this.playbackMarker?.remove(); this.playbackMarker = null;
    this.playbackPolylineFull?.remove(); this.playbackPolylineFull = null;
    this.playbackPolylineCovered?.remove(); this.playbackPolylineCovered = null;
    this.startPointMarker?.remove(); this.startPointMarker = null;
    this.endPointMarker?.remove(); this.endPointMarker = null;
    this.arrowMarkers.forEach(m => m.remove());
    this.arrowMarkers = [];
  }

  // ─── Icon Builders ────────────────────────────────────────────────────────

  private buildVehicleMarker(vehicle: Vehicle): L.Marker {
    const marker = L.marker([vehicle.lat, vehicle.lng], {
      icon: this.buildVehicleIcon(vehicle),
      title: vehicle.vehicleNo
    });

    marker.bindPopup(this.buildPopupHtml(vehicle), {
      maxWidth: 295, minWidth: 255, className: 'trk-popup'
    });

    marker.on('click', () => {
      this.ngZone.run(() => this.onMarkerClickCb?.(vehicle));
    });

    return marker;
  }

  private buildVehicleIcon(vehicle: Vehicle): L.DivIcon {
    const color = STATUS_COLORS[vehicle.status] ?? '#4b5563';
    return this.buildTruckMarkerIcon({
      color,
      ignition: vehicle.ignition,
      bodyText: vehicle.vehicleNo.slice(-4),
      angleDeg: 90,
      className: 'veh-div-icon'
    });
  }

  private buildPlaybackTruckIcon(speed: number, eventType: string, angleDeg: number): L.DivIcon {
    const color = eventType === 'running' ? '#1d4ed8'
      : eventType === 'idle' ? '#d97706'
      : '#dc2626';
    const roundedSpeed = Math.round(Number(speed) || 0);
    return this.buildTruckMarkerIcon({
      color,
      ignition: speed > 0,
      badgeText: `${roundedSpeed} km/h`,
      angleDeg,
      className: 'playback-div-icon'
    });
  }

  private buildTruckMarkerIcon(config: {
    color: string;
    ignition: boolean;
    bodyText?: string;
    badgeText?: string;
    angleDeg?: number;
    className: string;
  }): L.DivIcon {
    const truck = this.buildTruckSvg(
      config.color,
      config.ignition,
      config.angleDeg ?? 0,
      config.bodyText
    );
    const badge = config.badgeText
      ? `<div style="
          background:${config.color};
          color:#fff;
          font-size:9px;
          font-weight:700;
          font-family:monospace;
          line-height:1;
          padding:2px 5px;
          border-radius:999px;
          white-space:nowrap;
          box-shadow:0 2px 6px rgba(15,23,42,0.22);
          margin-top:2px;
        ">${config.badgeText}</div>`
      : '';

    const html = `
      <div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;">
        ${truck}
        ${badge}
      </div>`;

    return L.divIcon({
      html,
      iconSize: [68, 44],
      iconAnchor: [34, 22],
      className: config.className
    });
  }

  private buildEndpointIcon(type: 'start' | 'end', color: string): L.DivIcon {
    const label = type === 'start' ? 'S' : 'D';
    return L.divIcon({
      html: `<div style="
        width: 24px; height: 24px;
        background-color: ${color};
        color: white;
        border: 2px solid white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-family: sans-serif;
        font-size: 13px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.3);
      ">${label}</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
      className: 'endpoint-marker'
    });
  }

  private buildTruckSvg(color: string, ignition: boolean, angleDeg: number, bodyText?: string): string {
    const bodyLabel = bodyText
      ? `<text x="22.5" y="26.6" text-anchor="middle" fill="#ffffff"
           style="font-size:10px;font-weight:800;font-family:monospace;letter-spacing:0.2px;">${bodyText}</text>`
      : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 44" width="48" height="32"
      style="display:block;transform:rotate(${angleDeg - 90}deg);transform-origin:center center;">
      <defs>
        <filter id="trkTruckShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.4" flood-color="rgba(15,23,42,0.28)"/>
        </filter>
      </defs>
      <g filter="url(#trkTruckShadow)">
        <rect x="7" y="18" width="31" height="14" rx="3" fill="${color}" stroke="#ffffff" stroke-width="1.6"/>
        <rect x="10" y="21" width="25" height="2.2" rx="1.1" fill="rgba(255,255,255,0.26)"/>
        <rect x="10" y="25.5" width="25" height="2.2" rx="1.1" fill="rgba(255,255,255,0.2)"/>
        ${bodyLabel}
        <path d="M38 18 H48.5 L55 24.5 V32 H38 Z" fill="${color}" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M41 20.5 H48 L52.5 25 V27.8 H41 Z" fill="rgba(255,255,255,0.42)"/>
        <rect x="51.2" y="27.3" width="2.4" height="3.5" rx="1.1" fill="#e5e7eb"/>
        <circle cx="18" cy="34" r="5.4" fill="#111827" stroke="#ffffff" stroke-width="1.5"/>
        <circle cx="18" cy="34" r="2" fill="#dbeafe"/>
        <circle cx="44" cy="34" r="5.4" fill="#111827" stroke="#ffffff" stroke-width="1.5"/>
        <circle cx="44" cy="34" r="2" fill="#dbeafe"/>
        <circle cx="53.8" cy="25.2" r="1.8" fill="#fef3c7" stroke="#ffffff" stroke-width="0.8"/>
        <rect x="17" y="13.8" width="20" height="3.2" rx="1.6" fill="#1f2937" opacity="0.22"/>
      </g>
    </svg>`;
  }

  private buildClusterIcon(cluster: any): L.DivIcon {
    const count: number = cluster.getChildCount();
    const size = count > 100 ? 48 : count > 50 ? 42 : count > 20 ? 36 : 30;
    const bg = count > 50 ? '#dc2626' : count > 20 ? '#d97706' : '#1d4ed8';
    const ring = count > 50 ? 'rgba(220,38,38,0.25)' : count > 20 ? 'rgba(217,119,6,0.25)' : 'rgba(29,78,216,0.25)';

    return L.divIcon({
      html: `
        <div style="
          width:${size}px;height:${size}px;border-radius:50%;
          background:${bg};color:#fff;
          font-size:${size > 40 ? 13 : 12}px;font-weight:700;font-family:monospace;
          display:flex;align-items:center;justify-content:center;
          border:3px solid rgba(255,255,255,0.9);
          box-shadow:0 0 0 4px ${ring},0 2px 8px rgba(0,0,0,0.3);
        ">${count}</div>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      className: 'cluster-div-icon'
    });
  }

  private buildPopupHtml(v: Vehicle): string {
    const col = STATUS_COLORS[v.status] ?? '#4b5563';
    return `
      <div class="trk-popup-inner">
        <div class="trk-popup-header">
          <span class="trk-popup-vno">${v.vehicleNo}</span>
          <span class="trk-popup-status" style="color:${col};font-weight:700">${v.status}</span>
        </div>
        <div class="trk-popup-row"><span class="trk-pi">📍</span><span>${v.address}</span></div>
        ${v.poi ? `<div class="trk-popup-row"><span class="trk-pi">🏢</span><span>POI: ${v.poi}</span></div>` : ''}
        <div class="trk-popup-row"><span class="trk-pi">👤</span><span><strong>${v.driver}</strong>${v.driverMobile ? ' | ' + v.driverMobile : ''}</span></div>
        <div class="trk-popup-row">
          <span class="trk-pi">🚛</span>
          <span>${v.speed} km/h &nbsp;|&nbsp; IGN: ${v.ignition
            ? '<b style="color:#16a34a">ON</b>' : '<b style="color:#dc2626">OFF</b>'}</span>
        </div>
        <div class="trk-popup-row"><span class="trk-pi">📡</span><span>${v.gpsProvider} — <strong>${v.gpsStatus}</strong></span></div>
        <div class="trk-popup-row"><span class="trk-pi">📌</span><span>${v.lat.toFixed(5)}, ${v.lng.toFixed(5)}</span></div>
        <div class="trk-popup-row"><span class="trk-pi">🕐</span><span>${v.lastUpdate}</span></div>
        ${v.stoppedSince ? `<div class="trk-popup-row"><span class="trk-pi" style="color:#dc2626">⏸</span><span>Stopped: <strong>${v.stoppedSince}</strong></span></div>` : ''}
      </div>`;
  }

  // ─── Utilities ────────────────────────────────────────────────────────────

  invalidateSize(): void {
    if (!this.map) return;
    this.map.invalidateSize({ debounceMoveend: true });
  }

  destroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.clearPlayback();
    this.map?.remove();
    this.map = null;
    this.clusterGroup = null;
    this.markers.clear();
    this.vehicleDataMap.clear();
  }
}
