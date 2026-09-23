import { Routes } from '@angular/router';
import { formAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { BranchesFormComponent } from './branches-form.component';
import { BranchesListComponent } from './branches-list.component';

export const BRANCHES_ROUTES: Routes = [
  {
    path: '',
    component: BranchesListComponent,
    data: {
      title: 'navbar.branches',
      breadcrumb: 'navbar.branches',
    },
  },
  {
    path: 'form',
    component: BranchesFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.branch',
      breadcrumb: 'label.branch',
    },
  },
];
