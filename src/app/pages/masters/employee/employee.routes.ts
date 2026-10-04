import { Routes } from '@angular/router';
import { formAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { EmployeeFormComponent } from './form/employee-form.component';
import { EmployeeListComponent } from './list/employee-list.component';

export const EMPLOYEE_ROUTES: Routes = [
  {
    path: '',
    component: EmployeeListComponent,
    data: {
      title: 'label.employee',
      breadcrumb: 'label.employee',
    },
  },
  {
    path: 'form',
    component: EmployeeFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.employee',
      breadcrumb: 'label.employee',
    },
  },
  {
    path: 'form/:id',
    component: EmployeeFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.employee',
      breadcrumb: 'label.employee',
    },
  },
];
