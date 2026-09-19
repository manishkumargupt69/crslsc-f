import { Routes } from '@angular/router';
import { authGuard, guestGuard } from '@/core/guards';
import { AppLayoutComponent } from './layout';

export const routes: Routes = [
  // ── Public Guest Authentication Routes ──────────────────────────────────────
  {
    path: 'auth/login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/auth/login/login.component').then((m) => m.LoginComponent),
    data: {
      title: 'auth.login',
    },
  },
  {
    path: 'auth',
    redirectTo: 'auth/login',
    pathMatch: 'full',
  },

  // ── Protected Application Shell Routes ──────────────────────────────────────
  {
    path: '',
    component: AppLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'masters/quick-codes',
      },
    ],
  },

  // ── Wildcard Fallback ───────────────────────────────────────────────────────
  {
    path: '**',
    redirectTo: '',
  },
];
