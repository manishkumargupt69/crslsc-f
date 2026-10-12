import { Routes } from "@angular/router";

export const MOBILE_APP_ROUTES: Routes = [
    {
        path: '',
        loadComponent: () => import('./mobileApp.component').then((m) => m.MobileAppComponent),
        children: [
            {
                path: 'apk',
                loadComponent: () => import('./apk/apk.component').then((m) => m.ApkComponent),
                data: { breadcrumb: 'APK' }
            }
        ]
    }
]
