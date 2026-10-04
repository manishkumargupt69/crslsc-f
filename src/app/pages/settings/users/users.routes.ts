import { Routes } from '@angular/router';
import { formAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { UsersFormComponent } from './users-form.component';
import { UsersListComponent } from './users-list.component';

export const USERS_ROUTES: Routes = [
  {
    path: '',
    component: UsersListComponent,
    data: {
      title: 'navbar.users',
      breadcrumb: 'navbar.users',
    },
  },
  {
    path: 'form',
    component: UsersFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.user',
      breadcrumb: 'label.user',
    },
  },
  {
    path: 'form/:id',
    component: UsersFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.user',
      breadcrumb: 'label.user',
    },
  },
];
