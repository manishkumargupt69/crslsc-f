import { Routes } from '@angular/router';
import { FormAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { StateFormComponent } from './form/state-form.component';
import { StateListComponent } from './list/state-list.component';

export const STATE_ROUTES: Routes = [
  {
    path: '',
    component: StateListComponent,
    data: {
      title: 'label.state',
      breadcrumb: 'label.state',
    },
  },
  {
    path: 'form',
    component: StateFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.state',
      breadcrumb: 'label.state',
    },
  },
  {
    path: 'form/:id',
    component: StateFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.state',
      breadcrumb: 'label.state',
    },
  },
  {
    path: 'state-form',
    component: StateFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.state',
      breadcrumb: 'label.state',
    },
  },
  {
    path: 'add',
    component: StateFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.state',
      breadcrumb: 'buttons.add',
      mode: 'add',
    },
  },
  {
    path: 'edit/:id',
    component: StateFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.state',
      breadcrumb: 'buttons.edit',
      mode: 'edit',
    },
  },
  {
    path: 'view/:id',
    component: StateFormComponent,
    data: {
      title: 'label.state',
      breadcrumb: 'buttons.view',
      mode: 'view',
    },
  },
];
