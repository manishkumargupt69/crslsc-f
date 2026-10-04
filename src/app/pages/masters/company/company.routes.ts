import { Routes } from '@angular/router';
import { FormAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { CompanyFormComponent } from './form/company-form.component';
import { CompanyListComponent } from './list/company-list.component';

export const COMPANY_ROUTES: Routes = [
  {
    path: '',
    component: CompanyListComponent,
    data: {
      title: 'label.company',
      breadcrumb: 'label.company',
    },
  },
  {
    path: 'form',
    component: CompanyFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.company',
      breadcrumb: 'label.company',
    },
  },
  {
    path: 'form/:id',
    component: CompanyFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.company',
      breadcrumb: 'label.company',
    },
  },
  {
    path: 'company-form',
    component: CompanyFormComponent,
    canActivate: [FormAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.company',
      breadcrumb: 'label.company',
    },
  },
  {
    path: 'add',
    component: CompanyFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.company',
      breadcrumb: 'buttons.add',
      mode: 'add',
    },
  },
  {
    path: 'edit/:id',
    component: CompanyFormComponent,
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.company',
      breadcrumb: 'buttons.edit',
      mode: 'edit',
    },
  },
  {
    path: 'view/:id',
    component: CompanyFormComponent,
    data: {
      title: 'label.company',
      breadcrumb: 'buttons.view',
      mode: 'view',
    },
  },
];
