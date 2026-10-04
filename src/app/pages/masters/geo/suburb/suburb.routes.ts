import { Routes } from '@angular/router';
import { FormAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { SuburbListComponent } from './list/suburb-list.component';
import { SuburbFormComponent } from './form/suburb-form.component';

export const SUBURB_ROUTES: Routes = [
  {
    path: '',
    component: SuburbListComponent,
    data: {
      title: 'label.suburb',
      breadcrumb: 'label.suburb',
    },
  },
  {
    path: 'form',
    component: SuburbFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.suburb',
      breadcrumb: 'label.suburb',
    },
  },
  {
    path: 'form/:id',
    component: SuburbFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.suburb',
      breadcrumb: 'label.suburb',
    },
  },
  {
    path: 'suburb-form',
    component: SuburbFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.suburb',
      breadcrumb: 'label.suburb',
    },
  },
  {
    path: 'add',
    component: SuburbFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.suburb',
      breadcrumb: 'buttons.add',
      mode: 'add',
    },
  },
  {
    path: 'edit/:id',
    component: SuburbFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.suburb',
      breadcrumb: 'buttons.edit',
      mode: 'edit',
    },
  },
  {
    path: 'view/:id',
    component: SuburbFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.suburb',
      breadcrumb: 'buttons.view',
      mode: 'view',
    },
  },
];
