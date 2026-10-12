import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const GEO_ROUTES: Routes = [

    {
        path: 'region',
        data: { breadcrumb: 'Region' },
        loadComponent: () => import('./region/region.component').then((m) => m.RegionListComponent)
    },
    {
        path: 'region/region-form',
        data: { breadcrumb: 'Region Form' },
        loadComponent: () => import('./region/region-form/region-form.component').then((m) => m.RegionFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'zone',
        data: { breadcrumb: 'Zone' },
        loadComponent: () => import('./zone/zone.component').then((m) => m.ZoneComponent)
    },
    {
        path: 'zone/zone-form',
        data: { breadcrumb: 'Zone Form' },
        loadComponent: () => import('./zone/zone-form/zone-form.component').then((m) => m.ZoneFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'sub-zone',
        data: { breadcrumb: 'Sub-Zone' },
        loadComponent: () => import('./sub-zone/sub-zone.component').then((m) => m.SubZoneComponent)
    },
    {
        path: 'sub-zone/sub-zone-form',
        data: { breadcrumb: 'Sub-Zone Form' },
        loadComponent: () => import('./sub-zone/sub-zone-form/sub-zone-form.component').then((m) => m.SubZoneFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'postal-code',
        data: { breadcrumb: 'Postal-Code' },
        loadComponent: () => import('./postal-code/postal-code.component').then((m) => m.PostalCodeComponent)
    },
    {
        path: 'postal-code/postal-code-form',
        data: { breadcrumb: 'Postal-Code Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'suburb',
        data: { breadcrumb: 'Suburb' },
        loadComponent: () => import('./suburb/suburb.component').then((m) => m.SuburbComponent)
    },
    {
        path: 'suburb/suburb-form',
        data: { breadcrumb: 'Suburb Form' },
        loadComponent: () => import('./suburb/suburb-form/suburb-form.component').then((m) => m.SuburbFormComponent),
        canActivate: [FormAccessGuard]
    }
];
