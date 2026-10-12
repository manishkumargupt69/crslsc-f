import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';

import { MasterListComponent } from '@/shared/master-list.component';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import {
  MaterialAgainstJobsheetService,
  MaterialIssueItemPayload,
  MaterialConsumeItemPayload,
  MaterialReturnItemPayload
} from './material-against-jobsheet.service';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { SerialNoDialogComponent } from '@/shared/components/serial-no-dialog/serialNo-dialog.component';

export interface BatchIssueItem {
  id: string;
  rawItem: any;
  itemCode: string;
  itemName: string;
  uom: string;
  stockQty: number;
  approvedQty: number;
  issuedQty: number;
  pendingQty: number;
  issueQty: number | null;
  remarks: string;
  serialNos: string[];
  requiresSerial: boolean;
  stockStatusId?: string | null;
  inventoryStatusId?: string | null;
}

export interface BatchConsumeReturnItem {
  id: string;
  rawItem: any;
  itemCode: string;
  itemName: string;
  uom: string;
  issuedQty: number;
  currentConsumedQty: number;
  currentReturnedQty: number;
  availableQty: number;
  currentQty: number;
  maxAllowedQty: number;
  targetQty: number | null;
  remarks: string;
  serialNos: string[];
  requiresSerial: boolean;
}

@Component({
  selector: 'app-material-against-jobsheet',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    FormsModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ButtonModule,
    TooltipModule,
    InputNumberModule,
    TextareaModule,
    TabsModule,
    CheckboxModule,
    InputTextModule,
    SortableFilterTableComponent,
    SerialNoDialogComponent
  ],
  templateUrl: './material-against-jobsheet.component.html',
  styleUrl: './material-against-jobsheet.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class MaterialAgainstJobsheetComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private materialAgainstJobsheetService = inject(MaterialAgainstJobsheetService);
  private roleManagementService = inject(RoleManagementService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();

  moduleName = '';
  componentName = '';

  // Master List Grid Settings
  defaultColDef = {
    resizable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true
  };

  gridOptions: any = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'createdAt', sortOrder: 'desc' };
  selectedRows: any[] = [];

  // Active Tab
  activeTab: 'issue' | 'consume-return' | 'completed' = 'issue';

  // Toolbar permissions
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;

  // MR Details Modal State
  showMrDetailsModal = false;
  isLoadingDetails = false;
  mrDetails: any = null;
  materialItems: any[] = [];

  get requestTypeLower(): string {
    const raw =
      this.mrDetails?.requestType?.codeValue ||
      this.mrDetails?.requestType?.nameCode ||
      this.mrDetails?.requestType?.name ||
      this.mrDetails?.requestType?.value ||
      this.mrDetails?.requestType?.code ||
      this.mrDetails?.requestType;
    return String(raw || '').trim().toLowerCase();
  }

  get isEmployeeRequestType(): boolean {
    return this.requestTypeLower === 'employee' || this.requestTypeLower.includes('employee');
  }

  get isOrmRequestType(): boolean {
    return this.requestTypeLower === 'orm' || this.requestTypeLower.includes('orm');
  }

  get isJobSheetRequestType(): boolean {
    return (
      this.requestTypeLower === 'jobsheet' ||
      this.requestTypeLower === 'job sheet' ||
      this.requestTypeLower === 'job_sheet' ||
      this.requestTypeLower.includes('jobsheet') ||
      this.requestTypeLower.includes('job sheet')
    );
  }

  get isVehicleRequestType(): boolean {
    return this.requestTypeLower === 'vehicle' || this.requestTypeLower.includes('vehicle');
  }

  // Issue Single Material Dialog State
  showIssueItemModal = false;
  isSubmittingIssue = false;
  selectedMaterialItem: any = null;
  issueQty: number | null = null;
  issueRemarks = '';
  issueSerialNos: string[] = [];
  onHandStockQty: number | null = null;
  isLoadingOnHandStock = false;

  // Consume / Return Material Dialog State
  showConsumeReturnModal = false;
  consumeReturnAction: 'consume' | 'return' = 'consume';
  isSubmittingConsumeReturn = false;
  selectedConsumeReturnItem: any = null;
  consumeReturnQty: number | null = null;
  consumeReturnRemarks = '';
  consumeReturnSerialNos: string[] = [];
  consumeReturnTouched = false;

  // Serial Number Dialog State
  serialDialogVisible = false;
  serialQty = 0;
  currentSerialTarget: 'issue' | 'consume-return' | 'batch-issue' | 'batch-consume-return' = 'issue';
  activeBatchSerialItem: BatchIssueItem | BatchConsumeReturnItem | null = null;

  // Multi-Selection State for Materials in MR Details
  selectedMaterialIds = new Set<string>();

  // Batch Issue State
  showBatchIssueModal = false;
  isSubmittingBatchIssue = false;
  batchIssueItems: BatchIssueItem[] = [];

  // Batch Consume / Return State
  showBatchConsumeReturnModal = false;
  batchConsumeReturnAction: 'consume' | 'return' = 'consume';
  isSubmittingBatchConsumeReturn = false;
  batchConsumeReturnItems: BatchConsumeReturnItem[] = [];

  // SortableFilterTable Columns for Material Request Details
  materialColumns: SortableFilterColumn[] = [
    {
      key: 'select',
      header: '',
      type: 'checkbox',
      showHeaderCheckbox: true,
      minWidth: '50px',
      align: 'center',
      sortable: false,
      filterable: false
    },
    {
      key: 'itemCode',
      header: this.t('label.itemCode', 'Item Code'),
      getValue: (row) => row?.item?.itemCode || row?.itemCode || '—',
      sortable: true,
      filterable: true,
      minWidth: '130px'
    },
    {
      key: 'itemName',
      header: this.t('label.itemName', 'Item Name'),
      getValue: (row) => row?.item?.itemName || row?.itemName || '—',
      sortable: true,
      filterable: true,
      minWidth: '180px'
    },
    {
      key: 'itemGroup',
      header: this.t('label.itemGroup', 'Item Group'),
      getValue: (row) => row?.itemGroup?.itemGroupName || row?.itemGroup?.nameCode || '—',
      sortable: true,
      filterable: true,
      minWidth: '160px'
    },
    {
      key: 'itemSubGroup',
      header: this.t('label.itemSubGroup', 'Item Sub Group'),
      getValue: (row) => row?.itemSubGroup?.itemSubGroupName || row?.itemSubGroup?.nameCode || '—',
      sortable: true,
      filterable: true,
      minWidth: '160px'
    },
    {
      key: 'uom',
      header: this.t('label.uom', 'UOM'),
      getValue: (row) => row?.uom || row?.item?.uom || '—',
      sortable: true,
      filterable: true,
      minWidth: '90px',
      align: 'center'
    },
    {
      key: 'stockStatus',
      header: this.t('label.stockStatus', 'Stock Status'),
      getValue: (row) => this.getStockStatusDisplay(row),
      sortable: true,
      filterable: true,
      minWidth: '140px'
    },
    {
      key: 'inventoryStatus',
      header: this.t('label.inventoryStatus', 'Inventory Status'),
      getValue: (row) => this.getInventoryStatusDisplay(row),
      sortable: true,
      filterable: true,
      minWidth: '150px'
    },
    {
      key: 'stockQty',
      header: this.t('label.stockQty', 'Stock Qty'),
      getValue: (row) => row?.stockQty !== undefined && row?.stockQty !== null ? String(row.stockQty) : '0',
      sortable: true,
      filterable: true,
      minWidth: '110px',
      align: 'right'
    },
    {
      key: 'requestedQty',
      header: this.t('label.requestedQty', 'Requested Qty'),
      getValue: (row) => String(row?.requestedQty ?? 0),
      sortable: true,
      filterable: true,
      minWidth: '130px',
      align: 'right'
    },
    {
      key: 'approvedQty',
      header: this.t('label.approvedQty', 'Approved Qty'),
      getValue: (row) => String(row?.approvedQty ?? 0),
      sortable: true,
      filterable: true,
      minWidth: '130px',
      align: 'right'
    },
    {
      key: 'issuedQty',
      header: this.t('label.issuedQty', 'Issued Qty'),
      getValue: (row) => String(row?.issuedQty ?? 0),
      sortable: true,
      filterable: true,
      minWidth: '110px',
      align: 'right'
    },
    {
      key: 'consumedQty',
      header: this.t('label.consumedQty', 'Consumed Qty'),
      getValue: (row) => String(row?.consumedQty ?? 0),
      sortable: true,
      filterable: true,
      minWidth: '120px',
      align: 'right'
    },
    {
      key: 'returnedQty',
      header: this.t('label.returnedQty', 'Returned Qty'),
      getValue: (row) => String(row?.returnedQty ?? 0),
      sortable: true,
      filterable: true,
      minWidth: '120px',
      align: 'right'
    },
    {
      key: 'availableQty',
      header: this.t('label.availableQty', 'Available Qty'),
      getValue: (row) => String(this.getAvailableToConsumeOrReturn(row)),
      sortable: true,
      filterable: true,
      minWidth: '120px',
      align: 'right'
    },
    {
      key: 'pendingQty',
      header: this.t('label.pendingQty', 'Pending Qty'),
      getValue: (row) => String(Math.max(0, (row?.approvedQty ?? 0) - (row?.issuedQty ?? 0))),
      sortable: true,
      filterable: true,
      minWidth: '120px',
      align: 'right'
    },
    {
      key: 'needDate',
      header: this.t('label.needDate', 'Need Date'),
      getValue: (row) => row?.needDate || '—',
      sortable: true,
      filterable: true,
      minWidth: '150px'
    },
    {
      key: 'remarks',
      header: this.t('label.remarks', 'Remarks'),
      getValue: (row) => row?.remarks || '—',
      sortable: true,
      filterable: true,
      minWidth: '160px'
    }
  ];

  get activeMaterialColumns(): SortableFilterColumn[] {
    if (this.activeTab === 'completed') {
      return this.materialColumns.filter(c => c.key !== 'select');
    }
    return this.materialColumns;
  }

  isMaterialSelectDisabled(row: any): boolean {
    if (!row) return true;
    if (this.activeTab === 'issue') {
      const pending = Math.max(0, (row.approvedQty ?? 0) - (row.issuedQty ?? 0));
      return pending <= 0;
    } else if (this.activeTab === 'consume-return') {
      return this.getAvailableToConsumeOrReturn(row) <= 0;
    }
    return true;
  }

  isMaterialSelected(row: any): boolean {
    return Boolean(row?.id && this.selectedMaterialIds.has(row.id));
  }

  onMaterialCheckboxChange(row: any, checked: boolean): void {
    if (!row?.id || this.isMaterialSelectDisabled(row)) return;
    if (checked) {
      this.selectedMaterialIds.add(row.id);
    } else {
      this.selectedMaterialIds.delete(row.id);
    }
  }

  getSelectableMaterials(): any[] {
    if (this.activeTab === 'completed') return [];
    return (this.materialItems || []).filter(item => !this.isMaterialSelectDisabled(item));
  }

  isAllMaterialsSelected(): boolean {
    const selectable = this.getSelectableMaterials();
    return selectable.length > 0 && selectable.every(item => this.selectedMaterialIds.has(item.id));
  }

  isHeaderCheckboxDisabled(): boolean {
    return this.getSelectableMaterials().length === 0;
  }

  onToggleAllMaterials(checked: boolean): void {
    const selectable = this.getSelectableMaterials();
    if (checked) {
      selectable.forEach(item => this.selectedMaterialIds.add(item.id));
    } else {
      this.selectedMaterialIds.clear();
    }
  }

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

  setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  buildPayload(extra: any = {}): any {
    const lastFilters = this.lastPayload.filters || {};
    const extraFilters = extra?.filters || {};
    let tabFilter: any = {};
    if (this.activeTab === 'issue') {
      tabFilter = {
        OR: [
          {
            status: {
              codeValue: {
                in: ['Approved', 'Partially Issued'],
                mode: 'insensitive'
              }
            }
          },
          {
            totalIssuedQty: {
              lt: 'totalApprovedQty'
            }
          }
          // {
          //   totalIssuedQty: {
          //     lt: 'totalApprovedQty'
          //   }
          // }
        ]
      };
    } else if (this.activeTab === 'consume-return') {
      tabFilter = {
        status: {
          codeValue: {
            in: ['Consumed', 'Partially Consumed', 'Issued', 'Partially Issued', 'Partially Returned'],
            mode: 'insensitive'
          }
        },
        requestType: {
          not: {
            equals: 'VEHICLE'
          }
        }
      };
    } else if (this.activeTab === 'completed') {
      tabFilter = {
        status: {
          codeValue: {
            in: ['Returned', 'Closed'],
            mode: 'insensitive'
          }
        },
        requestType: {
          not: {
            equals: 'VEHICLE'
          }
        }
      };
    }

    const { status: _lastStatus, OR: _lastOR, requestType: _lastRequestType, ...cleanLastFilters } = lastFilters;
    const { status: _extraStatus, OR: _extraOR, requestType: _extraRequestType, ...cleanExtraFilters } = extraFilters;

    const mergedFilters = {
      ...cleanLastFilters,
      ...cleanExtraFilters,
      ...tabFilter
    };

    const searchValue = extra?.search !== undefined ? extra.search : (this.lastPayload.search || '');

    return {
      page: extra?.page || this.lastPayload.page || 1,
      limit: extra?.limit || this.lastPayload.limit || 25,
      ...(searchValue ? { search: { mrNumber: searchValue } } : {}),
      sortBy: extra?.sortBy || this.lastPayload.sortBy || 'createdAt',
      sortOrder: extra?.sortOrder || this.lastPayload.sortOrder || 'desc',
      include: {
        department: {
          select: {
            nameCode: true,
            name: true
          }
        },
        store: {
          select: {
            storeName: true
          }
        },
        itemGroup: {
          select: {
            nameCode: true,
            itemGroupName: true
          }
        },
        status: {
          select: {
            codeValue: true
          }
        },
        company: {
          select: {
            nameCode: true,
            name: true
          }
        },
        vehicleType: {
          select: {
            nameCode: true,
            vehicleTypeName: true
          }
        },
        orm: {
          select: {
            ormNumber: true
          }
        },
        jobSheet: {
          select: {
            jobSheetNumber: true
          }
        },
        employee: {
          select: {
            nameCode: true
          }
        }
      },
      filters: mergedFilters,
      ...extra
    };
  }

  getData(payload?: any): void {
    if (payload) {
      this.lastPayload = { ...this.lastPayload, ...payload };
    }
    const finalPayload = this.buildPayload();
    this.materialAgainstJobsheetService.getMaterialAgainstJobsheetList(finalPayload).subscribe({
      next: (response) => {
        this.rowData = response?.data?.data || response?.data || [];
        this.totalItems = response?.data?.totalRecords ?? response?.data?.totalCount ?? response?.data?.total ?? 0;
        this.selectedRows = [];
      },
      error: (err: any) => {
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.failedToFetchData', 'Failed to fetch material request list.')
        );
      }
    });
  }

  onTablePayload(payload: any): void {
    this.getData(payload);
  }

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.materialAgainstJobsheetService.getMaterialAgainstJobsheetList(finalPayload);
  };

  onSelectionChange(event: any): void {
    if (Array.isArray(event)) {
      this.selectedRows = event;
    } else if (event) {
      this.selectedRows = [event];
    } else {
      this.selectedRows = [];
    }
  }

  onTabChange(tab: string | number): void {
    const tabStr = String(tab) as 'issue' | 'consume-return' | 'completed';
    if (this.activeTab === tabStr) return;
    this.activeTab = tabStr;
    this.selectedRows = [];
    this.selectedMaterialIds.clear();
    this.lastPayload = {
      ...this.lastPayload,
      page: 1,
      filters: {}
    };
    this.getData();
  }

  viewData(row: any): void {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (this.activeTab === 'issue') {
      this.onIssueMaterial(selected);
    } else if (this.activeTab === 'consume-return') {
      this.onConsumeReturnMaterial(selected);
    } else {
      if (selected?.id) {
        this.showMrDetailsModal = true;
        this.mrDetails = selected ? { ...selected } : null;
        this.materialItems = selected?.materialRequestDetails || [];
        this.fetchMrDetails(selected.id);
      }
    }
  }

  onToolbarAction(selectedRow?: any): void {
    if (this.activeTab === 'issue') {
      this.onIssueMaterial(selectedRow);
    } else if (this.activeTab === 'consume-return') {
      this.onConsumeReturnMaterial(selectedRow);
    }
  }

  onConsumeReturnMaterial(selectedRow?: any): void {
    let target = selectedRow;
    if (Array.isArray(target) && target.length > 0) {
      target = target[0];
    } else if (!target && this.selectedRows.length > 0) {
      target = this.selectedRows[0];
    }

    if (!target || !target.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecord', 'Please select a record.'));
      return;
    }

    this.showMrDetailsModal = true;
    this.mrDetails = target ? { ...target } : null;
    this.materialItems = target?.materialRequestDetails || [];
    this.fetchMrDetails(target.id);
  }

  onIssueMaterial(selectedRow?: any): void {
    let target = selectedRow;
    if (Array.isArray(target) && target.length > 0) {
      target = target[0];
    } else if (!target && this.selectedRows.length > 0) {
      target = this.selectedRows[0];
    }

    if (!target || !target.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecord', 'Please select a record.'));
      return;
    }

    this.showMrDetailsModal = true;
    this.mrDetails = target ? { ...target } : null;
    this.materialItems = target?.materialRequestDetails || [];
    this.fetchMrDetails(target.id);
  }

  fetchMrDetails(mrId: string): void {
    this.isLoadingDetails = true;
    const detailPayload = {
      include: {
        department: {
          select: {
            id: true,
            nameCode: true,
            name: true
          }
        },
        store: {
          select: {
            id: true,
            storeName: true
          }
        },
        vehicle: {
          select: {
            id: true,
            vehicleNumber: true
          }
        },
        status: {
          select: {
            codeValue: true
          }
        },
        orm: {
          select: {
            ormNumber: true
          }
        },
        jobSheet: {
          select: {
            jobSheetNumber: true
          }
        },
        employee: {
          select: {
            nameCode: true
          }
        },
        materialRequestDetails: {
          include: {
            itemGroup: {
              select: {
                id: true,
                nameCode: true,
                itemGroupName: true
              }
            },
            itemSubGroup: {
              select: {
                id: true,
                nameCode: true,
                itemSubGroupName: true
              }
            },
            item: {
              select: {
                id: true,
                nameCode: true,
                itemCode: true,
                uom: true,
                itemName: true,
                itemDescription: true,
                serialNumber: true
              }
            },
            stockStatus: {
              select: {
                id: true,
                nameCode: true
              }
            },
            inventoryStatus: {
              select: {
                id: true,
                nameCode: true
              }
            }
          }
        }
      }
    };

    this.materialAgainstJobsheetService.getMaterialRequestDetail(mrId, detailPayload).subscribe({
      next: (res) => {
        this.isLoadingDetails = false;
        const fresh = res?.data?.data || res?.data || {};
        this.mrDetails = { ...(this.mrDetails || {}), ...fresh };
        this.materialItems = this.mrDetails?.materialRequestDetails || [];
        this.fetchStockForMaterialItems();
      },
      error: (err: any) => {
        this.isLoadingDetails = false;
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.failedToFetchDetails', 'Failed to fetch material request details.')
        );
      }
    });
  }

  fetchStockForMaterialItems(): void {
    if (!this.materialItems || this.materialItems.length === 0) return;

    const storeId = this.mrDetails?.storeId || this.mrDetails?.store?.id || null;
    const locationId = this.mrDetails?.locationId || this.mrDetails?.location?.id || null;

    const itemsToQuery = this.materialItems
      .map((m: any) => ({
        itemId: m.itemId || m.item?.id,
        stockStatusId: m.stockStatusId || m.stockStatus?.id || null,
        inventoryStatusId: m.inventoryStatusId || m.inventoryStatus?.id || null
      }))
      .filter((i: any) => Boolean(i.itemId));

    if (itemsToQuery.length === 0) return;

    this.materialAgainstJobsheetService.getCombinedOnHandQty({
      storeId,
      locationId,
      items: itemsToQuery
    }).subscribe({
      next: (res: any) => {
        const dataArray = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];

        this.materialItems = this.materialItems.map((m: any) => {
          const targetItemId = m.itemId || m.item?.id;
          const targetStockStatusId = m.stockStatusId || m.stockStatus?.id;
          const targetInvStatusId = m.inventoryStatusId || m.inventoryStatus?.id;

          const matchedRecords = dataArray.filter((rec: any) => {
            const recItemId = rec.itemId || rec.item?.id;
            const matchesItem = recItemId === targetItemId;
            const matchesStockStatus = !targetStockStatusId || !rec.stockStatusId || rec.stockStatusId === targetStockStatusId;
            const matchesInvStatus = !targetInvStatusId || !rec.inventoryStatusId || rec.inventoryStatusId === targetInvStatusId;
            return matchesItem && matchesStockStatus && matchesInvStatus;
          });

          let stockQty = 0;
          if (matchedRecords.length > 0) {
            stockQty = matchedRecords.reduce((acc: number, item: any) => {
              const q = item?.stockQty ?? item?.availableQty ?? item?.stockQuantity ?? 0;
              return acc + (Number(q) || 0);
            }, 0);
          } else if (m.stockQty !== undefined && m.stockQty !== null) {
            stockQty = Number(m.stockQty) || 0;
          }

          return {
            ...m,
            stockQty
          };
        });
      },
      error: (err: any) => {
        console.warn('Failed to fetch on-hand stock for material items:', err);
      }
    });
  }

  fetchOnHandStockForItem(item: any): void {
    const itemId = item.itemId || item.item?.id;
    if (!itemId) return;

    this.isLoadingOnHandStock = true;
    const storeId = this.mrDetails?.storeId || this.mrDetails?.store?.id || item.storeId || null;
    const locationId = this.mrDetails?.locationId || this.mrDetails?.location?.id || item.locationId || null;
    const stockStatusId = item.stockStatusId || item.stockStatus?.id || null;
    const inventoryStatusId = item.inventoryStatusId || item.inventoryStatus?.id || null;

    this.materialAgainstJobsheetService.getOnHandQty({
      itemId,
      storeId,
      locationId,
      stockStatusId,
      inventoryStatusId
    }).subscribe({
      next: (res: any) => {
        this.isLoadingOnHandStock = false;
        const dataArray = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];

        if (dataArray.length > 0) {
          this.onHandStockQty = dataArray.reduce((acc: number, r: any) => {
            const q = r?.stockQty ?? r?.availableQty ?? r?.stockQuantity ?? 0;
            return acc + (Number(q) || 0);
          }, 0);
        } else {
          this.onHandStockQty = 0;
        }

        if (this.selectedMaterialItem) {
          this.selectedMaterialItem.stockQty = this.onHandStockQty;
        }
        this.materialItems = this.materialItems.map((m: any) =>
          m.id === item.id ? { ...m, stockQty: this.onHandStockQty } : m
        );
      },
      error: (err: any) => {
        this.isLoadingOnHandStock = false;
        console.warn('Failed to fetch on-hand stock for single item:', err);
      }
    });
  }

  getStockStatusDisplay(item: any): string {
    if (!item) return '—';
    const s = item.stockStatus;
    if (typeof s === 'string') return s;
    return s?.nameCode || s?.name || item.stockStatusOption?.nameCode || item.stockStatusName || '—';
  }

  getInventoryStatusDisplay(item: any): string {
    if (!item) return '—';
    const inv = item.inventoryStatus;
    if (typeof inv === 'string') return inv;
    return inv?.nameCode || inv?.name || item.inventoryStatusOption?.nameCode || item.inventoryStatusName || '—';
  }

  requiresSerialNumber(materialItem: any): boolean {
    if (!materialItem) return false;
    return !!(materialItem.item?.serialNumber === true || materialItem.serialNumber === true);
  }

  onIssueSingleMaterial(item: any): void {
    if (!item) return;
    this.selectedMaterialItem = item;
    const pending = Math.max(0, (item.approvedQty ?? 0) - (item.issuedQty ?? 0));
    this.issueQty = pending > 0 ? pending : null;
    this.issueRemarks = '';
    this.issueSerialNos = [];
    this.onHandStockQty = item.stockQty !== undefined && item.stockQty !== null ? item.stockQty : null;
    this.showIssueItemModal = true;
    this.fetchOnHandStockForItem(item);
  }

  onCloseIssueModal(): void {
    this.showIssueItemModal = false;
    this.selectedMaterialItem = null;
    this.issueQty = null;
    this.issueRemarks = '';
    this.issueSerialNos = [];
    this.onHandStockQty = null;
    this.isLoadingOnHandStock = false;
  }

  getIssueQtyError(): string {
    if (!this.selectedMaterialItem) return '';
    if (this.issueQty === null || this.issueQty === undefined || this.issueQty <= 0) {
      return this.t('errorMessages.enterValidIssueQty', 'Please enter a valid issue quantity.');
    }
    const pending = Math.max(0, (this.selectedMaterialItem.approvedQty ?? 0) - (this.selectedMaterialItem.issuedQty ?? 0));
    if (this.issueQty > pending) {
      return this.t('errorMessages.issueQtyExceedsPending', 'Issue quantity cannot exceed pending quantity.');
    }
    return '';
  }

  getAvailableToConsumeOrReturn(item: any): number {
    if (!item) return 0;
    const issued = Number(item.issuedQty ?? 0);
    const consumed = Number(item.consumedQty ?? 0);
    const returned = Number(item.returnedQty ?? 0);
    return Math.max(0, issued - (consumed + returned));
  }

  openSerialDialog(): void {
    if (!this.issueQty || this.issueQty <= 0) {
      this.utilityService.showWarn(this.t('errorMessages.enterValidIssueQty', 'Please enter a valid issue quantity.'));
      return;
    }
    this.currentSerialTarget = 'issue';
    this.serialQty = Math.floor(this.issueQty);
    this.serialDialogVisible = true;
  }

  getCurrentConsumeReturnQty(item: any): number {
    if (!item) return 0;
    return this.consumeReturnAction === 'consume'
      ? Number(item.consumedQty ?? 0)
      : Number(item.returnedQty ?? 0);
  }

  getMaxConsumeReturnQty(item: any): number {
    if (!item) return 0;
    const available = this.getAvailableToConsumeOrReturn(item);
    const current = this.getCurrentConsumeReturnQty(item);
    return current + available;
  }

  getIncrementalConsumeReturnQty(): number {
    if (!this.selectedConsumeReturnItem || this.consumeReturnQty === null || this.consumeReturnQty === undefined) {
      return 0;
    }
    const current = this.getCurrentConsumeReturnQty(this.selectedConsumeReturnItem);
    return Math.max(0, Number(this.consumeReturnQty) - current);
  }

  getIncrementalReturnQty(): number {
    if (!this.selectedConsumeReturnItem || this.consumeReturnQty === null || this.consumeReturnQty === undefined) {
      return 0;
    }
    const currentReturned = Number(this.selectedConsumeReturnItem.returnedQty ?? 0);
    return Math.max(0, Math.floor(Number(this.consumeReturnQty) - currentReturned));
  }

  getConsumeReturnPlaceholder(): string {
    if (!this.selectedConsumeReturnItem) return '0';
    const current = this.getCurrentConsumeReturnQty(this.selectedConsumeReturnItem);
    return current > 0 ? `e.g. ${current + 1}` : 'e.g. 1';
  }

  openConsumeReturnSerialDialog(): void {
    const requiredQty = this.getIncrementalReturnQty();
    if (requiredQty <= 0) {
      const msg = this.consumeReturnAction === 'consume'
        ? this.t('errorMessages.enterValidConsumeQty', 'Please enter a valid consume quantity.')
        : this.t('errorMessages.enterValidReturnQty', 'Please enter a valid return quantity.');
      this.utilityService.showWarn(msg);
      return;
    }
    this.currentSerialTarget = 'consume-return';
    this.serialQty = requiredQty;
    this.serialDialogVisible = true;
  }

  get activeInitialSerials(): string[] {
    if (this.currentSerialTarget === 'issue') return this.issueSerialNos;
    if (this.currentSerialTarget === 'consume-return') return this.consumeReturnSerialNos;
    if (this.activeBatchSerialItem) return this.activeBatchSerialItem.serialNos || [];
    return [];
  }

  closeSerialDialog(): void {
    this.serialDialogVisible = false;
    this.activeBatchSerialItem = null;
  }

  saveSerials(serials: string[]): void {
    if (this.currentSerialTarget === 'issue') {
      this.issueSerialNos = serials;
    } else if (this.currentSerialTarget === 'consume-return') {
      this.consumeReturnSerialNos = serials;
    } else if (this.currentSerialTarget === 'batch-issue' && this.activeBatchSerialItem) {
      (this.activeBatchSerialItem as BatchIssueItem).serialNos = serials;
      this.activeBatchSerialItem = null;
    } else if (this.currentSerialTarget === 'batch-consume-return' && this.activeBatchSerialItem) {
      (this.activeBatchSerialItem as BatchConsumeReturnItem).serialNos = serials;
      this.activeBatchSerialItem = null;
    }
    this.serialDialogVisible = false;
  }

  onOpenConsumeItemModal(item: any): void {
    if (!item) return;
    this.selectedConsumeReturnItem = item;
    this.consumeReturnAction = 'consume';
    const currentConsumed = Number(item.consumedQty ?? 0);
    this.consumeReturnQty = currentConsumed > 0 ? currentConsumed : null;
    this.consumeReturnRemarks = '';
    this.consumeReturnSerialNos = [];
    this.consumeReturnTouched = false;
    this.showConsumeReturnModal = true;
  }

  onOpenReturnItemModal(item: any): void {
    if (!item) return;
    this.selectedConsumeReturnItem = item;
    this.consumeReturnAction = 'return';
    const currentReturned = Number(item.returnedQty ?? 0);
    this.consumeReturnQty = currentReturned > 0 ? currentReturned : null;
    this.consumeReturnRemarks = '';
    this.consumeReturnSerialNos = [];
    this.consumeReturnTouched = false;
    this.showConsumeReturnModal = true;
  }

  onCloseConsumeReturnModal(): void {
    this.showConsumeReturnModal = false;
    this.selectedConsumeReturnItem = null;
    this.consumeReturnQty = null;
    this.consumeReturnRemarks = '';
    this.consumeReturnSerialNos = [];
    this.consumeReturnTouched = false;
  }

  getConsumeReturnQtyError(): string {
    if (!this.selectedConsumeReturnItem) return '';
    const currentQty = this.getCurrentConsumeReturnQty(this.selectedConsumeReturnItem);
    const maxQty = this.getMaxConsumeReturnQty(this.selectedConsumeReturnItem);

    if (this.consumeReturnQty === null || this.consumeReturnQty === undefined || (this.consumeReturnQty as any) === '') {
      return this.consumeReturnAction === 'consume'
        ? this.t('errorMessages.enterValidConsumeQty', 'Please enter a valid consume quantity.')
        : this.t('errorMessages.enterValidReturnQty', 'Please enter a valid return quantity.');
    }

    const enteredQty = Number(this.consumeReturnQty);
    if (isNaN(enteredQty) || enteredQty < 0) {
      return this.consumeReturnAction === 'consume'
        ? this.t('errorMessages.enterValidConsumeQty', 'Please enter a valid consume quantity.')
        : this.t('errorMessages.enterValidReturnQty', 'Please enter a valid return quantity.');
    }

    if (enteredQty < currentQty) {
      return this.consumeReturnAction === 'consume'
        ? this.t('errorMessages.consumeQtyLessThanCurrent', 'Consume quantity cannot be less than current consumed quantity ({qty}).', { qty: currentQty })
        : this.t('errorMessages.returnQtyLessThanCurrent', 'Return quantity cannot be less than current returned quantity ({qty}).', { qty: currentQty });
    }

    if (enteredQty === currentQty) {
      if (currentQty === 0) {
        return this.consumeReturnAction === 'consume'
          ? this.t('errorMessages.consumeQtyMustBeGreaterThanZero', 'Consume quantity must be greater than 0.')
          : this.t('errorMessages.returnQtyMustBeGreaterThanZero', 'Return quantity must be greater than 0.');
      }
      return this.consumeReturnAction === 'consume'
        ? this.t('errorMessages.consumeQtyMustBeGreaterThanCurrent', 'Consume quantity must be greater than current consumed quantity ({qty}).', { qty: currentQty })
        : this.t('errorMessages.returnQtyMustBeGreaterThanCurrent', 'Return quantity must be greater than current returned quantity ({qty}).', { qty: currentQty });
    }

    if (enteredQty > maxQty) {
      return this.consumeReturnAction === 'consume'
        ? this.t('errorMessages.consumeQtyExceedsMax', 'Consume quantity cannot exceed maximum allowed quantity ({max}).', { max: maxQty })
        : this.t('errorMessages.returnQtyExceedsMax', 'Return quantity cannot exceed maximum allowed quantity ({max}).', { max: maxQty });
    }

    return '';
  }

  confirmConsumeOrReturnItem(): void {
    this.consumeReturnTouched = true;
    const validationError = this.getConsumeReturnQtyError();
    if (validationError) {
      this.utilityService.showWarn(validationError);
      return;
    }

    if (this.consumeReturnAction === 'return' && this.requiresSerialNumber(this.selectedConsumeReturnItem)) {
      const requiredQty = this.getIncrementalReturnQty();
      if (requiredQty > 0 && this.consumeReturnSerialNos.length !== requiredQty) {
        this.openConsumeReturnSerialDialog();
        return;
      }
    }

    this.isSubmittingConsumeReturn = true;

    if (this.consumeReturnAction === 'consume') {
      const payload: {
        materials: MaterialConsumeItemPayload[];
      } = {
        materials: [
          {
            mrDetailId: this.selectedConsumeReturnItem.id,
            consumeQty: Number(this.consumeReturnQty),
            remarks: this.consumeReturnRemarks || ''
          }
        ]
      };

      this.materialAgainstJobsheetService.consumeMaterial(payload).subscribe({
        next: () => {
          this.isSubmittingConsumeReturn = false;
          this.showConsumeReturnModal = false;
          this.selectedMaterialIds.delete(this.selectedConsumeReturnItem?.id);
          this.utilityService.showSuccess(this.t('common.materialConsumed', 'Material consumed successfully.'));
          if (this.mrDetails?.id) {
            this.fetchMrDetails(this.mrDetails.id);
          }
          this.getData();
        },
        error: (err: any) => {
          this.isSubmittingConsumeReturn = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.failedToConsumeMaterial', 'Failed to consume material.')
          );
        }
      });
    } else {
      const itemPayload: MaterialReturnItemPayload = {
        mrDetailId: this.selectedConsumeReturnItem.id,
        returnQty: Number(this.consumeReturnQty),
        remarks: this.consumeReturnRemarks || ''
      };
      if (this.requiresSerialNumber(this.selectedConsumeReturnItem)) {
        itemPayload.serialNos = this.consumeReturnSerialNos;
      }

      const payload: {
        materials: MaterialReturnItemPayload[];
      } = {
        materials: [itemPayload]
      };

      this.materialAgainstJobsheetService.returnMaterial(payload).subscribe({
        next: () => {
          this.isSubmittingConsumeReturn = false;
          this.showConsumeReturnModal = false;
          this.selectedMaterialIds.delete(this.selectedConsumeReturnItem?.id);
          this.utilityService.showSuccess(this.t('common.materialReturned', 'Material returned successfully.'));
          if (this.mrDetails?.id) {
            this.fetchMrDetails(this.mrDetails.id);
          }
          this.getData();
        },
        error: (err: any) => {
          this.isSubmittingConsumeReturn = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.failedToReturnMaterial', 'Failed to return material.')
          );
        }
      });
    }
  }

  confirmIssueItem(): void {
    const validationError = this.getIssueQtyError();
    if (validationError) {
      this.utilityService.showWarn(validationError);
      return;
    }

    if (this.requiresSerialNumber(this.selectedMaterialItem)) {
      const requiredQty = Math.floor(this.issueQty!);
      if (this.issueSerialNos.length !== requiredQty) {
        this.openSerialDialog();
        return;
      }
    }

    this.isSubmittingIssue = true;
    const itemPayload: MaterialIssueItemPayload = {
      mrDetailId: this.selectedMaterialItem.id,
      mrIssueId: this.selectedMaterialItem.id,
      issueQty: Number(this.issueQty),
      remarks: this.issueRemarks || '',
      stockStatusId: this.selectedMaterialItem.stockStatusId || this.selectedMaterialItem.stockStatus?.id || null,
      inventoryStatusId: this.selectedMaterialItem.inventoryStatusId || this.selectedMaterialItem.inventoryStatus?.id || null
    };

    if (this.requiresSerialNumber(this.selectedMaterialItem)) {
      itemPayload.serialNos = this.issueSerialNos;
    }

    const payload: {
      materials: MaterialIssueItemPayload[];
    } = {
      materials: [itemPayload]
    };

    this.materialAgainstJobsheetService.issueMaterial(payload).subscribe({
      next: () => {
        this.isSubmittingIssue = false;
        this.showIssueItemModal = false;
        this.selectedMaterialIds.delete(this.selectedMaterialItem?.id);
        this.utilityService.showSuccess(this.t('common.materialIssued', 'Material issued successfully.'));

        if (this.mrDetails?.id) {
          this.fetchMrDetails(this.mrDetails.id);
        }
        this.getData();
      },
      error: (err: any) => {
        this.isSubmittingIssue = false;
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.failedToIssueMaterial', 'Failed to issue material.')
        );
      }
    });
  }

  // ── Batch Issue Methods ──────────────────────────────────────────
  onOpenBatchIssueModal(): void {
    const selected = this.materialItems.filter(item => this.selectedMaterialIds.has(item.id));
    if (selected.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecord', 'Please select at least one material.'));
      return;
    }

    this.batchIssueItems = selected.map(item => {
      const pending = Math.max(0, (item.approvedQty ?? 0) - (item.issuedQty ?? 0));
      return {
        id: item.id,
        rawItem: item,
        itemCode: item.item?.itemCode || item.itemCode || '—',
        itemName: item.item?.itemName || item.itemName || '—',
        uom: item.uom || item.item?.uom || '—',
        stockQty: Number(item.stockQty ?? 0),
        approvedQty: Number(item.approvedQty ?? 0),
        issuedQty: Number(item.issuedQty ?? 0),
        pendingQty: pending,
        issueQty: pending > 0 ? pending : null,
        remarks: '',
        serialNos: [],
        requiresSerial: this.requiresSerialNumber(item),
        stockStatusId: item.stockStatusId || item.stockStatus?.id || null,
        inventoryStatusId: item.inventoryStatusId || item.inventoryStatus?.id || null
      };
    });

    this.showBatchIssueModal = true;
  }

  onCloseBatchIssueModal(): void {
    this.showBatchIssueModal = false;
    this.batchIssueItems = [];
  }

  getBatchIssueItemError(item: BatchIssueItem): string {
    if (item.issueQty === null || item.issueQty === undefined || item.issueQty <= 0) {
      return this.t('errorMessages.enterValidIssueQty', 'Please enter a valid issue quantity.');
    }
    if (item.issueQty > item.pendingQty) {
      return this.t('errorMessages.issueQtyExceedsPending', 'Issue quantity cannot exceed pending quantity.');
    }
    return '';
  }

  openBatchIssueSerialDialog(item: BatchIssueItem): void {
    const qty = Math.floor(Number(item.issueQty || 0));
    if (qty <= 0) {
      this.utilityService.showWarn(this.t('errorMessages.enterValidIssueQty', 'Please enter a valid issue quantity.'));
      return;
    }
    this.activeBatchSerialItem = item;
    this.currentSerialTarget = 'batch-issue';
    this.serialQty = qty;
    this.serialDialogVisible = true;
  }

  hasBatchIssueErrors(): boolean {
    return this.batchIssueItems.some(item => {
      if (this.getBatchIssueItemError(item)) return true;
      if (item.requiresSerial) {
        const requiredQty = Math.floor(Number(item.issueQty || 0));
        if (item.serialNos.length !== requiredQty) return true;
      }
      return false;
    });
  }

  confirmBatchIssue(): void {
    for (const item of this.batchIssueItems) {
      const err = this.getBatchIssueItemError(item);
      if (err) {
        this.utilityService.showWarn(`${item.itemCode}: ${err}`);
        return;
      }
      if (item.requiresSerial) {
        const requiredQty = Math.floor(Number(item.issueQty || 0));
        if (item.serialNos.length !== requiredQty) {
          this.utilityService.showWarn(
            this.t('errorMessages.enterAllSerialNumbers', 'Please enter serial number(s) for all issued items.') + ` (${item.itemCode})`
          );
          return;
        }
      }
    }

    this.isSubmittingBatchIssue = true;
    const payload: { materials: MaterialIssueItemPayload[] } = {
      materials: this.batchIssueItems.map(item => {
        const p: MaterialIssueItemPayload = {
          mrDetailId: item.id,
          mrIssueId: item.id,
          issueQty: Number(item.issueQty),
          remarks: item.remarks || '',
          stockStatusId: item.stockStatusId,
          inventoryStatusId: item.inventoryStatusId
        };
        if (item.requiresSerial) {
          p.serialNos = item.serialNos;
        }
        return p;
      })
    };

    this.materialAgainstJobsheetService.issueMaterial(payload).subscribe({
      next: () => {
        this.isSubmittingBatchIssue = false;
        this.showBatchIssueModal = false;
        this.selectedMaterialIds.clear();
        this.utilityService.showSuccess(this.t('common.materialsIssued', 'Materials issued successfully.'));
        if (this.mrDetails?.id) {
          this.fetchMrDetails(this.mrDetails.id);
        }
        this.getData();
      },
      error: (err: any) => {
        this.isSubmittingBatchIssue = false;
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.failedToIssueMaterial', 'Failed to issue material.')
        );
      }
    });
  }

  // ── Batch Consume / Return Methods ───────────────────────────────
  onOpenBatchConsumeReturnModal(action: 'consume' | 'return'): void {
    const selected = this.materialItems.filter(item => this.selectedMaterialIds.has(item.id));
    if (selected.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecord', 'Please select at least one material.'));
      return;
    }

    this.batchConsumeReturnAction = action;
    this.batchConsumeReturnItems = selected.map(item => {
      const issued = Number(item.issuedQty ?? 0);
      const currentConsumed = Number(item.consumedQty ?? 0);
      const currentReturned = Number(item.returnedQty ?? 0);
      const available = this.getAvailableToConsumeOrReturn(item);
      const currentQty = action === 'consume' ? currentConsumed : currentReturned;
      const maxAllowed = currentQty + available;
      const targetQty = available > 0 ? currentQty + available : currentQty;

      return {
        id: item.id,
        rawItem: item,
        itemCode: item.item?.itemCode || item.itemCode || '—',
        itemName: item.item?.itemName || item.itemName || '—',
        uom: item.uom || item.item?.uom || '—',
        issuedQty: issued,
        currentConsumedQty: currentConsumed,
        currentReturnedQty: currentReturned,
        availableQty: available,
        currentQty,
        maxAllowedQty: maxAllowed,
        targetQty,
        remarks: '',
        serialNos: [],
        requiresSerial: this.requiresSerialNumber(item)
      };
    });

    this.showBatchConsumeReturnModal = true;
  }

  onCloseBatchConsumeReturnModal(): void {
    this.showBatchConsumeReturnModal = false;
    this.batchConsumeReturnItems = [];
  }

  getBatchIncrementalQty(item: BatchConsumeReturnItem): number {
    if (item.targetQty === null || item.targetQty === undefined) return 0;
    return Math.max(0, Math.floor(Number(item.targetQty) - item.currentQty));
  }

  getBatchConsumeReturnItemError(item: BatchConsumeReturnItem): string {
    if (item.targetQty === null || item.targetQty === undefined || (item.targetQty as any) === '') {
      return this.batchConsumeReturnAction === 'consume'
        ? this.t('errorMessages.enterValidConsumeQty', 'Please enter a valid consume quantity.')
        : this.t('errorMessages.enterValidReturnQty', 'Please enter a valid return quantity.');
    }
    const entered = Number(item.targetQty);
    if (isNaN(entered) || entered < 0) {
      return this.batchConsumeReturnAction === 'consume'
        ? this.t('errorMessages.enterValidConsumeQty', 'Please enter a valid consume quantity.')
        : this.t('errorMessages.enterValidReturnQty', 'Please enter a valid return quantity.');
    }
    if (entered < item.currentQty) {
      return this.batchConsumeReturnAction === 'consume'
        ? this.t('errorMessages.consumeQtyLessThanCurrent', 'Consume quantity cannot be less than current consumed quantity ({qty}).', { qty: item.currentQty })
        : this.t('errorMessages.returnQtyLessThanCurrent', 'Return quantity cannot be less than current returned quantity ({qty}).', { qty: item.currentQty });
    }
    if (entered === item.currentQty) {
      return this.batchConsumeReturnAction === 'consume'
        ? this.t('errorMessages.consumeQtyMustBeGreaterThanCurrent', 'Consume quantity must be greater than current consumed quantity ({qty}).', { qty: item.currentQty })
        : this.t('errorMessages.returnQtyMustBeGreaterThanCurrent', 'Return quantity must be greater than current returned quantity ({qty}).', { qty: item.currentQty });
    }
    if (entered > item.maxAllowedQty) {
      return this.batchConsumeReturnAction === 'consume'
        ? this.t('errorMessages.consumeQtyExceedsMax', 'Consume quantity cannot exceed maximum allowed quantity ({max}).', { max: item.maxAllowedQty })
        : this.t('errorMessages.returnQtyExceedsMax', 'Return quantity cannot exceed maximum allowed quantity ({max}).', { max: item.maxAllowedQty });
    }
    return '';
  }

  openBatchConsumeReturnSerialDialog(item: BatchConsumeReturnItem): void {
    const qty = this.getBatchIncrementalQty(item);
    if (qty <= 0) {
      this.utilityService.showWarn(this.t('errorMessages.enterValidReturnQty', 'Please enter a valid return quantity.'));
      return;
    }
    this.activeBatchSerialItem = item;
    this.currentSerialTarget = 'batch-consume-return';
    this.serialQty = qty;
    this.serialDialogVisible = true;
  }

  hasBatchConsumeReturnErrors(): boolean {
    return this.batchConsumeReturnItems.some(item => {
      if (this.getBatchConsumeReturnItemError(item)) return true;
      if (this.batchConsumeReturnAction === 'return' && item.requiresSerial) {
        const requiredQty = this.getBatchIncrementalQty(item);
        if (item.serialNos.length !== requiredQty) return true;
      }
      return false;
    });
  }

  confirmBatchConsumeReturn(): void {
    for (const item of this.batchConsumeReturnItems) {
      const err = this.getBatchConsumeReturnItemError(item);
      if (err) {
        this.utilityService.showWarn(`${item.itemCode}: ${err}`);
        return;
      }
      if (this.batchConsumeReturnAction === 'return' && item.requiresSerial) {
        const requiredQty = this.getBatchIncrementalQty(item);
        if (requiredQty > 0 && item.serialNos.length !== requiredQty) {
          this.utilityService.showWarn(
            this.t('errorMessages.enterAllSerialNumbers', 'Please enter serial number(s) for all items.') + ` (${item.itemCode})`
          );
          return;
        }
      }
    }

    this.isSubmittingBatchConsumeReturn = true;

    if (this.batchConsumeReturnAction === 'consume') {
      const payload: { materials: MaterialConsumeItemPayload[] } = {
        materials: this.batchConsumeReturnItems.map(item => ({
          mrDetailId: item.id,
          consumeQty: Number(item.targetQty),
          remarks: item.remarks || ''
        }))
      };

      this.materialAgainstJobsheetService.consumeMaterial(payload).subscribe({
        next: () => {
          this.isSubmittingBatchConsumeReturn = false;
          this.showBatchConsumeReturnModal = false;
          this.selectedMaterialIds.clear();
          this.utilityService.showSuccess(this.t('common.materialsConsumed', 'Materials consumed successfully.'));
          if (this.mrDetails?.id) {
            this.fetchMrDetails(this.mrDetails.id);
          }
          this.getData();
        },
        error: (err: any) => {
          this.isSubmittingBatchConsumeReturn = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.failedToConsumeMaterial', 'Failed to consume material.')
          );
        }
      });
    } else {
      const payload: { materials: MaterialReturnItemPayload[] } = {
        materials: this.batchConsumeReturnItems.map(item => {
          const p: MaterialReturnItemPayload = {
            mrDetailId: item.id,
            returnQty: Number(item.targetQty),
            remarks: item.remarks || ''
          };
          if (item.requiresSerial) {
            p.serialNos = item.serialNos;
          }
          return p;
        })
      };

      this.materialAgainstJobsheetService.returnMaterial(payload).subscribe({
        next: () => {
          this.isSubmittingBatchConsumeReturn = false;
          this.showBatchConsumeReturnModal = false;
          this.selectedMaterialIds.clear();
          this.utilityService.showSuccess(this.t('common.materialsReturned', 'Materials returned successfully.'));
          if (this.mrDetails?.id) {
            this.fetchMrDetails(this.mrDetails.id);
          }
          this.getData();
        },
        error: (err: any) => {
          this.isSubmittingBatchConsumeReturn = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.failedToReturnMaterial', 'Failed to return material.')
          );
        }
      });
    }
  }

  onCloseDetailsModal(): void {
    this.showMrDetailsModal = false;
    this.mrDetails = null;
    this.materialItems = [];
    this.selectedMaterialIds.clear();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
