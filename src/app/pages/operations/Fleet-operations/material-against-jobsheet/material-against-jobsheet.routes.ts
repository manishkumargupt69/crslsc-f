import { Routes } from '@angular/router';

export const MATERIAL_AGAINST_JOBSHEET_ROUTES: Routes = [
    {
        path: '',
        loadComponent: () => import('./material-against-jobsheet.component').then(c => c.MaterialAgainstJobsheetComponent)
    }
];
