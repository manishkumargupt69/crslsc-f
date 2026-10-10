import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const UPLOAD_ROUTES: Routes = [

    {
        path: 'bulk-file-upload',
        data: { breadcrumb: 'Bulk File Upload' },
        loadComponent: () => import('./bulk-file-upload/bulk-file-upload.component').then((m) => m.BulkFileUploadComponent)
    },
    {
        path: 'bulk-file-upload/excel-data',
        data: { breadcrumb: 'Excel Data' },
        loadComponent: () => import('./bulk-file-upload/excel-data/excel-data.component').then((m) => m.ExcelDataComponent)
    },
    {
        path: 'bulk-upload',
        data: { breadcrumb: 'Bulk Upload' },
        loadComponent: () => import('./bulk-upload/bulk-upload.component').then((m) => m.BulkUploadComponent)
    }
];
