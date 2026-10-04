import { Routes } from '@angular/router';

export const ROLE_MENU_MAPPING_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./role-menu-mapping.component').then((m) => m.RoleMenuMappingComponent),
    data: {
      title: 'navbar.roleMenuMapping',
      breadcrumb: 'navbar.roleMenuMapping',
    },
  },
];
