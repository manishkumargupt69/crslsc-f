import { Routes } from '@angular/router';
import { apiLogDashboardGuard } from './api-log-dashboard.guard';

export const API_LOG_ROUTES: Routes = [
    {
        path: '',
        data: { breadcrumb: 'API Log History' },
        canActivate: [apiLogDashboardGuard],
        loadComponent: () => import('./dashboard/dashboard.component').then((m) => m.ApiLogsDashboardComponent)
    }
];
