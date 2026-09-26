import { inject, Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { DynamicFormSchema } from './dynamic-form.models';

/**
 * Master Field Config Service.
 * Fulfills AGENTS.md Rule 8 (Metadata-driven forms & local schema caching).
 */
@Injectable({
  providedIn: 'root',
})
export class MasterFieldConfigService {
  private readonly apiClient = inject(ApiClientService);
  private readonly schemaCache = new Map<string, DynamicFormSchema>();

  constructor() {
    this.registerDefaultSchemas();
  }

  /**
   * Retrieves schema synchronously from memory or sessionStorage cache.
   */
  getSchema(schemaKey: string): DynamicFormSchema | null {
    if (this.schemaCache.has(schemaKey)) {
      return this.schemaCache.get(schemaKey) ?? null;
    }

    try {
      const stored = sessionStorage.getItem(`dyn_schema_${schemaKey}`);
      if (stored) {
        const parsed = JSON.parse(stored) as DynamicFormSchema;
        this.schemaCache.set(schemaKey, parsed);
        return parsed;
      }
    } catch {
      // Ignore sessionStorage exceptions
    }

    return null;
  }

  /**
   * Registers or overrides a schema in memory and sessionStorage.
   */
  registerSchema(schemaKey: string, schema: DynamicFormSchema): void {
    this.schemaCache.set(schemaKey, schema);
    try {
      sessionStorage.setItem(`dyn_schema_${schemaKey}`, JSON.stringify(schema));
    } catch {
      // Ignore
    }
  }

  /**
   * Fetches schema from backend API endpoint and caches locally.
   */
  loadSchemaFromApi(schemaKey: string, endpoint: string): Observable<DynamicFormSchema> {
    const existing = this.getSchema(schemaKey);
    if (existing) {
      return of(existing);
    }

    return this.apiClient.get<DynamicFormSchema>(endpoint).pipe(
      tap((schema) => {
        if (schema) {
          this.registerSchema(schemaKey, schema);
        }
      }),
    );
  }

  /**
   * Clears cached schema.
   */
  clearSchemaCache(schemaKey?: string): void {
    if (schemaKey) {
      this.schemaCache.delete(schemaKey);
      try {
        sessionStorage.removeItem(`dyn_schema_${schemaKey}`);
      } catch {
        // Ignore
      }
    } else {
      this.schemaCache.clear();
      this.registerDefaultSchemas();
    }
  }

  /**
   * Registers baseline schemas for core master screens.
   */
  private registerDefaultSchemas(): void {
    // Quick Code Master Schema (TMS Aligned: 4 balanced columns in 1 row)
    // Quick Code Master Schema (TMS Aligned: exactly 4 fields in 1 row under Basic Information)
    this.registerSchema('quick-code', {
      schemaKey: 'quick-code',
      titleKey: 'label.quickCode',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'codeType',
              labelKey: 'label.codeType',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCodeType',
              validations: { required: true },
              options: {
                type: 'static',
                data: [
                  { label: 'VendorType', value: 'VendorType' },
                  { label: 'Component', value: 'Component' },
                  { label: 'DepsIncidentEvent', value: 'DepsIncidentEvent' },
                  { label: 'DepsIncidentLocation', value: 'DepsIncidentLocation' },
                  { label: 'ORMStatus', value: 'ORMStatus' },
                  { label: 'MaterialRequestStatus', value: 'MaterialRequestStatus' },
                  { label: 'TyreOrderStatus', value: 'TyreOrderStatus' },
                  { label: 'PAYMENT_MODE', value: 'PAYMENT_MODE' },
                  { label: 'SHIPMENT_STATUS', value: 'SHIPMENT_STATUS' },
                  { label: 'CONTAINER_TYPE', value: 'CONTAINER_TYPE' },
                  { label: 'VEHICLE_TYPE', value: 'VEHICLE_TYPE' },
                  { label: 'DEPARTMENT', value: 'DEPARTMENT' },
                ],
              },
            },
            {
              name: 'codeValue',
              labelKey: 'label.codeValue',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCodeValue',
              validations: { required: true, maxLength: 100 },
            },
            {
              name: 'moduleName',
              labelKey: 'label.moduleName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterModuleName',
              validations: { required: true, maxLength: 100 },
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterDescription',
              validations: { required: true, maxLength: 250 },
            },
          ],
        },
      ],
    });

    // Code Type Schema (For + Add CodeType action)
    this.registerSchema('code-type', {
      schemaKey: 'code-type',
      titleKey: 'dialogs.addCodeType',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'key',
              labelKey: 'label.codeType',
              type: 'text',
              colSpan: 6,
              placeholderKey: 'placeholder.enterCodeType',
              validations: { required: true, maxLength: 50 },
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 6,
              placeholderKey: 'placeholder.enterDescription',
              validations: { required: true, maxLength: 250 },
            },
          ],
        },
      ],
    });

    // Client Master Schema
    this.registerSchema('client-master', {
      schemaKey: 'client-master',
      titleKey: 'label.client',
      groups: [
        {
          groupKey: 'client-info',
          titleKey: 'group.basicInfo',
          fields: [
            {
              name: 'clientCode',
              labelKey: 'label.code',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCode',
              validations: { required: true, minLength: 2, maxLength: 30 },
            },
            {
              name: 'clientName',
              labelKey: 'label.name',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterName',
              validations: { required: true, minLength: 2, maxLength: 100 },
            },
            {
              name: 'email',
              labelKey: 'label.email',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterEmail',
              validations: { required: true, email: true },
            },
            {
              name: 'phone',
              labelKey: 'label.phone',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterPhone',
            },
            {
              name: 'isActive',
              labelKey: 'label.status',
              type: 'switch',
              colSpan: 3,
              defaultValue: true,
            },
          ],
        },
        {
          groupKey: 'contact-addresses',
          titleKey: 'group.addressInfo',
          fields: [
            {
              name: 'addresses',
              labelKey: 'label.address',
              type: 'table',
              colSpan: 12,
              minRows: 0,
              tableColumns: [
                {
                  name: 'addressType',
                  labelKey: 'label.type',
                  type: 'select',
                  width: '180px',
                  validations: { required: true },
                  options: {
                    type: 'static',
                    data: [
                      { label: 'Billing', value: 'Billing' },
                      { label: 'Shipping', value: 'Shipping' },
                      { label: 'Headquarters', value: 'Headquarters' },
                    ],
                  },
                },
                {
                  name: 'addressLine1',
                  labelKey: 'label.addressLine1',
                  type: 'text',
                  width: '240px',
                  validations: { required: true },
                },
                {
                  name: 'city',
                  labelKey: 'label.city',
                  type: 'text',
                  width: '160px',
                  validations: { required: true },
                },
                {
                  name: 'postalCode',
                  labelKey: 'label.postalCode',
                  type: 'text',
                  width: '140px',
                },
              ],
            },
          ],
        },
      ],
    });

    // Branch Master Schema
    this.registerSchema('branch-master', {
      schemaKey: 'branch-master',
      titleKey: 'navbar.branches',
      groups: [
        {
          groupKey: 'branch-info',
          titleKey: 'group.basicInfo',
          fields: [
            {
              name: 'branchCode',
              labelKey: 'label.branchCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterBranchCode',
              validations: { required: true, minLength: 2, maxLength: 30 },
            },
            {
              name: 'branchName',
              labelKey: 'label.branchName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterBranchName',
              validations: { required: true, minLength: 2, maxLength: 100 },
            },
            {
              name: 'branchType',
              labelKey: 'label.branchType',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.select',
              validations: { required: true },
              options: {
                type: 'static',
                data: [
                  { label: 'Hub', value: 'Hub' },
                  { label: 'Regional Office', value: 'Regional Office' },
                  { label: 'Warehouse', value: 'Warehouse' },
                  { label: 'Spoke', value: 'Spoke' },
                ],
              },
            },
            {
              name: 'phone',
              labelKey: 'label.phone',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterPhone',
              validations: { required: true },
            },
            {
              name: 'email',
              labelKey: 'label.email',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterEmail',
              validations: { required: true, email: true },
            },
            {
              name: 'isActive',
              labelKey: 'label.status',
              type: 'switch',
              colSpan: 3,
              defaultValue: true,
            },
          ],
        },
        {
          groupKey: 'location-info',
          titleKey: 'group.addressInfo',
          fields: [
            {
              name: 'addressLine1',
              labelKey: 'label.addressLine1',
              type: 'text',
              colSpan: 6,
              placeholderKey: 'placeholder.enterAddress',
              validations: { required: true },
            },
            {
              name: 'city',
              labelKey: 'label.city',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterAddress',
              validations: { required: true },
            },
            {
              name: 'state',
              labelKey: 'label.state',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterAddress',
              validations: { required: true },
            },
            {
              name: 'postalCode',
              labelKey: 'label.postalCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterAddress',
              validations: { required: true },
            },
            {
              name: 'country',
              labelKey: 'label.country',
              type: 'text',
              colSpan: 3,
              defaultValue: 'India',
              placeholderKey: 'placeholder.enterAddress',
            },
          ],
        },
      ],
    });

    // User Master Schema
    this.registerSchema('user-master', {
      schemaKey: 'user-master',
      titleKey: 'navbar.users',
      groups: [
        {
          groupKey: 'user-credentials',
          titleKey: 'group.basicInfo',
          fields: [
            {
              name: 'username',
              labelKey: 'label.username',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterUsername',
              validations: { required: true, minLength: 3, maxLength: 50 },
            },
            {
              name: 'fullName',
              labelKey: 'label.fullName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterFullName',
              validations: { required: true, minLength: 2, maxLength: 100 },
            },
            {
              name: 'email',
              labelKey: 'label.email',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterEmail',
              validations: { required: true, email: true },
            },
            {
              name: 'phone',
              labelKey: 'label.phone',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterPhone',
            },
          ],
        },
        {
          groupKey: 'access-assignment',
          titleKey: 'group.accessControl',
          fields: [
            {
              name: 'role',
              labelKey: 'label.assignedRole',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectRole',
              validations: { required: true },
              options: {
                type: 'static',
                data: [
                  { label: 'System Administrator', value: 'Administrator' },
                  { label: 'Branch Logistics Manager', value: 'Branch Logistics Manager' },
                  { label: 'Operations Specialist', value: 'Operations Specialist' },
                  { label: 'Compliance Auditor', value: 'Compliance Auditor' },
                ],
              },
            },
            {
              name: 'branch',
              labelKey: 'label.assignedBranch',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectBranch',
              validations: { required: true },
              options: {
                type: 'static',
                data: [
                  { label: 'Delhi Central Hub (Main HQ)', value: 'Delhi Central Hub' },
                  { label: 'Mumbai Port Operations', value: 'Mumbai Port Operations' },
                  { label: 'Bangalore Tech Zone Hub', value: 'Bangalore Tech Zone Hub' },
                  { label: 'Chennai Freight Depot', value: 'Chennai Freight Depot' },
                  { label: 'Kolkata Eastern Spoke', value: 'Kolkata Eastern Spoke' },
                ],
              },
            },
            {
              name: 'isActive',
              labelKey: 'label.status',
              type: 'switch',
              colSpan: 3,
              defaultValue: true,
            },
          ],
        },
      ],
    });

    // DocType Category Master Schema
    this.registerSchema('doc-type', {
      schemaKey: 'doc-type',
      titleKey: 'label.docTypeCategory',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'documentTypeId',
              labelKey: 'label.documentType',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.selectDocumentType',
              validations: { required: true },
            },
            {
              name: 'category',
              labelKey: 'label.category',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterCategory',
              validations: { required: true },
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterDescription',
            },
          ],
        },
      ],
    });

    // Menu Master Schema
    this.registerSchema('menu-master', {
      schemaKey: 'menu-master',
      titleKey: 'label.menuMaster',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'name',
              labelKey: 'label.menuName',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterMenuName',
              validations: { required: true },
            },
            {
              name: 'url',
              labelKey: 'label.routeUrl',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterRouteUrl',
              validations: { required: true },
            },
            {
              name: 'icon',
              labelKey: 'label.iconClass',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterIconClass',
            },
            {
              name: 'parentId',
              labelKey: 'label.parentMenu',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.selectParentMenu',
            },
            {
              name: 'sortOrder',
              labelKey: 'label.sortOrder',
              type: 'number',
              colSpan: 4,
              defaultValue: 1,
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterDescription',
            },
          ],
        },
      ],
    });

    // Role Menu Mapping Schema
    this.registerSchema('role-menu-mapping', {
      schemaKey: 'role-menu-mapping',
      titleKey: 'label.roleMenuMapping',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'roleId',
              labelKey: 'label.role',
              type: 'text',
              colSpan: 6,
              placeholderKey: 'placeholder.selectRole',
              validations: { required: true },
            },
            {
              name: 'componentId',
              labelKey: 'label.menuComponent',
              type: 'text',
              colSpan: 6,
              placeholderKey: 'placeholder.selectMenu',
              validations: { required: true },
            },
          ],
        },
      ],
    });

    // API Module Schema
    this.registerSchema('api-module', {
      schemaKey: 'api-module',
      titleKey: 'label.apiModule',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'name',
              labelKey: 'label.apiName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterApiName',
              validations: { required: true },
            },
            {
              name: 'module',
              labelKey: 'label.moduleName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterModuleName',
              validations: { required: true },
            },
            {
              name: 'endpoint',
              labelKey: 'label.apiEndpoint',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterEndpoint',
              validations: { required: true },
            },
            {
              name: 'method',
              labelKey: 'label.httpMethod',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectMethod',
              defaultValue: 'POST',
              options: {
                type: 'static',
                data: [
                  { label: 'GET', value: 'GET' },
                  { label: 'POST', value: 'POST' },
                  { label: 'PUT', value: 'PUT' },
                  { label: 'DELETE', value: 'DELETE' },
                ],
              },
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 12,
              placeholderKey: 'placeholder.enterDescription',
            },
          ],
        },
      ],
    });

    // Inventory Status Schema
    this.registerSchema('inventory-status', {
      schemaKey: 'inventory-status',
      titleKey: 'label.inventoryStatus',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'code',
              labelKey: 'label.code',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCode',
              validations: { required: true },
            },
            {
              name: 'status',
              labelKey: 'label.status',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterStatus',
              validations: { required: true },
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterDescription',
              validations: { required: true },
            },
            {
              name: 'saleable',
              labelKey: 'label.saleable',
              type: 'checkbox',
              colSpan: 1,
              defaultValue: false,
            },
            {
              name: 'usable',
              labelKey: 'label.usable',
              type: 'checkbox',
              colSpan: 1,
              defaultValue: false,
            },
          ],
        },
      ],
    });

    // Stock Status Schema
    this.registerSchema('stock-status', {
      schemaKey: 'stock-status',
      titleKey: 'label.stockStatus',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'code',
              labelKey: 'label.code',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterCode',
              validations: { required: true },
            },
            {
              name: 'status',
              labelKey: 'label.status',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterStatus',
              validations: { required: true },
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterDescription',
              validations: { required: true },
            },
          ],
        },
      ],
    });

    // Menu Permission Schema
    this.registerSchema('menu-permission', {
      schemaKey: 'menu-permission',
      titleKey: 'label.menuPermission',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'roleId',
              labelKey: 'label.role',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.selectRole',
              validations: { required: true },
            },
            {
              name: 'componentId',
              labelKey: 'label.menuComponent',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.selectMenu',
              validations: { required: true },
            },
            {
              name: 'permission',
              labelKey: 'label.permission',
              type: 'select',
              colSpan: 4,
              placeholderKey: 'placeholder.selectPermission',
              defaultValue: 'VIEW',
              options: {
                type: 'static',
                data: [
                  { label: 'View', value: 'VIEW' },
                  { label: 'Add', value: 'ADD' },
                  { label: 'Edit', value: 'EDIT' },
                  { label: 'Delete', value: 'DELETE' },
                ],
              },
            },
          ],
        },
      ],
    });

    // Department Master Schema
    this.registerSchema('department', {
      schemaKey: 'department',
      titleKey: 'label.departmentMaster',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'name',
              labelKey: 'label.departmentName',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterDepartmentName',
              validations: { required: true },
            },
            {
              name: 'hodId',
              labelKey: 'label.hod',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.selectHod',
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterDescription',
            },
          ],
        },
      ],
    });

    // Access Management Schema
    this.registerSchema('access-management', {
      schemaKey: 'access-management',
      titleKey: 'label.accessManagement',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'roleId',
              labelKey: 'label.role',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.selectRole',
              validations: { required: true },
            },
            {
              name: 'userId',
              labelKey: 'label.user',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.selectUser',
              validations: { required: true },
            },
            {
              name: 'accessLevel',
              labelKey: 'label.accessLevel',
              type: 'select',
              colSpan: 4,
              placeholderKey: 'placeholder.selectAccessLevel',
              defaultValue: 'FULL',
              options: {
                type: 'static',
                data: [
                  { label: 'Full Access', value: 'FULL' },
                  { label: 'Read Only', value: 'READ_ONLY' },
                  { label: 'Restricted', value: 'RESTRICTED' },
                ],
              },
            },
          ],
        },
      ],
    });

    // Country Schema
    this.registerSchema('country', {
      schemaKey: 'country',
      titleKey: 'label.country',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'code',
              labelKey: 'label.code',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCountryCode',
              validations: { required: true },
            },
            {
              name: 'name',
              labelKey: 'label.countryName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCountryName',
              validations: { required: true },
            },
            {
              name: 'currency',
              labelKey: 'label.currency',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCurrency',
            },
            {
              name: 'phoneCode',
              labelKey: 'label.phoneCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterPhoneCode',
            },
          ],
        },
      ],
    });

    // State Schema
    this.registerSchema('state', {
      schemaKey: 'state',
      titleKey: 'label.state',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'code',
              labelKey: 'label.code',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterStateCode',
              validations: { required: true },
            },
            {
              name: 'stateCode',
              labelKey: 'label.stateCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterNumericCode',
              validations: { required: true },
            },
            {
              name: 'name',
              labelKey: 'label.stateName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterStateName',
              validations: { required: true },
            },
            {
              name: 'countryId',
              labelKey: 'label.country',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCountry',
              validations: { required: true },
            },
          ],
        },
      ],
    });

    // City Schema
    this.registerSchema('city', {
      schemaKey: 'city',
      titleKey: 'label.city',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'name',
              labelKey: 'label.cityName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCityName',
              validations: { required: true },
            },
            {
              name: 'code',
              labelKey: 'label.cityCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCityCode',
            },
            {
              name: 'stateId',
              labelKey: 'label.state',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectState',
              validations: { required: true },
            },
            {
              name: 'countryId',
              labelKey: 'label.country',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCountry',
              validations: { required: true },
            },
          ],
        },
      ],
    });

    // Postal Code Schema
    this.registerSchema('postal-code', {
      schemaKey: 'postal-code',
      titleKey: 'label.postalCode',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'code',
              labelKey: 'label.postalCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterPostalCode',
              validations: { required: true },
            },
            {
              name: 'cityId',
              labelKey: 'label.city',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCity',
            },
            {
              name: 'stateId',
              labelKey: 'label.state',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectState',
            },
            {
              name: 'countryId',
              labelKey: 'label.country',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCountry',
            },
          ],
        },
      ],
    });

    // Suburb Schema
    this.registerSchema('suburb', {
      schemaKey: 'suburb',
      titleKey: 'label.suburb',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'name',
              labelKey: 'label.suburbName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterSuburbName',
              validations: { required: true },
            },
            {
              name: 'code',
              labelKey: 'label.suburbCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterSuburbCode',
            },
            {
              name: 'cityId',
              labelKey: 'label.city',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCity',
            },
            {
              name: 'postalCodeId',
              labelKey: 'label.postalCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectPostalCode',
            },
          ],
        },
      ],
    });

    // Region Schema
    this.registerSchema('region', {
      schemaKey: 'region',
      titleKey: 'label.region',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'name',
              labelKey: 'label.regionName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterRegionName',
              validations: { required: true },
            },
            {
              name: 'code',
              labelKey: 'label.regionCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterRegionCode',
              validations: { required: true },
            },
            {
              name: 'countryId',
              labelKey: 'label.country',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCountry',
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterDescription',
            },
          ],
        },
      ],
    });

    // Zone Schema
    this.registerSchema('zone', {
      schemaKey: 'zone',
      titleKey: 'label.zone',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'name',
              labelKey: 'label.zoneName',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterZoneName',
              validations: { required: true },
            },
            {
              name: 'code',
              labelKey: 'label.zoneCode',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterZoneCode',
              validations: { required: true },
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterDescription',
            },
          ],
        },
      ],
    });

    // Sub-Zone Schema
    this.registerSchema('sub-zone', {
      schemaKey: 'sub-zone',
      titleKey: 'label.subZone',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'name',
              labelKey: 'label.subZoneName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterSubZoneName',
              validations: { required: true },
            },
            {
              name: 'code',
              labelKey: 'label.subZoneCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterSubZoneCode',
              validations: { required: true },
            },
            {
              name: 'zoneId',
              labelKey: 'label.zone',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.selectZone',
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterDescription',
            },
          ],
        },
      ],
    });
  }
}


