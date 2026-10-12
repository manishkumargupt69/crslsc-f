import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ProcurementService } from '../procurement.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { primeNgModules } from "@/importPrimeNg";
import { RFQ_ENDPOINTS } from '@/apiEndPoint';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-rfq',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule, RadioButtonModule, TableModule, FormsModule, DialogModule, CommonModule, primeNgModules],
  templateUrl: './rfq.component.html',
  styleUrl: './rfq.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class RfqComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private process_Service = inject(ProcurementService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonFunctionService = inject(CommonFunctionService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  printConfig = {
    endPoint: RFQ_ENDPOINTS.GET_DETAIL,
    print: true
  }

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
  selectedRows: any[] = [];
  enableAddPo = false;
  showAddPo = true;
  defaultColDef = { resizable: true, editable: true, sortable: true, filter: true, flex: 1, minWidth: 150 };

  selectedRfq: any = null;
  showPoDialog = false;
  selectedVendors: { [itemId: string]: any } = {};

  /** Tracks item IDs that were prefilled from rfqItem.vendorId — those rows are readonly */
  prefillItemIds: Set<string> = new Set();

  gridOptions = { rowSelection: { mode: 'multiRow', checkboxes: true, headerCheckbox: true } };
  exportFn = (payload: any) => this.process_Service.getRfq(this.buildPayload(payload));

  constructor(private route: ActivatedRoute) { }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      this.moduleName = params['moduleName'] || sessionStorage.getItem('currentModule') || '';
      this.componentName = params['componentName'] || sessionStorage.getItem('currentComponent') || '';
    });
    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  getData(payload: any) {
    this.process_Service.getRfq(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  buildPayload(extra: any = {}) {
    return {
      page: this.lastPayload.page, limit: this.lastPayload.limit,
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        status: { select: { codeValue: true } },
        department: { select: { nameCode: true } },
        itemGroup: { select: { nameCode: true } },
        deliveryLocation: { select: { nameCode: true } },
        bid: { "include": { "bidSuppliers": { "include": { "bidSupplierResponses": true, "vendor": { include: { vendorRating: true } } } } } },
        rfqItem: {
          include: {
            itemSubGroup: { select: { nameCode: true } },
            item: { select: { hsnSacCode: { select: { hsnSacCode: true, gstRate: true } }, goodsService: { select: { codeValue: true } }, itemCode: true, nameCode: true } }
          }
        }
      },
      ...extra
    };
  }

  onAddPo() {
    if (!this.selectedRows?.length) {
      this.utilityService.showWarn(this.t('errorMessages.selectOneRow', 'Please select one row.'));
      return;
    }
    const rfq = this.rowData.find(r => r.id === this.selectedRows[0]?.id) || null;
    if (rfq) {
      this.selectedVendors = {};
      this.prefillItemIds = new Set();

      // Prefill vendor selection from rfqItem.vendorId
      const suppliers: any[] = rfq.bid?.bidSuppliers || [];
      rfq.rfqItem?.forEach((item: any) => {
        if (item.vendorId) {
          const matched = suppliers.find((s: any) => s.vendorId === item.vendorId);
          if (matched) {
            this.selectedVendors[item.itemId] = matched;
            this.prefillItemIds.add(item.itemId);  // mark as readonly
          }
        }
      });

      this.selectedRfq = rfq;
      this.showPoDialog = true;
    }
  }

  /** Returns true if the item row was prefilled and should be readonly */
  isPrefillItem(itemId: string): boolean {
    return this.prefillItemIds.has(itemId);
  }

  /** All items must have a vendor selected to enable Save */
  isSelectionValid(): boolean {
    const items = this.selectedRfq?.rfqItem;
    if (!items || items.length === 0) return false;
    return items.every((item: any) => !!this.selectedVendors[item.itemId]);
  }

  savePoSelection() {
    const allItems: any[] = this.selectedRfq.rfqItem;
    const selectBranchId = localStorage.getItem('selectBranchId');
    const deliveryLocationId = this.selectedRfq?.deliveryLocationId || '';

    let poAmount = 0;
    const PODetails = allItems.map((item: any, idx: number) => {
      const supplier = this.selectedVendors[item.itemId];
      const resp = supplier.bidSupplierResponses?.find((r: any) => r.itemId === item.itemId);

      let amt = resp?.price || 0;
      let tax = item?.item?.hsnSacCode?.gstRate || 0;
      let igst = 0, cgst = 0, sgst = 0;

      if (selectBranchId === deliveryLocationId) {
        cgst = (amt * tax) / 200; sgst = (amt * tax) / 200;
      } else {
        igst = (amt * tax) / 100;
      }

      poAmount += (amt + igst + cgst + sgst);
      return {
        srNumber: idx + 1,
        vendorId: supplier.vendorId,
        vendorCode: supplier.vendor?.code,
        vendoraddress: supplier.vendor?.address1,
        itemId: item.itemId,
        itemCode: item.itemCode,
        itemName: item?.item?.nameCode || '',
        orderedQuantity: item.quantity,
        Uom: item.uom,
        unitRate: item.quantity ? Number((amt / item.quantity).toFixed(2)) : 0,
        amountWithoutTax: amt, taxRate: tax, igst, cgst, sgst,
        totalAmount: (amt + igst + cgst + sgst),
        hsnCode: item?.item?.hsnSacCode?.hsnSacCode || '',
        itemSubGroupId: item?.itemSubGroupId || ''
      };
    });

    const payload = {
      poDate: new Date().toISOString(),
      branchId: deliveryLocationId,
      rfqId: this.selectedRfq.id,
      itemGroupId: this.selectedRfq.itemGroupId,
      poAmount,
      // itemNatureId: allItems[0]?.item?.goodsServiceId || '',
      PODetails
    };

    this.process_Service.saveVendorResponse(payload).subscribe(() => {
      this.showPoDialog = false;
      this.getData(this.lastPayload);
    });
  }

  getSupplierResponseForItem(supplier: any, item: any) {
    return supplier?.bidSupplierResponses?.find((r: any) => r.itemId === item.itemId) || null;
  }

  getSupplierScoreRanking(supplier: any, item: any) {
    const resp = this.getSupplierResponseForItem(supplier, item);
    return resp ? (resp.ranking || resp.scoreRanking || '-') : '-';
  }

  getSupplierRating(supplier: any) {
    return supplier?.vendor?.vendorRating?.codeValue || '-';
  }

  getSupplierPrice(supplier: any, item: any) {
    return this.getSupplierResponseForItem(supplier, item)?.price || '-';
  }

  onTablePayload(payload: any) { this.lastPayload = { ...this.lastPayload, ...payload }; this.getData(this.lastPayload); }

  setToolbarPermissions() {
    const p = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = p.includes('read'); this.showAdd = p.includes('write'); this.showEdit = p.includes('write'); this.showDelete = p.includes('delete');
  }

  onSelectionChange(s: any) { this.selectedRows = s ? [s] : []; this.enableAddPo = this.selectedRows.length === 1; }

  viewData(r: any) {
    this.router.navigate(['/procurement/rfq/rfq-form'],
      {
        state: {
          initialValue: r,
          returnUrl: this.router.url,
          viewOnly: true
        }
      });
  }
  addData() {
    this.router.navigate(['/procurement/rfq/rfq-form'],
      {
        state: {
          initialValue: {},
          returnUrl: this.router.url,
          viewOnly: false
        }
      }
    );
  }
  editData(r: any) {
    this.router.navigate(['/procurement/rfq/rfq-form'], {
      state: {
        initialValue: r,
        returnUrl: this.router.url,
        viewOnly: false
      }
    });
  }
  confirmDelete(ids: any) { /* ... delete logic ... */ }

  ngOnDestroy() { this.destroy$.next(); this.destroy$.complete(); }
}
