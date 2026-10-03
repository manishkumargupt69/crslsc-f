import { Routes } from '@angular/router';
import { authGuard, guestGuard } from '@/core/guards';
import { AppLayoutComponent } from '@layout';

export const routes: Routes = [
  // ── Public Landing Showcase Route ───────────────────────────────────────────
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./pages/home/home.component').then((m) => m.HomeComponent),
    data: {
      title: 'common.home',
    },
  },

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
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/main/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
        data: {
          title: 'navbar.dashboard',
          breadcrumb: 'navbar.dashboard',
        },
      },
      {
        path: 'masters/quick-codes',
        loadChildren: () =>
          import('./pages/masters/quick-codes/quick-codes.routes').then(
            (m) => m.QUICK_CODES_ROUTES,
          ),
      },
      {
        path: 'masters/clients',
        loadChildren: () =>
          import('./pages/masters/clients/clients.routes').then(
            (m) => m.CLIENTS_ROUTES,
          ),
      },
      {
        path: 'masters/branches',
        loadChildren: () =>
          import('./pages/masters/branches/branches.routes').then(
            (m) => m.BRANCHES_ROUTES,
          ),
      },
      {
        path: 'masters/company',
        loadChildren: () =>
          import('./pages/masters/company/company.routes').then(
            (m) => m.COMPANY_ROUTES,
          ),
      },
      {
        path: 'masterData/admin/company',
        redirectTo: 'masters/company',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/table-setting-form',
        loadComponent: () =>
          import('./pages/masters/table-setting/table-setting-form.component').then(
            (m) => m.TableSettingFormComponent,
          ),
        data: {
          title: 'Table Settings',
          breadcrumb: 'Table Settings',
        },
      },
      {
        path: 'masterData/global/table-setting-form',
        redirectTo: 'masters/table-setting-form',
        pathMatch: 'full',
      },
      {
        path: 'masters',
        loadChildren: () =>
          import('./pages/masters/generic/generic-master.routes').then(
            (m) => m.ALL_GENERIC_ROUTES,
          ),
      },
      {
        path: 'settings/roles',
        loadChildren: () =>
          import('./pages/settings/roles/roles.routes').then(
            (m) => m.ROLES_ROUTES,
          ),
      },
      {
        path: 'settings/users',
        loadChildren: () =>
          import('./pages/settings/users/users.routes').then(
            (m) => m.USERS_ROUTES,
          ),
      },
      {
        path: 'not-found',
        loadComponent: () =>
          import('./pages/not-found/not-found.component').then(
            (m) => m.NotFoundComponent,
          ),
        data: {
          title: 'errorMessages.pageNotFound',
          breadcrumb: 'errorMessages.pageNotFound',
        },
      },
    ],
  },

  // ── Wildcard Fallback ───────────────────────────────────────────────────────
  {
    path: '**',
    redirectTo: 'not-found',
  },
];
