import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { CreditControlService } from '../credit-control.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-customer-group',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './customer-group.component.html',
  styleUrl: './customer-group.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class CustomerGroupComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private creditControlService = inject(CreditControlService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonFunctionService = inject(CommonFunctionService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = true;
  showEdit = true;
  showDelete = false;
  showView = false;
  showAddLabel = this.t('buttons.add', 'Add');
  showEditLabel = this.t('buttons.edit', 'Edit');
  showDeleteLabel = this.t('buttons.delete', 'Delete');
  showViewLabel = this.t('buttons.view', 'View');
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
    return this.creditControlService.getCustomerGroup(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      include: {
        postalCode: { select: { code: true } },
        state: { select: { nameCode: true } },
        city: { select: { name: true } },
        accountManager: { select: { nameCode: true } },
        salesPerson: { select: { nameCode: true } },
        LOB: { select: { codeValue: true } },
        customerGroup: { select: { codeValue: true } },
        companyType: { select: { codeValue: true } },
        category: { select: { codeValue: true } },
        country: { select: { nameCode: true } },
        contacts: true,
        gstDetail: {
          include: { state: { select: { nameCode: true } } }
        },
        customerAddress: {
          include: {
            state: { select: { nameCode: true, id: true } },
            addressType: { select: { codeValue: true, id: true } },
            country: { select: { nameCode: true, id: true } },
            city: { select: { name: true, id: true } },
            postalCode: { select: { code: true, id: true } }
          }
        }
      }
    };
  }

  constructor(private route: ActivatedRoute) { }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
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
    this.creditControlService.getCustomerGroup(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    this.router.navigate(['/masterData/creditControl/customer-group/customer-group-form'], {
      info: {
        master: 'customerGroup',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;

    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['/masterData/creditControl/customer-group/customer-group-form'], {
      info: {
        master: 'customerGroup',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.creditControlService.getCustomerGroup(this.buildPayload()).subscribe((response: any) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/creditControl/customer-group/customer-group-form'], {
      info: {
        master: 'customerGroup',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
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
        this.creditControlService.deleteCustomerGroup(idArray).subscribe({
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
