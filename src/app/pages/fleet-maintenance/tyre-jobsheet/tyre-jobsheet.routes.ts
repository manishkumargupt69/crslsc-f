import { Routes } from '@angular/router';

export const TYRE_JOBSHEET_ROUTES: Routes = [
  {
    path: '',
    data: { breadcrumb: 'Tyre Job Sheet' },
    loadComponent: () =>
      import('./tyre-jobsheet.component').then((m) => m.TyreJobsheetComponent)
  },
  {
    path: 'form',
    data: { breadcrumb: 'Tyre Job Sheet Form' },
    loadComponent: () =>
      import('./tyre-jobsheet-form/tyre-jobsheet-form.component').then(
        (m) => m.TyreJobsheetFormComponent
      )
  },
  {
    path: 'form/:id',
    data: { breadcrumb: 'Tyre Job Sheet Details' },
    loadComponent: () =>
      import('./tyre-jobsheet-form/tyre-jobsheet-form.component').then(
        (m) => m.TyreJobsheetFormComponent
      )
  }
];
