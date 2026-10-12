import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { delay, map, catchError, shareReplay, tap } from 'rxjs/operators';
import {
  VehicleActivityDetails,
  VehicleActivityItem,
  Vehicle, PlaybackSession, VehicleEvent, TrackPoint,
  VehicleSummary, TrackingFilter, VehicleStatus, GpsStatus
} from './tracking.model';
import { ApiClientService } from '@/core/api/api-client.service';
import { TRACKING_ENDPOINTS } from '@/apiEndPoint';


// ─── Raw API shapes ────────────────────────────────────────────────────────────
interface ApiVehicle {
  id: string;
  vehicleNo: string;
  status: string;           // raw string from API — cast to VehicleStatus in mapper
  lat: number;
  lng: number;
  speed: number;
  ignition: boolean;
  heading: number;
  vehicleType: string;
  segment: string;
  vehicleStatus: string;
  fleet: string;
  owner: string;
  customerName: string;
  statusDate: string;
  gpsProvider: string;
  gpsStatus: string;        // raw string from API — cast to GpsStatus in mapper
  gpsDateTime: string;
  receivedDateTime: string;
  lastLocationTime: string;
  address: string;
  driver: string;
  driverMobile: string;
  tripStatus: string;
  lastUpdate: string;
  stoppedSince: string | null;
  alertCount: number;
  poi?: string;
  insidePoi?: boolean;
  totalDistance?: number;
  runningTime?: string;
  stoppedTime?: string;
}

interface ApiSummary {
  total: number;
  withGPS: number;
  withoutGPS: number;
  running: number;
  stopped: number;
  idle: number;
  offline: number;
}

interface ApiResponse {
  status: string;
  message: string;
  data: {
    summary: ApiSummary;
    vehicles: ApiVehicle[];
  };
}

// Valid values for each union type — used to safely cast API strings
const VALID_GPS_STATUSES      = new Set<GpsStatus>(['Running', 'Stopped', 'No GPS', 'Offline']);
// ──────────────────────────────────────────────────────────────────────────────


@Injectable({ providedIn: 'root' })
export class TrackingService {

  private apiResponse$: Observable<ApiResponse> = {} as Observable<ApiResponse>;


  constructor(private apiClient: ApiClientService) {
    this.getTrackingData(true);
  }


 getTrackingData(forceRefresh = false): Observable<ApiResponse> {
  if (!this.apiResponse$ || forceRefresh) {
    this.apiResponse$ = this.apiClient
      .get<ApiResponse>(TRACKING_ENDPOINTS.GET_ALL)
      .pipe(
        catchError(err => throwError(() => err)),
        shareReplay({ bufferSize: 1, refCount: true })
      );
  }
  return this.apiResponse$;
}

  // ─── Mapping helpers ──────────────────────────────────────────────────────

  private toVehicleStatus(raw: string): VehicleStatus {
    return (raw ?? '').trim() || 'Unknown';
  }

  /** Safely casts an API gpsStatus string to GpsStatus, defaulting to 'No GPS'. */
  private toGpsStatus(raw: string): GpsStatus {
    const normalised = raw as GpsStatus;
    return VALID_GPS_STATUSES.has(normalised) ? normalised : 'No GPS';
  }

  private mapApiVehicle(v: ApiVehicle): Vehicle {
    return {
      id:               v.id,
      vehicleNo:        v.vehicleNo,
      lat:              v.lat,
      lng:              v.lng,
      speed:            v.speed,
      ignition:         v.ignition,
      heading:          v.heading,
      vehicleType:      v.vehicleType   || '',
      segment:          v.segment       || '',
      status:           this.toVehicleStatus(v.status),
      fleet:            v.fleet         || '',
      owner:            v.owner         || '',
      customerName:     v.customerName  || '',
      statusDate:       v.statusDate,
      gpsProvider:      v.gpsProvider   || '',
      gpsStatus:        this.toGpsStatus(v.gpsStatus),
      gpsDateTime:      v.gpsDateTime,
      receivedDateTime: v.receivedDateTime,
      lastLocationTime: v.lastLocationTime,
      address:          v.address,
      poi:              v.poi           || '',
      insidePoi:        v.insidePoi     ?? false,
      driver:           v.driver        || '',
      driverMobile:     v.driverMobile  || '',
      tripStatus:       v.tripStatus    || '',
      lastUpdate:       v.lastUpdate,
      stoppedSince:     v.stoppedSince  ?? undefined,
      alertCount:       v.alertCount    ?? 0,
      totalDistance:    v.totalDistance ?? 0,
      runningTime:      v.runningTime   || '',
      stoppedTime:      v.stoppedTime   || '',
    };
  }

  private mapApiSummary(s: ApiSummary): VehicleSummary {
    return {
      totalVehicles: s.total,
      withGps:       s.withGPS,
      withoutGps:    s.withoutGPS,
      running:       s.running,
      stopped:       s.stopped,
      idle:          s.idle     ?? 0,
      offline:       s.offline,
      onMaintenance: 0,
    };
  }

  private computeSummaryFromMock(): VehicleSummary {
    const all = this.MOCK_VEHICLES;
    return {
      totalVehicles: all.length,
      withGps:       all.filter(v => v.gpsStatus !== 'No GPS').length,
      withoutGps:    all.filter(v => v.gpsStatus === 'No GPS').length,
      running:       all.filter(v => v.status === 'Running').length,
      stopped:       all.filter(v => v.status === 'Stopped').length,
      idle:          all.filter(v => v.status === 'Idle').length,
      offline:       all.filter(v => v.status === 'Offline').length,
      onMaintenance: all.filter(v => v.status === 'Maintenance').length,
    };
  }

  // ─── Public API methods ───────────────────────────────────────────────────

  /** Returns the vehicle list derived from the shared cached API call. */
  getVehicles(): Observable<Vehicle[]> {
    return this.apiResponse$.pipe(
      map(res => {
        if (Array.isArray(res?.data?.vehicles)) {
          return res.data.vehicles.map(v => this.mapApiVehicle(v));
        }
        console.warn('TrackingService: vehicles array missing in response, using mock');
        return this.MOCK_VEHICLES;
      }),
      catchError(err => {
        console.error('TrackingService: getVehicles() falling back to mock data', err);
        return of(this.MOCK_VEHICLES).pipe(delay(200));
      })
    );
  }

  /**
   * Returns the vehicle summary derived from the SAME shared API call.
   * No second HTTP request is made — summary comes from data.summary
   * in the cached response.
   */
  getVehicleSummary(): Observable<VehicleSummary> {
    return this.apiResponse$.pipe(
      map(res => {
        if (res?.data?.summary) {
          return this.mapApiSummary(res.data.summary);
        }
        console.warn('TrackingService: summary missing in response, computing from mock');
        return this.computeSummaryFromMock();
      }),
      catchError(err => {
        console.error('TrackingService: getVehicleSummary() falling back to mock data', err);
        return of(this.computeSummaryFromMock()).pipe(delay(100));
      })
    );
  }

  getFilteredVehicles(filter: Partial<TrackingFilter>): Observable<Vehicle[]> {
    return this.getVehicles().pipe(
      map(vehicles => vehicles.filter(v => {
        if (filter.vehicleNo     && !v.vehicleNo.toLowerCase().includes(filter.vehicleNo.toLowerCase())) return false;
        if (filter.customerName  && filter.customerName  !== 'All' && v.customerName  !== filter.customerName)  return false;
        if (filter.owner         && filter.owner         !== 'All' && v.owner         !== filter.owner)         return false;
        if (filter.gpsProvider   && filter.gpsProvider   !== 'All' && v.gpsProvider   !== filter.gpsProvider)   return false;
        if (filter.runningStatus && filter.runningStatus !== 'All' && v.status         !== filter.runningStatus) return false;
        if (filter.segment       && filter.segment       !== 'All' && v.segment        !== filter.segment)       return false;
        if (filter.fleet         && filter.fleet         !== 'All' && v.fleet          !== filter.fleet)         return false;
        return true;
      }))
    );
  }

  getDropdownOptions(): Observable<{
    customers: string[]; owners: string[];
    gpsProviders: string[]; segments: string[]; fleets: string[];
  }> {
    return this.getVehicles().pipe(
      map(all => {
        const uniq = (arr: string[]) => ['All', ...Array.from(new Set(arr)).filter(Boolean)];
        return {
          customers:    uniq(all.map(v => v.customerName)),
          owners:       uniq(all.map(v => v.owner)),
          gpsProviders: uniq(all.map(v => v.gpsProvider)),
          segments:     uniq(all.map(v => v.segment)),
          fleets:       uniq(all.map(v => v.fleet)),
        };
      })
    );
  }

  getVehicleById(id: string): Observable<Vehicle | undefined> {
    return this.getVehicles().pipe(
      map(vehicles => vehicles.find(v => v.id === id))
    );
  }

  getPlaybackData(vehicleId: string, startDate: Date, endDate: Date): Observable<PlaybackSession> {
    return this.getVehicleById(vehicleId).pipe(
      map(vehicle => ({
        vehicleId,
        vehicleNo:     vehicle?.vehicleNo ?? '',
        startDate,
        endDate,
        points:        this.generateMockRoutePoints(vehicle?.lat ?? 19.0260, vehicle?.lng ?? 72.8957),
        runningTime:   '3h 18m',
        totalDistance: 113.9,
        stoppedTime:   '20h 41m',
        events:        this.getMockEvents()
      }))
    );
  }

  getVehicleActivityDetails(vehicleId: string, startDate: Date, endDate: Date): Observable<VehicleActivityDetails> {
    return this.getVehicleById(vehicleId).pipe(
      map(vehicle => {
        const items = this.buildMockActivityItems(startDate, endDate);
        return {
          vehicleId,
          vehicleNo: vehicle?.vehicleNo ?? '',
          fromDate: startDate,
          toDate: endDate,
          summary: {
            runningTime: '3h 18m',
            totalDistance: '113.9 KM',
            stoppedTime: '20h 41m',
            alertCount: items.filter(item => item.type === 'alert').length,
            movementCount: items.filter(item => item.type === 'movement').length,
            stoppageCount: items.filter(item => item.type === 'stoppage').length
          },
          items
        };
      }),
      delay(180)
    );
  }

  // ─── Mock data ────────────────────────────────────────────────────────────

  private readonly MOCK_VEHICLES: Vehicle[] = [
    {
      id: '1', vehicleNo: 'MH04JU5257', status: 'Stopped',
      lat: 19.0260, lng: 72.8957, speed: 0, ignition: false, heading: 45,
      vehicleType: 'Four Wheeler', segment: 'MSIL-OWN',
      fleet: 'MSIL B TR', owner: 'APML', customerName: 'Maruti Suzuki',
      statusDate: '23 Mar 26, 10:56 AM',
      gpsProvider: 'Axestrack', gpsStatus: 'Stopped',
      gpsDateTime: '23 Mar 26, 10:29 AM', receivedDateTime: '23 Mar 26, 10:29 AM',
      lastLocationTime: '23 Mar 26, 10:29 AM',
      address: 'APM Chowk, Dadar, Mumbai, Maharashtra',
      poi: 'APM Chowk', insidePoi: true,
      driver: 'HARI MANDAL', driverMobile: '9867132720',
      tripStatus: 'NA', lastUpdate: '20 Mar 2026 10:04',
      stoppedSince: '00 hrs:12 min', totalDistance: 113.9,
      runningTime: '3h 18m', stoppedTime: '20h 41m', alertCount: 0
    },
    {
      id: '2', vehicleNo: 'MH04JU5701', status: 'Running',
      lat: 19.0596, lng: 72.8295, speed: 52, ignition: true, heading: 90,
      vehicleType: 'Trailer', segment: 'MSIL-OWN',
      fleet: 'MSIL A TR', owner: 'APML', customerName: 'Maruti Suzuki',
      statusDate: '23 Mar 26, 10:15 AM',
      gpsProvider: 'Axestrack', gpsStatus: 'Running',
      gpsDateTime: '23 Mar 26, 10:15 AM', receivedDateTime: '23 Mar 26, 10:15 AM',
      lastLocationTime: '23 Mar 26, 10:15 AM',
      address: 'LBS Marg, Kurla West, Mumbai, Maharashtra',
      driver: 'RAVI KUMAR', driverMobile: '9823456789',
      tripStatus: 'In Transit', lastUpdate: '20 Mar 2026 10:15',
      totalDistance: 45.2, runningTime: '1h 20m', stoppedTime: '30m'
    },
    {
      id: '3', vehicleNo: 'MH01AB1234', status: 'Idle',
      lat: 19.0544, lng: 72.8402, speed: 0, ignition: true, heading: 180,
      vehicleType: 'Four Wheeler', segment: 'MSIL-MKT',
      fleet: 'MSIL C', owner: 'Vendor', customerName: 'Tata Motors',
      statusDate: '23 Mar 26, 10:10 AM',
      gpsProvider: 'Intellitrack', gpsStatus: 'Running',
      gpsDateTime: '23 Mar 26, 10:10 AM', receivedDateTime: '23 Mar 26, 10:10 AM',
      lastLocationTime: '23 Mar 26, 10:10 AM',
      address: 'Bandra East BKC, Mumbai, Maharashtra',
      driver: 'SURESH PATIL', driverMobile: '9812345678',
      tripStatus: 'Loading', lastUpdate: '20 Mar 2026 10:10',
      stoppedSince: '00 hrs:25 min', alertCount: 2
    }
  ];

  private generateMockRoutePoints(startLat: number, startLng: number): TrackPoint[] {
    const points: TrackPoint[] = [];
    const baseTime = new Date(); baseTime.setHours(0, 0, 0, 0);
    const wp = [
      { lat: startLat, lng: startLng },
      { lat: startLat - 0.008, lng: startLng + 0.018 },
      { lat: startLat - 0.018, lng: startLng + 0.038 },
      { lat: startLat - 0.028, lng: startLng + 0.062 },
      { lat: startLat - 0.035, lng: startLng + 0.090 },
      { lat: startLat - 0.038, lng: startLng + 0.120 },
      { lat: startLat - 0.032, lng: startLng + 0.148 },
      { lat: startLat - 0.022, lng: startLng + 0.172 },
      { lat: startLat - 0.008, lng: startLng + 0.195 },
      { lat: startLat + 0.005, lng: startLng + 0.210 }
    ];
    let min = 0;
    for (let i = 0; i < wp.length - 1; i++) {
      const from = wp[i], to = wp[i + 1], stop = i === 2 || i === 5;
      const steps = stop ? 30 : 20, spd = stop ? 0 : Math.floor(30 + Math.random() * 45);
      const evType = stop ? 'stopped' : (i % 4 === 3 ? 'idle' : 'running');
      for (let j = 0; j < steps; j++) {
        const r = j / steps, jt = 0.0002;
        points.push({
          lat: from.lat + (to.lat - from.lat) * r + (Math.random() - 0.5) * jt,
          lng: from.lng + (to.lng - from.lng) * r + (Math.random() - 0.5) * jt,
          timestamp: new Date(baseTime.getTime() + min * 60000),
          speed: stop ? 0 : spd + Math.floor((Math.random() - 0.5) * 10),
          ignition: !stop, eventType: evType as 'running' | 'stopped' | 'idle',
          location: `Waypoint ${i + 1}`
        });
        min += stop ? 4 : 1.5;
      }
    }
    return points;
  }

  private buildMockActivityItems(startDate: Date, endDate: Date): VehicleActivityItem[] {
    const end = endDate.getTime();
    const span = Math.max(end - startDate.getTime(), 60 * 60 * 1000);
    const makeTime = (ratio: number) => new Date(end - span * ratio);

    return [
      {
        id: 1,
        type: 'movement',
        title: 'Ran for 1 Hour 23 Mins',
        subtitle: 'APM Chowk to Navi Mumbai route',
        timestamp: this.formatActivityTimestamp(makeTime(0.15)),
        duration: '1h 23m',
        distance: '55 KM',
        location: 'APM Chowk, Mumbai'
      },
      {
        id: 2,
        type: 'stoppage',
        title: 'Stopped for 2 Hours 58 Mins',
        subtitle: 'Vehicle remained inside POI',
        timestamp: this.formatActivityTimestamp(makeTime(0.38)),
        duration: '2h 58m',
        location: 'Lower Parel Bridge, Mumbai'
      },
      {
        id: 3,
        type: 'alert',
        title: 'Overspeed alert detected',
        subtitle: 'Speed crossed 82 km/h',
        timestamp: this.formatActivityTimestamp(makeTime(0.52)),
        location: 'Eastern Express Highway, Mumbai'
      },
      {
        id: 4,
        type: 'movement',
        title: 'Ran for 42 Mins',
        subtitle: 'Short city movement',
        timestamp: this.formatActivityTimestamp(makeTime(0.7)),
        duration: '42m',
        distance: '18 KM',
        location: 'Chembur, Mumbai'
      },
      {
        id: 5,
        type: 'alert',
        title: 'GPS offline alert',
        subtitle: 'Device lost connectivity for 14 mins',
        timestamp: this.formatActivityTimestamp(makeTime(0.86)),
        location: 'Kurla West, Mumbai'
      }
    ];
  }

  private formatActivityTimestamp(value: Date): string {
    return value.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  private getMockEvents(): VehicleEvent[] {
    return [
      { id: 1, type: 'movement', timestamp: '19th Mar, 2026 15:00 PM', duration: '1 Hour, 23 Mins', distance: 55, location: 'APM Chowk#Inside POI', description: 'Ran for 1 Hour, 23 Mins' },
      { id: 2, type: 'stoppage', timestamp: '19th Mar, 2026 12:02 PM', duration: '2 Hours, 58 Mins', location: 'Lower Parel Bridge, Parel, Mumbai', description: 'Stopped for 2 Hours 58 Mins', stopNumber: 2 },
      { id: 3, type: 'movement', timestamp: '19th Mar, 2026 09:00 AM', duration: '3 Hours, 02 Mins', distance: 38, location: 'Dadar, Mumbai', description: 'Ran for 3 Hours, 02 Mins' },
      { id: 4, type: 'alert', timestamp: '19th Mar, 2026 05:30 AM', location: 'Sion, Mumbai', description: 'Overspeed Alert: 95 km/h' }
    ];
  }
}
