import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { StockTransferService } from '../stock-transfer.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-pending-dispatch',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule, CommonModule],
  templateUrl: './pending-dispatch.component.html',
  styleUrl: './pending-dispatch.component.scss'
})
export class PendingDispatchComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private stockService = inject(StockTransferService);
  private roleManagementService = inject(RoleManagementService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();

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
  showStockForm = false;
  selectedRow: any = null;
  formMode: 'dispatch' = 'dispatch';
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
    return this.stockService.getStockTransfersDispatch(finalPayload);
  };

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
    // If selection is part of payload, update selectedRow
    if (payload.selectedRow) {
      this.selectedRow = payload.selectedRow;
    }
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  getData(payload: any) {
    const apiPayload = this.buildPayload();
    this.stockService.getStockTransfersDispatch(apiPayload).subscribe((response: any) => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...extra,
      filters: {
        ...(this.lastPayload.filters || {}),
        dispatchDate: null,
      },
      include: {
        itemGroup: { select: { nameCode: true } },
        fromStore: { select: { storeName: true } },
        toStore: { select: { storeName: true } },
        fromLocation: { select: { nameCode: true } },
        toLocation: { select: { nameCode: true } },
        status: { select: { codeValue: true } },
        lines: {
          include: {
            stockStatus: { select: { nameCode: true, status:true } },
            item: { select: { itemName: true, nameCode: true, serialNumber: true } },
            itemSubGroup: { select: { nameCode: true } },
            internalStockSerial: true
          }
        }
      }
    };
  }

  async onDispatch(row: any) {
    let dataRow = row;
    if (!dataRow) {
      dataRow = this.selectedRow;
    }
    if (!dataRow) {
      return;
    }
    const selected = Array.isArray(dataRow) ? dataRow[0] : dataRow;
    if (selected?.status?.codeValue !== 'Submitted') {
      this.utilityService.showWarn(this.t('errorMessages.dispatchAllowedForSubmittedStatus', 'Dispatch is allowed for Submitted status.'));
      return;
    }
    this.router.navigate(['/inventory/stock-transfer/dispatch-stn/form'], {
      state: {
        info: {
          master: 'stock transfer',
          initialValue: selected,
          returnUrl: this.router.url,
          mode: 'dispatch'
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
