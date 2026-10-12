import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const ACCOUNT_ROUTES: Routes = [
    {
        path: 'vendor',
        data: { breadcrumb: 'Vendor Master' },
        loadComponent: () => import('./vendor/vendor.component').then((m) => m.VendorComponent)
    },
    {
        path: 'vendor/vendor-form',
        data: { breadcrumb: 'Vendor Master Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    }
];
