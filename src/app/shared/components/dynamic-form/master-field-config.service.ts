import { inject, Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import {
  CITY_ENDPOINTS,
  CODETYPE_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  DEPARTMENT_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  ROLE_ENDPOINTS,
  STATE_ENDPOINTS,
} from '@/apiEndPoint';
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
                type: 'dynamic',
                endpoint: CODETYPE_ENDPOINTS.GET_ALL,
                payload: { page: 1, limit: 100 },
                optionLabel: 'codeType',
                optionValue: 'codeType',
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

    // Global Role Master Schema (TMS Aligned: MasterFieldConfigService case 'role')
    const roleSchema: DynamicFormSchema = {
      schemaKey: 'role',
      titleKey: 'navbar.roleMaster',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'roleName',
              labelKey: 'label.roleName',
              type: 'select',
              colSpan: 6,
              placeholderKey: 'placeholder.selectRole',
              validations: { required: true },
              customErrorMessages: {
                required: 'errorMessages.roleRequired',
              },
              options: {
                type: 'dynamic',
                endpoint: QUICK_CODE_ENDPOINTS.GET_ALL,
                payload: {
                  filters: { codeType: 'Role' },
                  sortBy: 'codeValue',
                  sortOrder: 'asc',
                },
                optionLabel: 'codeValue',
                optionValue: 'codeValue',
              },
            },
            {
              name: 'admin',
              labelKey: 'label.admin',
              type: 'checkbox',
              colSpan: 6,
              defaultValue: false,
            },
          ],
        },
      ],
    };
    this.registerSchema('role', roleSchema);
    this.registerSchema('roles', { ...roleSchema, schemaKey: 'roles' });

    // Client Master Schema (Matches TMS Client schema and MasterFieldConfigService)
    const clientSchema: DynamicFormSchema = {
      schemaKey: 'client',
      titleKey: 'label.client',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'name',
              labelKey: 'label.clientName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterClientName',
              validations: { required: true, minLength: 2, maxLength: 100 },
            },
            {
              name: 'displayName',
              labelKey: 'label.displayName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterDisplayName',
              validations: { required: true, minLength: 2, maxLength: 100 },
            },
            {
              name: 'mobile',
              labelKey: 'label.mobile',
              type: 'phone',
              countryControlName: 'countryId',
              colSpan: 3,
              placeholderKey: 'placeholder.enterMobile',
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
              name: 'employeeCount',
              labelKey: 'label.employeeCount',
              type: 'number',
              colSpan: 3,
              placeholderKey: 'placeholder.enterEmployeeCount',
              validations: { min: 0, pattern: '^[0-9]+$' },
            },
          ],
        },
        {
          groupKey: 'address-information',
          titleKey: 'group.addressInfo',
          fields: [
            {
              name: 'address1',
              labelKey: 'label.address1',
              type: 'text',
              colSpan: 6,
              placeholderKey: 'placeholder.enterAddress1',
              validations: { required: true, maxLength: 250 },
            },
            {
              name: 'address2',
              labelKey: 'label.address2',
              type: 'text',
              colSpan: 6,
              placeholderKey: 'placeholder.enterAddress2',
              validations: { maxLength: 250 },
            },
            {
              name: 'stateId',
              labelKey: 'label.state',
              type: 'select',
              colSpan: 4,
              placeholderKey: 'placeholder.selectState',
              validations: { required: true },
              options: {
                type: 'dynamic',
                endpoint: STATE_ENDPOINTS.GET_ALL,
                payload: { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' },
                optionLabel: 'nameCode',
                optionValue: 'id',
              },
            },
            {
              name: 'cityId',
              labelKey: 'label.city',
              type: 'select',
              colSpan: 4,
              placeholderKey: 'placeholder.selectCity',
              validations: { required: true },
              dependsOn: 'stateId',
              options: {
                type: 'dynamic',
                endpoint: CITY_ENDPOINTS.GET_ALL,
                payload: { page: 1, limit: 1000, sortBy: 'name', sortOrder: 'asc' },
                parentKey: 'stateId',
                optionLabel: 'name',
                optionValue: 'id',
              },
            },
            {
              name: 'postalCodeId',
              labelKey: 'label.postalCode',
              type: 'select',
              colSpan: 4,
              placeholderKey: 'placeholder.selectPostalCode',
              validations: { required: true },
              dependsOn: 'cityId',
              options: {
                type: 'dynamic',
                endpoint: POSTALCODE_ENDPOINTS.GET_ALL,
                payload: {
                  include: { area: { orderBy: { code: 'asc' } } },
                  page: 1,
                  limit: 1000,
                  sortBy: 'code',
                  sortOrder: 'asc',
                },
                parentKey: 'cityId',
                optionLabel: 'code',
                optionValue: 'id',
              },
            },
          ],
        },
        {
          groupKey: 'tax-information',
          titleKey: 'group.taxInformation',
          fields: [
            {
              name: 'panNo',
              labelKey: 'label.panNo',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterPanNo',
              hintKey: 'placeholder.panExample',
              validations: {
                required: true,
                minLength: 10,
                maxLength: 10,
                pattern: '^[A-Z]{5}[0-9]{4}[A-Z]$',
              },
              customErrorMessages: {
                pattern: 'errorMessages.invalidPan',
              },
            },
            {
              name: 'gstNo',
              labelKey: 'label.gstNo',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterGstNo',
              hintKey: 'placeholder.gstExample',
              validations: {
                required: true,
                minLength: 15,
                maxLength: 15,
                pattern: '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$',
              },
              customErrorMessages: {
                pattern: 'errorMessages.invalidGst',
              },
            },
            {
              name: 'tanNo',
              labelKey: 'label.tanNo',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterTanNo',
              hintKey: 'placeholder.tanExample',
              validations: {
                minLength: 10,
                maxLength: 10,
                pattern: '^[A-Z]{4}[0-9]{5}[A-Z]$',
              },
              customErrorMessages: {
                pattern: 'errorMessages.invalidTan',
              },
            },
          ],
        },
      ],
    };
    this.registerSchema('client', clientSchema);
    this.registerSchema('client-master', { ...clientSchema, schemaKey: 'client-master' });

    // Employee Master Schema (Matches TMS Employee schema and MasterFieldConfigService)
    this.registerSchema('employee', {
      schemaKey: 'employee',
      titleKey: 'label.employee',
      groups: [
        {
          groupKey: 'basic-information',
          titleKey: 'group.basicInformation',
          fields: [
            {
              name: 'autoCodeGenerated',
              labelKey: 'label.autoGenerateCode',
              type: 'checkbox',
              colSpan: 3,
              defaultValue: true,
            },
            {
              name: 'employeeCode',
              labelKey: 'label.employeeCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterEmployeeCode',
              validations: { maxLength: 50 },
            },
            {
              name: 'firstName',
              labelKey: 'label.firstName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterFirstName',
              validations: { required: true, maxLength: 50 },
            },
            {
              name: 'middleName',
              labelKey: 'label.middleName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterMiddleName',
              validations: { maxLength: 50 },
            },
            {
              name: 'lastName',
              labelKey: 'label.lastName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterLastName',
              validations: { required: true, maxLength: 50 },
            },
            {
              name: 'fullName',
              labelKey: 'label.fullName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.fullName',
              disabled: true,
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
              name: 'phoneNumber',
              labelKey: 'label.phoneNumber',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterPhoneNumber',
              validations: { required: true, pattern: '^[0-9]{10,12}$' },
            },
            {
              name: 'dob',
              labelKey: 'label.dob',
              type: 'date',
              colSpan: 3,
              placeholderKey: 'placeholder.selectDob',
              validations: { required: true },
            },
            {
              name: 'doj',
              labelKey: 'label.doj',
              type: 'date',
              colSpan: 3,
              placeholderKey: 'placeholder.selectDoj',
              validations: { required: true },
            },
            {
              name: 'departmentId',
              labelKey: 'label.department',
              type: 'select',
              colSpan: 4,
              placeholderKey: 'placeholder.selectDepartment',
              validations: { required: true },
              options: {
                type: 'dynamic',
                endpoint: DEPARTMENT_ENDPOINTS.GET_ALL,
                payload: { page: 1, limit: 150, sortBy: 'nameCode', sortOrder: 'asc' },
                optionLabel: 'nameCode',
                optionValue: 'id',
              },
            },
            {
              name: 'roleId',
              labelKey: 'label.role',
              type: 'select',
              colSpan: 4,
              placeholderKey: 'placeholder.selectRole',
              validations: { required: true },
              options: {
                type: 'dynamic',
                endpoint: ROLE_ENDPOINTS.GET_ALL,
                payload: { page: 1, limit: 150, sortBy: 'nameCode', sortOrder: 'asc' },
                optionLabel: 'nameCode',
                optionValue: 'id',
              },
            },
            {
              name: 'designationId',
              labelKey: 'label.designation',
              type: 'select',
              colSpan: 4,
              placeholderKey: 'placeholder.selectDesignation',
              validations: { required: true },
              options: {
                type: 'dynamic',
                endpoint: QUICK_CODE_ENDPOINTS.GET_ALL,
                payload: {
                  page: 1,
                  limit: 150,
                  filters: { codeType: 'EMPDesignation' },
                  sortBy: 'codeValue',
                  sortOrder: 'asc',
                },
                optionLabel: 'codeValue',
                optionValue: 'id',
              },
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
              name: 'hodId',
              labelKey: 'label.hod',
              type: 'select',
              colSpan: 4,
              placeholderKey: 'placeholder.selectHod',
              options: {
                type: 'dynamic',
                endpoint: 'employee/search-employee',
                optionLabel: 'nameCode',
                optionValue: 'id',
                payload: { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' },
              },
            },
            {
              name: 'name',
              labelKey: 'label.name',
              type: 'text',
              colSpan: 4,
              placeholderKey: 'placeholder.enterDepartmentName',
              validations: { required: true },
              transformType: 'firstLetterUpper',
              customErrorMessages: {
                required: 'Department name is required',
              },
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'textarea',
              colSpan: 4,
              placeholderKey: 'placeholder.enterDescription',
              validations: { maxLength: 250 },
              transformType: 'firstLetterUpper',
              customErrorMessages: {
                maxLength: 'Description cannot exceed 250 characters',
              },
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
              validations: { required: true, pattern: '^[A-Z]{2}$' },
            },
            {
              name: 'name',
              labelKey: 'label.countryName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCountryName',
              validations: { required: true },
            },
          ],
        },
        {
          groupKey: 'additional-information',
          titleKey: 'group.additionalInformation',
          fields: [
            {
              name: 'currency',
              labelKey: 'label.currency',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCurrency',
              validations: { required: true, pattern: '^[A-Z]{3}$' },
            },
            {
              name: 'callingCode',
              labelKey: 'label.callingCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCallingCode',
              validations: { required: true, pattern: '^\\+\\d{1,3}$' },
            },
            {
              name: 'maxMobileLength',
              labelKey: 'label.maxMobileLength',
              type: 'number',
              colSpan: 3,
              placeholderKey: 'placeholder.enterMaxMobileLength',
              validations: { required: true, min: 7, max: 15, pattern: '^(?:[7-9]|1[0-5])$' },
            },
            {
              name: 'continent',
              labelKey: 'label.continent',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterContinent',
              validations: { required: true },
            },
            {
              name: 'timezone',
              labelKey: 'label.timezone',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterTimezone',
              validations: { required: true },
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
              name: 'countryId',
              labelKey: 'label.country',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCountry',
              validations: { required: true },
              options: {
                type: 'dynamic',
                endpoint: 'country/search-country',
                optionLabel: 'nameCode',
                optionValue: 'id',
                payload: { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' },
              },
            },
            {
              name: 'code',
              labelKey: 'label.code',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterStateCode',
              validations: { required: true, pattern: '^[A-Z]{2}$' },
            },
            {
              name: 'stateCode',
              labelKey: 'label.stateCode',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterNumericCode',
              validations: { required: true, pattern: '^[0-9]{2}$' },
            },
            {
              name: 'name',
              labelKey: 'label.stateName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterStateName',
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
              name: 'countryId',
              labelKey: 'label.country',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCountry',
              validations: { required: true },
              options: {
                type: 'dynamic',
                endpoint: 'country/search-country',
                optionLabel: 'nameCode',
                optionValue: 'id',
                payload: { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' },
              },
            },
            {
              name: 'stateId',
              labelKey: 'label.state',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectState',
              validations: { required: true },
              dependsOn: 'countryId',
              options: {
                type: 'dynamic',
                endpoint: 'state/search-state',
                parentKey: 'countryId',
                optionLabel: 'nameCode',
                optionValue: 'id',
                payload: { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' },
              },
            },
            {
              name: 'name',
              labelKey: 'label.cityName',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterCityName',
              validations: { required: true },
            },
            {
              name: 'latitude',
              labelKey: 'label.latitude',
              type: 'number',
              colSpan: 3,
              placeholderKey: '0.0',
              validations: { min: 0, pattern: '^\\d*(\\.\\d+)?$' },
            },
            {
              name: 'longitude',
              labelKey: 'label.longitude',
              type: 'number',
              colSpan: 3,
              placeholderKey: '0.0',
              validations: { min: 0, pattern: '^\\d*(\\.\\d+)?$' },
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
              name: 'countryId',
              labelKey: 'label.country',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCountry',
              validations: { required: true },
              options: {
                type: 'dynamic',
                endpoint: 'country/search-country',
                optionLabel: 'nameCode',
                optionValue: 'id',
                payload: { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' },
              },
            },
            {
              name: 'stateId',
              labelKey: 'label.state',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectState',
              validations: { required: true },
              dependsOn: 'countryId',
              options: {
                type: 'dynamic',
                endpoint: 'state/search-state',
                parentKey: 'countryId',
                optionLabel: 'nameCode',
                optionValue: 'id',
                payload: { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' },
              },
            },
            {
              name: 'cityId',
              labelKey: 'label.city',
              type: 'select',
              colSpan: 3,
              placeholderKey: 'placeholder.selectCity',
              validations: { required: true },
              dependsOn: 'stateId',
              options: {
                type: 'dynamic',
                endpoint: 'city/search-city',
                parentKey: 'stateId',
                optionLabel: 'name',
                optionValue: 'id',
                payload: { page: 1, limit: 1000, sortBy: 'name', sortOrder: 'asc' },
              },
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


