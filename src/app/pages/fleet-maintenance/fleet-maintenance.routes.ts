import { Routes } from '@angular/router';

export const FLEET_MAINTENANCE_ROUTES: Routes = [
    {
        path: '',
        loadComponent: () => import('./fleet-maintenance.component').then((m) => m.FleetMaintenanceComponent),
        children: [
            {
                path: 'orm',
                data: { breadcrumb: 'ORM' },
                loadChildren: () => import('./orm/orm.routes').then(m => m.ORM_ROUTES)
            },
            {
                path: 'job-sheet',
                data: { breadcrumb: 'job sheet' },
                loadChildren: () => import('./job-sheet-managment/job-sheet-managment.routes').then(m => m.JOB_SHEET_MANAGMENT_ROUTES)
            },
            {
                path: 'external-job-sheet',
                data: { breadcrumb: 'External Job Sheet' },
                loadChildren: () => import('./external-job-sheet-managment/external-job-sheet-managment.routes').then(m => m.EXTERNAL_JOB_SHEET_ROUTES)
            },
            {
                path: 'mechanic-work',
                data: { breadcrumb: 'Mechanic Work' },
                loadComponent: () => import('./mechanic-work-screen/mechanic-work-screen.component').then(m => m.MechanicWorkScreenComponent)
            },
            {
                path: 'vehicle-daily-km',
                data: { breadcrumb: 'Vehicle Daily Km' },
                loadComponent: () => import('./vehicle-daily-kilometer/vehicle-daily-kilometer.component').then(m => m.VehicleDailyKilometerComponent)
            },
            {
                path: 'vehicle-status-log',
                data: { breadcrumb: 'Vehicle Status Log' },
                loadComponent: () => import('./vehicle-status-log/vehicle-status-log.component').then(m => m.VehicleStatusLogComponent)
            },
            {
                path: 'tyre-management',
                data: { breadcrumb: 'Tyre Management' },
                loadComponent: () => import('./tyre-management/tyre-management.component').then(m => m.TyreManagementComponent)
            },
            {
                path: 'trace-tyre',
                loadComponent: () => import('./trace-tyre/trace-tyre.component').then(m => m.TraceTyreComponent)
            },
            {
                path: 'tyre-fleet-managment',
                data: { breadcrumb: 'Tyre Fleet Management' },
                loadComponent: () => import('./tyre-fleet-managment/tyre-fleet-managment.component').then(m => m.TyreFleetManagmentComponent)
            },
            {
                path: 'tyre-fleet-managment/order-bill-form',
                pathMatch: 'full',
                data: { breadcrumb: 'Order Bill Form' },
                loadComponent: () => import('./tyre-fleet-managment/order-bill-form/order-bill-form.component').then(m => m.OrderBillFormComponent)
            },
            {
                path: 'tyre-fleet-managment/repair-order-management',
                pathMatch: 'full',
                data: { breadcrumb: 'Repair order Managemnt' },
                loadComponent: () => import('./tyre-fleet-managment/repair-order-management/repair-order-management.component').then(m => m.RepairOrderManagementComponent)
            },
            {
                path: 'tyre-fleet-managment/repair-order-management/form',
                pathMatch: 'full',
                data: { breadcrumb: 'Repair order Form' },
                loadComponent: () => import('./tyre-fleet-managment/repair-order-management/repair-order-form/repair-order-form.component').then(m => m.RepairOrderFormComponent)
            },
            {
                path: 'tyre-jobsheet',
                data: { breadcrumb: 'Tyre Job Sheet' },
                loadChildren: () => import('./tyre-jobsheet/tyre-jobsheet.routes').then(m => m.TYRE_JOBSHEET_ROUTES)
            },
            {
                path: 'gate-pass',
                pathMatch: 'full',
                data: { breadcrumb: 'Gate Pass' },
                loadComponent: () => import('@/pages/fleet-maintenance/tyre-fleet-managment/gate-pass/gate-pass.component').then(m => m.GatePassComponent)
            },
            {
                path: 'gate-pass/form',
                pathMatch: 'full',
                data: { breadcrumb: 'Gate Pass Form' },
                loadComponent: () => import('@/pages/fleet-maintenance/tyre-fleet-managment/gate-pass/gate-pass-form/gate-pass-form.component').then(m => m.GatePassFormComponent)
            },
            {
                path: 'gate-pass/form/:id',
                data: { breadcrumb: 'Gate Pass Form' },
                loadComponent: () => import('@/pages/fleet-maintenance/tyre-fleet-managment/gate-pass/gate-pass-form/gate-pass-form.component').then(m => m.GatePassFormComponent)
            },
            {
                path: 'gate-pass/:id',
                data: { breadcrumb: 'Gate Pass Details' },
                loadComponent: () => import('@/pages/fleet-maintenance/tyre-fleet-managment/gate-pass/gate-pass-form/gate-pass-form.component').then(m => m.GatePassFormComponent)
            },
            {
                path: 'tyre-fleet-managment/gate-pass',
                pathMatch: 'full',
                data: { breadcrumb: 'Gate Pass' },
                loadComponent: () => import('@/pages/fleet-maintenance/tyre-fleet-managment/gate-pass/gate-pass.component').then(m => m.GatePassComponent)
            },
            {
                path: 'tyre-fleet-managment/gate-pass/form',
                pathMatch: 'full',
                data: { breadcrumb: 'Gate Pass Form' },
                loadComponent: () => import('@/pages/fleet-maintenance/tyre-fleet-managment/gate-pass/gate-pass-form/gate-pass-form.component').then(m => m.GatePassFormComponent)
            },
            {
                path: 'tyre-fleet-managment/gate-pass/form/:id',
                data: { breadcrumb: 'Gate Pass Form' },
                loadComponent: () => import('@/pages/fleet-maintenance/tyre-fleet-managment/gate-pass/gate-pass-form/gate-pass-form.component').then(m => m.GatePassFormComponent)
            },
            {
                path: 'tyre-fleet-managment/gate-pass/:id',
                data: { breadcrumb: 'Gate Pass Details' },
                loadComponent: () => import('@/pages/fleet-maintenance/tyre-fleet-managment/gate-pass/gate-pass-form/gate-pass-form.component').then(m => m.GatePassFormComponent)
            },
            {
                path: 'vehicle-daily-km-form',
                data: { breadcrumb: 'Vehicle Daily Kilometer Form' },
                loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
            }
        ]
    }
];

