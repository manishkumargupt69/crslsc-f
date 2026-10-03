import { Routes } from '@angular/router';
import { FormAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { SubZoneListComponent } from './list/sub-zone-list.component';
import { SubZoneFormComponent } from './form/sub-zone-form.component';

export const SUB_ZONE_ROUTES: Routes = [
  {
    path: '',
    component: SubZoneListComponent,
    data: {
      title: 'label.subZone',
      breadcrumb: 'label.subZone',
    },
  },
  {
    path: 'form',
    component: SubZoneFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.subZone',
      breadcrumb: 'label.subZone',
    },
  },
  {
    path: 'form/:id',
    component: SubZoneFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.subZone',
      breadcrumb: 'label.subZone',
    },
  },
  {
    path: 'sub-zone-form',
    component: SubZoneFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.subZone',
      breadcrumb: 'label.subZone',
    },
  },
  {
    path: 'add',
    component: SubZoneFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.subZone',
      breadcrumb: 'buttons.add',
      mode: 'add',
    },
  },
  {
    path: 'edit/:id',
    component: SubZoneFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.subZone',
      breadcrumb: 'buttons.edit',
      mode: 'edit',
    },
  },
  {
    path: 'view/:id',
    component: SubZoneFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.subZone',
      breadcrumb: 'buttons.view',
      mode: 'view',
    },
  },
];
