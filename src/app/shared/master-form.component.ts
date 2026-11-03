import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, Input, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DynamicFormComponent } from './dynamic-form/dynamic-form.component';
import { DynamicFormV2Component } from './dynamic';
import { MasterFieldConfigService } from './services/master-field-config.service';
import { MasterApiService } from './services/master-api.service';
import { UtilityService } from '../layout/service/utility.service';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { MasterDetailConfigService } from './services/master-detail-config.service';

export const NEW_DYNAMIC_MASTERS: string[] = ['country', 'language', 'systemLevel', 'payment-terms', 'codeType',
  'HSN Code', 'role', 'financialYear', 'state', 'city', 'defaultComponent', 'department',
  'vehicleDailyKilometer', 'stock-status', 'inventory-status', 'prefix', 'instruction',
  'quickCode', 'item', 'stationary', 'ai-document-type', 'item', 'vehicle-type',
  'account-head', 'account-group', 'account-sub-group', 'store', 'oda', 'fleetTraffic',
  'dailyFuelRate', 'tripAdvanceBudgetMatrix', 'application', 'problem-type', 'ledgerConfig',
  'customerGroup', 'happay-master', 'slaMaster', 'carrier','mainParameter', 'product'
];

@Component({
  selector: 'app-master-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, DynamicFormComponent, DynamicFormV2Component],
  // providers: [MasterFieldConfigService],
  template: `
    <ng-container *ngIf="isAddMode || showPage">
      <app-dynamic-form-v2
        *ngIf="isNewDynamicMaster(); else legacyDynamicForm"
        [fields]="fields"
        [initialValue]="initialValue"
        [submitLabel]="submitLabel"
        [returnUrl]="returnUrl"
        [master]="master"
        [isAddMode]="isAddMode"
        [isEditMode]="!isAddMode && !viewOnly"
        [isViewMode]="viewOnly"
        [showSubmitButton]="showSubmitButton"
        [viewOnly]="viewOnly"
        (formSubmit)="formSubmit($event)"
        (formSaveAndStay)="onFormSaveAndStay($event)"
        (formCancel)="formCancel()"
        (submitConfirmed)="onSubmitConfirmed($event)"
      ></app-dynamic-form-v2>

      <ng-template #legacyDynamicForm>
        <app-dynamic-form
          [fields]="fields"
          [initialValue]="initialValue"
          [submitLabel]="submitLabel"
          [returnUrl]="returnUrl"
          [master]="master"
          [isAddMode]="isAddMode"
          [isEditMode]="!isAddMode && !viewOnly"
          [isViewMode]="viewOnly"
          [showSubmitButton]="showSubmitButton"
          [viewOnly]="viewOnly"
          (formSubmit)="formSubmit($event)"
          (formSaveAndStay)="onFormSaveAndStay($event)"
          (formCancel)="formCancel()"
          (submitConfirmed)="onSubmitConfirmed($event)"
        ></app-dynamic-form>
      </ng-template>
    </ng-container>
  `
})
export class MasterFormComponent implements OnInit {
  @ViewChild(DynamicFormComponent) dynamicFormRef!: DynamicFormComponent;
  @ViewChild(DynamicFormV2Component) dynamicFormV2Ref!: DynamicFormV2Component;

  isNewDynamicMaster(): boolean {
    return NEW_DYNAMIC_MASTERS.includes(this.master);
  }

  fields: any[] = [];
  initialValue: any = {};
  submitLabel = 'Save';
  returnUrl: string = '/dashboards';
  master: string = '';
  isAddMode: boolean = false;
  showSubmitButton: boolean = false;
  private isSubmitting = false;
  viewOnly: boolean = false;
  showPage: boolean = true;
  @Input() selectedData: any = null;
  @Input() masterType: string = '';
  @Input() isReadOnly: boolean = false;
  @Input() fromUrl: string = '';
  private readonly cdr: ChangeDetectorRef;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private http: HttpClient,
    private configService: MasterFieldConfigService,
    private masterApiService: MasterApiService,
    private detailConfigService: MasterDetailConfigService,
    private utilityService: UtilityService,
    cdr: ChangeDetectorRef
  ) {
    this.cdr = cdr;
    const nav: any = this.router.getCurrentNavigation();
    if (nav?.extras?.info) {
      // Handle navigation with extras (from Add/Edit/View buttons)
      this.master = nav.extras.info['master'] || this.masterType;
      const options = nav.extras.info['options'] || {};
      this.fields = this.configService.getFields(this.master) || [];
      const incomingInitialValue = nav.extras.info['initialValue'] || this.selectedData || {};
      const hasId = !!(incomingInitialValue && incomingInitialValue.id);

      if (this.isNewDynamicMaster()) {
        this.initialValue = hasId ? { ...incomingInitialValue } : {};
      } else {
        this.initialValue = this.resolveLinkedFields(incomingInitialValue);
        (this.fields as any[]).forEach((group: any) => {
          (group.fields as any[]).forEach((field: any) => {
            const idKey = field.config?.mappingIdKey || 'id';
            const labelKey = field.options?.optionLabel || 'nameCode';
            if (field.config?.type === 'multi-select') {
              this.initialValue = this.handleMultiSelect(
                this.initialValue,
                field.name,
                idKey,
                labelKey
              );
            }
          });
        });
      }

      this.returnUrl = nav.extras.info['returnUrl'] || this.fromUrl || '/dashboards';
      this.viewOnly = !!nav.extras.info['viewOnly'] || this.isReadOnly;
      const action = hasId ? 'Update' : 'Save';
      this.isAddMode = !hasId;
      this.submitLabel = `${action}`;
      this.showSubmitButton = !!options.showSubmitButton;
      const master = this.detailConfigService.getConfig(this.master);
      if (master) this.getMasterData(master);
    } else {
      // Handle direct URL access - extract master from URL path
      const urlSegments = this.router.url.split('/');

      const masterIndex = urlSegments.findIndex(segment =>
        ['state', 'district', 'country', 'city', 'postalCode', 'user-branch', 'mapping',
          'item', 'article', 'packing-material', 'equipment', 'customerContract', 'cusGhuMap', 'status', 'transaction',
          'client', 'user', 'company', 'role', 'roleComponent', 'component', 'application', 'sub-process', 'vehicle-event', 'vehicleDailyKilometer', 'vehicle-daily-km', 'vehicle-daily-km-form',
          'language', 'financialYear', 'activityMaster', 'roleBasedDataSecurity', 'oda', 'systemLevel', 'job', 'access-management', 'accessManagement',
          'transport-route', 'service-network', 'branch', 'ship-point', 'driver', 'carrier', 'schedule', 'api', 'problem-type', 'product-model', 'ledgerConfig',
          'customer', 'vendor', 'billing-party', 'ghu', 'quick-code', 'prefix', 'vehicle-type', 'vehicle', 'instruction', 'employee', 'happay-master',
          'itemGroup', 'itemSubGroup', 'department', 'stockTrasnfer', 'defaultComponent', 'PR', 'rfq', 'stock transfer', 'tyre-item', 'tyre',
          'account-head', 'account-group', 'account-sub-group', 'account', 'store', 'workEngine', 'baytransfer', 'onHand', 'po', 'trip', 'codeType', 'tripAdvanceBudgetMatrix',
          'dailyFuelRate', "skill", "mechanic", "work-item-skill-mapping", "preventive-schedule", "orm", "item-work-group", "sla-master", "tripExpense", "ai-document-type", 'mainParameter'].includes(segment)
      );

      if (masterIndex !== -1) {
        this.master = urlSegments[masterIndex];
        this.fields = this.configService.getFields(this.master) || [];
        this.initialValue = {};
        this.isAddMode = true;
        this.submitLabel = `Add ${this.master.charAt(0).toUpperCase() + this.master.slice(1)}`;
        // For direct access, try to construct a reasonable return URL
        this.returnUrl = '/' + urlSegments.slice(0, masterIndex + 1).join('/');
      } else {
        const url = this.fromUrl || '/dashboards';
        //  this.router.navigate([url]);
      }
    }

    this.cdr.markForCheck();
  }
  ngOnInit() {
    if (this.selectedData?.id) {
      this.master = this.masterType;
      this.fields = this.configService.getFields(this.master) || [];
      if (this.isNewDynamicMaster()) {
        this.initialValue = { ...this.selectedData };
      } else {
        this.initialValue = this.resolveLinkedFields(this.selectedData || {});
      }
      this.returnUrl = this.fromUrl || '/dashboards';
      this.viewOnly = this.isReadOnly;
      const master = this.detailConfigService.getConfig(this.master);
      this.returnUrl = this.fromUrl || this.returnUrl;
      if (master) this.getMasterData(master);
    }

    this.cdr.markForCheck();
  }

  handleMultiSelect(obj: any, arrayKey: string, idKey: string = 'id', labelKey?: string): any {
    if (!obj || typeof obj !== 'object') {
      return obj;
    }

    const value = obj[arrayKey];

    if (
      Array.isArray(value) &&
      value.length > 0 &&
      typeof value[0] === 'object' &&
      value[0] !== null
    ) {
      obj[arrayKey] = value
        .map(item => item?.[idKey])
        .filter(id => id !== undefined && id !== null)
        .map(String);
      if (labelKey) {
        const derivedBase = idKey.endsWith('Id') ? idKey.replace(/Id$/, '') : idKey;
        obj[`${arrayKey}Options`] = value.map(item => ({
          value: item?.[idKey],
          label: item?.[derivedBase]?.[labelKey],
          id: item?.[idKey],
          [labelKey]: item?.[derivedBase]?.[labelKey],
          data: { ...item?.[derivedBase], id: item?.[idKey], [labelKey]: item?.[derivedBase]?.[labelKey] }
        }));
      }
    }
    return obj;
  }

  private resolveLinkedFields(data: any): any {
    if (!data) return data;
    const flatFields = this.fields.reduce((acc: any[], group: any) => {
      if (group.fields && Array.isArray(group.fields)) {
        return acc.concat(group.fields);
      }
      return acc.concat(group);
    }, []);

    const getValueByPath = (obj: any, path: string) => {
      if (!obj || !path) return undefined;
      return path.split('.').reduce((acc: any, part: string) => {
        if (acc === undefined || acc === null) return undefined;
        return acc[part];
      }, obj);
    };

    flatFields.forEach((field: any) => {
      if (field.linkedField && (data[field.name] === undefined || data[field.name] === null || data[field.name] === '')) {
        const val = getValueByPath(data, field.linkedField);
        if (val !== undefined && val !== null) {
          data[field.name] = val;
        }
      }
    });
    return data;
  }


  getMasterData(master: any) {
    this.showPage = false;
    const id = this.initialValue?.id;
    if (!id) {
      this.cdr.markForCheck();
      return;
    }
    const { endpoint, payload } = master;
    this.getMaster(endpoint, id, payload).subscribe({
      next: (res) => {
        let data = res?.data?.data || {};
        if (master.responseTransform) {
          data = master.responseTransform(data);
        }
        this.initialValue = this.resolveLinkedFields(data);
        (this.fields as any[]).forEach((group: any) => {
          (group.fields as any[]).forEach((field: any) => {
            const idKey = field.config?.mappingIdKey || 'id';
            const labelKey = field.options?.optionLabel || 'nameCode';
            if (field.config?.type === 'multi-select') {
              this.initialValue = this.handleMultiSelect(
                this.initialValue,
                field.name,
                idKey,
                labelKey
              );
            }
          });
        });
        this.showPage = true;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error(`Error fetching master data`, err);
        if (this.isNewDynamicMaster()) {
          this.initialValue = {};
          const apiMessage = Array.isArray(err?.error?.message)
            ? err.error.message.join(', ')
            : err?.error?.message || 'Failed to fetch master details';
          this.utilityService.showError(apiMessage);
        }
        this.showPage = true;
        this.cdr.markForCheck();
      }
    });
  }

  getMaster(endpoint: string, id: string, payload: any): Observable<any> {
    return this.http.post(
      `${environment.baseUrls.api}${endpoint}/${id}`,
      payload
    );
  }

  onFormSaveAndStay(value: any) {
    if (this.isSubmitting) { return; }
    this.isSubmitting = true;
    this.masterApiService.addMaster(this.master, value).subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        this.dynamicFormRef?.onReset();
        this.dynamicFormV2Ref?.onReset();
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isSubmitting = false;
        this.cdr.markForCheck();
      }
    });
  }

  formSubmit(value: any) {
    if (this.isSubmitting) {
      return;
    }

    this.isSubmitting = true;
    const id = this.initialValue?.id;

    if (id) {
      // Update existing record
      this.masterApiService.updateMaster(this.master, id, value).subscribe({
        next: (res: any) => {
          this.router.navigate([this.getMasterListRoute()]);
        },
        error: (err) => {
          this.isSubmitting = false;
          this.cdr.markForCheck();
        }
      });
    } else {
      // Add new record
      this.masterApiService.addMaster(this.master, value).subscribe({
        next: (res: any) => {
          this.router.navigate([this.getMasterListRoute()]);
        },
        error: (err) => {
          this.isSubmitting = false;
          this.cdr.markForCheck();
        }
      });
    }
  }

  //  Submit button handler 
  onSubmitConfirmed(value: any) {
    if (this.isAddMode) {
      this.isSubmitting = true;
      this.masterApiService.addMaster(this.master, value).subscribe({
        next: (res: any) => {
          this.router.navigate([this.getMasterListRoute()]);
        },
        error: (err) => {
          this.isSubmitting = false;
          this.cdr.markForCheck();
        }
      });
    }
    else {
      this.isSubmitting = true;
      this.masterApiService.updateMaster(this.master, this.initialValue?.id, value).subscribe({
        next: (res: any) => {
          this.router.navigate([this.getMasterListRoute()]);
        },
        error: (err) => {
          this.isSubmitting = false;
          this.cdr.markForCheck();
        }
      });
    }
  }
  formCancel() {
    this.router.navigate([this.getMasterListRoute()]);
  }

  private getMasterListRoute(): string {
    const masterRouteMap: { [key: string]: string } = {
      'city': '/masterData/operation/city',
      'state': '/masterData/operation/state',
      'country': '/masterData/operation/country',
      'postalCode': '/operations/geo/postal-code',
      'role': '/masterData/global/role',
      'roleComponent': '/masterData/global/role-component',
      'component': '/masterData/global/menu-master',
      'defaultComponent': '/masterData/global/menu-permission',
      'userBranch': '/master/org/user-branch',
      'systemLevel': '/master/config/master-configs',
      'oda': '/masterData/operation/oda',
      'roleBasedDataSecurity': '/master/config/master-configs',
      'language': '/master/config/master-configs',
      'financialYear': '/master/config/master-configs',
      'activityMaster': '/masterData/operation/activity',
      'job': '/master/config/job',
      'access-management': '/master/config/access-management',
      'accessManagement': '/master/config/master-configs',
      'stationary': '/master/config/stationary',
      'consignor-consignee': '/master/config/consignor-consignee',
      'material': '/master/config/material',
      'service': '/master/config/service',
      'quickCode': '/masterData/global/quick-code',
      'product': '/masterData/admin/product',
      'client': '/masterData/global/client',
      'company': '/masterData/admin/company',
      'user': '/master/org/user',
      'branch': '/masterData/admin/branch',
      'ship-point': '/masterData/operation/ship-point',
      'customer': '/masterData/creditControl/customer',
      'vendor': '/masterData/account/vendor',
      'billing-party': '/masterData/creditControl/billing-party',
      'customerContract': '/masterData/creditControl/customer-contract',
      'payment-terms': '/masterData/creditControl/paymentTerm',
      'ghu': '/masterData/inventory/ghu',
      'cusGhuMap': '/masterData/creditControl/cus-ghu-map',
      'item': '/masterData/inventory/item',
      'article': '/masterData/inventory/article',
      'service-job-map': '/master/config/service-job-map',
      'customerGroup': '/masterData/creditControl/customer-group',
      'prefix': '/masterData/admin/document-numbering',
      'vehicle-type': '/masterData/fleet/vehicle-type',
      'vehicle': '/masterData/fleet/vehicle',
      'instruction': '/masterData/operation/instruction',
      'department': '/masterData/global/department',
      'PR': '/procurement/purchaserequisition',
      'rfq': '/procurement/rfq',
      'account-head': '/masterData/finance/account-head',
      'account-group': '/masterData/finance/account-group',
      'account-sub-group': '/masterData/finance/account-sub-group',
      'account': '/masterData/finance/account',
      'store': '/masterData/inventory/store',
      'workEngine': '/master/config/master-configs',
      'baytransfer': '/master/org/bayMaster',
      'onHand': '/masterData/inventory/onhand',
      'po': '/procurement/po',
      'trip': '/master/org/trip',
      'codeType': '/masterData/global/quick-code',
      'fleetTraffic': '/masterData/fleet/fleet-traffic',
      'HSN Code': '/masterData/inventory/hsncode',
      'employee': '/master/config/employee',
      'gsrn': '/procurement/gsrn',
      'dailyFuelRate': '/masterData/fleet/daily-fuel-rate',
      'tripAdvanceBudgetMatrix': '/masterData/fleet/trip-advance-budget-matrix',
      'carrier': '/masterData/configuration/carrier',
      'schedule': '/master/config/schedule',
      'application': '/masterData/supportTicket/application',
      'sub-process': '/masterData/supportTicket/support-ticket-setup',
      'status': '/master/config/master-configs',
      'api': '/ai/api-module',
      'problem-type': '/masterData/supportTicket/problem-type',
      'vehicle-event': '/masterData/fleet/vehicle-event',
      'transaction': '/master/config/master-configs',
      'mapping': '/masterData/fleet/vehicle-mapping',
      'driverCounselling': '/masterData/fleet/driverCounselling',
      'autoMailConfig': '/master/config/auto-mail-config',
      'skill': '/master/skill',
      'mechanic': '/masterData/fleet-maintenance/mechanic',
      'work-item-skill-mapping': '/masterData/fleet-maintenance/work-item-skill-mapping',
      'preventive-schedule': '/masterData/fleet-maintenance/preventive-schedule',
      'orm': '/fleet-maintenance/orm',
      'item-work-group': '/masterData/fleet-maintenance/item-work-group',
      'product-model': '/masterData/fleet/product-model',
      'ledgerConfig': '/masterData/finance/ledger-config',
      'happay-master': '/masterData/fleet/happay-master',
      'tyre-item': '/masterData/fleet-maintenance/tyre-item',
      'tyre': '/masterData/fleet-maintenance/tyre-master',
      'inventory-status': '/masterData/global/inventory-status',
      'stock-status': '/masterData/global/stock-status',
      'ai-document-type': '/ai/ai-document-type',
      'vehicleDailyKilometer': '/fleet-maintenance/vehicle-daily-km',
      'mainParameter': '/masterData/admin/main-parameter'
    };

    return masterRouteMap[this.master] || this.returnUrl;
  }
}
