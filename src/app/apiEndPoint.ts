/**
 * API Endpoints Dictionary
 * Follows AGENTS.md Rule 1 & Rule 4:
 * - Zero hardcoded endpoints in components or services.
 * - Endpoints match backend APIs exactly as defined in reference TMS.
 * - Grouped by domain/feature and imported strictly in feature services.
 */

// ── Authentication & Session Endpoints ─────────────────────────────────────────
export const LOGIN_ENDPOINTS = {
  LOGIN: 'auth/login',
  GENERATE_OTP: 'public/otpgenerate',
  OTP_LOGIN_GENERATE_OTP: 'public/loginOtpGenerate',
  OTP_VERIFY: 'public/verify-otp',
  NEW_PASSWORD: 'public/forgot-password',
  CHANGE_PASSWORD: 'user/change-password',
  ADMIN_CHANGE_PASSWORD: 'user/admin-user-change-password',
  UPDATE_USER_PROFILE: 'user/update-user',
  GET_USER_PROFILE_DETAILS: 'user/details-user',
  PROFILE_PIC_GET: 'user/signed-url?path=',
  SWITCH_ROLE: 'auth/switch-role',
  NEW_MPIN: 'public/forgot-mpin',
  CHANGE_LANGUAGE: 'auth/change-language',
  UI_LABEL: 'auth/ui-labels',
  CHANGE_MPIN: 'user/change-mpin',
  SET_MPIN: 'user/set-mpin',
} as const;

export const LOGOUT_ENDPOINTS = {
  LOGOUT: 'auth/logout',
  ACTIVE_SESSIONS: 'auth/active-sessions',
  LOGOUT_SESSION: 'auth/logout-session',
  LOGOUT_ALL_SESSIONS: 'auth/logout-all-sessions',
  SSE_EVENTS: 'auth/events',
} as const;

// ── Global Section Master Endpoints ───────────────────────────────────────────
export const QUICK_CODE_ENDPOINTS = {
  ADD: 'quick/add-generalCode',
  GET_ALL: 'quick/search-generalCode',
  UPDATE: 'quick/update-generalCode',
  DELETE: 'quick/delete-generalCode',
  GET_DETAIL: 'quick/details-generalCode',
  UPSERT_ALIAS: 'quick/upsert-alias',
} as const;

export const CODETYPE_ENDPOINTS = {
  ADD: 'codeType/add-codeType',
  GET_ALL: 'codeType/search-codeType',
  UPDATE: 'codeType/update-codeType',
  DELETE: 'codeType/delete-codeType',
  GET_DETAIL: 'codeType/details-codeType',
} as const;

export const DOCUMENT_TYPE_ENDPOINTS = {
  ADD: 'documentType/add-documentType',
  GET_ALL: 'documentType/search-documentType',
  UPDATE: 'documentType/update-documentType',
  DELETE: 'documentType/delete-documentType',
  GET_DETAIL: 'documentType/details-documentType',
} as const;

export const CLIENT_ENDPOINTS = {
  ADD: 'client/add-Client',
  GET_ALL: 'client/search-client',
  UPDATE: 'client/update-client',
  DELETE: 'client/delete-client',
  GET_DETAIL: 'client/details-client',
  STATUS: 'client/active-inactive-client',
  UPLOAD_LOGO: 'client/upload-logo',
  LOGO_SIGNED_URL: 'client/logo-signed-url',
} as const;

export const USER_ENDPOINTS = {
  ADD: 'user/add-user',
  GET_ALL: 'user/search-user',
  UPDATE: 'user/update-user',
  DELETE: 'user/delete-user',
  GET_DETAIL: 'user/details-user',
  UPDATE_STATUS: 'user/active-inactive-user',
  ADMIN_CHANGE_PASSWORD: 'user/admin-user-change-password',
} as const;

export const EMPLOYEE_ENDPOINTS = {
  ADD: 'employee/add-employee',
  GET_ALL: 'employee/search-employee',
  UPDATE: 'employee/update-employee',
  DELETE: 'employee/delete-employee',
  GET_DETAIL: 'employee/details-employee',
  ACTIVE_INACTIVE_EMPLOYEE: 'employee/active-inactive-employee',
} as const;

export const VENDOR_ENDPOINTS = {
  GET_ALL: 'vendor/search-vendor',
  GET_DETAIL: 'vendor/details-vendor',
} as const;

export const DRIVER_ENDPOINTS = {
  GET_ALL: 'driver/search-driver',
  GET_DETAIL: 'driver/details-driver',
} as const;

export const CUSTOMER_ENDPOINTS = {
  GET_ALL: 'customer/search-customer',
  GET_DETAIL: 'creditControl/details-customer',
} as const;

export const VENDOR_TEAM_ENDPOINTS = {
  GET_ALL: 'vendorTeam/search-vendorTeam',
  GET_DETAIL: 'vendorTeam/details-vendorTeam',
} as const;

export const ROLE_ENDPOINTS = {
  ADD: 'role/add-role',
  GET_ROLE_COMPONENT_MAP: 'roleComponent/search-roleComponent',
  SAVE_ROLE_COMPONENT_MAP: 'roleComponent/save-roleComponent',
  GET_ALL: 'role/search-role',
  UPDATE: 'role/update-role',
  DELETE: 'role/delete-role',
  GET_DETAIL: 'role/details-role',
} as const;

export const ROLE_COMPONENT_ENDPOINTS = {
  ADD: 'RoleComponent/add-roleComponent',
  GET_ALL: 'roleComponent/search-roleComponent',
  UPDATE: 'roleComponent/update-roleComponent',
  DELETE: 'roleComponent/delete-roleComponent',
  GET_DETAIL: 'roleComponent/details-roleComponent',
} as const;

export const COMPONENT_ENDPOINTS = {
  ADD: 'component/add-component',
  GET_ALL: 'component/search-component',
  UPDATE: 'component/update-component',
  DELETE: 'component/delete-component',
  GET_DETAIL: 'component/details-component',
} as const;

export const DEFAULT_COMPONENT_ENDPOINTS = {
  ADD: 'componentDefaultPermission/add-defaultPermission',
  GET_ALL: 'componentDefaultPermission/search-defaultPermission',
  UPDATE: 'componentDefaultPermission/update-defaultPermission',
  DELETE: 'componentDefaultPermission/delete-defaultPermission',
  GET_DETAIL: 'componentDefaultPermission/details-defaultPermission',
} as const;

export const DEPARTMENT_ENDPOINTS = {
  ADD: 'department/add-department',
  GET_ALL: 'department/search-department',
  UPDATE: 'department/update-department',
  DELETE: 'department/delete-department',
  GET_DETAIL: 'department/details-department',
} as const;

export const INVENTORY_STATUS_ENDPOINTS = {
  ADD: 'inventoryStatus/add-inventoryStatus',
  GET_ALL: 'inventoryStatus/search-inventoryStatus',
  UPDATE: 'inventoryStatus/update-inventoryStatus',
  DELETE: 'inventoryStatus/delete-inventoryStatus',
  GET_DETAIL: 'inventoryStatus/details-inventoryStatus',
} as const;

export const STOCK_STATUS_ENDPOINTS = {
  ADD: 'stockStatus/add-stockStatus',
  GET_ALL: 'stockStatus/search-stockStatus',
  UPDATE: 'stockStatus/update-stockStatus',
  DELETE: 'stockStatus/delete-stockStatus',
  GET_DETAIL: 'stockStatus/details-stockStatus',
} as const;

export const API_MODULE_ENDPOINTS = {
  ADD: 'apiModule/add-apiModule',
  GET_ALL: 'apiModule/search-apiModule',
  DASHBOARD: 'apiModule/dashboard-apiModule',
  UPDATE: 'apiModule/update-apiModule',
  DELETE: 'apiModule/delete-apiModule',
  GET_DETAIL: 'apiModule/details-apiModule',
} as const;

export const ACCESS_MANAGEMENT_ENDPOINTS = {
  ADD: 'accessManagement/add-accessManagement',
  UPDATE: 'accessManagement/update-accessManagement',
  DELETE: 'accessManagement/delete-accessManagement',
} as const;

export const ACCESS_MANAGEMENT_TABLE_ENDPOINTS = {
  ADD: 'accessManagementTable/add-accessManagementTable',
  UPDATE: 'accessManagementTable/update-accessManagementTable',
  DELETE: 'accessManagementTable/delete-accessManagementTable',
} as const;

export const UOM_ENDPOINTS = {
  ADD: 'uom/add-uom',
  GET_ALL: 'uom/search-uom',
  UPDATE: 'uom/update-uom',
  DELETE: 'uom/delete-uom',
  GET_DETAIL: 'uom/details-uom',
  UPSERT_ALIAS: 'uom/upsert-alias',
} as const;


// ── Geo Master Endpoints ──────────────────────────────────────────────────────
export const COUNTRY_ENDPOINTS = {
  ADD: 'country/add-country',
  GET_ALL: 'country/search-country',
  UPDATE: 'country/update-country',
  DELETE: 'country/delete-country',
  GET_DETAIL: 'country/details-country',
} as const;

export const STATE_ENDPOINTS = {
  ADD: 'state/add-state',
  GET_ALL: 'state/search-state',
  UPDATE: 'state/update-state',
  DELETE: 'state/delete-state',
  GET_DETAIL: 'state/details-state',
} as const;

export const CITY_ENDPOINTS = {
  ADD: 'city/add-city',
  GET_ALL: 'city/search-city',
  UPDATE: 'city/update-city',
  DELETE: 'city/delete-city',
  GET_DETAIL: 'city/details-city',
  FACILITY: 'city/upsert-city-control',
} as const;

export const POSTALCODE_ENDPOINTS = {
  ADD: 'postalCode/add-postalCode',
  GET_ALL: 'postalCode/search-postalCode',
  UPDATE: 'postalCode/update-postalCode',
  DELETE: 'postalCode/delete-postalCode',
  GET_DETAIL: 'postalCode/details-postalCode',
  FACILITY: 'postalCode/upsert-postalCode-control',
} as const;

export const SUBURB_ENDPOINTS = {
  ADD: 'suburb/add-suburb',
  GET_ALL: 'suburb/search-suburb',
  UPDATE: 'suburb/update-suburb',
  DELETE: 'suburb/delete-suburb',
  GET_DETAIL: 'suburb/details-suburb',
  FACILITY: 'suburb/upsert-suburb-control',
} as const;

export const REGION_ENDPOINTS = {
  ADD: 'region/add-region',
  GET_ALL: 'region/search-region',
  UPDATE: 'region/update-region',
  DELETE: 'region/delete-region',
  GET_DETAIL: 'region/details-region',
} as const;

export const ZONE_ENDPOINTS = {
  ADD: 'zone/add-zone',
  GET_ALL: 'zone/search-zone',
  UPDATE: 'zone/update-zone',
  DELETE: 'zone/delete-zone',
  GET_DETAIL: 'zone/details-zone',
} as const;

export const SUB_ZONE_ENDPOINTS = {
  ADD: 'subzone/add-subzone',
  GET_ALL: 'subzone/search-subzone',
  UPDATE: 'subzone/update-subzone',
  DELETE: 'subzone/delete-subzone',
  GET_DETAIL: 'subzone/details-subzone',
} as const;

export const SHIP_POINT_ENDPOINTS = {
  ADD: 'shipPoint/add-shipPoint',
  GET_ALL: 'shipPoint/search-shipPoint',
  UPDATE: 'shipPoint/update-shipPoint',
  DELETE: 'shipPoint/delete-shipPoint',
  GET_DETAIL: 'shipPoint/details-shipPoint',
} as const;

export const DISTRICT_ENDPOINTS = {
  ADD: 'district/add-district',
  GET_ALL: 'district/search-district',
  UPDATE: 'district/update-district',
  DELETE: 'district/delete-district',
  GET_DETAIL: 'district/details-district',
} as const;

export const ITEM_ENDPOINTS = {
  ADD: 'item/add-item',
  GET_ALL: 'item/search-item',
  UPDATE: 'item/update-item',
  DELETE: 'item/delete-item',
  GET_DETAIL: 'item/details-item',
} as const;

// ── Branch, Company, Settings, & Utilities ────────────────────────────────────
export const LOCATION_ENDPOINTS = {
  ADD: 'location/add-location',
  GET_ALL: 'location/search-location',
  UPDATE: 'location/update-location',
  DELETE: 'location/delete-location',
  GET_DETAIL: 'location/details-location',
} as const;

export const LONGITUDE_LATITUDE_ENDPOINTS = {
  LOCATION: 'public/getLocation',
} as const;

export const COMPANY_ENDPOINTS = {
  ADD: 'company/add-company',
  GET_ALL: 'company/search-company',
  UPDATE: 'company/update-company',
  DELETE: 'company/delete-company',
  GET_DETAIL: 'company/details-company',
} as const;

export const BRANCH_ENDPOINTS = {
  ADD: 'branch/add-branch',
  GET_ALL: 'branch/search-branch',
  UPDATE: 'branch/update-branch',
  DELETE: 'branch/delete-branch',
  GET_DETAIL: 'branch/details-branch',
} as const;

export const TABLE_SETTING_ENDPOINTS = {
  SAVE: 'tableSetting/save-tableSetting',
  SEARCH: 'tableSetting/search-tableSetting',
  GET_EFFECTIVE_SETTING: 'tableSetting/get-effective-setting',
} as const;

// ── Configuration Master Endpoints ──────────────────────────────────────────
export const SYSTEM_LEVEL_ENDPOINTS = {
  ADD: 'systemLevel/add-systemLevel',
  GET_ALL: 'systemLevel/search-systemLevel',
  UPDATE: 'systemLevel/update-systemLevel',
  DELETE: 'systemLevel/delete-systemLevel',
  GET_DETAIL: 'systemLevel/details-systemLevel',
} as const;

export const PROCESS_LEVEL_ENDPOINTS = {
  ADD: 'processLevel/add-processLevel',
  GET_ALL: 'processLevel/search-processLevel',
  UPDATE: 'processLevel/update-processLevel',
  DELETE: 'processLevel/delete-processLevel',
  GET_DETAIL: 'processLevel/details-processLevel',
} as const;

export const FINANCIAL_YEAR_ENDPOINTS = {
  ADD: 'financialYear/add-financialYear',
  GET_ALL: 'financialYear/search-financialYear',
  UPDATE: 'financialYear/update-financialYear',
  DELETE: 'financialYear/delete-financialYear',
  GET_DETAIL: 'financialYear/details-financialYear',
} as const;

export const FORMULA_MASTER_ENDPOINTS = {
  GET_ALL: 'rateFormula/search-rateFormula',
  ADD: 'rateFormula/add-rateFormula',
  UPDATE: 'rateFormula/update-rateFormula',
  DELETE: 'rateFormula/delete-rateFormula',
  GET_DETAIL: 'rateFormula/details-rateFormula',
} as const;

export const ROLE_BASED_DATA_SECURITY_ENDPOINTS = {
  ADD: 'roleBaseDataSecurity/add-role-base-data-security',
  GET_ALL: 'roleBaseDataSecurity/search-role-base-data-security',
  UPDATE: 'roleBaseDataSecurity/update-role-base-data-security',
  DELETE: 'roleBaseDataSecurity/delete-role-base-data-security',
  GET_DETAIL: 'roleBaseDataSecurity/details-role-base-data-security',
} as const;

export const DYNAMIC_FORM_CONFIG_ENDPOINTS = {
  ADD: 'formConfig/add-formConfig',
  GET_ALL: 'formConfig/search-formConfig',
  UPDATE: 'formConfig/update-formConfig',
  DELETE: 'formConfig/delete-formConfig',
} as const;

export const SLA_MASTER_ENDPOINTS = {
  ADD: 'slaMaster/add-slaMaster',
  GET_ALL: 'slaMaster/search-slaMaster',
  UPDATE: 'slaMaster/update-slaMaster',
  DELETE: 'slaMaster/delete-slaMaster',
  GET_DETAIL: 'slaMaster/details-slaMaster',
} as const;

export const LANGUAGE_ENDPOINTS = {
  ADD: 'language/add-language',
  GET_ALL: 'language/search-language',
  UPDATE: 'language/update-language',
  DELETE: 'language/delete-language',
  GET_DETAIL: 'language/details-language',
} as const;

export const WORK_ENGINE_ENDPOINTS = {
  GET_ALL: 'WorkEngine/search-WorkEngine',
  ADD: 'WorkEngine/add-WorkEngine',
  UPDATE: 'WorkEngine/update-WorkEngine',
  DELETE: 'WorkEngine/delete-WorkEngine',
  GET_DETAIL: 'WorkEngine/details-WorkEngine',
} as const;

export const CHANGE_LOG_CONFIG_ENDPOINTS = {
  ADD: 'changeLogConfig/save-changeLogConfig',
  GET_ALL: 'changeLogConfig/search-changeLogConfig',
  GET_DETAIL: 'changeLogConfig/details-changeLogConfig',
} as const;

export const STATUS_MANAGEMENT_ENDPOINTS = {
  ADD: 'statusHandler/add-status-handler',
  GET_ALL: 'statusHandler/search-status-handler',
  UPDATE: 'statusHandler/update-status-handler',
  DELETE: 'statusHandler/delete-status-handler',
  GET_DETAIL: 'statusHandler/details-status-handler',
} as const;

export const DOCTYPE_STATUS_ENDPOINTS = {
  ADD: 'docTypeStatusLink/add-docTypeStatusLink',
  GET_ALL: 'docTypeStatusLink/search-docTypeStatusLink',
  UPDATE: 'docTypeStatusLink/update-docTypeStatusLink',
  DELETE: 'docTypeStatusLink/delete-docTypeStatusLink',
  GET_DETAIL: 'docTypeStatusLink/details-docTypeStatusLink',
} as const;

export const CHARGE_HIERARCHY_ENDPOINTS = {
  ADD: 'chargeHierarchy/save-hierarchy',
  GET_ALL: 'chargeHierarchy/get-hierarchy',
} as const;

export const TRANSACTION_ENDPOINTS = {
  ADD: 'transactionConfiguration/add-transactionConfiguration',
  GET_ALL: 'transactionConfiguration/search-transactionConfiguration',
  UPDATE: 'transactionConfiguration/update-transactionConfiguration',
  DELETE: 'transactionConfiguration/delete-transactionConfiguration',
  GET_DETAIL: 'transactionConfiguration/details-transactionConfiguration',
} as const;

export const AUTO_MAIL_CONFIG_ENDPOINTS = {
  ADD: 'autoMailConfig/add-autoMailConfig',
  GET_ALL: 'autoMailConfig/search-autoMailConfig',
  UPDATE: 'autoMailConfig/update-autoMailConfig',
  DELETE: 'autoMailConfig/delete-autoMailConfig',
  GET_DETAIL: 'autoMailConfig/details-autoMailConfig',
  STATUS: 'autoMailConfig/status-autoMailConfig',
} as const;

export const COMMON_ENDPOINTS = {
  TABLE_SETTINGS: TABLE_SETTING_ENDPOINTS.SEARCH,
  LOOKUPS: 'lookup/search',
} as const;

export const I18N_ENDPOINTS = {
  TRANSLATIONS: 'language/translations',
} as const;

export const AUTH_ENDPOINTS = {
  ...LOGIN_ENDPOINTS,
  LOGOUT: LOGOUT_ENDPOINTS.LOGOUT,
} as const;

export const MASTER_ENDPOINTS = {
  QUICK_CODES: QUICK_CODE_ENDPOINTS.GET_ALL,
  QUICK_CODES_ALIAS: QUICK_CODE_ENDPOINTS.UPSERT_ALIAS,
  CLIENTS: CLIENT_ENDPOINTS.GET_ALL,
  BRANCHES: BRANCH_ENDPOINTS.GET_ALL,
} as const;

export const SETTINGS_ENDPOINTS = {
  ROLES: ROLE_ENDPOINTS.GET_ALL,
  PERMISSIONS: ROLE_ENDPOINTS.GET_ROLE_COMPONENT_MAP,
  USERS: USER_ENDPOINTS.GET_ALL,
} as const;
