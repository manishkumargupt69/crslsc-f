import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';
import { AccessControlGuard } from '@/shared/guards/access-control.guard';

export const OPERATION_ROUTES: Routes = [
    {
        path: 'instruction',
        data: { breadcrumb: 'Instructions' },
        loadComponent: () => import('./instruction/instruction.component').then((m) => m.InstructionComponent)
    },
    {
        path: 'instruction/instruction-form',
        data: { breadcrumb: 'Instructions Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'ship-point',
        data: { breadcrumb: 'Ship Point' },
        loadComponent: () => import('./ship-point/ship-point.component').then((m) => m.ShipPointComponent),
        // canActivate: [AccessControlGuard]
    },
    {
        path: 'ship-point/ship-point-form',
        data: { breadcrumb: 'Ship Point Form' },
        loadComponent: () => import('./ship-point/ship-point-form/ship-point-form.component').then((m) => m.ShipPointFormComponent)
    },
    {
        path: 'ship-point/ship-point-form/:id',
        data: { breadcrumb: 'Ship Point Form' },
        loadComponent: () => import('./ship-point/ship-point-form/ship-point-form.component').then((m) => m.ShipPointFormComponent)
    },
    {
        path: 'service-network',
        data: { breadcrumb: 'Service Network' },
        loadComponent: () => import('./service-network/service-network.component').then((m) => m.ServiceNetworkComponent)
    },
    {
        path: 'service-network/service-network-form',
        data: { breadcrumb: 'Service Network Form' },
        loadComponent: () => import('./service-network/service-network-form/service-network-form.component').then((m) => m.ServiceNetworkFormComponent),
    },
    {
        path: 'service-network-leg',
        data: { breadcrumb: 'Service Network Leg' },
        loadComponent: () => import('./transport-route/transport-route.component').then((m) => m.TransportRouteComponent)
    },
    {
        path: 'service-network-leg/service-network-leg-form',
        data: { breadcrumb: 'Service Network Leg Form' },
        loadComponent: () => import('./transport-route/transport-route-form/transport-route-form.component').then((m) => m.TransportRouteFormComponent),
    },
    {
        path: 'country',
        data: { breadcrumb: 'Country' },
        loadComponent: () => import('./country/country.component').then((m) => m.CountryComponent)
    },
    {
        path: 'country/country-form',
        data: { breadcrumb: 'Country Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'state',
        data: { breadcrumb: 'State' },
        loadComponent: () => import('./state/state.component').then((m) => m.StateListComponent)
    },
    {
        path: 'state/state-form',
        data: { breadcrumb: 'State Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'city',
        data: { breadcrumb: 'City' },
        loadComponent: () => import('./city/city.component').then((m) => m.CityComponent)
    },
    {
        path: 'city/city-form',
        data: { breadcrumb: 'City Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'oda',
        data: { breadcrumb: 'ODA' },
        loadComponent: () => import('./oda/oda.component').then((m) => m.OdaComponent)
    },
    {
        path: 'oda/oda-form',
        data: { breadcrumb: 'ODA Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'activity',
        data: { breadcrumb: 'Activity Master' },
        loadComponent: () => import('./activity/activity.component').then((m) => m.ActivityComponent)
    },
    {
        path: 'activity/activity-form',
        data: { breadcrumb: 'Activity Master Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'process',
        data: { breadcrumb: 'Process/Sub Process' },
        loadComponent: () => import('./process-master/process-master.component').then((m) => m.ProcessMasterComponent)
    },
    {
        path: 'process/process-form',
        data: { breadcrumb: 'Process/Sub Process Form' },
        loadComponent: () => import('./process-master/process-form/process-form.component').then((m) => m.ProcessFormComponent)
    },
    {
        path: 'process/sub-process-form',
        data: { breadcrumb: 'Process/Sub Process Form' },
        loadComponent: () => import('./process-master/sub-process-form/sub-process-form.component').then((m) => m.SubProcessFormComponent)
    },
    {
        path: 'assesment-request',
        data: { breadcrumb: 'Assessment Request' },
        loadComponent: () => import('./assesment-request/assesment-request.component').then((m) => m.AssesmentRequestComponent)
    },
    {
        path: 'assesment-request/assesment-request-form',
        data: { breadcrumb: 'Assessment Request Form' },
        loadComponent: () => import('./assesment-request/assesment-request-form/assesment-request-form.component').then((m) => m.AssesmentRequestFormComponent)
    },
    {
        path: 'assesment-request/assesment-request-form/:id',
        data: { breadcrumb: 'Assessment Request Form' },
        loadComponent: () => import('./assesment-request/assesment-request-form/assesment-request-form.component').then((m) => m.AssesmentRequestFormComponent)
    }
];
