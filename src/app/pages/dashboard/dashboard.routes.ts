import { inject } from '@angular/core';
import { Routes, Router, CanActivateFn } from '@angular/router';
import { AuthService } from '@/pages/auth/auth.service';

export const vendorDashboardGuard: CanActivateFn = () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    if (authService.isVendor()) {
        return router.createUrlTree(['/dashboards/vendor-dashboard']);
    }
    return true;
};

export default [
    { path: '', redirectTo: 'analytics', pathMatch: 'full' },
    { path: 'vendor-dashboard', data: { breadcrumb: 'Vendor Dashboard' }, loadComponent: () => import('./analytics/vendor-dashboard/vendor-dashboard.component').then((c) => c.VendorDashboardComponent) },
    { path: 'analytics', data: { breadcrumb: 'Analytics Dashboard' }, canActivate: [vendorDashboardGuard], loadComponent: () => import('./analytics/dashboardanalytics').then((c) => c.DashboardAnalytics) },
    { path: 'apiLog-dashboard', data: { breadcrumb: 'API Log Dashboard' }, loadChildren: () => import('./api-logs/api-logs.routes').then((m) => m.API_LOG_ROUTES) },
    { path: 'call-analytics-dashboard', data: { breadcrumb: 'Call Analytics Dashboard' }, loadChildren: () => import('./call-analytics/call-analytics.routes').then((m) => m.CALL_ANALYTICS_ROUTES) },
    { path: 'duplicate-image-dashboard', data: { breadcrumb: 'Duplicate Image Dashboard' }, loadComponent: () => import('../operations/duplicate-image-dashboard/duplicate-image-dashboard.component').then((m) => m.DuplicateImageDashboardComponent) },

    { path: 'sales', data: { breadcrumb: 'Sales Dashboard' }, loadComponent: () => import('./sales/dashboardsales').then((c) => c.DashboardSales) },
    { path: 'saas', data: { breadcrumb: 'Saas Dashboard' }, loadComponent: () => import('./saas/dashboardsaas').then((c) => c.DashboardSaas) },
    { path: 'fleet-operation', data: { breadcrumb: 'Fleet Operation Dashboard' }, loadComponent: () => import('../operations/Fleet-operations/fleet-operations-dashboard/fleet-operations-dashboard.component').then((c) => c.FleetOperationsDashboardComponent) },
    { path: 'assessment-dashboard', data: { breadcrumb: 'Assessment Dashboard' }, loadComponent: () => import('./assessment-dashboard/assessment-dashboard.component').then((c) => c.AssessmentDashboardComponent) }

] as Routes;
