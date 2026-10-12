import { Routes } from '@angular/router';

export const EXTERNAL_JOB_SHEET_ROUTES: Routes = [
    {
        path: '',
        data: { breadcrumb: 'External Job Sheet Management' },
        loadComponent: () =>
            import('./external-job-sheet-managment.component').then(m => m.ExternalJobSheetManagmentComponent)
    },
    {
        path: 'form',
        data: { breadcrumb: 'External Job Sheet Form' },
        loadComponent: () =>
            import('./external-job-sheet-form/external-job-sheet-form.component').then(m => m.ExternalJobSheetFormComponent)
    },
];
