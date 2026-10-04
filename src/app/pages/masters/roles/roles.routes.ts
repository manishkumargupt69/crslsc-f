import { Routes } from '@angular/router';
import { formAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { RoleFormComponent } from './form/role-form.component';
import { RoleListComponent } from './list/role-list.component';

export const ROLES_ROUTES: Routes = [
  {
    path: '',
    component: RoleListComponent,
    data: {
      title: 'navbar.roleMaster',
      breadcrumb: 'navbar.roleMaster',
    },
  },
  {
    path: 'form',
    component: RoleFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'navbar.roleMaster',
      breadcrumb: 'navbar.roleMaster',
    },
  },
  {
    path: 'form/:id',
    component: RoleFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'navbar.roleMaster',
      breadcrumb: 'navbar.roleMaster',
    },
  },
  {
    path: 'role-form',
    redirectTo: 'form',
    pathMatch: 'full',
  },
  {
    path: 'role-form/:id',
    redirectTo: 'form/:id',
    pathMatch: 'full',
  },
];
