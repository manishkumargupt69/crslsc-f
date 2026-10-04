import { Routes } from '@angular/router';
import { FormAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { RegionListComponent } from './list/region-list.component';
import { RegionFormComponent } from './form/region-form.component';

export const REGION_ROUTES: Routes = [
  {
    path: '',
    component: RegionListComponent,
    data: {
      title: 'label.region',
      breadcrumb: 'label.region',
    },
  },
  {
    path: 'form',
    component: RegionFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.region',
      breadcrumb: 'label.region',
    },
  },
  {
    path: 'form/:id',
    component: RegionFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.region',
      breadcrumb: 'label.region',
    },
  },
  {
    path: 'region-form',
    component: RegionFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.region',
      breadcrumb: 'label.region',
    },
  },
  {
    path: 'add',
    component: RegionFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.region',
      breadcrumb: 'buttons.add',
      mode: 'add',
    },
  },
  {
    path: 'edit/:id',
    component: RegionFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.region',
      breadcrumb: 'buttons.edit',
      mode: 'edit',
    },
  },
  {
    path: 'view/:id',
    component: RegionFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.region',
      breadcrumb: 'buttons.view',
      mode: 'view',
    },
  },
];
