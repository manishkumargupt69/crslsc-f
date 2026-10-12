import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    redirectTo: 'gps',
    pathMatch: 'full'
  },
  {
    path: 'gps',
    data: { breadcrumb: 'GPS' },
    loadComponent: () => import('./gps/gps-data.component').then((m) => m.GpsDataComponent)
  },
  {
    path: 'point-of-interest',
    data: { breadcrumb: 'Point of Interest' },
    loadComponent: () => import('./point-of-interest/gps-pov.component').then((m) => m.GpsPovComponent)
  },
  {
    path: 'tracking',
    data: { breadcrumb: 'Tracking' },
    loadComponent: () => import('./tracking/tracking.component').then((m) => m.TrackingComponent)
  },
  {
    path: 'vehicle-last-status',
    data: { breadcrumb: 'Vehicle Last Status' },
    loadComponent: () => import('./vehicle-last-status/vehicle-last-status.component').then((m) => m.VehicleLastStatusComponent)
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class GpsDataRoutingModule { }
