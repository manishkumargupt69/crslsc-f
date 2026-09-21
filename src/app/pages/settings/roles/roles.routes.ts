import { Routes } from '@angular/router';
import { formAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { RolesFormComponent } from './roles-form.component';
import { RolesListComponent } from './roles-list.component';

export const ROLES_ROUTES: Routes = [
  {
    path: '',
    component: RolesListComponent,
    data: {
      title: 'navbar.roles',
      breadcrumb: 'navbar.roles',
    },
  },
  {
    path: 'form',
    component: RolesFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'navbar.roles',
      breadcrumb: 'navbar.roles',
    },
  },
];
