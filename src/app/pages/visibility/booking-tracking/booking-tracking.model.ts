export interface OrderTrackingPayload {
  bookingNumber: string;
}

export interface OrderTrackingBookingBasicInfo {
  bookingNumber: string;
  customerName: string;
  consignorName: string;
  consigneeName: string;
  totalWeight: string;
  totalPackages: string;
  totalCns: string;
}

export interface OrderTrackingMilestoneEvent {
  status: string;
  timeStamp: string | null;
  sequence?: number;
  formattedTime?: string;
  icon?: string;
  statusType?: 'completed' | 'current' | 'upcoming';
  badgeClass?: string;
}

export interface OrderTrackingTripSegment {
  sequence: number;
  fromHub: string;
  toHub: string;
  departureTime: string | null;
  arrivalTime: string | null;
  status: string;
  formattedDeparture?: string;
  formattedArrival?: string;
  statusBadgeClass?: string;
}

export interface OrderTrackingRouteTrip {
  tripNumber: string;
  driverName: string;
  vehicleNumber: string;
  startTime: string | null;
  endTime: string | null;
  startHub: string;
  endHub: string;
  segments: OrderTrackingTripSegment[];
  formattedStartTime?: string;
  formattedEndTime?: string;
  tripStatus?: string;
  tripStatusBadgeClass?: string;
}

export interface OrderTrackingCnBasicInfo {
  cnNumber: string;
  customerName: string;
  consignorName: string;
  consigneeName: string;
  packageCount: string;
  totalWeight: string;
}

export interface OrderTrackingCnCard {
  heading: string;
  basicInfo: OrderTrackingCnBasicInfo;
  milestoneEvents: OrderTrackingMilestoneEvent[];
  routeTrips: OrderTrackingRouteTrip[];
  expanded?: boolean;
  currentStatus?: string;
  statusBadgeClass?: string;
}

export interface OrderTrackingData {
  bookingBasicInfo: OrderTrackingBookingBasicInfo;
  bookingMilestoneEvents: OrderTrackingMilestoneEvent[];
  cnCards: OrderTrackingCnCard[];
  overallStatus?: string;
  overallStatusBadgeClass?: string;
  currentMilestoneIndex?: number;
  overallProgress?: number;
}

export interface OrderTrackingApiResponse {
  status: string;
  message?: string;
  data: OrderTrackingData;
}
