import { Routes } from '@angular/router';
import { FormAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { PostalCodeFormComponent } from './form/postal-code-form.component';
import { PostalCodeListComponent } from './list/postal-code-list.component';

export const POSTAL_CODE_ROUTES: Routes = [
  {
    path: '',
    component: PostalCodeListComponent,
    data: {
      title: 'label.postalCode',
      breadcrumb: 'label.postalCode',
    },
  },
  {
    path: 'form',
    component: PostalCodeFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.postalCode',
      breadcrumb: 'label.postalCode',
    },
  },
  {
    path: 'form/:id',
    component: PostalCodeFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.postalCode',
      breadcrumb: 'label.postalCode',
    },
  },
  {
    path: 'postal-code-form',
    component: PostalCodeFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.postalCode',
      breadcrumb: 'label.postalCode',
    },
  },
  {
    path: 'add',
    component: PostalCodeFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.postalCode',
      breadcrumb: 'buttons.add',
      mode: 'add',
    },
  },
  {
    path: 'edit/:id',
    component: PostalCodeFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.postalCode',
      breadcrumb: 'buttons.edit',
      mode: 'edit',
    },
  },
  {
    path: 'view/:id',
    component: PostalCodeFormComponent,
    data: {
      title: 'label.postalCode',
      breadcrumb: 'buttons.view',
      mode: 'view',
    },
  },
];
