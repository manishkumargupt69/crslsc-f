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
        path: 'masters/global/quick-codes',
        redirectTo: 'masters/quick-codes',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/global/quick-code',
        redirectTo: 'masters/quick-codes',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/quick-code',
        redirectTo: 'masters/quick-codes',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/global/main-parameter',
        redirectTo: 'masters/config/master-configs',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/main-parameter',
        redirectTo: 'masters/config/master-configs',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/global/menu-master',
        loadChildren: () =>
          import('./pages/masters/menu-master/menu-master.routes').then(
            (m) => m.MENU_MASTER_ROUTES,
          ),
      },
      {
        path: 'masters/menu-master',
        redirectTo: 'masters/global/menu-master',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/global/roles',
        loadChildren: () =>
          import('./pages/masters/roles/roles.routes').then(
            (m) => m.ROLES_ROUTES,
          ),
      },
      {
        path: 'masters/roles',
        redirectTo: 'masters/global/roles',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/global/role-menu-mapping',
        loadChildren: () =>
          import('./pages/masters/role-menu-mapping/role-menu-mapping.routes').then(
            (m) => m.ROLE_MENU_MAPPING_ROUTES,
          ),
      },
      {
        path: 'masters/role-menu-mapping',
        redirectTo: 'masters/global/role-menu-mapping',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/global/departments',
        loadChildren: () =>
          import('./pages/masters/departments/departments.routes').then(
            (m) => m.DEPARTMENTS_ROUTES,
          ),
      },
      {
        path: 'masters/departments',
        redirectTo: 'masters/global/departments',
        pathMatch: 'prefix',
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
        path: 'masterdata/admin/company',
        redirectTo: 'masters/company',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/admin/branch',
        redirectTo: 'masters/branches',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/admin/branch',
        redirectTo: 'masters/branches',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/geo',
        loadChildren: () =>
          import('./pages/masters/geo/geo-masters.routes').then(
            (m) => m.GEO_MASTERS_ROUTES,
          ),
      },
      {
        path: 'masters/employee',
        loadChildren: () =>
          import('./pages/masters/employee/employee.routes').then(
            (m) => m.EMPLOYEE_ROUTES,
          ),
      },
      {
        path: 'masters/global/employee',
        redirectTo: 'masters/employee',
        pathMatch: 'prefix',
      },
      {
        path: 'masters/config',
        loadChildren: () =>
          import('./pages/masters/config/config.routes').then(
            (m) => m.CONFIG_ROUTES,
          ),
      },
      // ── TMS Legacy Route Redirects for Masters ──────────────────────────────
      {
        path: 'master/config/master-configs/process-level-form',
        redirectTo: 'masters/config/master-configs/process-level-form',
        pathMatch: 'full',
      },
      {
        path: 'master/config/master-configs',
        redirectTo: 'masters/config/master-configs',
        pathMatch: 'prefix',
      },
      {
        path: 'master/config/access-management-table/access-management-table-form',
        redirectTo: 'masters/config/access-management-table/access-management-table-form',
        pathMatch: 'full',
      },
      {
        path: 'master/config/access-management-table',
        redirectTo: 'masters/config/master-configs',
        pathMatch: 'prefix',
      },
      {
        path: 'master/config/employee/employee-form',
        redirectTo: 'masters/employee/form',
        pathMatch: 'full',
      },
      {
        path: 'master/config/employee',
        redirectTo: 'masters/employee',
        pathMatch: 'prefix',
      },
      {
        path: 'master/config',
        redirectTo: 'masters/config/master-configs',
        pathMatch: 'prefix',
      },
      {
        path: 'system-utilities/config-master',
        redirectTo: 'masters/config/master-configs',
        pathMatch: 'prefix',
      },
      {
        path: 'system-utilities',
        redirectTo: 'masters/config/master-configs',
        pathMatch: 'prefix',
      },
      {
        path: 'utilities/config-master',
        redirectTo: 'masters/config/master-configs',
        pathMatch: 'prefix',
      },
      {
        path: 'utilities',
        redirectTo: 'masters/config/master-configs',
        pathMatch: 'prefix',
      },
      // ── Quick Code Backend Route Redirects ─────────────────────────────────
      {
        path: 'masterData/global/quick-code/quick-code-form',
        redirectTo: 'masters/quick-codes/form',
        pathMatch: 'full',
      },
      {
        path: 'masterdata/global/quick-code/quick-code-form',
        redirectTo: 'masters/quick-codes/form',
        pathMatch: 'full',
      },
      {
        path: 'masterData/global/quick-code',
        redirectTo: 'masters/quick-codes',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/global/quick-code',
        redirectTo: 'masters/quick-codes',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/global/quick-codes',
        redirectTo: 'masters/quick-codes',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/global/quick-codes',
        redirectTo: 'masters/quick-codes',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/global/client/client-form',
        redirectTo: 'masters/clients/form',
        pathMatch: 'full',
      },
      {
        path: 'masterdata/global/client/client-form',
        redirectTo: 'masters/clients/form',
        pathMatch: 'full',
      },
      {
        path: 'masterData/global/client',
        redirectTo: 'masters/clients',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/global/client',
        redirectTo: 'masters/clients',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/global/role/role-form',
        redirectTo: 'masters/global/roles/form',
        pathMatch: 'full',
      },
      {
        path: 'masterdata/global/role/role-form',
        redirectTo: 'masters/global/roles/form',
        pathMatch: 'full',
      },
      {
        path: 'masterData/global/role',
        redirectTo: 'masters/global/roles',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/global/role',
        redirectTo: 'masters/global/roles',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/global/role-menu-mapping',
        redirectTo: 'masters/global/role-menu-mapping',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/global/role-menu-mapping',
        redirectTo: 'masters/global/role-menu-mapping',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/global/menu-master/menu-master-form',
        redirectTo: 'masters/global/menu-master/form',
        pathMatch: 'full',
      },
      {
        path: 'masterdata/global/menu-master/menu-master-form',
        redirectTo: 'masters/global/menu-master/form',
        pathMatch: 'full',
      },
      {
        path: 'masterData/global/menu-master',
        redirectTo: 'masters/global/menu-master',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/global/menu-master',
        redirectTo: 'masters/global/menu-master',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/global/department/department-form',
        redirectTo: 'masters/global/departments/form',
        pathMatch: 'full',
      },
      {
        path: 'masterdata/global/department/department-form',
        redirectTo: 'masters/global/departments/form',
        pathMatch: 'full',
      },
      {
        path: 'masterData/global/department',
        redirectTo: 'masters/global/departments',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/global/department',
        redirectTo: 'masters/global/departments',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/admin/user/user-form',
        redirectTo: 'settings/users/form',
        pathMatch: 'full',
      },
      {
        path: 'masterdata/admin/user/user-form',
        redirectTo: 'settings/users/form',
        pathMatch: 'full',
      },
      {
        path: 'masterData/admin/user',
        redirectTo: 'settings/users',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/admin/user',
        redirectTo: 'settings/users',
        pathMatch: 'prefix',
      },
      // ── TMS Legacy Route Redirects for Operation & Geo Masters ──────────────
      {
        path: 'masterData/operation/country/country-form',
        redirectTo: 'masters/geo/country/form',
        pathMatch: 'full',
      },
      {
        path: 'masterdata/operation/country/country-form',
        redirectTo: 'masters/geo/country/form',
        pathMatch: 'full',
      },
      {
        path: 'masterData/operation/country',
        redirectTo: 'masters/geo/country',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/operation/country',
        redirectTo: 'masters/geo/country',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/operation/state/state-form',
        redirectTo: 'masters/geo/state/form',
        pathMatch: 'full',
      },
      {
        path: 'masterdata/operation/state/state-form',
        redirectTo: 'masters/geo/state/form',
        pathMatch: 'full',
      },
      {
        path: 'masterData/operation/state',
        redirectTo: 'masters/geo/state',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/operation/state',
        redirectTo: 'masters/geo/state',
        pathMatch: 'prefix',
      },
      {
        path: 'masterData/operation/city/city-form',
        redirectTo: 'masters/geo/city/form',
        pathMatch: 'full',
      },
      {
        path: 'masterdata/operation/city/city-form',
        redirectTo: 'masters/geo/city/form',
        pathMatch: 'full',
      },
      {
        path: 'masterData/operation/city',
        redirectTo: 'masters/geo/city',
        pathMatch: 'prefix',
      },
      {
        path: 'masterdata/operation/city',
        redirectTo: 'masters/geo/city',
        pathMatch: 'prefix',
      },
      {
        path: 'operations/geo/postal-code/postal-code-form',
        redirectTo: 'masters/geo/postal-code/form',
        pathMatch: 'full',
      },
      {
        path: 'operations/geo/postal-code',
        redirectTo: 'masters/geo/postal-code',
        pathMatch: 'prefix',
      },
      {
        path: 'operations/geo/suburb/suburb-form',
        redirectTo: 'masters/geo/suburb/form',
        pathMatch: 'full',
      },
      {
        path: 'operations/geo/suburb',
        redirectTo: 'masters/geo/suburb',
        pathMatch: 'prefix',
      },
      {
        path: 'operations/geo/region/region-form',
        redirectTo: 'masters/geo/region/form',
        pathMatch: 'full',
      },
      {
        path: 'operations/geo/region',
        redirectTo: 'masters/geo/region',
        pathMatch: 'prefix',
      },
      {
        path: 'operations/geo/zone/zone-form',
        redirectTo: 'masters/geo/zone/form',
        pathMatch: 'full',
      },
      {
        path: 'operations/geo/zone',
        redirectTo: 'masters/geo/zone',
        pathMatch: 'prefix',
      },
      {
        path: 'operations/geo/sub-zone/sub-zone-form',
        redirectTo: 'masters/geo/sub-zone/form',
        pathMatch: 'full',
      },
      {
        path: 'operations/geo/sub-zone',
        redirectTo: 'masters/geo/sub-zone',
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
