import { Routes } from "@angular/router";

export const ORM_ROUTES: Routes = [
    {
        path: '',
        data: { breadcrumb: 'ORM' },
        loadComponent: () => import('./orm.component').then((m) => m.OrmComponent)
    },
    {
        path: 'orm-form',
        data: { breadcrumb: 'ORM Form' },
        loadComponent: () => import('./orm-form/orm-form.component').then((m) => m.OrmFormComponent)
    }
];
