export interface TripBasicInfo {
  tripNumber: string;
  vehicleNumber: string;
  driverName: string;
  totalWeight: string;
  packageCount: string | number;
  totalCns: string | number;
  depsCount: number;
  fcaNumbers: string[];
  bookingNumbers: string[];
  cnNumbers: string[];
  routeInfo: string;
  origin?: string;
  destination?: string;
}

export interface TripMilestoneEventRaw {
  status: string;
  timeStamp: string;
}

export interface ParsedTranshipment {
  fromTrip?: string;
  toTrip?: string;
  vehicleNumber?: string;
  cnNumber?: string;
  remarks?: string;
}

export interface TripMilestoneNode {
  id: string;
  sequence: number;
  title: string;
  rawStatus: string;
  statusType: 'completed' | 'current' | 'upcoming';
  timeStamp: string;
  formattedTime: string;
  badgeClass: string;
  icon: string;
  isTranshipment: boolean;
  transhipmentDetails?: ParsedTranshipment | null;
}

export interface TripTrackingData {
  basicInfo: TripBasicInfo;
  milestoneEvents: TripMilestoneNode[];
  overallStatus: string;
  overallStatusBadgeClass: string;
  progressPercent: number;
  currentStepIndex: number;
}

export interface TripTrackingSearchPayload {
  tripNumber: string;
}

export interface TripTrackingApiResponse {
  status: string;
  message?: string;
  data: {
    basicInfo: TripBasicInfo;
    milestoneEvents: TripMilestoneEventRaw[];
  };
}

export type TripDetailsTab = 'cns' | 'bookings' | 'vehicle';

