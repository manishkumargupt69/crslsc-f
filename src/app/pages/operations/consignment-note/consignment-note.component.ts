import { UtilityService } from '@/layout/service/utility.service';
import { BookingService } from '@/pages/booking-request/services/booking.service';
import { MasterDataService } from '@/pages/booking-request/services/master-data.service';
import { ConfigService } from '@/pages/master/config/config.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonModule } from '@angular/common';
import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { Subject, takeUntil } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import type { ColDef } from 'ag-grid-community';
import { GN } from '@/apiEndPoint';
import { primeNgModules } from '@/importPrimeNg';
import { FormsModule } from '@angular/forms';
import { GhuLabelPrintService } from '@/shared/services/ghu-label-print.service';
import { cnManagementService } from '../cn-management/services/cn-managementService';
import { PrintPreviewModalComponent } from '@/shared/print-preview-modal/print-preview-modal.component';
@Component({
  selector: 'app-consignment-note',
  templateUrl: './consignment-note.component.html',
  styleUrl: './consignment-note.component.scss',
  imports: [
    CommonModule,
    FormsModule,
    MasterListComponent,
    ButtonModule,
    ConfirmDialogModule,
    TooltipModule,
    PrintPreviewModalComponent,
    primeNgModules
  ],
  providers: [ConfirmationService],

})
export class ConsignmentNoteComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(ConfigService);
  private roleManagementService = inject(RoleManagementService);
  private masterDataService = inject(MasterDataService);
  private translationService = inject(TranslationService);
  private cnManagementService = inject(cnManagementService);
  private ghuLabelPrintService = inject(GhuLabelPrintService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();
  printConfig = {
    endPoint: GN.GET_DETAIL,
    print: true
  }
  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  selectedRow: any = null;

  showView = false;
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showConfirmCn = true;
  enableConfirm = false;
  showPrintGhuLabel = false;
  
  printAllSerialsList: { ghuName: string, serial: string, selected: boolean, printData: any }[] = [];
  selectAllPrintAll = true;
  showPrintAllSelection = false;
  showPrintAllPreview = false;
  rawPrintAllHtml = '';
  moduleName = '';
  componentName = '';
  columnDefs: ColDef[] = []
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true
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
    return this.masterDataService.getAllConsignmentNotes(finalPayload);
  };
  constructor(private route: ActivatedRoute) { }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      include: {
        gcStatus: {
          select: {
            codeValue: true
          }
        },
        gcType: { select: { codeValue: true, id: true } },
        serviceNetwork: { select: { name: true } },
        vehicleType: { select: { vehicleType: true } },
        customer: {
          select: {
            nameCode: true
          }
        },
        "billingParty": {
          "select": {
            "nameCode": true
          }
        },
        shipmentDetails: {
          select: {
            ghuName: true, ghuDescription: true, quantity: true, goodsValue: true, weight: true
          }
        },
        invoice: {
          select: {
            invoiceNumber: true, invoiceDate: true, value: true, eWaybill: true
          }
        },
        Charge: {
          select: {
            chargeName: true, isAutoPopulated: true, chargeRate: true, chargeValue: true, taxRate: true, taxValue: true, totalAmount: true
          }
        },
        instructions: {
          select: {
            instructionName: true, isAutoPopulated: true, instructionType: true, description: true
          }
        },
        articles: {
          select: {
            articleName: true, quantity: true, unitPrice: true, totalPrice: true
          }
        },
        riskCover: {
          select: { codeValue: true }
        },
        bookingBranch: {
          select: { branchName: true }
        },
        servingBranch: {
          select: { branchName: true }
        },
        deliveryBranch: {
          select: { branchName: true }
        },
        customerContract: {
          select: { contractName: true }
        },
        transportServiceType: {
          select: {
            serviceName: {
              select: {
                nameCode: true
              }
            }
          }
        },
        transportSubService: {
          select: {
            subService: {
              select: { name: true, id: true }
            }
          }
        }
      },
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra,
    };
  }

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
    this.showConfirmCn = permissions.includes('write');
    this.showPrintGhuLabel = permissions.includes('write');
  }


  printGhuLabel(row: any) {
    if (!row) {
      this.utilityService.showWarn('Please select a row to print GHU label.');
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const payload = {
      include: {
        shipmentDetails: {
          select: {
            "id": true,
            "ghuid": true,
            "ghuName": true,
            "ghuCode": true,
            "ghuDescription": true,
            "quantity": true,
            "weight": true,
            "totalWeight": true,
            "totalVolume": true,
            "totalDistance": true,
            "totalPackages": true,
            "weightUom": true,
            "volumeUom": true,
            "goodsValue": true,
            "hsnCode": true,
            "materialGroup": true,
            "dimensions": true,
            "isHazardous": true,
            "material": {select:{id: true, materialName: true, nameCode:true}},
            "materialId": true,
            "bookingRequestId": true,
            "gcId": true,
            "articleMasterId": true,
            "serials": true,
            "labelSerials": true
          }
        },
        bookingBranch: { select: { branchName: true } },
        servingBranch: { select: { branchName: true } },
        deliveryBranch: { select: { branchName: true } },
        customer: { select: { nameCode: true, name: true } },
      }
    };
    this.cnManagementService.getBookingById(selected.id, payload).subscribe(response => {
      if (response &&  response?.data?.data?.shipmentDetails && response?.data?.data?.shipmentDetails?.length > 0) {
        const cnData = response.data.data;
        const shipments = cnData.shipmentDetails || [];
        this.printAllSerialsList = [];
        
        const servingBranchName = cnData.servingBranch?.branchName || '';
        const deliveryBranchName = cnData.deliveryBranch?.branchName || '';
        const customerName = cnData.customer?.name || cnData.customer?.nameCode || '';
        const weightUom = cnData.loadWeightUom || '-';

        shipments.forEach((shipment: any) => {
          const serials = shipment.labelSerials || [];
          if (serials.length > 0) {
            const ghuName = shipment.ghuName || shipment.ghuDescription || '';
            const weight = shipment.weight;
            
            const printData = {
              customerName,
              cnNo: cnData.gcNumber || "-",
              originBranch: servingBranchName,
              deliveryBranch: deliveryBranchName,
              weight,
              weightUom,
              ghuName
            };

            serials.forEach((serial: any) => {
              this.printAllSerialsList.push({
                ghuName,
                serial: serial.serialNo,
                selected: true,
                printData
              });
            });
          }
        });

        if (this.printAllSerialsList.length > 0) {
          this.selectAllPrintAll = true;
          this.showPrintAllSelection = true;
        } else {
          this.utilityService.showWarn('No GHU Labels available to print for this Consignment Note.');
        }
      }else{
        this.utilityService.showWarn('No shipment details available for this Consignment Note.');
      }
    });
  }

  toggleAllPrintAll() {
    this.printAllSerialsList.forEach(item => item.selected = this.selectAllPrintAll);
  }

  checkAllPrintAllStatus() {
    this.selectAllPrintAll = this.printAllSerialsList.every(item => item.selected);
  }

  confirmPrintAll() {
    const selectedItems = this.printAllSerialsList.filter(item => item.selected).map(item => ({
      serial: item.serial,
      data: item.printData
    }));
    if (selectedItems.length > 0) {
      this.rawPrintAllHtml = this.ghuLabelPrintService.generateHtmlForMultiple(selectedItems);
      this.showPrintAllSelection = false;
      this.showPrintAllPreview = true;
    } else {
      this.utilityService.showWarn('Please select at least one label to print.');
    }
  }

  getData(payload: any) {
    this.masterDataService.getAllConsignmentNotes(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  onSelectionChange(selected: any) {
    this.selectedRow = selected;
    if (Array.isArray(selected) && selected.length > 1) {
      return this.utilityService.showWarn('Please Select Single record only.');
    }
    this.enableConfirm = selected?.gcStatus?.codeValue === 'Submitted' ? true : false;
  }

  async addData() {
    this.router.navigate(['operations/cn-management/create'], {
      info: {
        master: 'CN',
        initialValue: {},
        returnUrl: this.router.url
      },
      queryParams: { fromPage: 'CN' }
    });
  }
  async confirmCn(row: any) {
    if (!row) {
      this.utilityService.showWarn('Please select a row to edit.');
      return;
    }
    // Before calling api, resolve your options:
    const selected = Array.isArray(row) ? row[0] : row;
    this.masterDataService.confirmCn(selected?.id).subscribe(response => {
      if (response && response['status'] === 'success') {
        this.utilityService.showSuccess('CN confirmed successfully.');
        this.getData(this.lastPayload);
      }
    });
  }
  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['operations/cn-management/create'], {
      info: {
        master: 'CN',
        initialValue: selected,
        returnUrl: this.router.url
      },
      queryParams: {
        mode: 'edit',
        id: selected.id,
        fromPage: 'CN'
      }
    });
  }

  async viewData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToView', 'Please select a row to view.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['operations/cn-management/create'], {
      info: {
        master: 'CN',
        initialValue: selected,
        returnUrl: this.router.url
      },
      queryParams: {
        mode: 'view',
        id: selected.id,
        fromPage: 'CN'
      }
    });
  }

  async confirmDelete(selectedIds: string[]) {
    if (!selectedIds || selectedIds.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: selectedIds.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.deleteData(selectedIds);
      }
    });
  }

  private deleteData(selectedIds: string[]) {
    // Implement actual delete logic here

    // You can call a service method to delete the records
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
