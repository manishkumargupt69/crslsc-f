import { Routes } from '@angular/router';
import { FormAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { CountryFormComponent } from './form/country-form.component';
import { CountryListComponent } from './list/country-list.component';

export const COUNTRY_ROUTES: Routes = [
  {
    path: '',
    component: CountryListComponent,
    data: {
      title: 'label.country',
      breadcrumb: 'label.country',
    },
  },
  {
    path: 'form',
    component: CountryFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.country',
      breadcrumb: 'label.country',
    },
  },
  {
    path: 'form/:id',
    component: CountryFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.country',
      breadcrumb: 'label.country',
    },
  },
  {
    path: 'country-form',
    component: CountryFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.country',
      breadcrumb: 'label.country',
    },
  },
  {
    path: 'add',
    component: CountryFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.country',
      breadcrumb: 'buttons.add',
      mode: 'add',
    },
  },
  {
    path: 'edit/:id',
    component: CountryFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.country',
      breadcrumb: 'buttons.edit',
      mode: 'edit',
    },
  },
  {
    path: 'view/:id',
    component: CountryFormComponent,
    data: {
      title: 'label.country',
      breadcrumb: 'buttons.view',
      mode: 'view',
    },
  },
];
