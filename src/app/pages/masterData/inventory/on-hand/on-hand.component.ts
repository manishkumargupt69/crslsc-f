import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { TabViewModule } from 'primeng/tabview';
import { TableModule } from 'primeng/table';
import { CardModule } from 'primeng/card';
import { CommonModule } from '@angular/common';
import { ConfirmationService } from 'primeng/api';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { Subject } from 'rxjs';
import { InventoryService } from '../inventory.service';

@Component({
  selector: 'app-on-hand',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    TabViewModule,
    TableModule,
    CardModule,
    CommonModule
  ],
  templateUrl: './on-hand.component.html',
  styleUrls: ['./on-hand.component.scss'],
  encapsulation: ViewEncapsulation.None
})
export class OnHandComponent implements OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private inventoryService = inject(InventoryService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };

  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showItemCoInventory = false;
  showDownloadReport = false;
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

  // Popup dialog properties
  showInventoryDialog = false;
  inventoryDialogData: any = null;

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.inventoryService.getOnHandInventoryList(finalPayload);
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
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.showItemCoInventory = permissions.includes('write');
    this.showDownloadReport = permissions.includes('write');
  }

  getData(payload: any) {
    this.inventoryService.getOnHandInventoryList(this.buildPayload()).subscribe(response => {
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
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra,
      include: {
        itemGroup: { select: { nameCode: true } },
        store: { select: { storeName: true } },
        itemSubGroup: { select: { nameCode: true } },
        location: { select: { nameCode: true } },
        stockStatus: { select: { nameCode: true } },
        item: { select: { nameCode: true } },
        inventoryStatus: { select: { nameCode: true } },
        onHandInventorySerial: {
          include: {
            item: { select: { nameCode: true } },
            location: { select: { nameCode: true } },
            inventoryStatus: { select: { nameCode: true } },
            stockStatus: { select: { nameCode: true } },
            store: { select: { storeName: true } }
          }
        },
        onHandInventoryLot: {
          include: {
            location: { select: { nameCode: true } },
            stockStatus: { select: { nameCode: true } },
            item: { select: { nameCode: true } },
            inventoryStatus: { select: { nameCode: true } }
          }
        }
      }
    };
  }

  addData() {
    this.router.navigate(['/masterData/inventory/onhand/onhand-form'], {
      info: {
        master: 'onHand',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.inventoryService.getOnHandInventoryList(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/inventory/onhand/onhand-form'], {
      info: {
        master: 'onHand',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.pleaseSelectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/inventory/onhand/onhand-form'], {
      info: {
        master: 'onHand',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  confirmDelete(ids: string[] | string) {
    const idArray = Array.isArray(ids) ? ids : [ids];

    if (idArray.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
      );
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        'Are you sure you want to delete {count} record(s)?',
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.inventoryService.deleteOnHandInventory(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      }
    });
  }

  downloadReport(payload: any) {
    this.inventoryService.downloadReport({ download: true }).subscribe(response => {
      // If the API returns a file URL, trigger download
      const url = response?.fileUrl;
      if (url) {
        const link = document.createElement('a');
        link.href = url;
        link.download = '';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        this.utilityService.showError(this.t('errorMessages.failedToDownload', 'Download URL not found.'));
      }
    }, error => {
      this.utilityService.showError(error?.message);
    });
  }

  onShowItemCoInventory(event: any) {
    const selectedRow = event && event.data ? event.data : event;
    if (!selectedRow || !selectedRow.companyId || !selectedRow.itemId) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowWithCompanyAndItem', 'Please select a row with companyId and itemId.'));
      return;
    }
    const payload: {} = {
      itemId: selectedRow.itemId,
      companyId: selectedRow.companyId
    };

    this.inventoryService.getInventoryItemByCompany(payload).subscribe({
      next: (response) => {
        if (response?.status === 'success' && response?.data) {
          this.inventoryDialogData = response.data;
          this.showInventoryDialog = true;
        } else {
          this.utilityService.showError(this.t('errorMessages.noInventoryDataFound', 'No inventory data found.'));
        }
      },
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.noInventoryDataFound', 'Error fetching inventory data.'));
      }
    });
  }

  closeInventoryDialog() {
    this.showInventoryDialog = false;
    this.inventoryDialogData = null;
  }

  getStatusClass(status: any): string {
    const statusStr = String(status);
    const statusMap: any = {
      'Available': 'status-available',
      'Allocated': 'status-allocated',
      'In-Transit': 'status-in-transit'
    };
    return statusMap[statusStr] || 'status-default';
  }

  getStatusKey(key: any): string {
    return String(key);
  }

  getStatusValue(value: any): any {
    return value as { qty: number; value: number; count: number };
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
