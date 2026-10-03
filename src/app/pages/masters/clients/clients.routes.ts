import { Routes } from '@angular/router';
import { formAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { ClientsFormComponent } from './form/clients-form.component';
import { ClientsListComponent } from './list/clients-list.component';

export const CLIENTS_ROUTES: Routes = [
  {
    path: '',
    component: ClientsListComponent,
    data: {
      title: 'navbar.clients',
      breadcrumb: 'navbar.clients',
    },
  },
  {
    path: 'form',
    component: ClientsFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.client',
      breadcrumb: 'label.client',
    },
  },
  {
    path: 'form/:id',
    component: ClientsFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.client',
      breadcrumb: 'label.client',
    },
  },
];
