import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const LOG_ROUTES: Routes = [

    {
        path: 'work-flow-log',
        data: { breadcrumb: 'Workflow Log' },
        loadComponent: () => import('./work-engine-log/work-engine-log.component').then((m) => m.WorkEngineLogComponent)
    },
    {
        path: 'api-log',
        data: { breadcrumb: 'API Log' },
        loadComponent: () => import('./api-log/api-log.component').then((m) => m.ApiLogComponent)
    },
    {
        path: 'api-log/:id',
        data: { breadcrumb: 'API Log Detail' },
        loadComponent: () => import('./api-log/api-log-detail/api-log-detail.component').then((m) => m.ApiLogDetailComponent)
    }
];
