import { Routes } from '@angular/router';

export const EXECUTION_ROUTES: Routes = [
    {
        path: 'trip-execution',
        data: { breadcrumb: 'Trip Execution' },
        loadComponent: () => import('./trip-execution/trip-execution.component').then(m => m.TripExecutionComponent)
    },
    {
        path: 'trip-execution/:id',
        data: { breadcrumb: 'Trip Execution Detail' },
        loadComponent: () => import('./trip-execution/trip-execution-detail/trip-execution-detail.component').then(m => m.TripExecutionDetailComponent)
    },
    {
        path: 'non-transport-job-execution',
        data: { breadcrumb: 'Non Transport Job Execution' },
        loadComponent: () => import('./non-transport-job-execution/non-transport-job-execution.component').then(m => m.NonTransportJobExecutionComponent)
    }
];
