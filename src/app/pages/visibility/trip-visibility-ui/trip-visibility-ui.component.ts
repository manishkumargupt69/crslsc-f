import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';

interface TripStop {
  id: string;
  sequence: number;
  name: string;
  type: 'SOURCE' | 'VIA' | 'DESTINATION';
  status: 'COMPLETED' | 'CURRENT' | 'PENDING';
  plannedArrival: string | null;
  actualArrival: string | null;
  plannedDeparture: string | null;
  actualDeparture: string | null;
  operations: {
    pickup: number;
    delivery: number;
    loading: number;
    unloading: number;
    jobs: number;
  };
  bookingIds: string[];
}
interface TripBooking {
  id: string;
  bookingNumber: string;
  from: string;
  to: string;
  status: 'DELIVERED' | 'IN_TRANSIT' | 'PENDING';
  movement: {
    pickupStopId: string;
    deliveryStopId: string;
  };
  packages: number;
  weight: number;
  volume: number;
}
interface TripJob {
  id: string;
  jobNumber: string;
  name: string;
  type: string;
  description: string;
  location: string;
  stopId: string | null;
  sequence: number;
  mandatory: boolean;
  legBehavior: string;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING';
  bookingIds: string[];
}
interface LoadUtilization {
  loadedWeight: number;
  capacityWeight: number;
  weightUom: string;
  weightPercentage: number;

  loadedVolume: number;
  capacityVolume: number | null;
  volumeUom: string;
  volumePercentage: number | null;
}
interface TripVisibilityData {
  trip: {
    id: string;
    tripNumber: string;
    status: string;
    previousStatus: string;
    source: string;
    destination: string;
    mode: string;
    ownershipType: string;
    vehicle: {
      vehicleNumber: string;
      vehicleType: string;
      capacity: number;
      capacityUom: string;
    };
    driver: {
      name: string;
      code: string;
      contact: string;
    };
    customer: {
      name: string;
    };
    route: {
      distance: number;
      distanceUom: string;
      eta: string;
      etaSeconds: number;
    };
    load: {
      status: string;
      weight: number;
      weightUom: string;
      volume: number;
      packages: number;
    };
  };

  summary: {
    totalBookings: number;
    activeBookings: number;
    deliveredBookings: number;
    pendingBookings: number;
    totalJobs: number;
    completedJobs: number;
    activeJobs: number;
    pendingJobs: number;
    totalPackages: number;
    totalWeight: number;
    weightUom: string;
    totalVolume: number;
  };

  currentMovement: {
    status: string;
    currentLocation: {
      name: string;
      latitude: number;
      longitude: number;
    };
    from: string;
    to: string;
    progress: number;
    distanceTravelled: number;
    remainingDistance: number;
    distanceUom: string;
    eta: string;
    lastUpdated: string;
    driver: {
      name: string;
      contact: string;
    };
  };

  route: {
    routeName: string;
    stops: TripStop[];
  };

  bookings: TripBooking[];
  jobs: TripJob[];
}

@Component({
  selector: 'app-trip-visibility',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    TagModule,
    FormsModule
  ],
  templateUrl: './trip-visibility-ui.component.html',
  styleUrl: './trip-visibility-ui.component.scss'
})
export class TripVisibilityComponent {

  activeTab: 'OVERVIEW' | 'JOURNEY' | 'BOOKINGS' | 'JOBS' = 'OVERVIEW';

  tripData: TripVisibilityData = {
    trip: {
      id: '39517dd6-ff7b-4ed2-b6b7-f2a54d463236',
      tripNumber: 'TRIP20260002A',
      status: 'IN_TRANSIT',
      previousStatus: 'Created',
      source: 'GURGAON',
      destination: 'KORBA',
      mode: 'Road',
      ownershipType: 'Market',

      vehicle: {
        vehicleNumber: '4567',
        vehicleType: '16T Container',
        capacity: 18,
        capacityUom: 'Ton'
      },

      driver: {
        name: 'Pranav Yadav',
        code: '45678',
        contact: '9088463372'
      },

      customer: {
        name: 'IJK Techno Services'
      },

      route: {
        distance: 1233.9,
        distanceUom: 'KM',
        eta: '15h 55m',
        etaSeconds: 57327
      },

      load: {
        status: 'LOADED',
        weight: 148,
        weightUom: 'KG',
        volume: 4862,
        packages: 17
      }
    },
    summary: {
      totalBookings: 5,
      activeBookings: 3,
      deliveredBookings: 1,
      pendingBookings: 1,

      totalJobs: 8,
      completedJobs: 4,
      activeJobs: 1,
      pendingJobs: 3,

      totalPackages: 17,
      totalWeight: 148,
      weightUom: 'KG',
      totalVolume: 4862
    },
    currentMovement: {
      status: 'IN_TRANSIT',

      currentLocation: {
        name: 'Chittorgarh',
        latitude: 24.8887,
        longitude: 74.6269
      },

      from: 'Jaipur',
      to: 'Chittorgarh',

      progress: 68,

      distanceTravelled: 839.05,
      remainingDistance: 394.85,
      distanceUom: 'KM',

      eta: '15h 55m',

      lastUpdated: '2026-09-08 10:42:00',

      driver: {
        name: 'Rajesh Kumar',
        contact: '9088463372'
      }
    },
    route: {
      routeName: 'Gurgaon → Jaipur → Chittorgarh → Korba',

      stops: [

        {
          id: 'STOP-001',
          sequence: 1,
          name: 'Gurgaon',
          type: 'SOURCE',
          status: 'COMPLETED',

          plannedArrival: '2026-09-08 06:00:00',
          actualArrival: '2026-09-08 05:48:00',

          plannedDeparture: '2026-09-08 07:00:00',
          actualDeparture: '2026-09-08 07:12:00',

          operations: {
            pickup: 2,
            delivery: 0,
            loading: 2,
            unloading: 0,
            jobs: 3
          },

          bookingIds: [
            'BKG-001',
            'BKG-002'
          ]
        },

        {
          id: 'STOP-002',
          sequence: 2,
          name: 'Jaipur',
          type: 'VIA',
          status: 'COMPLETED',

          plannedArrival: '2026-09-08 09:30:00',
          actualArrival: '2026-09-08 09:18:00',

          plannedDeparture: '2026-09-08 10:30:00',
          actualDeparture: '2026-09-08 10:05:00',

          operations: {
            pickup: 2,
            delivery: 1,
            loading: 2,
            unloading: 1,
            jobs: 3
          },

          bookingIds: [
            'BKG-001',
            'BKG-002',
            'BKG-003',
            'BKG-004'
          ]
        },

        {
          id: 'STOP-003',
          sequence: 3,
          name: 'Chittorgarh',
          type: 'VIA',
          status: 'CURRENT',

          plannedArrival: '2026-09-08 13:30:00',
          actualArrival: null,

          plannedDeparture: '2026-09-08 14:15:00',
          actualDeparture: null,

          operations: {
            pickup: 1,
            delivery: 1,
            loading: 1,
            unloading: 1,
            jobs: 2
          },

          bookingIds: [
            'BKG-003',
            'BKG-004',
            'BKG-005'
          ]
        },

        {
          id: 'STOP-004',
          sequence: 4,
          name: 'Korba',
          type: 'DESTINATION',
          status: 'PENDING',

          plannedArrival: '2026-09-09 00:00:00',
          actualArrival: null,

          plannedDeparture: null,
          actualDeparture: null,

          operations: {
            pickup: 0,
            delivery: 3,
            loading: 0,
            unloading: 3,
            jobs: 3
          },

          bookingIds: [
            'BKG-003',
            'BKG-004',
            'BKG-005'
          ]
        }
      ]
    },
    bookings: [
      {
        id: 'BKG-001',
        bookingNumber: 'BKG-001',
        from: 'Gurgaon',
        to: 'Jaipur',
        status: 'DELIVERED',
        movement: {
          pickupStopId: 'STOP-001',
          deliveryStopId: 'STOP-002'
        },
        packages: 3,
        weight: 25,
        volume: 800
      },
      {
        id: 'BKG-002',
        bookingNumber: 'BKG-002',
        from: 'Gurgaon',
        to: 'Chittorgarh',
        status: 'IN_TRANSIT',
        movement: {
          pickupStopId: 'STOP-001',
          deliveryStopId: 'STOP-003'
        },
        packages: 4,
        weight: 32,
        volume: 1050
      },
      {
        id: 'BKG-003',
        bookingNumber: 'BKG-003',
        from: 'Jaipur',
        to: 'Korba',
        status: 'IN_TRANSIT',
        movement: {
          pickupStopId: 'STOP-002',
          deliveryStopId: 'STOP-004'
        },
        packages: 5,
        weight: 40,
        volume: 1300
      },
      {
        id: 'BKG-004',
        bookingNumber: 'BKG-004',
        from: 'Jaipur',
        to: 'Chittorgarh',
        status: 'IN_TRANSIT',
        movement: {
          pickupStopId: 'STOP-002',
          deliveryStopId: 'STOP-003'
        },
        packages: 2,
        weight: 18,
        volume: 600
      },
      {
        id: 'BKG-005',
        bookingNumber: 'BKG-005',
        from: 'Chittorgarh',
        to: 'Korba',
        status: 'PENDING',
        movement: {
          pickupStopId: 'STOP-003',
          deliveryStopId: 'STOP-004'
        },
        packages: 3,
        weight: 33,
        volume: 1112
      }
    ],
    jobs: [
      {
        id: 'JOB-001',
        jobNumber: 'JOB-001',
        name: 'Pickup',
        type: 'TRANSPORT',
        description: 'First Mile Pickup',
        location: 'Gurgaon',
        stopId: 'STOP-001',
        sequence: 1,
        mandatory: true,
        legBehavior: 'Pickup',
        status: 'COMPLETED',
        bookingIds: ['BKG-001', 'BKG-002']
      },

      {
        id: 'JOB-002',
        jobNumber: 'JOB-002',
        name: 'Loading',
        type: 'TRANSPORT',
        description: 'Vehicle Loading',
        location: 'Gurgaon',
        stopId: 'STOP-001',
        sequence: 2,
        mandatory: true,
        legBehavior: 'Pickup',
        status: 'COMPLETED',
        bookingIds: ['BKG-001', 'BKG-002']
      },

      {
        id: 'JOB-003',
        jobNumber: 'JOB-003',
        name: 'Delivery',
        type: 'TRANSPORT',
        description: 'Delivery at Jaipur',
        location: 'Jaipur',
        stopId: 'STOP-002',
        sequence: 3,
        mandatory: true,
        legBehavior: 'Delivery',
        status: 'COMPLETED',
        bookingIds: ['BKG-001']
      },

      {
        id: 'JOB-004',
        jobNumber: 'JOB-004',
        name: 'Pickup',
        type: 'TRANSPORT',
        description: 'Pickup from Jaipur',
        location: 'Jaipur',
        stopId: 'STOP-002',
        sequence: 4,
        mandatory: true,
        legBehavior: 'Pickup',
        status: 'COMPLETED',
        bookingIds: ['BKG-003', 'BKG-004']
      },

      {
        id: 'JOB-005',
        jobNumber: 'JOB-005',
        name: 'Linehaul',
        type: 'TRANSPORT',
        description: 'Main Linehaul Movement',
        location: 'Jaipur → Chittorgarh',
        stopId: null,
        sequence: 5,
        mandatory: true,
        legBehavior: 'Linehaul',
        status: 'IN_PROGRESS',
        bookingIds: ['BKG-002', 'BKG-003', 'BKG-004']
      },

      {
        id: 'JOB-006',
        jobNumber: 'JOB-006',
        name: 'Unloading',
        type: 'TRANSPORT',
        description: 'Unloading at Chittorgarh',
        location: 'Chittorgarh',
        stopId: 'STOP-003',
        sequence: 6,
        mandatory: true,
        legBehavior: 'Delivery',
        status: 'PENDING',
        bookingIds: ['BKG-004']
      },

      {
        id: 'JOB-007',
        jobNumber: 'JOB-007',
        name: 'Pickup',
        type: 'TRANSPORT',
        description: 'Pickup from Chittorgarh',
        location: 'Chittorgarh',
        stopId: 'STOP-003',
        sequence: 7,
        mandatory: true,
        legBehavior: 'Pickup',
        status: 'PENDING',
        bookingIds: ['BKG-005']
      },

      {
        id: 'JOB-008',
        jobNumber: 'JOB-008',
        name: 'Final Delivery',
        type: 'TRANSPORT',
        description: 'Final Delivery at Korba',
        location: 'Korba',
        stopId: 'STOP-004',
        sequence: 8,
        mandatory: true,
        legBehavior: 'Delivery',
        status: 'PENDING',
        bookingIds: ['BKG-003', 'BKG-005']
      }
    ]
  };

  loadUtilization: LoadUtilization = {
    loadedWeight: 148,
    capacityWeight: 18000,
    weightUom: 'KG',
    weightPercentage: 0.82,

    loadedVolume: 4862,
    capacityVolume: null,
    volumeUom: 'CBM',
    volumePercentage: null
  };

  setActiveTab(tab: 'OVERVIEW' | 'JOURNEY' | 'BOOKINGS' | 'JOBS'): void {
    this.activeTab = tab;
  }


  getStatusLabel(status: string): string {
    return status
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, char => char.toUpperCase());
  }


  getStopIcon(stop: TripStop): string {

    switch (stop.status) {

      case 'COMPLETED':
        return 'pi pi-check';

      case 'CURRENT':
        return 'pi pi-map-marker';

      default:
        return stop.type === 'DESTINATION' ? 'pi pi-map-marker' : 'pi pi-circle';
    }
  }


  getStopClass(stop: TripStop): string {
    return `stop-${stop.status.toLowerCase()}`;
  }

  getStopTypeClass(stop: TripStop): string {
    return `stop-type-${stop.type.toLowerCase()}`;
  }


  formatNumber(value: number): string {
    return value.toLocaleString('en-IN');
  }


  callDriver(): void {
    window.location.href =
      `tel:${this.tripData.currentMovement.driver.contact}`;
  }

  bookingSearch = '';

  bookingFilter:
    | 'ALL'
    | 'IN_TRANSIT'
    | 'DELIVERED'
    | 'PENDING' = 'ALL';


  setBookingFilter(
    filter: 'ALL' | 'IN_TRANSIT' | 'DELIVERED' | 'PENDING'
  ): void {
    this.bookingFilter = filter;
  }


  get filteredBookings(): TripBooking[] {
    const search = this.bookingSearch.trim().toLowerCase();

    return this.tripData.bookings.filter(booking => {

      const matchesSearch =
        !search ||
        booking.bookingNumber.toLowerCase().includes(search) ||
        booking.from.toLowerCase().includes(search) ||
        booking.to.toLowerCase().includes(search);

      const matchesFilter =
        this.bookingFilter === 'ALL' ||
        booking.status === this.bookingFilter;

      return matchesSearch && matchesFilter;
    });
  }


  getBookingStatusLabel(status: string): string {
    return this.getStatusLabel(status);
  }

  // maps booking status -> shared status-tag modifier class (status-success / status-info / status-warn)
  private static readonly BOOKING_STATUS_CLASS: Record<string, string> = {
    DELIVERED: 'status-success',
    IN_TRANSIT: 'status-info',
    PENDING: 'status-warn'
  };

  getBookingStatusClass(status: string): string {
    return TripVisibilityComponent.BOOKING_STATUS_CLASS[status] || 'status-warn';
  }


  openBooking(booking: TripBooking): void {
    console.log('Open booking:', booking);

    // Later:
    // this.router.navigate(['/cn-tracking', booking.id]);
  }

  // job tab
  jobSearch = '';

  jobFilter:
    | 'ALL'
    | 'COMPLETED'
    | 'IN_PROGRESS'
    | 'PENDING' = 'ALL';


  setJobFilter(
    filter: 'ALL' | 'COMPLETED' | 'IN_PROGRESS' | 'PENDING'
  ): void {
    this.jobFilter = filter;
  }


  get filteredJobs(): TripJob[] {

    const search = this.jobSearch.trim().toLowerCase();

    return this.tripData.jobs.filter(job => {

      const matchesSearch =
        !search ||
        job.jobNumber.toLowerCase().includes(search) ||
        job.name.toLowerCase().includes(search) ||
        job.location.toLowerCase().includes(search) ||
        job.description.toLowerCase().includes(search);

      const matchesFilter =
        this.jobFilter === 'ALL' ||
        job.status === this.jobFilter;

      return matchesSearch && matchesFilter;
    });
  }


  getJobStatusLabel(status: string): string {
    return this.getStatusLabel(status);
  }


  getJobStatusClass(status: string): string {
    return `job-status-${status.toLowerCase()}`;
  }


  getJobIcon(jobName: string): string {

    switch (jobName.toLowerCase()) {

      case 'pickup':
        return 'pi pi-arrow-down';

      case 'loading':
        return 'pi pi-box';

      case 'delivery':
      case 'final delivery':
        return 'pi pi-arrow-up';

      case 'unloading':
        return 'pi pi-box';

      case 'linehaul':
        return 'pi pi-truck';

      default:
        return 'pi pi-list';
    }
  }

  getLoadUtilization(): LoadUtilization {
    const loadedWeight = Number(this.tripData.summary?.totalWeight || 0);

    const vehicleCapacity = Number(
      this.tripData.trip?.vehicle?.capacity || 0
    );

    const capacityUom =
      this.tripData.trip?.vehicle?.capacityUom || 'Ton';

    const capacityWeight =
      capacityUom.toLowerCase() === 'ton'
        ? vehicleCapacity * 1000
        : vehicleCapacity;

    const weightPercentage =
      capacityWeight > 0
        ? Math.min((loadedWeight / capacityWeight) * 100, 100)
        : 0;

    const loadedVolume = Number(
      this.tripData.summary?.totalVolume || 0
    );

    return {
      loadedWeight,
      capacityWeight,
      weightUom: this.tripData.summary?.weightUom || 'KG',
      weightPercentage: Number(weightPercentage.toFixed(2)),

      loadedVolume,
      capacityVolume: null,
      volumeUom: 'CBM',
      volumePercentage: null
    };
  }

  getWeightUtilizationLabel(): string {
    return `${this.getLoadUtilization().weightPercentage}%`;
  }

  getVolumeUtilizationLabel(): string {
    const utilization = this.getLoadUtilization();

    return utilization.volumePercentage !== null
      ? `${utilization.volumePercentage}%`
      : 'N/A';
  }

  getWeightUtilizationWidth(): number {
    return Math.min(
      this.getLoadUtilization().weightPercentage,
      100
    );
  }

  getVolumeUtilizationWidth(): number {
    const utilization = this.getLoadUtilization();

    return utilization.volumePercentage !== null
      ? Math.min(utilization.volumePercentage, 100)
      : 0;
  }

  formatWeight(value: number): string {
    return value.toLocaleString('en-IN');
  }

}