import { Routes } from '@angular/router';

export const MASTER_DATA_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./master-data.component').then((m) => m.MasterDataComponent),
    children: [
      {
        path: 'account',
        data: { breadcrumb: 'Account' },
        loadChildren: () => import('./account/account.route').then(m => m.ACCOUNT_ROUTES)
      },
      {
        path: 'admin',
        data: { breadcrumb: 'Admin' },
        loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES)
      },
      {
        path: 'configuration',
        data: { breadcrumb: 'Configuration' },
        loadChildren: () => import('./configuration/configuration.routes').then(m => m.CONFIGURATION_ROUTES)
      },
      {
        path: 'creditControl',
        data: { breadcrumb: 'Credit Control' },
        loadChildren: () => import('./creditControl/credit-control.routes').then(m => m.CREDIT_CONTROL_ROUTES)
      },
      {
        path: 'finance',
        data: { breadcrumb: 'Finance' },
        loadChildren: () => import('./finance/finance.route').then(m => m.FINANCE_ROUTES)
      },
      {
        path: 'fleet-maintenance',
        data: { breadcrumb: 'Fleet Maintenance' },
        loadChildren: () => import('./fleet-maintenance/fleet-maintenance.route').then(m => m.FLEET_MAINTENANCE_ROUTES)
      },
      {
        path: 'fleet',
        data: { breadcrumb: 'Fleet' },
        loadChildren: () => import('./fleet/fleet.routes').then(m => m.FLEET_ROUTES)
      },
      {
        path: 'global',
        data: { breadcrumb: 'Global' },
        loadChildren: () => import('./global/global.routes').then(m => m.GLOBAL_ROUTES)
      },
      {
        path: 'inventory',
        data: { breadcrumb: 'Inventory' },
        loadChildren: () => import('./inventory/inventory.routes').then(m => m.INVENTORY_ROUTES)
      },
      {
        path: 'operation',
        data: { breadcrumb: 'Operation' },
        loadChildren: () => import('./operation/operation.routes').then(m => m.OPERATION_ROUTES)
      },
      {
        path: 'supportTicket',
        data: { breadcrumb: 'Support Ticket' },
        loadChildren: () => import('./supportTicket/support-ticket.routes').then(m => m.SUPPORT_TICKET_ROUTES)
      },
      {
        path: '',
        redirectTo: '/dashboards',
        pathMatch: 'full'
      }
    ]
  }
];
