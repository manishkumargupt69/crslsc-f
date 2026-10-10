import { Routes } from '@angular/router';

export const UTILITY_ROUTES: Routes = [
  {
    path: '',
    children: [
      {
        path: '',
        redirectTo: 'image-to-text',
        pathMatch: 'full'
      },
      {
        path: 'image-to-text',
        loadComponent: () => import('./image-to-text/image-to-text.component').then((m) => m.ImageToTextComponent)
      },
      {
        path: 'aiApiLog',
        loadComponent: () => import('./ai-api-log/ai-api-log.component').then((m) => m.AiApiLogComponent)
      },
      {
        path: 'api-docs',
        loadComponent: () => import('./api-docs/api-docs.component').then((m) => m.ApiDocsComponent)
      },
      {
        path: 'user-guidance',
        loadComponent: () => import('./user-guidance/user-guidance.component').then((m) => m.UserGuidanceComponent)
      }
    ]
  }
];
