import { Component, Input, Output, EventEmitter, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
const L = (window as any).L;

// ✅ FIX: Configure default marker icons (CRITICAL for NPM installation)
const iconRetinaUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png';
const iconUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png';
const shadowUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png';

const iconDefault = L.icon({
  iconRetinaUrl,
  iconUrl,
  shadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  tooltipAnchor: [16, -28],
  shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = iconDefault;

@Component({
  selector: 'app-map-viewer',
  standalone: true,
  imports: [CommonModule, DialogModule, ButtonModule],
  template: `
    <p-dialog 
      [(visible)]="visible" 
      [modal]="true" 
      [header]="title"
      [style]="{ width: '800px' }"
      [maximizable]="true"
      [resizable]="true"
      (onShow)="onDialogShow()"
      (onHide)="onClose()">

      <!-- Location Info -->
      <div *ngIf="address" class="location-info">
        <i class="pi pi-map-marker" style="color: #1976d2;"></i>
        <div class="info-text">
          <strong> <b>Address:</b> {{ formattedAddress }}</strong>
         </div>
      </div>
      
      <!-- Map Container -->
      <div 
        #mapContainer
        style="width: 100%; height: 450px; background-color: #f0f0f0; border-radius: 4px;">
      </div>

      <ng-template pTemplate="footer">
        <button 
          pButton 
          label="Open in Google Maps" 
          icon="pi pi-external-link"
          class="p-button-text"
          (click)="openInGoogleMaps()"
          [disabled]="!latitude || !longitude">
        </button>
        <button 
          pButton 
          label="Close" 
          icon="pi pi-times"
          (click)="onClose()">
        </button>
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .location-info {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 12px;
      margin-top: 12px;
      background-color: #f5f5f5;
      border-radius: 4px;
    }

    .info-text {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .info-text strong {
      font-size: 14px;
      color: #212121;
    }

    .info-text span {
      font-size: 13px;
      color: #757575;
      word-break: break-word;
    }
  `]
})
export class MapComponent implements OnDestroy {
  @ViewChild('mapContainer') mapContainer!: ElementRef;
  
  @Input() visible = false;
  @Input() latitude!: number;
  @Input() longitude!: number;
  @Input() address = '';
  @Input() title = '';
  
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() close = new EventEmitter<void>();

  private map?: L.Map;

  get formattedAddress(): string {
    if (!this.address) return 'N/A';
    return this.address.replace(/_/g, ' ').replace(/,_/g, ', ');
  }

  onDialogShow() {
    setTimeout(() => this.initMap(), 200);
  }

  initMap() {
    if (!this.mapContainer || !this.latitude || !this.longitude) {
      return;
    }

    const container = this.mapContainer.nativeElement;
    
    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }

    const mapId = 'map-' + Date.now();
    container.id = mapId;

    // Initialize map
    this.map = L.map(mapId, {
      center: [this.latitude, this.longitude],
      zoom: 15,
      scrollWheelZoom: true,
      zoomControl: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19
    }).addTo(this.map);

    // Add marker (uses configured icon from top)
    const marker = L.marker([this.latitude, this.longitude]).addTo(this.map);

    // Add popup
    if (this.address) {
      marker.bindPopup(`<b>${this.formattedAddress}</b>`).openPopup();
    }

    // Force resize
    setTimeout(() => {
      if (this.map) {
        this.map.invalidateSize();
      }
    }, 100);
  }

  openInGoogleMaps(): void {
    if (this.latitude && this.longitude) {
      const url = `https://www.google.com/maps?q=${this.latitude},${this.longitude}`;
      window.open(url, '_blank');
    }
  }

  onClose() {
    this.visible = false;
    this.visibleChange.emit(false);
    this.close.emit();
    
    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }
  }

  ngOnDestroy() {
    if (this.map) {
      this.map.remove();
    }
  }
}