import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const GLOBAL_ROUTES: Routes = [
  {
    path: 'client',
    data: { breadcrumb: 'Client Master' },
    loadComponent: () => import('./client/client.component').then((m) => m.ClientComponent)
  },
  {
    path: 'client/client-form',
    data: { breadcrumb: 'Client Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'general-code',
    data: { breadcrumb: 'General Code' },
    loadComponent: () => import('./general-code/general-code.component').then(m => m.GeneralCodeComponent)
  },
  {
    path: 'menu',
    data: { breadcrumb: 'Menu' },
    loadComponent: () => import('./menu/menu.component').then(m => m.MenuComponent)
  },
  // {
  //   path: 'menu-permission',
  //   data: { breadcrumb: 'Menu Permission' },
  //   loadComponent: () => import('./menu-permission/menu-master.component').then(m => m.MenuPermissionComponent)
  // },
  {
    path: 'role',
    data: { breadcrumb: 'Role' },
    loadComponent: () => import('./role/role.component').then(m => m.RoleComponent)
  },
  {
    path: 'role-menu-mapping',
    data: { breadcrumb: 'Role Menu Mapping' },
    loadComponent: () => import('./role-menu-mapping/role-menu-mapping.component').then(m => m.RoleMenuMappingComponent)
  },
  {
    path: 'quick-code',
    data: { breadcrumb: 'Quick Code' },
    loadComponent: () => import('./quick-code/quick-code.component').then((m) => m.QuickCodeComponent)
  },
  {
    path: 'quick-code/quick-code-form',
    data: { breadcrumb: 'Quick-code Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'table-setting-form',
    data: { breadcrumb: 'Table Settings' },
    loadComponent: () => import('./table-setting-form/table-setting-form.component').then((m) => m.TableSettingFormComponent)
  },
  {
    path: 'uom',
    data: { breadcrumb: 'UOM' },
    loadComponent: () => import('./uom/uom.component').then((m) => m.UomComponent)
  },
  {
    path: 'uom/uom-form',
    data: { breadcrumb: 'UOM Form' },
    loadComponent: () => import('./uom/uom-form/uom-form.component').then((m) => m.UomFormComponent)
  },
  {
    path: 'department',
    data: { breadcrumb: 'Department Master' },
    loadComponent: () => import('../../masterData/global/department/department.component').then((m) => m.DepartmentComponent)
  },
  {
    path: 'department/department-form',
    data: { breadcrumb: 'Department Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'role',
    data: { breadcrumb: 'Role' },
    loadComponent: () => import('./role/role.component').then(m => m.RoleComponent),
  },
  {
    path: 'role/role-form',
    data: { breadcrumb: 'Role Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'menu-master',
    data: { breadcrumb: 'Menu Master' },
    loadComponent: () => import('./menu-master/menu-master.component').then((m) => m.MenuMasterComponent)
  },
  {
    path: 'menu-master/menu-master-form',
    data: { breadcrumb: 'Menu Master Form' },
    loadComponent: () => import('./menu-master/menu-master-form/menu-master-form.component').then((m) => m.MenuMasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'menu-permission',
    data: { breadcrumb: 'Menu Permission' },
    loadComponent: () => import('./menu-permission/menu-permission.component').then(m => m.MenuPermissionComponent)
  },
  {
    path: 'menu-permission/menu-permission-form',
    data: { breadcrumb: 'Menu Permission Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'stock-status',
    data: { breadcrumb: 'Stock Status' },
    loadComponent: () => import('./stock-status/stock-status.component').then((m) => m.StockStatusComponent)
  },
  {
    path: 'stock-status/stock-form',
    data: { breadcrumb: 'Stock Status Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'inventory-status',
    data: { breadcrumb: 'Inventory Status' },
    loadComponent: () => import('./inventory-status/inventory-status.component').then((m) => m.InventoryStatusComponent)
  },
  {
    path: 'inventory-status/inventory-form',
    data: { breadcrumb: 'Inventory Status Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'shipper',
    data: { breadcrumb: 'Shipper Master' },
    loadComponent: () => import('@/pages/masterData/global/shipper/shipper.component').then((m) => m.ShipperComponent)
  },
  {
    path: 'shipper/shipper-form',
    data: { breadcrumb: 'Shipper Master Form' },
    loadComponent: () => import('@/pages/masterData/global/shipper/shipper-form/shipper-form.component').then((m) => m.ShipperFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'shipper/shipper-form/:id',
    data: { breadcrumb: 'Shipper Master Form' },
    loadComponent: () => import('@/pages/masterData/global/shipper/shipper-form/shipper-form.component').then((m) => m.ShipperFormComponent)
  }
];
