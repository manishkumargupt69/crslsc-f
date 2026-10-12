import { Routes } from '@angular/router';

export const CALL_ANALYTICS_ROUTES: Routes = [
  {
    path: '',
    data: { breadcrumb: 'Call Analytics Dashboard' },
    loadComponent: () => import('./call-analytics.component').then((m) => m.CallAnalyticsComponent)
  }
];
