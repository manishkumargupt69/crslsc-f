import { Routes } from '@angular/router';

export const INVENTORY_ROUTES: Routes = [
    {
        path: 'stock-transfer',
        data: { breadcrumb: 'Stock Transfer' },
        loadChildren: () => import('./stock-transfer/stock-transfer.routes').then(m => m.STOCK_TRANSFER_ROUTES)
    }
];
