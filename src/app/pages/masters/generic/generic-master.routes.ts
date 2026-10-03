import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '@/core/guards';
import { GenericMasterFormComponent } from './generic-master-form.component';
import { GenericMasterListComponent } from './generic-master-list.component';

export interface GenericMasterRouteDef {
  path: string;
  tableKey: string;
  schemaKey: string;
  titleKey: string;
  masterCategory: 'global' | 'geo';
  masterType: string;
  baseRoute?: string;
}

export function createGenericMasterRoutes(config: GenericMasterRouteDef): Routes {
  const formRoute = config.baseRoute
    ? `${config.baseRoute}/${config.path}`
    : `/masters/${config.path}`;

  const routeData = {
    tableKey: config.tableKey,
    schemaKey: config.schemaKey,
    titleKey: config.titleKey,
    formRoute,
    masterCategory: config.masterCategory,
    masterType: config.masterType,
    returnUrl: formRoute,
    title: config.titleKey,
    breadcrumb: config.titleKey,
  };

  return [
    {
      path: config.path,
      children: [
        {
          path: '',
          component: GenericMasterListComponent,
          data: routeData,
        },
        {
          path: 'add',
          component: GenericMasterFormComponent,
          canDeactivate: [unsavedChangesGuard],
          data: { ...routeData, mode: 'add' },
        },
        {
          path: 'form',
          component: GenericMasterFormComponent,
          canDeactivate: [unsavedChangesGuard],
          data: { ...routeData, mode: 'add' },
        },
        {
          path: 'form/:id',
          component: GenericMasterFormComponent,
          canDeactivate: [unsavedChangesGuard],
          data: { ...routeData, mode: 'edit' },
        },
        {
          path: 'edit/:id',
          component: GenericMasterFormComponent,
          canDeactivate: [unsavedChangesGuard],
          data: { ...routeData, mode: 'edit' },
        },
        {
          path: 'view/:id',
          component: GenericMasterFormComponent,
          data: { ...routeData, mode: 'view' },
        },
      ],
    },
  ];
}

// ── Global Masters Routes ───────────────────────────────────────────────────
export const GLOBAL_MASTER_CONFIGS: GenericMasterRouteDef[] = [
  {
    path: 'doc-types',
    tableKey: 'DOC-TYPE',
    schemaKey: 'DOC_TYPE',
    titleKey: 'navbar.docTypeCategory',
    masterCategory: 'global',
    masterType: 'doc-type',
  },
  {
    path: 'doctype-category',
    tableKey: 'DOC-TYPE',
    schemaKey: 'DOC_TYPE',
    titleKey: 'navbar.docTypeCategory',
    masterCategory: 'global',
    masterType: 'doc-type',
  },
  {
    path: 'document-types',
    tableKey: 'DOC-TYPE',
    schemaKey: 'DOC_TYPE',
    titleKey: 'navbar.docTypeCategory',
    masterCategory: 'global',
    masterType: 'doc-type',
  },
  {
    path: 'menu-master',
    tableKey: 'MENU-MASTER',
    schemaKey: 'MENU_MASTER',
    titleKey: 'navbar.menuMaster',
    masterCategory: 'global',
    masterType: 'menu-master',
  },
  {
    path: 'role-menu-mapping',
    tableKey: 'ROLE-MENU-MAPPING',
    schemaKey: 'ROLE_MENU_MAPPING',
    titleKey: 'navbar.roleMenuMapping',
    masterCategory: 'global',
    masterType: 'role-menu-mapping',
  },
  {
    path: 'api-module',
    tableKey: 'API-MODULE',
    schemaKey: 'API_MODULE',
    titleKey: 'navbar.apiModule',
    masterCategory: 'global',
    masterType: 'api-module',
  },
  {
    path: 'api-modules',
    tableKey: 'API-MODULE',
    schemaKey: 'API_MODULE',
    titleKey: 'navbar.apiModule',
    masterCategory: 'global',
    masterType: 'api-module',
  },
  {
    path: 'inventory-status',
    tableKey: 'INVENTORY-STATUS',
    schemaKey: 'INVENTORY_STATUS',
    titleKey: 'navbar.inventoryStatus',
    masterCategory: 'global',
    masterType: 'inventory-status',
  },
  {
    path: 'inventory-statuses',
    tableKey: 'INVENTORY-STATUS',
    schemaKey: 'INVENTORY_STATUS',
    titleKey: 'navbar.inventoryStatus',
    masterCategory: 'global',
    masterType: 'inventory-status',
  },
  {
    path: 'stock-status',
    tableKey: 'STOCK-STATUS',
    schemaKey: 'STOCK_STATUS',
    titleKey: 'navbar.stockStatus',
    masterCategory: 'global',
    masterType: 'stock-status',
  },
  {
    path: 'stock-statuses',
    tableKey: 'STOCK-STATUS',
    schemaKey: 'STOCK_STATUS',
    titleKey: 'navbar.stockStatus',
    masterCategory: 'global',
    masterType: 'stock-status',
  },
  {
    path: 'menu-permission',
    tableKey: 'MENU-PERMISSION',
    schemaKey: 'MENU_PERMISSION',
    titleKey: 'navbar.menuPermission',
    masterCategory: 'global',
    masterType: 'menu-permission',
  },
  {
    path: 'department',
    tableKey: 'DEPARTMENT',
    schemaKey: 'DEPARTMENT',
    titleKey: 'navbar.departmentMaster',
    masterCategory: 'global',
    masterType: 'department',
  },
  {
    path: 'departments',
    tableKey: 'DEPARTMENT',
    schemaKey: 'DEPARTMENT',
    titleKey: 'navbar.departmentMaster',
    masterCategory: 'global',
    masterType: 'department',
  },
  {
    path: 'cost-center',
    tableKey: 'COST-CENTER',
    schemaKey: 'COST_CENTER',
    titleKey: 'navbar.costCenter',
    masterCategory: 'global',
    masterType: 'cost-center',
  },
  {
    path: 'cost-centers',
    tableKey: 'COST-CENTER',
    schemaKey: 'COST_CENTER',
    titleKey: 'navbar.costCenter',
    masterCategory: 'global',
    masterType: 'cost-center',
  },
  {
    path: 'movement-type',
    tableKey: 'MOVEMENT-TYPE',
    schemaKey: 'MOVEMENT_TYPE',
    titleKey: 'navbar.movementType',
    masterCategory: 'global',
    masterType: 'movement-type',
  },
  {
    path: 'movement-types',
    tableKey: 'MOVEMENT-TYPE',
    schemaKey: 'MOVEMENT_TYPE',
    titleKey: 'navbar.movementType',
    masterCategory: 'global',
    masterType: 'movement-type',
  },
  {
    path: 'financial-year',
    tableKey: 'FINANCIAL-YEAR',
    schemaKey: 'FINANCIAL_YEAR',
    titleKey: 'navbar.financialYear',
    masterCategory: 'global',
    masterType: 'financial-year',
  },
  {
    path: 'financial-years',
    tableKey: 'FINANCIAL-YEAR',
    schemaKey: 'FINANCIAL_YEAR',
    titleKey: 'navbar.financialYear',
    masterCategory: 'global',
    masterType: 'financial-year',
  },
  {
    path: 'reasons',
    tableKey: 'REASONS',
    schemaKey: 'REASONS',
    titleKey: 'navbar.reasons',
    masterCategory: 'global',
    masterType: 'reasons',
  },
  {
    path: 'reason',
    tableKey: 'REASONS',
    schemaKey: 'REASONS',
    titleKey: 'navbar.reasons',
    masterCategory: 'global',
    masterType: 'reasons',
  },
  {
    path: 'access',
    tableKey: 'ACCESS-MANAGEMENT',
    schemaKey: 'ACCESS_MANAGEMENT',
    titleKey: 'navbar.access',
    masterCategory: 'global',
    masterType: 'access',
  },
];

// ── Geo Masters Routes ──────────────────────────────────────────────────────
export const GEO_MASTER_CONFIGS: GenericMasterRouteDef[] = [
  {
    path: 'country',
    tableKey: 'COUNTRY',
    schemaKey: 'COUNTRY',
    titleKey: 'navbar.country',
    masterCategory: 'geo',
    masterType: 'country',
    baseRoute: '/masters/geo',
  },
  {
    path: 'state',
    tableKey: 'STATE',
    schemaKey: 'STATE',
    titleKey: 'navbar.state',
    masterCategory: 'geo',
    masterType: 'state',
    baseRoute: '/masters/geo',
  },
  {
    path: 'city',
    tableKey: 'CITY',
    schemaKey: 'CITY',
    titleKey: 'navbar.city',
    masterCategory: 'geo',
    masterType: 'city',
    baseRoute: '/masters/geo',
  },
  {
    path: 'postal-code',
    tableKey: 'POSTAL-CODE',
    schemaKey: 'POSTAL_CODE',
    titleKey: 'navbar.postalCode',
    masterCategory: 'geo',
    masterType: 'postal-code',
    baseRoute: '/masters/geo',
  },
  {
    path: 'suburb',
    tableKey: 'SUBURB',
    schemaKey: 'SUBURB',
    titleKey: 'navbar.suburb',
    masterCategory: 'geo',
    masterType: 'suburb',
    baseRoute: '/masters/geo',
  },
  {
    path: 'region',
    tableKey: 'REGION',
    schemaKey: 'REGION',
    titleKey: 'navbar.region',
    masterCategory: 'geo',
    masterType: 'region',
    baseRoute: '/masters/geo',
  },
  {
    path: 'zone',
    tableKey: 'ZONE',
    schemaKey: 'ZONE',
    titleKey: 'navbar.zone',
    masterCategory: 'geo',
    masterType: 'zone',
    baseRoute: '/masters/geo',
  },
  {
    path: 'sub-zone',
    tableKey: 'SUB-ZONE',
    schemaKey: 'SUB_ZONE',
    titleKey: 'navbar.subZone',
    masterCategory: 'geo',
    masterType: 'sub-zone',
    baseRoute: '/masters/geo',
  },
  {
    path: 'port',
    tableKey: 'PORT',
    schemaKey: 'PORT',
    titleKey: 'navbar.port',
    masterCategory: 'geo',
    masterType: 'port',
    baseRoute: '/masters/geo',
  },
  {
    path: 'terminal',
    tableKey: 'TERMINAL',
    schemaKey: 'TERMINAL',
    titleKey: 'navbar.terminal',
    masterCategory: 'geo',
    masterType: 'terminal',
    baseRoute: '/masters/geo',
  },
];

export const GENERIC_GLOBAL_ROUTES: Routes = GLOBAL_MASTER_CONFIGS.flatMap((cfg) =>
  createGenericMasterRoutes(cfg),
);

export const GENERIC_GEO_ROUTES: Routes = GEO_MASTER_CONFIGS.flatMap((cfg) =>
  createGenericMasterRoutes(cfg),
);

export const ALL_GENERIC_ROUTES: Routes = [
  ...GENERIC_GLOBAL_ROUTES,
  {
    path: 'geo',
    children: [
      {
        path: '',
        redirectTo: 'country',
        pathMatch: 'full',
      },
      ...GENERIC_GEO_ROUTES,
    ],
  },
  {
    path: 'global',
    children: [
      {
        path: 'quick-codes',
        loadChildren: () =>
          import('../quick-codes/quick-codes.routes').then(
            (m) => m.QUICK_CODES_ROUTES,
          ),
      },
      {
        path: 'clients',
        loadChildren: () =>
          import('../clients/clients.routes').then((m) => m.CLIENTS_ROUTES),
      },
      {
        path: 'branch',
        loadChildren: () =>
          import('../branches/branches.routes').then((m) => m.BRANCHES_ROUTES),
      },
      {
        path: 'branches',
        loadChildren: () =>
          import('../branches/branches.routes').then((m) => m.BRANCHES_ROUTES),
      },
      {
        path: 'company',
        loadChildren: () =>
          import('../company/company.routes').then((m) => m.COMPANY_ROUTES),
      },
      {
        path: 'users',
        loadChildren: () =>
          import('../../settings/users/users.routes').then((m) => m.USERS_ROUTES),
      },
      {
        path: 'roles',
        loadChildren: () =>
          import('../../settings/roles/roles.routes').then((m) => m.ROLES_ROUTES),
      },
      {
        path: 'employee',
        loadChildren: () =>
          import('../employee/employee.routes').then((m) => m.EMPLOYEE_ROUTES),
      },
      ...GENERIC_GLOBAL_ROUTES,
    ],
  },
];

