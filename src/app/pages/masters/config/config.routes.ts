import { Routes } from '@angular/router';

export const CONFIG_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'master-configs',
    pathMatch: 'full',
  },
  {
    path: 'master-configs',
    loadComponent: () =>
      import('./master-configs/master-configs.component').then(
        (m) => m.MasterConfigsComponent,
      ),
    data: {
      title: 'tabs.masterConfigs',
      breadcrumb: 'tabs.masterConfigs',
    },
  },
  {
    path: 'master-configs/process-level-form',
    loadComponent: () =>
      import(
        './tabs/process-level/process-level-form/process-level-form.component'
      ).then((m) => m.ProcessLevelFormComponent),
    data: {
      title: 'tabs.processParameters',
      breadcrumb: 'tabs.processParameters',
    },
  },
  {
    path: 'master-configs/process-level-form/:id',
    loadComponent: () =>
      import(
        './tabs/process-level/process-level-form/process-level-form.component'
      ).then((m) => m.ProcessLevelFormComponent),
    data: {
      title: 'tabs.processParameters',
      breadcrumb: 'tabs.processParameters',
    },
  },
  {
    path: 'access-management-table/access-management-table-form',
    loadComponent: () =>
      import(
        './tabs/access-management/access-management.component'
      ).then((m) => m.AccessManagementComponent),
    data: {
      title: 'tabs.access',
      breadcrumb: 'tabs.access',
    },
  },
  {
    path: 'access-management-table/access-management-table-form/:id',
    loadComponent: () =>
      import(
        './tabs/access-management/access-management.component'
      ).then((m) => m.AccessManagementComponent),
    data: {
      title: 'tabs.access',
      breadcrumb: 'tabs.access',
    },
  },
];
