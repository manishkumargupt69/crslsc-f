import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MasterListComponent } from '@/shared/master-list.component';
import { CommonModule } from '@angular/common';
import { ApiClientService } from '@/core/api/api-client.service';
import { REPAIR_ORDER_MANAGMENT_ENDPOINTS } from '@/apiEndPoint';
import { FormsModule } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { SerialNoDialogComponent } from '@/shared/components/serial-no-dialog/serialNo-dialog.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { MessageService } from 'primeng/api';
import { ApprovalHistoryConfig } from '@/shared/services/approval-history.service';

@Component({
  selector: 'app-repair-order-management',
  standalone: true,
  imports: [CommonModule, MasterListComponent, FormsModule, primeNgModules, SerialNoDialogComponent, SortableFilterTableComponent],
  providers: [MessageService],
  templateUrl: './repair-order-management.component.html',
  styleUrl: './repair-order-management.component.scss'
})
export class RepairOrderManagementComponent implements OnInit {
  private router = inject(Router);
  private apiClient = inject(ApiClientService);
  private messageService = inject(MessageService);

  // Dispatch state
  dispatchModalVisible = false;
  selectedDispatchRow: any = null;
  dueDate: Date | null = null;
  dispatchItems: any[] = [];
  dispatchTableColumns: SortableFilterColumn[] = [
    { key: 'itemName', header: 'Item', minWidth: '12rem', sortable: false, filterable: false },
    { key: 'plannedQty', header: 'Planned Qty', minWidth: '8rem', align: 'center', sortable: false, filterable: false },
    { key: 'dispatchQty', header: 'Dispatch Qty', minWidth: '10rem', sortable: false, filterable: false },
    { key: 'remarks', header: 'Remarks', minWidth: '12rem', sortable: false, filterable: false },
    { key: 'reason', header: 'Reason', minWidth: '12rem', sortable: false, filterable: false },
    { key: 'serialNo', header: 'Serial No', minWidth: '10rem', align: 'center', sortable: false, filterable: false }
  ];

  // Serial dialog state
  serialDialogVisible = false;
  currentSerialItemIndex: number = -1;
  currentSerialQty: number = 0;
  currentSerials: string[] = [];

  ngOnInit() {
    this.onTablePayload(this.lastPayload);
  }

  rowData: any[] = [];
  totalItems: number = 0;

  // Based on requirement, currently implement add feature only
  showAdd = true;
  showEdit = true;
  showDelete = false;
  showView = true;

  lastPayload: any = { page: 1, limit: 10 };
  readonly approvalHistoryConfig: ApprovalHistoryConfig = {
    endpoint: `${REPAIR_ORDER_MANAGMENT_ENDPOINTS.GET_DETAIL}/:id`,
    payload: { select: { approvals: true } },
    idResolver: (row: any) => row?.id,
  };

  columnDefs: any[] = [];
  //  [
  //   { field: 'roNumber', headerName: 'RO Number', checkboxSelection: true, headerCheckboxSelection: true },
  //   { field: 'roDate', headerName: 'RO Date', type: 'date' },
  //   { field: 'location.nameCode', headerName: 'Location' },
  //   { field: 'store.storeName', headerName: 'Store' },
  //   { field: 'vendor.nameCode', headerName: 'Vendor Code' },
  //   { field: 'vendorName', headerName: 'Vendor Name' },
  //   { field: 'purpose.codeValue', headerName: 'Purpose' },
  //   { field: 'status.codeValue', headerName: 'Status' }
  // ];

  defaultColDef = {
    resizable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
  };

  gridOptions = {
    rowSelection: {
      mode: 'singleRow'
    },
  };

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    const requestPayload = {
      ...this.lastPayload,
      include: {
        location: { select: { nameCode: true } },
        store: { select: { storeName: true } },
        vendor: { select: { nameCode: true } },
        purpose: { select: { codeValue: true } },
        status: { select: { codeValue: true } }
      }
    };

    this.apiClient.post<any>(REPAIR_ORDER_MANAGMENT_ENDPOINTS.GET_ALL, requestPayload).subscribe({
      next: (res) => {
        if (res?.status === 'success' && res?.data) {
          this.rowData = res.data.data || [];
          this.totalItems = res.data.totalRecords || 0;
        }
      }
    });
  }

  addData() {
    this.router.navigate(['/fleet-maintenance/tyre-fleet-managment/repair-order-management/form'], {
      info: {
        returnUrl: this.router.url
      }
    });
  }

  editData(item: any) {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.router.navigate(['/fleet-maintenance/tyre-fleet-managment/repair-order-management/form'], {
      info: {
        returnUrl: this.router.url,
        initialValue: selected
      }
    });
  }

  viewData(item: any) {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.router.navigate(['/fleet-maintenance/tyre-fleet-managment/repair-order-management/form'], {
      info: {
        returnUrl: this.router.url,
        initialValue: selected,
        viewOnly: true
      }
    });
  }

  onDispatch(item: any) {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.selectedDispatchRow = selected;
    this.dueDate = new Date();

    // Fetch details to populate dispatchItems
    const detailsPayload = {
      include: {
        repairOrderItems: {
          select: {
            id: true,
            plannedQty: true,
            item: {
              select: {
                id: true, nameCode: true,
                "serialNumber": true
              }
            }
          }
        }
      }
    };

    const url = `${REPAIR_ORDER_MANAGMENT_ENDPOINTS.GET_DETAIL}/${selected.id}`;
    this.apiClient.post<any>(url, detailsPayload).subscribe({
      next: (res) => {
        let data = res?.data?.data || res?.data || res;
        if (Array.isArray(data)) data = data[0];

        if (data && data.repairOrderItems) {
          this.dispatchItems = data.repairOrderItems.map((ri: any) => {
            const isSerialRequired = ri.item?.serialNumber === true || ri.item?.serialNumber === 'true';
            return {
              repairOrderItemId: ri.id,
              itemName: ri.item?.nameCode || '',
              plannedQty: ri.plannedQty || 0,
              dispatchQty: 0,
              remarks: 'Dispatch to vendor',
              reason: 'Repair Work',
              serialNumberRequired: isSerialRequired,
              serialNo: []
            };
          });
          this.dispatchModalVisible = true;
        }
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to fetch details.' });
      }
    });
  }

  openSerialDialog(index: number) {
    const item = this.dispatchItems[index];
    if (!item.serialNumberRequired) {
      return;
    }
    if (item.dispatchQty <= 0) {
      this.messageService.add({ severity: 'warn', summary: 'Warning', detail: 'Please enter a dispatch quantity greater than 0 first.' });
      return;
    }
    this.currentSerialItemIndex = index;
    this.currentSerialQty = item.dispatchQty;
    this.currentSerials = [...(item.serialNo || [])];
    this.serialDialogVisible = true;
  }

  closeSerialDialog() {
    this.serialDialogVisible = false;
  }

  onSerialSave(serials: string[]) {
    if (this.currentSerialItemIndex >= 0) {
      this.dispatchItems[this.currentSerialItemIndex].serialNo = serials;
    }
    this.serialDialogVisible = false;
  }

  submitDispatch() {
    if (!this.dueDate) {
      this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Due Date is required.' });
      return;
    }

    // Validation
    for (let item of this.dispatchItems) {
      if (item.dispatchQty > item.plannedQty) {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: `Dispatch Qty cannot exceed Planned Qty for item ${item.itemName}.` });
        return;
      }
      if (item.serialNumberRequired && item.dispatchQty > 0 && item.serialNo.length !== item.dispatchQty) {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: `Please enter exact ${item.dispatchQty} serial number(s) for item ${item.itemName}.` });
        return;
      }
    }

    const hasDispatchQty = this.dispatchItems.some(i => i.dispatchQty > 0);
    if (!hasDispatchQty) {
      this.messageService.add({ severity: 'error', summary: 'Error', detail: 'At least one item must have a dispatch quantity greater than 0.' });
      return;
    }

    // Format Date (YYYY-MM-DD)
    const formattedDate = this.dueDate.toISOString().split('T')[0];

    const payload = {
      dueDate: formattedDate,
      items: this.dispatchItems
        .filter(item => item.dispatchQty > 0)
        .map(item => ({
          repairOrderItemId: item.repairOrderItemId,
          dispatchQty: item.dispatchQty,
          remarks: item.remarks,
          reason: item.reason,
          serialNo: item.serialNumberRequired ? item.serialNo : []
        }))
    };

    const url = `${REPAIR_ORDER_MANAGMENT_ENDPOINTS.DISPATCH}/${this.selectedDispatchRow.id}`;
    this.apiClient.put<any>(url, payload).subscribe({
      next: (res) => {
        if (res?.status === 'success') {
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Dispatch successful.' });
          this.dispatchModalVisible = false;
          this.onTablePayload({}); // Refresh list
        }
      },
      error: (err) => {
        // Error handling is managed by interceptor
      }
    });
  }
}
