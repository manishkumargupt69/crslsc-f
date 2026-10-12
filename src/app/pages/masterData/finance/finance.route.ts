import { Routes } from "@angular/router";
import { FormAccessGuard } from "@/shared/guards/form-access.guard";

export const FINANCE_ROUTES: Routes = [
    {
        path: 'account-head',
        data: { breadcrumb: 'Account Head' },
        loadComponent: () => import('./account-head/account-head.component').then((m) => m.AccountHeadComponent)
    },
    {
        path: 'account-head/account-head-form',
        data: { breadcrumb: 'Account Head Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'account-group',
        data: { breadcrumb: 'Account Group' },
        loadComponent: () => import('./account-group/account-group.component').then((m) => m.AccountGroupComponent)
    },
    {
        path: 'account-group/account-group-form',
        data: { breadcrumb: 'Account Group Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'account-sub-group',
        data: { breadcrumb: 'Account Sub Group' },
        loadComponent: () => import('./account-sub-group/account-sub-group.component').then((m) => m.AccountSubGroupComponent)
    },
    {
        path: 'account-sub-group/account-sub-group-form',
        data: { breadcrumb: 'Account Sub Group Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'account',
        data: { breadcrumb: 'Account Ledger' },
        loadComponent: () => import('./account/account.component').then((m) => m.AccountComponent)
    },
    {
        path: 'account/account-form',
        data: { breadcrumb: 'Account Ledger Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'ledger-config',
        data: { breadcrumb: 'Account Configuration' },
        loadComponent: () => import('./ledger-config/ledger-config.component').then((m) => m.LedgerConfigComponent)
    },
    {
        path: 'ledger-config/ledger-config-form',
        data: { breadcrumb: 'Account Configuration Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        // canActivate: [FormAccessGuard]
    },
    {
        path: 'fixed-asset',
        data: { breadcrumb: 'Fixed Asset' },
        loadComponent: () => import('./fixed-asset/fixed-asset.component').then((m) => m.FixedAssetComponent)
    },
    {
        path: 'account-ledger-transaction',
        data: { breadcrumb: 'Account Ledger Transaction' },
        loadComponent: () => import('./account-ledger-transaction/account-ledger-transaction.component').then((m) => m.AccountLedgerTransactionComponent)
    }
];
