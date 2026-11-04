import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';
export const ADMIN_ROUTES: Routes = [
  {
    path: 'branch',
    data: { breadcrumb: 'Branch' },
    loadComponent: () => import('./branch/branch.component').then(m => m.BranchComponent)
  },
  {
    path: 'company',
    data: { breadcrumb: 'Company' },
    loadComponent: () => import('./company/company.component').then(m => m.CompanyComponent)
  },
  {
    path: 'company/company-form',
    data: { breadcrumb: 'Company Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'user',
    data: { breadcrumb: 'User Master' },
    loadComponent: () => import('./user/user.component').then((m) => m.UserComponent)
  },
  {
    path: 'user/user-form',
    data: { breadcrumb: 'User Master Form' },
    loadComponent: () => import('./user/user-form/user-form.component').then((m) => m.UserFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'doc-type',
    data: { breadcrumb: 'DocType Category' },
    loadComponent: () => import('./doc-type/doc-type.component').then(m => m.DocTypeComponent)
  },
  {
    path: 'doc-type/doc-type-form',
    data: { breadcrumb: 'DocType Category Form' },
    loadComponent: () => import('./doc-type/doc-type-form/doc-type-form.component').then(m => m.DocTypeFormComponent),
  },
  {
    path: 'branch',
    data: { breadcrumb: 'Branch Master' },
    loadComponent: () => import('./branch/branch.component').then((m) => m.BranchComponent)
  },
  {
    path: 'branch/branch-form',
    data: { breadcrumb: 'Branch Master Form' },
    loadComponent: () => import('./branch/branch-form/branch-form.component').then((m) => m.BranchFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'document-numbering',
    data: { breadcrumb: 'Document Numbering' },
    loadComponent: () => import('./prefix/prefix.component').then((m) => m.PrefixComponent)
  },
  {
    path: 'document-numbering/document-numbering-form',
    data: { breadcrumb: 'Document Numbering Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
    {
    path: 'main-parameter',
    data: { breadcrumb: 'Main Parameter' },
    loadComponent: () => import('./main-parameter/main-parameter.component').then((m) => m.MainParameterComponent)
  },
  {
    path: 'main-parameter/main-parameter-form',
    data: { breadcrumb: 'Main Parameter Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'product',
    data: { breadcrumb: 'Product' },
    loadComponent: () => import('./product/product.component').then(m => m.ProductComponent)
  },
  {
    path: 'product/product-form',
    data: { breadcrumb: 'Product Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  }
];
