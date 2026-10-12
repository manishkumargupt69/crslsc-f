// src/app/pages/tracking/components/vehicle-card/vehicle-card.component.ts

import {
  Component, Input, Output, EventEmitter,
  ChangeDetectionStrategy, OnInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { MenuModule } from 'primeng/menu';
import { OverlayPanelModule } from 'primeng/overlaypanel';
import { MenuItem } from 'primeng/api';
import {
  Vehicle, VehicleAlert,
  GPS_STATUS_COLORS
} from '@/pages/gps-data/tracking/tracking.model';

@Component({
  selector: 'app-vehicle-card',
  standalone: true,
  imports: [CommonModule, ButtonModule, TagModule, TooltipModule, MenuModule, OverlayPanelModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vehicle-card.component.html',
  styleUrls: ['./vehicle-card.component.scss']
})
export class VehicleCardComponent implements OnInit {
  @Input({ required: true }) vehicle!: Vehicle;
  @Input() selected = false;

  @Output() vehicleSelect = new EventEmitter<Vehicle>();
  @Output() detailOpen = new EventEmitter<Vehicle>();
  @Output() playbackOpen = new EventEmitter<Vehicle>();
  @Output() liveOpen = new EventEmitter<Vehicle>();

  menuItems: MenuItem[] = [];

  // Mock 24h alerts — replace with real API data
  readonly mockAlerts: VehicleAlert[] = [
    { id: 1, type: 'Overspeed',  message: 'Speed exceeded 80 km/h (95 km/h)',      timestamp: '23 Mar 26, 05:32 AM', location: 'Sion, Mumbai', severity: 'high'   },
    { id: 2, type: 'Geofence',   message: 'Exited geofence — APM Chowk Zone',      timestamp: '23 Mar 26, 08:14 AM', location: 'Dadar, Mumbai', severity: 'medium' },
    { id: 3, type: 'Stoppage',   message: 'Unexpected stoppage > 30 min',           timestamp: '23 Mar 26, 11:05 AM', location: 'Worli, Mumbai', severity: 'low'    },
    { id: 4, type: 'Ignition',   message: 'Ignition ON detected outside schedule',  timestamp: '23 Mar 26, 06:47 AM', location: 'Lower Parel',   severity: 'medium' },
    { id: 5, type: 'Offline',    message: 'GPS signal lost for > 15 min',           timestamp: '23 Mar 26, 09:22 AM', location: 'Kurla, Mumbai', severity: 'high'   }
  ];

  get alerts(): VehicleAlert[] {
    return this.vehicle.alerts ?? this.mockAlerts.slice(0, this.vehicle.alertCount ?? 0);
  }

  ngOnInit(): void {
    this.menuItems = [
      { label: 'View on Map',        icon: 'pi pi-map-marker', command: () => this.vehicleSelect.emit(this.vehicle) },
      { label: 'Playback / History', icon: 'pi pi-history',    command: () => this.playbackOpen.emit(this.vehicle)  },
      { separator: true },
      { label: 'Vehicle Details',    icon: 'pi pi-info-circle', command: () => {} },
      { label: 'Share Location',     icon: 'pi pi-share-alt',   command: () => {} }
    ];
  }

  onCardClick(): void { this.vehicleSelect.emit(this.vehicle); }

  getGpsStatusColor(): string { return GPS_STATUS_COLORS[this.vehicle.gpsStatus] ?? '#4b5563'; }

  getStatusSeverity(): 'success' | 'warn' | 'danger' | 'secondary' | 'info' {
    switch (this.vehicle.status) {
      case 'Running':     return 'success';
      case 'Stopped':     return 'danger';
      case 'Offline':     return 'warn';
      case 'Maintenance': return 'info';
      default:            return 'secondary';
    }
  }

  getGpsSeverity(): 'success' | 'warn' | 'danger' | 'secondary' | 'info' {
    switch (this.vehicle.gpsStatus) {
      case 'Running':  return 'success';
      case 'Stopped': return 'danger';
      case 'Offline': return 'info';
      case 'No GPS':      return 'warn';
      default:        return 'secondary';
    }
  }

  getAlertSeverityClass(severity: string): string {
    switch (severity) {
      case 'high':   return 'alert-high';
      case 'medium': return 'alert-medium';
      case 'low':    return 'alert-low';
      default:       return '';
    }
  }

  getAlertTypeIcon(type: string): string {
    switch (type) {
      case 'Overspeed':  return 'pi-gauge';
      case 'Geofence':   return 'pi-map';
      case 'Ignition':   return 'pi-bolt';
      case 'Stoppage':   return 'pi-stop-circle';
      case 'Offline':    return 'pi-times-circle';
      case 'Idle':       return 'pi-pause';
      default:           return 'pi-bell';
    }
  }
}
