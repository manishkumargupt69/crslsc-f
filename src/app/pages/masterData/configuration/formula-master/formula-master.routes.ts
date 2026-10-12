import { Routes } from '@angular/router';

export const FORMULA_MASTER_ROUTES: Routes = [
  {
    path: '',
    data: { breadcrumb: 'Formula Master' },
    loadComponent: () =>
      import('./formula-master-list/formula-master-list.component').then((m) => m.FormulaMasterListComponent)
  },
  {
    path: 'new',
    data: { breadcrumb: 'Add Formula' },
    loadComponent: () =>
      import('./formula-master-form/formula-master-form.component').then((m) => m.FormulaMasterFormComponent)
  },
  {
    path: ':id',
    data: { breadcrumb: 'Edit Formula' },
    loadComponent: () =>
      import('./formula-master-form/formula-master-form.component').then((m) => m.FormulaMasterFormComponent)
  }
];

