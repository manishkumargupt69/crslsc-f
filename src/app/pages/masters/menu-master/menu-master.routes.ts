import { Routes } from '@angular/router';
import { formAccessGuard, unsavedChangesGuard } from '@/core/guards';
import { MenuMasterFormComponent } from './form/menu-master-form.component';
import { MenuMasterListComponent } from './list/menu-master-list.component';

export const MENU_MASTER_ROUTES: Routes = [
  {
    path: '',
    component: MenuMasterListComponent,
    data: {
      title: 'navbar.menuMaster',
      breadcrumb: 'navbar.menuMaster',
    },
  },
  {
    path: 'form',
    component: MenuMasterFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'navbar.menuMaster',
      breadcrumb: 'navbar.menuMaster',
    },
  },
  {
    path: 'form/:id',
    component: MenuMasterFormComponent,
    canActivate: [formAccessGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'navbar.menuMaster',
      breadcrumb: 'navbar.menuMaster',
    },
  },
  // TMS legacy route redirect within menu-master feature:
  {
    path: 'menu-master-form',
    redirectTo: 'form',
    pathMatch: 'full',
  },
];
