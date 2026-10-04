import { Routes } from '@angular/router';
import { formAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { QuickCodesFormComponent } from './form/quick-codes-form.component';
import { QuickCodesListComponent } from './list/quick-codes-list.component';

export const QUICK_CODES_ROUTES: Routes = [
  {
    path: '',
    component: QuickCodesListComponent,
    data: {
      title: 'navbar.quickCodes',
      breadcrumb: 'navbar.quickCodes',
    },
  },
  {
    path: 'form',
    component: QuickCodesFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.quickCode',
      breadcrumb: 'label.quickCode',
    },
  },
  {
    path: 'form/:id',
    component: QuickCodesFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'label.quickCode',
      breadcrumb: 'label.quickCode',
    },
  },
];
