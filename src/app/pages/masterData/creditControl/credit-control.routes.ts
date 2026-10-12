import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const CREDIT_CONTROL_ROUTES: Routes = [
  {
    path: 'customer',
    data: { breadcrumb: 'Customer Master' },
    loadComponent: () => import('./customer/customer.component').then(m => m.CustomerComponent)
  },
  {
    path: 'customer/customer-form',
    data: { breadcrumb: 'Customer Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then(m => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'customer-contract',
    data: { breadcrumb: 'Contract Master' },
    loadComponent: () => import('./customer-contract/customer-contract/customer-contract.component').then((m) => m.CustomerContractComponent)
  },
  {
    path: 'customer-contract/customer-contract-form',
    data: { breadcrumb: 'Contract Master Form' },
    loadComponent: () => import('./customer-contract/customer-contract/contract-form/contract-form.component').then((m) => m.ContractFormComponent)
  },
  {
    path: 'billing-party',
    data: { breadcrumb: 'Billing Party' },
    loadComponent: () => import('./billing-party/billing-party.component').then((m) => m.BillingPartyComponent)
  },
  {
    path: 'billing-party/billing-party-form',
    data: { breadcrumb: 'billing-party Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'paymentTerm',
    data: { breadcrumb: 'Payment Term' },
    loadComponent: () => import('./payment-terms/payment-terms.component').then((m) => m.PaymentTermsComponent)
  },
  {
    path: 'PaymentTerm/PaymentTerm-party-form',
    data: { breadcrumb: 'PaymentTerm Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'customer-group',
    data: { breadcrumb: "Customer Group" },
    loadComponent: () => import('./customer-group/customer-group.component').then(m => m.CustomerGroupComponent)
  },
  {
    path: 'customer-group/customer-group-form',
    data: { breadcrumb: 'Customer Group Form' },
    loadComponent: () => import('@/shared/master-form.component').then(m => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  // {
  //   path: 'cus-ghu-map',
  //   data: { breadcrumb: "Customer GHU Map" },
  //   loadComponent: () => import('./cus-ghumap/cus-ghumap.component').then(m => m.CusGHUMapComponent)
  // },
  // {
  //   path: 'cus-ghu-map/cus-ghu-map-form',
  //   data: { breadcrumb: 'Customer GHU Map Form' },
  //   loadComponent: () => import('@/shared/master-form.component').then(m => m.MasterFormComponent),
  // },
];
