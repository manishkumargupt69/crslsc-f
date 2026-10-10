import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import * as L from 'leaflet';

export interface TrackingInlineMapPoint {
  lat: number;
  lng: number;
  label?: string;
}

@Component({
  selector: 'app-tracking-inline-map',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tracking-inline-map.component.html',
  styleUrl: './tracking-inline-map.component.scss'
})
export class TrackingInlineMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapHost') mapHost!: ElementRef<HTMLDivElement>;

  @Input() points: TrackingInlineMapPoint[] = [];
  @Input() height = 280;

  private map?: L.Map;
  private markerLayer?: L.LayerGroup;
  private routeLayer?: L.Polyline;
  private readonly vehicleIcon = L.divIcon({
    className: 'vehicle-marker-wrap',
    html: '<span class="vehicle-marker-icon pi pi-truck" aria-hidden="true"></span>',
    iconSize: [28, 28],
    iconAnchor: [14, 14]
  });

  ngAfterViewInit(): void {
    this.initMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['points'] || changes['height']) && this.map) {
      setTimeout(() => this.renderMap(), 0);
    }
  }

  ngOnDestroy(): void {
    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }
  }

  private initMap(): void {
    if (!this.mapHost?.nativeElement || this.map) {
      return;
    }

    this.map = L.map(this.mapHost.nativeElement, {
      center: [20.5937, 78.9629],
      zoom: 5,
      scrollWheelZoom: false,
      zoomControl: true,
      attributionControl: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap'
    }).addTo(this.map);

    this.renderMap();
  }

  private renderMap(): void {
    if (!this.map) {
      return;
    }

    this.markerLayer?.remove();
    this.routeLayer?.remove();

    const validPoints = (this.points || []).filter((point) =>
      Number.isFinite(Number(point?.lat)) && Number.isFinite(Number(point?.lng))
    );

    if (!validPoints.length) {
      this.map.setView([20.5937, 78.9629], 5);
      return;
    }

    this.markerLayer = L.layerGroup().addTo(this.map);

    const lineCoordinates = validPoints.map((point) => [point.lat, point.lng] as [number, number]);

    if (lineCoordinates.length > 1) {
      this.routeLayer = L.polyline(lineCoordinates, {
        color: '#1d4ed8',
        weight: 4,
        opacity: 0.9
      }).addTo(this.map);
    }

    validPoints.forEach((point, index) => {
      const isStart = index === 0;
      const isEnd = index === validPoints.length - 1;
      const color = isStart ? '#16a34a' : '#0ea5e9';

      const label = point.label || (isStart ? 'Start' : isEnd ? 'Current Vehicle' : `Point ${index + 1}`);

      if (isEnd) {
        const vehicleMarker = L.marker([point.lat, point.lng], { icon: this.vehicleIcon, zIndexOffset: 600 });
        vehicleMarker.bindTooltip(label, { direction: 'top', offset: [0, -10], opacity: 0.95 });
        vehicleMarker.addTo(this.markerLayer as L.LayerGroup);
        return;
      }

      const marker = L.circleMarker([point.lat, point.lng], {
        radius: 7,
        color,
        weight: 2,
        fillColor: '#ffffff',
        fillOpacity: 1
      });

      marker.bindTooltip(label, { direction: 'top', offset: [0, -6], opacity: 0.95 });
      marker.addTo(this.markerLayer as L.LayerGroup);
    });

    const bounds = L.latLngBounds(lineCoordinates);
    this.map.fitBounds(bounds, { padding: [24, 24], maxZoom: 11 });
    setTimeout(() => this.map?.invalidateSize(), 80);
  }
}
