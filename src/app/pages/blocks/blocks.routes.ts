import { Routes } from '@angular/router';

export default [{ path: '', data: { breadcrumb: 'Free Blocks' }, loadComponent: () => import('@/pages/blocks/blocks').then((m) => m.Blocks) }] as Routes;
