import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const ORDER_MANAGEMENT_ROUTES: Routes = [
  {
    path: '',
    children: [
      {
        path: 'deps',
        data: { breadcrumb: 'DEPS' },
        loadComponent: () => import('./deps/deps.component').then(m => m.DepsComponent)
      },
      {
        path: 'deps/deps-form',
        data: { breadcrumb: 'DEPS Form' },
        canActivate: [FormAccessGuard],
        loadComponent: () => import('./deps/deps-form/deps-form.component').then(m => m.DepsFormComponent)
      }
    ]
  }];