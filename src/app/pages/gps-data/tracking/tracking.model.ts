// src/app/pages/tracking/tracking.model.ts

export type VehicleStatus = string;
export type GpsStatus = 'Running' | 'Stopped' | 'No GPS' | 'Offline';
export type FilterTab = 'All' | 'Running' | 'Stopped' | 'No GPS' | 'Offline';
export type PlaybackSpeed = 1 | 2 | 5 | 10;
export type MapType = 'map' | 'satellite';
export type ActivityTab = 'all' | 'movement' | 'stoppage' | 'alert';
export type ActivityRangePreset = 'yesterday' | 'last24Hours' | 'lastWeek' | 'lastMonth' | 'custom';

export interface Vehicle {
  id: string;
  vehicleNo: string;
  status: VehicleStatus;
  lat: number;
  lng: number;
  speed: number;
  ignition: boolean;
  heading: number;
  alertCount?: number;
  alerts?: VehicleAlert[];

  // ── Section 1: Vehicle Info
  vehicleType: string;
  segment: string;
  fleet: string;
  owner: string;
  customerName: string;
  statusDate: string;

  // ── Section 2: GPS Info
  gpsProvider: string;
  gpsStatus: GpsStatus;
  gpsDateTime: string;
  receivedDateTime: string;
  lastLocationTime: string;
  address: string;
  poi?: string;
  insidePoi?: boolean;

  // ── Section 3: Trip Info
  driver: string;
  driverMobile: string;
  tripNo?: string;
  tripStatus: string;
  lastUpdate: string;
  stoppedSince?: string;
  totalDistance?: number;
  runningTime?: string;
  stoppedTime?: string;
}

export interface VehicleAlert {
  id: number;
  type: 'Overspeed' | 'Geofence' | 'Ignition' | 'Stoppage' | 'Offline' | 'Idle';
  message: string;
  timestamp: string;
  location: string;
  severity: 'high' | 'medium' | 'low';
}

export interface TrackPoint {
  lat: number;
  lng: number;
  timestamp: Date;
  speed: number;
  ignition: boolean;
  location?: string;
  eventType: 'running' | 'stopped' | 'idle';
}

export interface PlaybackProgress {
  progress: number;
  point: TrackPoint;
  coveredKm: number;
  remainingKm: number;
  totalKm: number;
}

export interface PlaybackSession {
  vehicleId: string;
  vehicleNo: string;
  startDate: Date;
  endDate: Date;
  points: TrackPoint[];
  runningTime: string;
  totalDistance: number;
  stoppedTime: string;
  events: VehicleEvent[];
}

export interface VehicleEvent {
  id: number;
  type: 'movement' | 'stoppage' | 'alert' | 'diagnostic';
  timestamp: string;
  duration?: string;
  distance?: number;
  location: string;
  description: string;
  stopNumber?: number;
}

// ─── Playback API Request & Response Shapes ──────────────────────────────────
export interface ApiPlaybackRequest {
  vehicleId: string;
  vehicleNo: string;
  fromDate: string;
  toDate: string;
}

export interface ApiPlaybackTrackPoint {
  lat?: number;
  lng?: number;
  latitude?: number;
  longitude?: number;
  timestamp?: string | Date;
  gpsTime?: string | Date;
  deviceTime?: string | Date;
  speed?: number | string;
  ignition?: boolean | number | string;
  acc?: boolean | number | string;
  heading?: number;
  course?: number;
  eventType?: 'running' | 'stopped' | 'idle' | string;
  status?: string;
  location?: string;
  address?: string;
}

export interface ApiPlaybackEvent {
  id?: number | string;
  type: 'movement' | 'stoppage' | 'alert' | 'diagnostic';
  timestamp: string;
  duration?: string;
  distance?: number;
  location?: string;
  description?: string;
  stopNumber?: number;
}

export interface ApiPlaybackSummary {
  runningTime?: string;
  totalDistance?: number;
  stoppedTime?: string;
  idleTime?: string;
  averageSpeed?: number;
  maxSpeed?: number;
  startLocation?: string;
  endLocation?: string;
}

export interface ApiPlaybackResponse {
  status: string | number;
  message?: string;
  data: {
    vehicleId?: string;
    vehicleNo?: string;
    fromDate?: string;
    toDate?: string;
    summary?: ApiPlaybackSummary;
    runningTime?: string;
    totalDistance?: number;
    stoppedTime?: string;
    points?: ApiPlaybackTrackPoint[];
    trackPoints?: ApiPlaybackTrackPoint[];
    history?: ApiPlaybackTrackPoint[];
    events?: ApiPlaybackEvent[];
  } | ApiPlaybackTrackPoint[];
}

export interface VehicleSummary {
  totalVehicles: number;
  withGps: number;
  withoutGps: number;
  running: number;
  idle: number;
  stopped: number;
  offline: number;
  onMaintenance: number;
}

export interface TrackingFilter {
  vehicleNo: string;
  customerName: string;
  owner: string;
  gpsProvider: string;
  runningStatus: string;
  vehicleStatus: string;
  segment: string;
  fleet: string;
  startDate: Date | null;
  endDate: Date | null;
}

export interface VehicleActivitySummary {
  runningTime: string;
  totalDistance: string;
  stoppedTime: string;
  alertCount: number;
  movementCount: number;
  stoppageCount: number;
}

export interface VehicleActivityItem {
  id: number;
  type: 'movement' | 'stoppage' | 'alert';
  title: string;
  subtitle: string;
  timestamp: string;
  duration?: string;
  distance?: string;
  location: string;
}

export interface VehicleActivityDetails {
  vehicleId: string;
  vehicleNo: string;
  fromDate: Date;
  toDate: Date;
  summary: VehicleActivitySummary;
  items: VehicleActivityItem[];
}

// ─── Journey Details API Request & Response Shapes ───────────────────────────
export interface ApiJourneyDetailsRequest {
  vehicleId?: string;
  vehicleNo?: string;
  fromDate: string;
  toDate: string;
}

export interface ApiJourneyActivityItem {
  id: number | string;
  type: 'movement' | 'stoppage' | 'alert';
  title: string;
  subtitle?: string;
  timestamp: string;
  duration?: string;
  distance?: string;
  location?: string;
  speed?: number;
  latitude?: number;
  longitude?: number;
}

export interface ApiJourneyDetailsSummary {
  runningTime?: string;
  totalDistance?: string | number;
  stoppedTime?: string;
  alertCount?: number;
  movementCount?: number;
  stoppageCount?: number;
}

export interface ApiJourneyDetailsResponse {
  status?: string | number;
  message?: string;
  data?: {
    vehicleId?: string;
    vehicleNo?: string;
    fromDate?: string;
    toDate?: string;
    summary?: ApiJourneyDetailsSummary;
    runningTime?: string;
    totalDistance?: string | number;
    stoppedTime?: string;
    items?: ApiJourneyActivityItem[];
    details?: ApiJourneyActivityItem[];
    activities?: ApiJourneyActivityItem[];
    records?: ApiJourneyActivityItem[];
    history?: ApiJourneyActivityItem[];
    events?: ApiJourneyActivityItem[];
  } | ApiJourneyActivityItem[];
}

export const STATUS_COLORS: Record<string, string> = {
  Running: '#16a34a',
  'No GPS': '#d97706',
  Stopped: '#dc2626',
  Offline: '#4b5563',
  Maintenance: '#7c3aed'
};

export const GPS_STATUS_COLORS: Record<string, string> = {
  Running: '#16a34a',
  Stopped: '#dc2626',
  'No GPS': '#4b5563',
  Offline: '#d97706'
};

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildCumulativeDistances(points: TrackPoint[]): number[] {
  const dist: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    dist.push(dist[i - 1] + haversineKm(
      points[i - 1].lat, points[i - 1].lng,
      points[i].lat, points[i].lng
    ));
  }
  return dist;
}
