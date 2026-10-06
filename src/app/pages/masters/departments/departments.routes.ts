import { Routes } from '@angular/router';
import { formAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { DepartmentsFormComponent } from './form/departments-form.component';
import { DepartmentsListComponent } from './list/departments-list.component';

export const DEPARTMENTS_ROUTES: Routes = [
  {
    path: '',
    component: DepartmentsListComponent,
    data: {
      title: 'label.departmentMaster',
      breadcrumb: 'label.departmentMaster',
    },
  },
  {
    path: 'form',
    component: DepartmentsFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.departmentMaster',
      breadcrumb: 'label.departmentMaster',
      mode: 'add',
    },
  },
  {
    path: 'form/:id',
    component: DepartmentsFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.departmentMaster',
      breadcrumb: 'label.departmentMaster',
      mode: 'edit',
    },
  },
  {
    path: ':id/view',
    redirectTo: 'form/:id',
    pathMatch: 'full',
  },
  {
    path: ':id/edit',
    redirectTo: 'form/:id',
    pathMatch: 'full',
  },
  {
    path: ':id',
    redirectTo: 'form/:id',
    pathMatch: 'full',
  },
];
