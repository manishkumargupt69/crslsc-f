import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@/pages/auth/auth.service';

export const apiLogDashboardGuard: CanActivateFn = () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const userData = authService.getUserData();

    if (!userData || !Object.keys(userData).length) {
        return true;
    }

    const clientId = Number(
        userData.clientId ??
            userData.tenantId ??
            userData.vendorId ??
            userData.companyId ??
            localStorage.getItem('selectCompanyId') ??
            1000
    );

    const isSuperAdmin = clientId === 1000;
    const hasScopedClient = !Number.isNaN(clientId) && clientId > 0;

    if (isSuperAdmin || hasScopedClient) {
        return true;
    }

    return router.createUrlTree(['/dashboards']);
};
