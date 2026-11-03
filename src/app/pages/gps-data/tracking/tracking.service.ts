import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { delay, map, catchError, shareReplay, tap, switchMap } from 'rxjs/operators';
import {
  VehicleActivityDetails,
  VehicleActivityItem,
  VehicleActivitySummary,
  Vehicle, PlaybackSession, VehicleEvent, TrackPoint,
  VehicleSummary, TrackingFilter, VehicleStatus, GpsStatus,
  ApiPlaybackRequest, ApiPlaybackResponse,
  ApiJourneyDetailsRequest, ApiJourneyDetailsResponse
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

  private apiResponse$: Observable<ApiResponse> | null = null;

  constructor(private apiClient: ApiClientService) {}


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
    return this.getTrackingData().pipe(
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
    return this.getTrackingData().pipe(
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

  getPlaybackData(
    vehicleId: string,
    startDate: Date,
    endDate: Date,
    vehicleNo?: string
  ): Observable<PlaybackSession> {
    return this.getVehicleById(vehicleId).pipe(
      switchMap(vehicle => {
        const resolvedVehicleNo = vehicleNo || vehicle?.vehicleNo || vehicleId;
        const resolvedVehicleId = vehicle?.id ? String(vehicle.id) : String(vehicleId);
        const payload: ApiPlaybackRequest = {
          vehicleId: resolvedVehicleId,
          vehicleNo: resolvedVehicleNo,
          fromDate: this.formatApiDateTime(startDate),
          toDate: this.formatApiDateTime(endDate)
        };

        return this.apiClient.post<ApiPlaybackResponse>(TRACKING_ENDPOINTS.PLAYBACK, payload).pipe(
          map(res => this.mapApiPlaybackToSession(res, resolvedVehicleId, resolvedVehicleNo, startDate, endDate, vehicle))
        );
      })
    );
  }

  private mapApiPlaybackToSession(
    res: ApiPlaybackResponse,
    vehicleId: string,
    vehicleNo: string,
    startDate: Date,
    endDate: Date,
    vehicle?: Vehicle
  ): PlaybackSession {
    const rawData: any = (res as any)?.data ?? res;
    const rawPoints: any[] = Array.isArray(rawData)
      ? rawData
      : Array.isArray(rawData?.points)
        ? rawData.points
        : Array.isArray(rawData?.trackPoints)
          ? rawData.trackPoints
          : Array.isArray(rawData?.history)
            ? rawData.history
            : Array.isArray(rawData?.route)
              ? rawData.route
              : Array.isArray(rawData?.records)
                ? rawData.records
                : [];

    const points: TrackPoint[] = [];
    for (const p of rawPoints) {
      const lat = Number(p.lat ?? p.latitude);
      const lng = Number(p.lng ?? p.longitude ?? p.lon);
      if (Number.isNaN(lat) || Number.isNaN(lng)) continue;

      const rawSpeed = p.speed ?? p.spd ?? 0;
      const speed = typeof rawSpeed === 'number' ? rawSpeed : parseFloat(String(rawSpeed)) || 0;
      const rawIgnition = p.ignition ?? p.acc ?? p.engineStatus;
      const ignition = rawIgnition !== undefined
        ? Boolean(rawIgnition && rawIgnition !== '0' && rawIgnition !== 'false')
        : speed > 0;

      let eventType: 'running' | 'stopped' | 'idle' = p.eventType ?? p.status;
      if (!['running', 'stopped', 'idle'].includes(eventType)) {
        eventType = speed > 0 ? 'running' : (ignition ? 'idle' : 'stopped');
      }

      const rawTime = p.timestamp ?? p.gpsTime ?? p.deviceTime ?? p.dateTime ?? p.time ?? p.date;
      const timestamp = rawTime ? new Date(rawTime) : new Date();

      points.push({
        lat,
        lng,
        timestamp,
        speed,
        ignition,
        eventType,
        location: p.location || p.address || ''
      });
    }

    const summary = rawData?.summary ?? rawData;
    let totalDistance = Number(
      summary?.totalDistance ??
      summary?.distance ??
      rawData?.totalDistance ??
      rawData?.distance ??
      0
    );

    if (!totalDistance && points.length > 1) {
      totalDistance = this.calculatePointsDistance(points);
    }

    const runningTime = String(
      summary?.runningTime ??
      rawData?.runningTime ??
      summary?.running_time ??
      ''
    ).trim();

    const stoppedTime = String(
      summary?.stoppedTime ??
      rawData?.stoppedTime ??
      summary?.stopped_time ??
      ''
    ).trim();

    const rawEvents = Array.isArray(rawData?.events) ? rawData.events : [];
    const events: VehicleEvent[] = rawEvents.map((e: any, index: number) => ({
      id: Number(e.id ?? index + 1),
      type: (e.type || 'movement') as any,
      timestamp: e.timestamp ?? e.gpsTime ?? '',
      duration: e.duration,
      distance: e.distance,
      location: e.location || e.address || '',
      description: e.description || '',
      stopNumber: e.stopNumber
    }));

    return {
      vehicleId: rawData?.vehicleId ? String(rawData.vehicleId) : vehicleId,
      vehicleNo: rawData?.vehicleNo || vehicleNo,
      startDate: rawData?.fromDate ? new Date(rawData.fromDate) : startDate,
      endDate: rawData?.toDate ? new Date(rawData.toDate) : endDate,
      points,
      runningTime: runningTime || (points.length ? this.calculatePointsRunningTime(points) : '0h 0m'),
      totalDistance: Math.round(totalDistance * 10) / 10,
      stoppedTime: stoppedTime || (points.length ? this.calculatePointsStoppedTime(points) : '0h 0m'),
      events
    };
  }

  private calculatePointsDistance(points: TrackPoint[]): number {
    const toRad = (d: number) => (d * Math.PI) / 180;
    let dist = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      const dLat = toRad(p2.lat - p1.lat);
      const dLng = toRad(p2.lng - p1.lng);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(p1.lat)) * Math.cos(toRad(p2.lat)) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      dist += 6371 * c;
    }
    return Math.round(dist * 10) / 10;
  }

  private calculatePointsRunningTime(points: TrackPoint[]): string {
    let runningMs = 0;
    for (let i = 0; i < points.length - 1; i++) {
      if (points[i].eventType === 'running' || points[i].speed > 0) {
        const diff = Math.max(0, points[i + 1].timestamp.getTime() - points[i].timestamp.getTime());
        if (diff < 3600000) runningMs += diff;
      }
    }
    const mins = Math.floor(runningMs / 60000);
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m`;
  }

  private calculatePointsStoppedTime(points: TrackPoint[]): string {
    let stoppedMs = 0;
    for (let i = 0; i < points.length - 1; i++) {
      if (points[i].eventType === 'stopped' || points[i].speed === 0) {
        const diff = Math.max(0, points[i + 1].timestamp.getTime() - points[i].timestamp.getTime());
        if (diff < 3600000) stoppedMs += diff;
      }
    }
    const mins = Math.floor(stoppedMs / 60000);
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m`;
  }

  private formatApiDateTime(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    const y = date.getFullYear();
    const m = pad(date.getMonth() + 1);
    const d = pad(date.getDate());
    const hh = pad(date.getHours());
    const mm = pad(date.getMinutes());
    const ss = pad(date.getSeconds());
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }

  getVehicleActivityDetails(vehicleId: string, startDate: Date, endDate: Date): Observable<VehicleActivityDetails> {
    return this.getVehicleById(vehicleId).pipe(
      switchMap(vehicle => {
        const resolvedVehicleNo = vehicle?.vehicleNo || vehicleId;
        const resolvedVehicleId = vehicle?.id ? String(vehicle.id) : String(vehicleId);
        const payload: ApiJourneyDetailsRequest = {
          vehicleId: resolvedVehicleId,
          vehicleNo: resolvedVehicleNo,
          fromDate: this.formatApiDateTime(startDate),
          toDate: this.formatApiDateTime(endDate)
        };

        return this.apiClient.post<ApiJourneyDetailsResponse>(TRACKING_ENDPOINTS.JOURNEY_DETAILS, payload).pipe(
          map(res => this.mapApiJourneyToDetails(res, resolvedVehicleId, resolvedVehicleNo, startDate, endDate, vehicle)),
          catchError(err => {
            console.error('Failed to load journey details from API:', err);
            return of({
              vehicleId: resolvedVehicleId,
              vehicleNo: resolvedVehicleNo,
              fromDate: startDate,
              toDate: endDate,
              summary: {
                runningTime: vehicle?.runningTime?.trim() || '0h 0m',
                totalDistance: vehicle?.totalDistance ? `${vehicle.totalDistance} KM` : '0 KM',
                stoppedTime: vehicle?.stoppedTime?.trim() || '0h 0m',
                alertCount: 0,
                movementCount: 0,
                stoppageCount: 0
              },
              items: []
            });
          })
        );
      })
    );
  }

  private mapApiJourneyToDetails(
    res: ApiJourneyDetailsResponse,
    vehicleId: string,
    vehicleNo: string,
    startDate: Date,
    endDate: Date,
    vehicle?: Vehicle
  ): VehicleActivityDetails {
    const rawData: any = (res as any)?.data ?? res;
    const rawItems: any[] = Array.isArray(rawData)
      ? rawData
      : Array.isArray(rawData?.items)
        ? rawData.items
        : Array.isArray(rawData?.details)
          ? rawData.details
          : Array.isArray(rawData?.activities)
            ? rawData.activities
            : Array.isArray(rawData?.records)
              ? rawData.records
              : Array.isArray(rawData?.history)
                ? rawData.history
                : Array.isArray(rawData?.events)
                  ? rawData.events
                  : [];

    const items: VehicleActivityItem[] = rawItems.map((item, idx) => {
      let rawType = String(item.type || '').toLowerCase();
      let type: 'movement' | 'stoppage' | 'alert' = 'movement';
      if (['stopped', 'stop', 'stoppage', 'parked', 'idle'].some(t => rawType.includes(t))) {
        type = 'stoppage';
      } else if (['alert', 'warning', 'alarm', 'overspeed', 'fence', 'sos'].some(t => rawType.includes(t)) || item.isAlert) {
        type = 'alert';
      } else if (['running', 'run', 'move', 'movement', 'transit'].some(t => rawType.includes(t))) {
        type = 'movement';
      } else if (item.speed !== undefined) {
        type = Number(item.speed) > 0 ? 'movement' : 'stoppage';
      }

      const duration = item.duration || item.durationText || item.timeSpent ||
        (item.durationMinutes ? `${item.durationMinutes}m` : undefined);

      const rawDist = item.distance ?? item.dist;
      const distance = rawDist !== undefined && rawDist !== null && rawDist !== ''
        ? (typeof rawDist === 'number' ? `${rawDist} KM` : String(rawDist).endsWith('KM') ? String(rawDist) : `${rawDist} KM`)
        : undefined;

      const location = item.location || item.address || item.poi || '';

      const title = item.title || (
        type === 'movement'
          ? (duration ? `Ran for ${duration}` : 'Vehicle Movement')
          : type === 'stoppage'
            ? (duration ? `Stopped for ${duration}` : 'Vehicle Stoppage')
            : (item.alertName || item.message || 'Alert detected')
      );

      const subtitle = item.subtitle || location || '';
      const rawTimestamp = item.timestamp || item.dateTime || item.date || item.gpsTime || item.time;
      const timestamp = rawTimestamp ? String(rawTimestamp) : '';

      return {
        id: Number(item.id ?? idx + 1),
        type,
        title,
        subtitle,
        timestamp,
        duration,
        distance,
        location
      };
    });

    const movementCount = items.filter(i => i.type === 'movement').length;
    const stoppageCount = items.filter(i => i.type === 'stoppage').length;
    const alertCount = items.filter(i => i.type === 'alert').length;

    const summaryObj = rawData?.summary ?? rawData;
    const totalDistRaw = summaryObj?.totalDistance ?? summaryObj?.distance ?? vehicle?.totalDistance;
    const totalDistance = totalDistRaw !== undefined && totalDistRaw !== null && totalDistRaw !== ''
      ? (typeof totalDistRaw === 'number' ? `${totalDistRaw} KM` : String(totalDistRaw).endsWith('KM') ? String(totalDistRaw) : `${totalDistRaw} KM`)
      : '0 KM';

    const summary: VehicleActivitySummary = {
      runningTime: summaryObj?.runningTime?.trim() || vehicle?.runningTime?.trim() || '0h 0m',
      totalDistance,
      stoppedTime: summaryObj?.stoppedTime?.trim() || vehicle?.stoppedTime?.trim() || '0h 0m',
      alertCount: Number(summaryObj?.alertCount ?? alertCount),
      movementCount: Number(summaryObj?.movementCount ?? movementCount),
      stoppageCount: Number(summaryObj?.stoppageCount ?? stoppageCount)
    };

    return {
      vehicleId: rawData?.vehicleId || vehicleId,
      vehicleNo: rawData?.vehicleNo || vehicleNo,
      fromDate: rawData?.fromDate ? new Date(rawData.fromDate) : startDate,
      toDate: rawData?.toDate ? new Date(rawData.toDate) : endDate,
      summary,
      items
    };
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
}

