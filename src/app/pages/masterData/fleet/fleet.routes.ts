import { FormAccessGuard } from '@/shared/guards/form-access.guard';
import { Routes } from '@angular/router';

export const FLEET_ROUTES: Routes = [
  {
    path: 'daily-fuel-rate',
    data: { breadcrumb: 'Daily Fuel Rate' },
    loadComponent: () => import('./daily-fuel-rate/daily-fuel-rate.component').then(m => m.DailyFuelRateComponent)
  },
  {
    path: 'driver',
    data: { breadcrumb: 'Driver Master' },
    loadComponent: () => import('./driver/driver.component').then(m => m.DriverComponent)
  },
  {
    path: 'driver/driver-form',
    data: { breadcrumb: 'Driver Master Form' },
    loadComponent: () => import('./driver/driver-form/driver-form.component').then(m => m.DriverFormComponent),
  },
  {
    path: 'fleet-traffic',
    data: { breadcrumb: 'Fleet Traffic' },
    loadComponent: () => import('./fleet-traffic/fleet-traffic.component').then(m => m.FleetTrafficComponent)
  },
  {
    path: 'service-network',
    data: { breadcrumb: 'Service Network' },
    loadComponent: () => import('./service-network/service-network.component').then(m => m.ServiceNetworkComponent)
  },
  {
    path: 'trip-advance-budget-matrix',
    data: { breadcrumb: 'Trip Advance Budget Matrix' },
    loadComponent: () => import('./trip-advance-budget-matrix/trip-advance-budget-matrix.component').then(m => m.TripAdvanceBudgetMatrixComponent)
  },
  {
    path: 'trip-advance-budget-matrix/trip-advance-budget-matrix-form',
    data: { breadcrumb: 'Trip Advance Budget Matrix Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'vehicle',
    data: { breadcrumb: 'Vehicle' },
    loadComponent: () => import('./vehicle/vehicle.component').then(m => m.VehicleComponent)
  },
  {
    path: 'vehicle/vehicle-form',
    data: { breadcrumb: 'Vehicle Form' },
    loadComponent: () => import('./vehicle/vehicle-form/vehicle-form.component').then((m) => m.VehicleFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'vehicle-type',
    data: { breadcrumb: 'Vehicle Type' },
    loadComponent: () => import('./vehicle-type/vehicle-type.component').then(m => m.VehicleTypeComponent)
  },
  {
    path: 'vehicle-type/vehicle-type-form',
    data: { breadcrumb: 'Vehicle Type Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'trip-advance-master',
    data: { breadcrumb: 'Trip Advance/Sub Advance' },
    loadComponent: () => import('./trip-advance-master/trip-advance-master.component').then((m) => m.TripAdvanceMasterComponent)
  },
  {
    path: 'trip-advance-master/trip-advance-form',
    data: { breadcrumb: 'Trip Advance/Sub Advance Form' },
    loadComponent: () => import('./trip-advance-master/trip-advance-form/trip-advance-form.component').then((m) => m.TripAdvanceFormComponent)
  },
  {
    path: 'trip-advance-master/sub-advance-type-form',
    data: { breadcrumb: 'Trip Advance/Sub Advance Form' },
    loadComponent: () => import('./trip-advance-master/sub-advance-type-form/sub-advance-type-form.component').then((m) => m.SubAdvanceTypeFormComponent)
  },
  {
    path: 'fleet-traffic',
    data: { breadcrumb: 'Fleet Traffic' },
    loadComponent: () => import('./fleet-traffic/fleet-traffic.component').then((m) => m.FleetTrafficComponent)
  },
  {
    path: 'fleet-traffic/fleet-traffic-form',
    data: { breadcrumb: 'Fleet Traffic Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    // canActivate: [FormAccessGuard]
  },
  {
    path: 'daily-fuel-rate',
    data: { breadcrumb: 'Daily Fuel Rate' },
    loadComponent: () => import('./daily-fuel-rate/daily-fuel-rate.component').then((m) => m.DailyFuelRateComponent)
  },
  {
    path: 'daily-fuel-rate/daily-fuel-rate-form',
    data: { breadcrumb: 'Daily Fuel Rate Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'event',
    data: { breadcrumb: 'Event/Sub Event' },
    loadComponent: () => import('./event/event.component').then((m) => m.EventComponent)
  },
  {
    path: 'event/event-form',
    data: { breadcrumb: 'Event/Sub Event Form' },
    loadComponent: () => import('./event/event-form/event-form.component').then((m) => m.EventFormComponent)
  },
  {
    path: 'event/sub-event-form',
    data: { breadcrumb: 'Event/Sub Event Form' },
    loadComponent: () => import('./event/sub-event-form/sub-event-form.component').then((m) => m.SubEventFormComponent)
  },
  {
    path: 'vehicle-event',
    data: { breadcrumb: 'Vehicle Event' },
    loadComponent: () => import('./vehicle-event/vehicle-event.component').then((m) => m.VehicleEventComponent)
  },
  {
    path: 'vehicle-event/vehicle-event-form',
    data: { breadcrumb: 'Vehicle Event Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'driverCounselling',
    data: { breadcrumb: 'Driver Counselling' },
    loadComponent: () => import('./driver-counselling/driver-counselling.component').then((m) => m.DriverCounsellingComponent)
  },
  {
    path: 'driverCounselling/driverCounselling-form',
    data: { breadcrumb: 'Driver Counselling Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'product-model',
    data: { breadcrumb: 'Product Model' },
    loadComponent: () => import('./product-model/product-model.component').then((m) => m.ProductModelComponent)
  },
  {
    path: 'product-model/product-model-form',
    data: { breadcrumb: 'Product Model Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'tyre-model-config',
    data: { breadcrumb: 'Tyre Model Configuration' },
    loadComponent: () => import('./tyre-model-config/tyre-model-config.component').then((m) => m.TyreModelConfigComponent)
  },
  {
    path: 'tyre-model-config/tyre-model-config-form',
    data: { breadcrumb: 'Tyre Model Configuration Form' },
    loadComponent: () => import('./tyre-model-config/tyre-model-config-form/tyre-model-config-form.component').then((m) => m.TyreModelConfigFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'vehicle-mapping',
    data: { breadcrumb: 'Customer-Vendor Vehicle Type' },
    loadComponent: () => import('./vehicle-mapping/vehicle-mapping.component').then((m) => m.VehicleMappingComponent)
  },
  {
    path: 'vehicle-mapping/vehicle-mapping-form',
    data: { breadcrumb: 'Customer-Vendor Vehicle Type Form' },
    canActivate: [FormAccessGuard],
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent)
  },
  {
    path: 'trip',
    data: { breadcrumb: 'Trip' },
    loadComponent: () => import('./trip/trip.component').then((m) => m.TripComponent)
  },
  {
    path: 'trip/transport-job-planning',
    data: { breadcrumb: 'Planning Form' },
    loadComponent: () => import('@/pages/operations/transport-job-planning/transport-job-planning.component').then(m => m.TransportJobPlanningComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'tripsheet',
    data: { breadcrumb: 'Tripsheet' },
    loadComponent: () => import('./tripsheet/tripsheet.component').then((m) => m.TripsheetComponent)
  },
  {
    path: 'tripsheet/tripsheet-form',
    data: { breadcrumb: 'Tripsheet Form' },
    loadComponent: () => import('./tripsheet/tripsheet-form/tripsheet-form.component').then((m) => m.TripsheetFormComponent),
    // canActivate: [FormAccessGuard]
  },
  {
    path: 'tripsheet/:tripsheetId',
    data: { breadcrumb: 'Trip Settlement' },
    loadComponent: () => import('./tripsheet/trip-settement/trip-settement.component').then((m) => m.TripSettementComponent)
  },
  {
    path: 'happay-master',
    data: { breadcrumb: 'Happay Master' },
    loadComponent: () => import('./happay-master/happay-master.component').then(m => m.HappayMasterComponent)
  },
  {
    path: 'happay-master/happay-master-form',
    data: { breadcrumb: 'Happay Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
  },
  {
    path: 'latest-vehicle-without-challan',
    data: { breadcrumb: 'Latest Vehicle Without Challan' },
    loadComponent: () => import('./latest-vehicle-without-challan/latest-vehicle-without-challan.component').then((m) => m.LatestVehicleWithoutChallanComponent)
  },
  {
    path: 'vehicle-without-challan',
    data: { breadcrumb: 'Latest Vehicle Without Challan' },
    loadComponent: () => import('./vehicle-without-challan/vehicle-without-challan.component').then((m) => m.VehicleWithoutChallanComponent)
  },

];
