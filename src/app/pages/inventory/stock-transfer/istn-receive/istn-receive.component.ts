import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject } from 'rxjs';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { StockTransferService } from '../stock-transfer.service';

@Component({
  selector: 'app-istn-receive',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './istn-receive.component.html',
  styleUrl: './istn-receive.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class IstnReceiveComponent implements OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private stockService = inject(StockTransferService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonFunctionService = inject(CommonFunctionService);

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
  formMode: 'receive' = 'receive';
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
    return this.stockService.getStockTransfersReceive(finalPayload);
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
    this.stockService.getStockTransfersReceive(apiPayload).subscribe((response: any) => {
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
        receiveDate: null,
        dispatchDate: { not: null },
      },
      include: {
        InventoryTransaction: {
          select: {
            docType: true,
            inventoryTransactionSerial: {
              select: {
                serialNo: true
              }
            }
          }
        },
        itemGroup: { select: { nameCode: true } },
        fromStore: { select: { storeName: true } },
        toStore: { select: { storeName: true } },
        fromLocation: { select: { nameCode: true } },
        toLocation: { select: { nameCode: true } },
        status: { select: { codeValue: true } },
        lines: {
          include: {
            stockStatus: { select: { nameCode: true } },
            inventoryStatus: { select: { nameCode: true } },
            item: { select: { itemName: true, nameCode: true, serialNumber: true } },
            itemSubGroup: { select: { nameCode: true } },
            internalStockSerial: true
          }
        }
      }
    };
  }

  async onReceive(row: any) {
    let dataRow = row;
    if (!dataRow) {
      dataRow = this.selectedRow;
    }
    if (!dataRow) {
      return;
    }
    const selected = Array.isArray(dataRow) ? dataRow[0] : dataRow;
    this.router.navigate(['/inventory/stock-transfer/receive-stn/form'], {
      state: {
        info: {
          master: 'stock transfer',
          initialValue: selected,
          returnUrl: this.router.url,
          mode: 'receive'
        }
      }
    });
  }
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
