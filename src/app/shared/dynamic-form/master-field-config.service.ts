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
    this.registerSchema('quick-code', {
      schemaKey: 'quick-code',
      titleKey: 'label.quickCode',
      groups: [
        {
          groupKey: 'basic-info',
          titleKey: 'group.basicInfo',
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
                  { label: 'PAYMENT_MODE', value: 'PAYMENT_MODE' },
                  { label: 'SHIPMENT_STATUS', value: 'SHIPMENT_STATUS' },
                  { label: 'CONTAINER_TYPE', value: 'CONTAINER_TYPE' },
                  { label: 'VEHICLE_TYPE', value: 'VEHICLE_TYPE' },
                  { label: 'DOCUMENT_TYPE', value: 'DOCUMENT_TYPE' },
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
              validations: { maxLength: 100 },
            },
            {
              name: 'description',
              labelKey: 'label.description',
              type: 'text',
              colSpan: 3,
              placeholderKey: 'placeholder.enterDescription',
              validations: { maxLength: 250 },
            },
            {
              name: 'isActive',
              labelKey: 'label.status',
              type: 'switch',
              colSpan: 3,
              defaultValue: true,
            },
            {
              name: 'sortOrder',
              labelKey: 'label.sortOrder',
              type: 'number',
              colSpan: 3,
              defaultValue: 0,
              validations: { min: 0 },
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
  }
}


