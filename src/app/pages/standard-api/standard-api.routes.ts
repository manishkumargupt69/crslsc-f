import { Routes } from '@angular/router';

export const STANDARD_API_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'standard-temp',
    pathMatch: 'full'
  },
  {
    path: 'standard-temp',
    data: { breadcrumb: 'Standard Temp' },
    loadComponent: () => import('./standard-temp/standard-temp.component').then(m => m.StandardTempComponent)
  },
  {
    path: 'standard-temp/:id',
    data: { breadcrumb: 'Standard Temp Form' },
    loadComponent: () => import('./standard-temp/standard-temp-form/standard-temp-form.component').then(m => m.StandardTempFormComponent)
  }
];
