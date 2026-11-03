import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  VehicleActivityDetails,
  PlaybackSession,
  TrackingFilter,
  Vehicle,
  VehicleSummary
} from '@/pages/gps-data/tracking/tracking.model';
import { TrackingService } from '@/pages/gps-data/tracking/tracking.service';

@Injectable()
export class TrackingFacade {
  private readonly trackingService = inject(TrackingService);

  getVehicles(): Observable<Vehicle[]> {
    return this.trackingService.getVehicles();
  }

  getVehicleSummary(): Observable<VehicleSummary> {
    return this.trackingService.getVehicleSummary();
  }

  getDropdownOptions(): Observable<{
    customers: string[];
    owners: string[];
    gpsProviders: string[];
    segments: string[];
    fleets: string[];
  }> {
    return this.trackingService.getDropdownOptions();
  }

  getPlaybackData(vehicleId: string, startDate: Date, endDate: Date, vehicleNo?: string): Observable<PlaybackSession> {
    return this.trackingService.getPlaybackData(vehicleId, startDate, endDate, vehicleNo);
  }

  getVehicleActivityDetails(vehicleId: string, startDate: Date, endDate: Date): Observable<VehicleActivityDetails> {
    return this.trackingService.getVehicleActivityDetails(vehicleId, startDate, endDate);
  }

  refreshLiveTracking(): Observable<unknown> {
    return this.trackingService.getTrackingData(true);
  }

  getFilteredVehicles(filter: Partial<TrackingFilter>): Observable<Vehicle[]> {
    return this.trackingService.getFilteredVehicles(filter);
  }
}
