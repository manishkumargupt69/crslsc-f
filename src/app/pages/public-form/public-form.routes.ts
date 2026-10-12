import { Routes } from '@angular/router';

export const PUBLIC_FORM_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/public-form.component').then((m) => m.PublicFormComponent)
  }
];
