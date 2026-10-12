import { FormAccessGuard } from '@/shared/guards/form-access.guard';
import { Routes } from '@angular/router';

export const STOCK_TRANSFER_ROUTES: Routes = [
    {
        path: 'received-stn',
        data: { breadcrumb: 'Received STN' },
        loadComponent: () => import('./already-received/already-received.component').then(m => m.AlreadyReceivedComponent)
    },
    {
        path: 'receive-stn',
        data: { breadcrumb: 'Receive STN' },
        loadComponent: () => import('./istn-receive/istn-receive.component').then(m => m.IstnReceiveComponent)
    },
    {
        path: 'dispatched-stn',
        data: { breadcrumb: 'Dispatched STN' },
        loadComponent: () => import('./istn-dispatch/istn-dispatch.component').then(m => m.IstnDispatchComponent)
    },
    {
        path: 'dispatch-stn',
        data: { breadcrumb: 'Dispatch STN' },
        loadComponent: () => import('./pending-dispatch/pending-dispatch.component').then(m => m.PendingDispatchComponent)
    },
    {
        path: 'generate-stn',
        data: { breadcrumb: 'Generate STN' },
        loadComponent: () => import('./stock-transfer/stock-transfer.component').then(m => m.StockTransferComponent)
    },
    {
        path: 'generate-stn/form',
        data: { breadcrumb: 'Generate STN Form' },
        loadComponent: () => import('./stock-transfer/stock-transfer-form/stock-transfer-form.component').then((m) => m.StockTransferFormComponent)
    },
    {
        path: 'generate-stn/generate-stn-form',
        redirectTo: 'generate-stn/form',
        pathMatch: 'full'
    },
    {
        path: 'dispatch-stn/form',
        data: { breadcrumb: 'Dispatch STN Form' },
        loadComponent: () => import('./stock-transfer/stock-transfer-form/stock-transfer-form.component').then((m) => m.StockTransferFormComponent)
    },
    {
        path: 'receive-stn/form',
        data: { breadcrumb: 'Receive STN Form' },
        loadComponent: () => import('./stock-transfer/stock-transfer-form/stock-transfer-form.component').then((m) => m.StockTransferFormComponent)
    },
    // {
    //     path: 'dispatched-stn/dispatched-stn-form',
    //     data: { breadcrumb: 'Dispatched STN Form' },
    //     loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    //     canActivate: [FormAccessGuard]
    // },
    // {
    //     path: 'receive-stn/receive-stn-form',
    //     data: { breadcrumb: 'Receive STN Form' },
    //     loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    //     canActivate: [FormAccessGuard]
    // }

];
