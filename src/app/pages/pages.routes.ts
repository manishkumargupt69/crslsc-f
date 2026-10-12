import { Routes } from '@angular/router';


export default [
   
    { path: 'empty', data: { breadcrumb: 'Empty' }, loadComponent: () => import('./empty/empty').then((m) => m.Empty) },
    { path: '**', redirectTo: '/notfound' }
] as Routes;
