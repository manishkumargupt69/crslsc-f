export interface TelemetryDriver {
  name?: string;
  contact?: string;
  licenseNumber?: string;
}

export interface TelemetryVehicle {
  number?: string;
  type?: string;
  capacityWeightKg?: number;
  utilizedWeightKg?: number;
  capacityVolumeCft?: number;
  utilizedVolumeCft?: number;
}

export interface TelemetryGhuManifestItem {
  ghuCode?: string;
  ghuName?: string;
  packagesCount?: number;
  weightKg?: number;
  volumeCft?: number;
  dimensions?: string;
  plannedLoadPoint?: string;
  plannedUnloadPoint?: string;
  currentStatus?: string;
  loadedAt?: string | null;
  unloadedAt?: string | null;
  serials?: string[];
  remarks?: string;
}

export interface TelemetryDeclaredArticle {
  articleCode?: string;
  name?: string;
  category?: string;
  assignedRoom?: string;
  packingRequired?: boolean;
  quantity?: number;
  unitPrice?: number;
  totalPrice?: number;
}

export interface TelemetryStagedCn {
  cnNumber: string;
  customerName?: string;
  packagesCount?: number;
  weightKg?: number;
  currentStageStatus?: string;
  destinationBranch?: string;
}

export interface TelemetryTrip {
  tripNumber?: string;
  status?: string;
  vehicle?: TelemetryVehicle;
  driver?: TelemetryDriver;
  targetCnGhuCargoManifest?: TelemetryGhuManifestItem[];
}

export interface TelemetryJobStep {
  sequence: number;
  jobId?: string;
  jobName?: string;
  jobType?: string;
  legBehavior?: string;
  status?: string;
  fromLocation?: string;
  toLocation?: string;
  distanceKm?: number;
  startScheduled?: string | null;
  endScheduled?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  trip?: TelemetryTrip;
}

export interface TelemetryRouteLocation {
  code?: string;
  name?: string;
  hubName?: string;
  address?: string;
  contactPerson?: string;
  contactPhone?: string;
  contactEmail?: string;
}

export interface TelemetryData {
  booking?: {
    bookingId?: string;
    bookingNo?: string;
    bookingDate?: string;
    source?: string;
    customer?: {
      id?: string;
      code?: string;
      name?: string;
      billingParty?: {
        id?: string;
        code?: string;
        name?: string;
      };
    };
    serviceDetails?: {
      serviceType?: string;
      serviceCode?: string;
      deliveryMode?: string;
      dropByConsignor?: boolean;
      pickupByConsignee?: boolean;
    };
  };
  cn?: {
    id?: string;
    cnNumber: string;
    cnDate?: string;
    cnType?: string;
    status?: string;
    statusDescription?: string;
    rdd?: string;
    edd?: string;
    totalPackages?: number;
    totalWeightKg?: number;
    totalVolumeCft?: number;
    totalDistanceKm?: number | string;
    routing?: {
      origin?: TelemetryRouteLocation;
      destination?: TelemetryRouteLocation;
    };
  };
  currentPosition?: {
    activeJobSequence?: number;
    activeJobId?: string;
    activeJobName?: string;
    currentLocation?: string;
    subLocation?: string;
    progressPercentage?: number;
  };
  jobPlanAndTrips?: TelemetryJobStep[];
  stagedCns?: TelemetryStagedCn[];
  declaredArticles?: TelemetryDeclaredArticle[];
}
