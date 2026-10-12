import { Routes } from '@angular/router';
import { FORMULA_MASTER_ROUTES } from './formula-master/formula-master.routes';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const CONFIGURATION_ROUTES: Routes = [
    {
        path: 'work-engine',
        data: { breadcrumb: 'WorkFlow' },
        loadComponent: () => import('./work-engine/work-engine.component').then((m) => m.WorkEngineComponent)
    },
    {
        path: 'work-engine/work-engine-form',
        data: { breadcrumb: 'WorkFlow Form' },
        loadComponent: () => import('./work-engine/work-engine-form/work-engine-form.component').then((m) => m.WorkEngineFormComponent)
    },
    {
        path: 'formula-master',
        data: { breadcrumb: 'Formula Master' },
        loadChildren: () => import('./formula-master/formula-master.routes').then(f => f.FORMULA_MASTER_ROUTES)
    },
    {
        path: 'status-management/status-management-form',
        data: { breadcrumb: 'Status Management Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'carrier',
        data: { breadcrumb: 'Carrier' },
        loadComponent: () => import('./carrier/carrier.component').then((m) => m.CarrierComponent)
    },
    {
        path: 'carrier/carrier-form',
        data: { breadcrumb: 'Carrier Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    }

];
