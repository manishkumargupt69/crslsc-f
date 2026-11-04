import { FormAccessGuard } from '@/shared/guards/form-access.guard';
import { Routes } from '@angular/router';

export const INVENTORY_ROUTES: Routes = [
  {
    path: 'ghu',
    data: { breadcrumb: 'GHU' },
    loadComponent: () => import('./ghu/ghu.component').then(m => m.GhuComponent)
  },
  {
    path: 'ghu/ghu-form',
    data: { breadcrumb: 'GHU Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'item-group',
    data: { breadcrumb: 'Item Group/Sub Group' },
    loadComponent: () => import('./item-group/item-group.component').then((m) => m.ItemGroupComponent)
  },
  {
    path: 'item-group/item-group-form',
    data: { breadcrumb: 'Item Group/Sub Group Form' },
    loadComponent: () => import('./item-group/item-group-form/item-group-form.component').then((m) => m.ItemGroupFormComponent)
  },
  {
    path: 'item-sub-group/item-sub-group-form',
    data: { breadcrumb: 'Item Group/Sub Group Form' },
    loadComponent: () => import('./item-group/item-sub-group-form/item-sub-group-form.component').then((m) => m.ItemSubGroupFormComponent)
  },
  {
    path: 'store',
    data: { breadcrumb: 'Store Master' },
    loadComponent: () => import('./store/store.component').then(m => m.StoreComponent)
  },
  {
    path: 'store/store-form',
    data: { breadcrumb: 'Store Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'item',
    data: { breadcrumb: 'Item Master' },
    loadComponent: () => import('./item/item.component').then((m) => m.ItemComponent)
  },
  {
    path: 'item/item-form',
    data: { breadcrumb: 'Item Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'article',
    data: { breadcrumb: 'Customer Article Master' },
    loadComponent: () => import('./article/article.component').then((m) => m.ArticleComponent)
  },
  {
    path: 'article/article-form',
    data: { breadcrumb: 'Customer Article Master Form' },
    loadComponent: () => import('./article/article-form/article-form.component').then((m) => m.ArticleFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'oem',
    data: { breadcrumb: 'OEM Master' },
    loadComponent: () => import('./oem/oem.component').then((m) => m.OemComponent)
  },
  {
    path: 'oem/oem-form',
    data: { breadcrumb: 'OEM Master Form' },
    loadComponent: () => import('./oem/oem-form/oem-form.component').then((m) => m.OemFormComponent)
  },
  {
    path: 'oem-product/product-form',
    data: { breadcrumb: 'OEM Master Form' },
    loadComponent: () => import('./oem/product-form/product-form.component').then((m) => m.ProductFormComponent)
  },
  {
    path: 'onHandInventoryDayWise',
    data: { breadcrumb: 'OnHand Inventory Day Wise' },
    loadComponent: () => import('./on-hand-inventory-day-wise/on-hand-inventory-day-wise.component').then((m) => m.OnHandInventoryDayWiseComponent)
  },
  {
    path: 'inventory-transaction',
    data: { breadcrumb: ' Inventory Transaction' },
    loadComponent: () => import('./inventory-transaction/inventory-transaction.component').then((m) => m.InventoryTransactionComponent)
  },
  {
    path: 'onhand',
    data: { breadcrumb: 'On Hand Inventory Details' },
    loadComponent: () => import('./on-hand/on-hand.component').then((m) => m.OnHandComponent)
  },
  {
    path: 'onhand/onhand-form',
    data: { breadcrumb: 'On Hand Inventory Details Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'hsncode',
    data: { breadcrumb: 'HSN Code' },
    loadComponent: () => import('./hsncode/hsncode.component').then((m) => m.HSNCodeComponent)
  },
  {
    path: 'hsncode/hsncode-form',
    data: { breadcrumb: 'HSN Code Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
];
