import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';
import { CanDeactivateGuard } from '@/shared/guards/can-deactivate.guard';

// Routes
const routes: Routes = [
  {
    path: '',
    redirectTo: 'list',
    pathMatch: 'full'
  },
  // {
  //   path: 'list',
  //   loadComponent: () => import('./index').then(m => m.BookingRequestListComponent),
  //   data: { breadcrumb: "Booking Request" }
  // },
  {
    path: 'execution-plan/transport',
    loadComponent: () => import('./index').then(m => m.TransportComponent)
  },
  {
    path: 'execution-plan/non-transport',
    loadComponent: () => import('./index').then(m => m.NonTransportComponent)
  },
  {
    path: 'execution-plan/job-list',
    loadComponent: () => import('./br-execution-plan/job-list/job-list.component').then(m => m.JobListComponent)
  },
  // {
  //   path: 'create',
  //   data: { breadcrumb: 'Booking Request Form' },
  //   loadComponent: () => import('./index').then(m => m.BookingRequestCreateComponent)
  // },
  {
    path: 'consignor-consignee/consignor-consignee-form',
    loadComponent: () => import('@/shared/master-form.component').then(m => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'view/:id',
    loadComponent: () => import('./index').then(m => m.BookingRequestViewComponent)
  },
  {
    path: 'edit/:id',
    loadComponent: () => import('./index').then(m => m.BookingRequestEditComponent),
    canDeactivate: [CanDeactivateGuard]
  },
  {
    path: 'status',
    loadComponent: () => import('./index').then(m => m.BookingRequestStatusComponent)
  },
  // Generic config routes (move under /operations)
  // Remove from booking-request routes, add to operations module
];

@NgModule({
  imports: [
    RouterModule.forChild(routes)
  ]
})
export class BookingRequestModule { }
