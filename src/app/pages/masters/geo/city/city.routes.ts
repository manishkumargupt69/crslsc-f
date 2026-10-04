import { Routes } from '@angular/router';
import { FormAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { CityFormComponent } from './form/city-form.component';
import { CityListComponent } from './list/city-list.component';

export const CITY_ROUTES: Routes = [
  {
    path: '',
    component: CityListComponent,
    data: {
      title: 'label.city',
      breadcrumb: 'label.city',
    },
  },
  {
    path: 'form',
    component: CityFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.city',
      breadcrumb: 'label.city',
    },
  },
  {
    path: 'form/:id',
    component: CityFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.city',
      breadcrumb: 'label.city',
    },
  },
  {
    path: 'city-form',
    component: CityFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.city',
      breadcrumb: 'label.city',
    },
  },
  {
    path: 'add',
    component: CityFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.city',
      breadcrumb: 'buttons.add',
      mode: 'add',
    },
  },
  {
    path: 'edit/:id',
    component: CityFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.city',
      breadcrumb: 'buttons.edit',
      mode: 'edit',
    },
  },
  {
    path: 'view/:id',
    component: CityFormComponent,
    data: {
      title: 'label.city',
      breadcrumb: 'buttons.view',
      mode: 'view',
    },
  },
];
