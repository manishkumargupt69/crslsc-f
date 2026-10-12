import { Routes } from '@angular/router';

export default [
    { path: '', redirectTo: 'list', pathMatch: 'full' },
    { path: 'list', data: { breadcrumb: 'List' }, loadComponent: () => import('./userlist').then((m) => m.UserList) },
    { path: 'create', data: { breadcrumb: 'Create' }, loadComponent: () => import('./usercreate').then((m) => m.UserCreate) }
] as Routes;
