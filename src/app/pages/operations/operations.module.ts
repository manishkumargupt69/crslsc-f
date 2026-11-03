import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

// Routes
const routes: Routes = [
  {
    path: '',
    redirectTo: 'booking-request',
    pathMatch: 'full'
  },
  {
    path: 'booking-request',
    loadChildren: () => import('../booking-request/booking-request.module').then(m => m.BookingRequestModule),
  },
  {
    path: 'booking_request',
    loadComponent: () => import('@/pages/booking-request/booking-request-list/booking-request-list.component').then(m => m.BookingRequestListComponent),
    data: { breadcrumb: "Booking Request" }
  },
  {
    path: 'booking_request/create',
    loadComponent: () => import('@/pages/booking-request/booking-request-create/booking-request-create.component').then(m => m.BookingRequestCreateComponent),
    data: { breadcrumb: "Booking Request Form" }
  },
  {
    path: 'hub-management',
    loadChildren: () => import('./hub-management/hub-management.module').then(m => m.HubManagementModule)
  },
  // {
  //   path: 'cn-management',
  //   loadChildren: () => import('./cn-management/cn-management.module').then(m => m.CnManagementModule),
  //   data: { breadcrumb: 'CN Management' }
  // },
  {
    path: 'fleet-operations',
    loadChildren: () => import('./Fleet-operations/fleet-operations.routes').then(m => m.FLEET_OPERATIONS_ROUTES)
  },

  {
    path: 'non-transport-job-planning/add',
    loadComponent: () => import('./non-transportation-job-planning/non-transportation-job-planning.component').then(m => m.NonTransportationJobPlanningComponent)
  },
  {
    path: 'voucher',
    data: { breadcrumb: 'Operations' },
    loadComponent: () => import('./voucher/voucher.component').then(m => m.VoucherComponent)
  },

  {
    path: 'app-non-transport-job-planning',
    loadComponent: () => import('./app-non-transport-job-planning/non-transport-job-planning.component').then(m => m.NonTransportJobPlanningComponent)
  },
  {
    path: 'consignment',
    loadComponent: () => import('./consignment-note/consignment-note.component').then(m => m.ConsignmentNoteComponent)
  },
  {
    path: 'consignment/form',
    loadComponent: () => import('@/pages/booking-request/booking-request-create/booking-request-create.component').then(m => m.BookingRequestCreateComponent),
    data: { breadcrumb: "CN Management Form" }
  },
  {
    path: 'config-form',
    data: { breadcrumb: 'Form Configuration Form' },
    loadComponent: () => import('./config-form/config-form.component').then(m => m.ConfigFormComponent)
  },
  {
    path: 'config-list',
    loadComponent: () => import('./config-form-list/config-form-list.component').then(m => m.ConfigFormListComponent)
  },
  {
    path: 'execution',
    loadChildren: () => import('./execution/execution.route').then(m => m.EXECUTION_ROUTES)
  },
  {
    path: 'geo',
    loadChildren: () => import('./geo/geo.routes').then(m => m.GEO_ROUTES)
  },
  {
    path: 'ticket',
    loadChildren: () => import('./ticket/ticket.routes').then(m => m.TICKET_ROUTES)
  },
  {
    path: 'cfr-event',
    loadComponent: () => import('./cfr-event/cfr-event.component').then(m => m.CfrEventComponent)
  },
  {
    path: 'vehicle-tools',
    data: { breadcrumb: 'Vehicle Tools' },
    loadComponent: () => import('./vehicle-tools/vehicle-tools.component').then(m => m.VehicleToolsComponent)
  },
  {
    path: 'standard-temp',
    redirectTo: '/standard/standard-temp'
  }
  // { path: 'tracking', loadChildren: () => import('../tracking/tracking.module').then(m => m.TrackingModule) },
  // { path: 'invoicing', loadChildren: () => import('../invoicing/invoicing.module').then(m => m.InvoicingModule) }
];

@NgModule({
  imports: [
    RouterModule.forChild(routes)
  ]
})
export class OperationsModule { }
