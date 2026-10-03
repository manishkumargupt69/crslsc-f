import { Routes } from '@angular/router';
import { FormAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { ZoneListComponent } from './list/zone-list.component';
import { ZoneFormComponent } from './form/zone-form.component';

export const ZONE_ROUTES: Routes = [
  {
    path: '',
    component: ZoneListComponent,
    data: {
      title: 'label.zone',
      breadcrumb: 'label.zone',
    },
  },
  {
    path: 'form',
    component: ZoneFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.zone',
      breadcrumb: 'label.zone',
    },
  },
  {
    path: 'form/:id',
    component: ZoneFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.zone',
      breadcrumb: 'label.zone',
    },
  },
  {
    path: 'zone-form',
    component: ZoneFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.zone',
      breadcrumb: 'label.zone',
    },
  },
  {
    path: 'add',
    component: ZoneFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.zone',
      breadcrumb: 'buttons.add',
      mode: 'add',
    },
  },
  {
    path: 'edit/:id',
    component: ZoneFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.zone',
      breadcrumb: 'buttons.edit',
      mode: 'edit',
    },
  },
  {
    path: 'view/:id',
    component: ZoneFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.zone',
      breadcrumb: 'buttons.view',
      mode: 'view',
    },
  },
];
