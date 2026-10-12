import { Routes } from '@angular/router';

export const MASTER_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./master.component').then((m) => m.MasterComponent),
    children: [
      {
        path: 'config',
        data: { breadcrumb: 'Config' },
        loadChildren: () => import('./config/config.routes').then(c => c.CONFIG_ROUTES)
      },

      {
        path: '',
        redirectTo: '/dashboards',
        pathMatch: 'full'
      },
      {
        path: 'skill',
        data: { breadcrumb: 'SKILL' },
        loadChildren: () => import('./config/skill/skill.routes').then((c) => c.SKILL_ROUTES)
      }
    ]
  }
];


