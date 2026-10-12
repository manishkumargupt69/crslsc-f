import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject } from 'rxjs';
import { CreditControlService } from '../../credit-control.service';
import { CUSTOMER_CONTRACT_ENDPOINTS } from '@/apiEndPoint';
import { ApprovalHistoryConfig } from '@/shared/services/approval-history.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-customer-contract',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './customer-contract.component.html',
  styleUrl: './customer-contract.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class CustomerContractComponent implements OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private creditControlService = inject(CreditControlService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly approvalHistoryConfig: ApprovalHistoryConfig = {
    endpoint: `${CUSTOMER_CONTRACT_ENDPOINTS.GET_DETAIL}/:id`,
    payload: { select: { approvals: true } },
    idResolver: (row: any) => row?.id,
  };

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';
  columnDefs = [];
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.creditControlService.getContract(finalPayload);
  };

  buildPayload(extra = {}) {
    let basePayload: any = {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      include: {
        attachments: true,
        fuelSurcharge: {
          include: {
            fuelCity: {
              include: { city: { select: { name: true } } }
            }
          }
        },
        customer: { select: { id: true, nameCode: true } },
        vendor: { select: { id: true, nameCode: true } },
        liabilities: {
          include: {
            mainClauseCode: { select: { codeValue: true } },
            subClauseCode: { select: { codeValue: true } },
          }
        },
        category: { select: { codeValue: true } },
        rateCharts: {
          include: {
            service: { select: { nameCode: true } },
            subService: { select: { name: true } },
            materialType: { select: { nameCode: true } },
            vehicleType: { select: { vehicleType: true } },
            chargeType: { select: { nameCode: true } }
          }
        },
        ntRateCharts: {
          include: {
            service: { select: { nameCode: true } },
            subService: { select: { name: true } },
            materialType: { select: { nameCode: true } },
            chargeType: { select: { nameCode: true } }
          }
        },
        labourRates: {
          "select": {
            "id": true,
            "geoType": true,
            "GeoName": true,
            "workSubGroupId": true,
            "workItemId": true,
            "rate": true,
            "startDate": true,
            "endDate": true,
            "workSubGroup": {
              "select": {
                "id": true,
                "itemWorkSubGroup": {
                  "select": {
                    "id": true,
                    "codeValue": true
                  }
                }
              }
            },
            "workItem": {
              "select": {
                "id": true,
                "nameCode": true
              }
            }
          }
        },

        status: { select: { codeValue: true } }
      }
    };
    let versions = structuredClone(basePayload.include);
    delete versions.status;
    basePayload.include = { ...basePayload.include, versions: { include: versions } };
    return basePayload;
  }
  constructor(private route: ActivatedRoute) { }
  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        // Store in session storage for persistence
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        // If no query params, try to get from session storage
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });
    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }
  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  getData(payload: any) {
    this.creditControlService.getContract(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    this.router.navigate(['/masterData/creditControl/customer-contract/customer-contract-form'], {
      state: {
        info: {
          master: 'customerContract',
          initialValue: null,
          returnUrl: this.router.url
        }
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/creditControl/customer-contract/customer-contract-form'], {
      state: {
        info: {
          master: 'customerContract',
          initialValue: selected,
          returnUrl: this.router.url
        }
      }
    });
  }
  viewData(row: any) {
    if (!row) {
      this.creditControlService.getContract(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/creditControl/customer-contract/customer-contract-form'], {
      state: {
        info: {
          master: 'customerContract',
          initialValue: selected,
          returnUrl: this.router.url,
          viewOnly: true
        }
      }
    });
  }
  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item)
      ? item.map((row: any) => row.id || row).filter((id: any) => !!id)
      : typeof item === 'string'
        ? [item]
        : item && typeof item === 'object' && item.id
          ? [item.id]
          : [];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.creditControlService.deleteContract(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }



  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
