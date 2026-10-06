/**
 * Application Route Endpoints Dictionary
 * Follows AGENTS.md Section 10 & docs/architecture-and-folder-structure.md:
 * - Single source of truth for all router definitions, navigation triggers, and link generators.
 * - Zero hardcoded routes in components or templates.
 * - Centralizes changes: updating routes here updates all navigation across the app.
 */

export const ROUTE_ENDPOINTS = {
  // ── Authentication Routes ──────────────────────────────────────────────────
  AUTH: {
    ROOT: 'auth',
    LOGIN: '/auth/login',
    FORGOT_PASSWORD: '/auth/forgot-password',
  },

  // ── Main Shell & Dashboard ─────────────────────────────────────────────────
  MAIN: {
    ROOT: '',
    DASHBOARD: '/dashboard',
  },

  // ── Masters Module ─────────────────────────────────────────────────────────
  MASTERS: {
    ROOT: 'masters',

    // ── 16 Global Masters ────────────────────────────────────────────────────
    GLOBAL: {
      ROOT: 'masters/global',

      COMPANY: {
        PATH: 'company',
        LIST: '/masters/global/company',
        FORM: '/masters/global/company/form',
        EDIT: (id: string | number) => `/masters/global/company/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/company/form/${id}?mode=view`,
      },

      BRANCH: {
        PATH: 'branch',
        LIST: '/masters/global/branch',
        FORM: '/masters/global/branch/form',
        EDIT: (id: string | number) => `/masters/global/branch/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/branch/form/${id}?mode=view`,
      },

      QUICK_CODE: {
        PATH: 'quick-codes',
        LIST: '/masters/global/quick-codes',
        FORM: '/masters/global/quick-codes/form',
        EDIT: (id: string | number) => `/masters/global/quick-codes/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/quick-codes/form/${id}?mode=view`,
      },

      MAIN_PARAMETER: {
        PATH: 'main-parameter',
        LIST: '/masters/config/master-configs',
        FORM: '/masters/config/master-configs/process-level-form',
        EDIT: (id: string | number) => `/masters/config/master-configs/process-level-form/${id}`,
        VIEW: (id: string | number) => `/masters/config/master-configs/process-level-form/${id}?mode=view`,
      },

      DOCTYPE_CATEGORY: {
        PATH: 'doctype-category',
        LIST: '/masters/global/doctype-category',
        FORM: '/masters/global/doctype-category/form',
        EDIT: (id: string | number) => `/masters/global/doctype-category/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/doctype-category/form/${id}?mode=view`,
      },

      CLIENTS: {
        PATH: 'clients',
        LIST: '/masters/clients',
        FORM: '/masters/clients/form',
        EDIT: (id: string | number) => `/masters/clients/form/${id}`,
        VIEW: (id: string | number) => `/masters/clients/form/${id}?mode=view`,
      },

      EMPLOYEE: {
        PATH: 'employee',
        LIST: '/masters/employee',
        FORM: '/masters/employee/form',
        EDIT: (id: string | number) => `/masters/employee/form/${id}`,
        VIEW: (id: string | number) => `/masters/employee/form/${id}?mode=view`,
      },

      ROLES: {
        PATH: 'roles',
        LIST: '/masters/global/roles',
        FORM: '/masters/global/roles/form',
        EDIT: (id: string | number) => `/masters/global/roles/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/roles/form/${id}?mode=view`,
      },

      USERS: {
        PATH: 'users',
        LIST: '/settings/users',
        FORM: '/settings/users/form',
        EDIT: (id: string | number) => `/settings/users/form/${id}`,
        VIEW: (id: string | number) => `/settings/users/form/${id}?mode=view`,
      },

      MENU_MASTER: {
        PATH: 'menu-master',
        LIST: '/masters/global/menu-master',
        FORM: '/masters/global/menu-master/form',
        EDIT: (id: string | number) => `/masters/global/menu-master/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/menu-master/form/${id}?mode=view`,
      },

      DEPARTMENTS: {
        PATH: 'departments',
        LIST: '/masters/global/departments',
        FORM: '/masters/global/departments/form',
        EDIT: (id: string | number) => `/masters/global/departments/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/departments/form/${id}?mode=view`,
      },

      COST_CENTERS: {
        PATH: 'cost-centers',
        LIST: '/masters/global/cost-centers',
        FORM: '/masters/global/cost-centers/form',
        EDIT: (id: string | number) => `/masters/global/cost-centers/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/cost-centers/form/${id}?mode=view`,
      },

      FINANCIAL_YEARS: {
        PATH: 'financial-years',
        LIST: '/masters/global/financial-years',
        FORM: '/masters/global/financial-years/form',
        EDIT: (id: string | number) => `/masters/global/financial-years/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/financial-years/form/${id}?mode=view`,
      },

      DOCUMENT_TYPES: {
        PATH: 'document-types',
        LIST: '/masters/global/document-types',
        FORM: '/masters/global/document-types/form',
        EDIT: (id: string | number) => `/masters/global/document-types/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/document-types/form/${id}?mode=view`,
      },

      INVENTORY_STATUSES: {
        PATH: 'inventory-statuses',
        LIST: '/masters/global/inventory-statuses',
        FORM: '/masters/global/inventory-statuses/form',
        EDIT: (id: string | number) => `/masters/global/inventory-statuses/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/inventory-statuses/form/${id}?mode=view`,
      },

      STOCK_STATUSES: {
        PATH: 'stock-statuses',
        LIST: '/masters/global/stock-statuses',
        FORM: '/masters/global/stock-statuses/form',
        EDIT: (id: string | number) => `/masters/global/stock-statuses/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/stock-statuses/form/${id}?mode=view`,
      },

      MOVEMENT_TYPES: {
        PATH: 'movement-types',
        LIST: '/masters/global/movement-types',
        FORM: '/masters/global/movement-types/form',
        EDIT: (id: string | number) => `/masters/global/movement-types/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/movement-types/form/${id}?mode=view`,
      },

      REASONS: {
        PATH: 'reasons',
        LIST: '/masters/global/reasons',
        FORM: '/masters/global/reasons/form',
        EDIT: (id: string | number) => `/masters/global/reasons/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/reasons/form/${id}?mode=view`,
      },

      API_MODULE: {
        PATH: 'api-module',
        LIST: '/masters/global/api-module',
        FORM: '/masters/global/api-module/form',
        EDIT: (id: string | number) => `/masters/global/api-module/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/api-module/form/${id}?mode=view`,
      },

      ROLE_MENU_MAPPING: {
        PATH: 'role-menu-mapping',
        LIST: '/masters/global/role-menu-mapping',
        FORM: '/masters/global/role-menu-mapping/form',
        EDIT: (id: string | number) => `/masters/global/role-menu-mapping/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/role-menu-mapping/form/${id}?mode=view`,
      },
    },

    // ── 8 Geographic Masters ─────────────────────────────────────────────────
    GEO: {
      ROOT: 'masters/geo',

      COUNTRY: {
        PATH: 'country',
        LIST: '/masters/geo/country',
        FORM: '/masters/geo/country/form',
        EDIT: (id: string | number) => `/masters/geo/country/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/country/form/${id}?mode=view`,
      },

      STATE: {
        PATH: 'state',
        LIST: '/masters/geo/state',
        FORM: '/masters/geo/state/form',
        EDIT: (id: string | number) => `/masters/geo/state/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/state/form/${id}?mode=view`,
      },

      CITY: {
        PATH: 'city',
        LIST: '/masters/geo/city',
        FORM: '/masters/geo/city/form',
        EDIT: (id: string | number) => `/masters/geo/city/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/city/form/${id}?mode=view`,
      },

      POSTAL_CODE: {
        PATH: 'postal-code',
        LIST: '/masters/geo/postal-code',
        FORM: '/masters/geo/postal-code/form',
        EDIT: (id: string | number) => `/masters/geo/postal-code/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/postal-code/form/${id}?mode=view`,
      },

      SUBURB: {
        PATH: 'suburb',
        LIST: '/masters/geo/suburb',
        FORM: '/masters/geo/suburb/form',
        EDIT: (id: string | number) => `/masters/geo/suburb/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/suburb/form/${id}?mode=view`,
      },

      REGION: {
        PATH: 'region',
        LIST: '/masters/geo/region',
        FORM: '/masters/geo/region/form',
        EDIT: (id: string | number) => `/masters/geo/region/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/region/form/${id}?mode=view`,
      },

      ZONE: {
        PATH: 'zone',
        LIST: '/masters/geo/zone',
        FORM: '/masters/geo/zone/form',
        EDIT: (id: string | number) => `/masters/geo/zone/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/zone/form/${id}?mode=view`,
      },

      SUB_ZONE: {
        PATH: 'sub-zone',
        LIST: '/masters/geo/sub-zone',
        FORM: '/masters/geo/sub-zone/form',
        EDIT: (id: string | number) => `/masters/geo/sub-zone/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/sub-zone/form/${id}?mode=view`,
      },

      PORT: {
        PATH: 'port',
        LIST: '/masters/geo/port',
        FORM: '/masters/geo/port/form',
        EDIT: (id: string | number) => `/masters/geo/port/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/port/form/${id}?mode=view`,
      },

      TERMINAL: {
        PATH: 'terminal',
        LIST: '/masters/geo/terminal',
        FORM: '/masters/geo/terminal/form',
        EDIT: (id: string | number) => `/masters/geo/terminal/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/terminal/form/${id}?mode=view`,
      },
    },

    // ── Settings & Table Configuration ───────────────────────────────────────
    TABLE_SETTINGS: {
      ROOT: 'masters/table-setting',
      LIST: '/masters/table-setting',
      FORM: '/masters/table-setting/form',
    },

    // ── Configuration Master Workspace & Forms ────────────────────────────────
    CONFIG: {
      ROOT: 'masters/config',
      MASTER_CONFIGS: '/masters/config/master-configs',
      PROCESS_LEVEL_FORM: '/masters/config/master-configs/process-level-form',
      ACCESS_MANAGEMENT_FORM: '/masters/config/access-management-table/access-management-table-form',
    },
  },

  // ── System Utilities Module ────────────────────────────────────────────────
  SYSTEM_UTILITIES: {
    ROOT: 'system-utilities',
    CONFIG_MASTER: '/masters/config/master-configs',
  },
} as const;

export type RouteEndpoints = typeof ROUTE_ENDPOINTS;
