import { TranslationService } from '@/core/i18n/translation.service';

import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil, Observable } from 'rxjs';
import { CommonModule } from '@angular/common';
import { MasterListComponent } from '@/shared/master-list.component';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import type { ColDef } from 'ag-grid-community';
import { UtilityService } from '@/layout/service/utility.service';
import { ConfigService } from '@/pages/master/config/config.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { BookingService } from '../services/booking.service';
import { ServiceJobsDialogComponent } from '@/shared/components/service-jobs-dialog/service-jobs-dialog.component';
import { MasterDataService } from '../services/master-data.service';
import { BOOKING_ENDPOINTS } from '@/apiEndPoint';


@Component({
  selector: 'app-booking-request-list',
  templateUrl: './booking-request-list.component.html',
  styleUrls: ['./booking-request-list.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    MasterListComponent,
    ButtonModule,
    TooltipModule,
    ConfirmDialogModule,
    ServiceJobsDialogComponent
  ],
  providers: [ConfirmationService],
})
export class BookingRequestListComponent implements OnInit, OnDestroy {
  selectedRow: any = null;
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(ConfigService);
  private bookingService = inject(BookingService);
  private roleManagementService = inject(RoleManagementService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();
  printConfig = {
    endPoint: BOOKING_ENDPOINTS.GET_DETAIL,
    print: true
  }

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showConfirmBr = true;
  enableConfirmBr = false;
  showView = false;
  showAddLabel = "Create BR";
  showEditLabel = "Edit BR";
  showDeleteLabel = "Delete BR";
  showViewLabel = "View BR";

  // Service Jobs Dialog
  serviceJobsDialogVisible = false;
  moduleName = '';
  componentName = '';
  columnDefs = []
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
    return this.bookingService.getAllBookings(finalPayload);
  };
  constructor(private route: ActivatedRoute, private masterDataService: MasterDataService,) { }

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
    // this.loadBookingStatus()
    this.setToolbarPermissions();

  }

  onSelectionChange(selected: any) {
    this.selectedRow = selected;
    if (Array.isArray(selected) && selected.length > 1) {
      return this.utilityService.showWarn(this.t('errorMessages.selectSingleRecord', 'Please Select Single record only.'));
    }
    this.enableConfirmBr = selected && selected.brStatus && selected.brStatus.codeValue === 'Submitted';
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      include: {
        "customer": {
          "select": {
            "nameCode": true
          }
        },
        "billingParty": {
          "select": {
            "nameCode": true
          }
        },
        serviceNetwork: { select: { name: true } },
        vehicleType: { select: { vehicleType: true } },
        "shipmentDetails": {
          "select": {
            "ghuName": true, "ghuDescription": true, "quantity": true, "goodsValue": true, "weight": true
          }
        },
        "invoice": {
          "select": {
            "invoiceNumber": true, "invoiceDate": true, "value": true, "eWaybill": true
          }
        },
        "Charge": {
          "select": {
            "chargeName": true, "isAutoPopulated": true, "chargeRate": true, "chargeValue": true, "taxRate": true, "taxValue": true, "totalAmount": true
          }
        },
        "instructions": {
          "select": {
            "instructionName": true, "isAutoPopulated": true, "instructionType": true, "description": true
          }
        },
        "articles": {
          "select": {
            "articleName": true, "quantity": true, "unitPrice": true, "totalPrice": true
          }
        },
        "brStatus": {
          "select": { "codeValue": true }
        },
        "riskCover": {
          "select": { "codeValue": true }
        },
        "bookingBranch": {
          "select": { "branchName": true }
        },
        "servingBranch": {
          "select": { "branchName": true }
        },
        "deliveryBranch": {
          "select": { "branchName": true }
        },
        "customerContract": {
          "select": { "contractName": true }
        },

        "transportServiceType": {
          "select": {
            "serviceName": {
              "select": {
                "nameCode": true
              }
            }
          }
        },
        "transportSubService": { select: { subService: { select: { name: true, id: true } } } }
      },
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      ...(this.lastPayload.sortBy ? { sortBy: this.lastPayload.sortBy } : {}),
      ...(this.lastPayload.sortOrder ? { sortOrder: this.lastPayload.sortOrder } : {}),
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra
    };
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
    this.bookingService.getAllBookings(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  async addData() {
    this.router.navigate(['operations/booking-request/create'], {
      info: {
        master: 'BR',
        initialValue: {},
        returnUrl: this.router.url
      },
      queryParams: { fromPage: 'BR' }
    });
  }

  loadBookingStatus() {
    const bookingRequestPayload = { filters: { codeType: 'BookingStatus' } };
    this.masterDataService.getQuickCode(bookingRequestPayload).subscribe({
      next: (response: any) => {
        this.bookingStatusOptions = response?.data?.data
      },
      error: (error: any) => {
        this.bookingStatusOptions = [];
      }
    });
  }

  bookingStatusOptions: any[] = [];

  async viewData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToView', 'Please select a row to view.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (true) {
      this.router.navigate(['operations/booking-request/create'], {
        info: {
          master: 'BR',
          initialValue: selected,
          returnUrl: this.router.url
        },
        queryParams: {
          mode: 'view',
          id: selected.id,
          fromPage: 'BR'
        }
      });
    }
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (true) {
      this.router.navigate(['operations/booking-request/create'], {
        info: {
          master: 'BR',
          initialValue: selected,
          returnUrl: this.router.url
        },
        queryParams: {
          mode: 'edit',
          id: selected.id,
          fromPage: 'BR'
        }
      });
    }
  }

  async confirmBr(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToConfirm', 'Please select a row to confirm.'));
      return;
    }
    // Before calling api, resolve your options:
    const selected = Array.isArray(row) ? row[0] : row;
    this.bookingService.confirmBooking(selected?.id).subscribe(response => {
      if (response && response['status'] === 'success') {
        this.utilityService.showSuccess(response?.message || 'Booking confirmed successfully.');
        this.getData(this.lastPayload);
      }
    });
  }

  navigateToServiceJobs(): void {
    this.serviceJobsDialogVisible = true;
  }

  closeServiceJobsDialog(): void {
    this.serviceJobsDialogVisible = false;
  }
  confirmDelete(ids: string | string[]) {
    const idArray = Array.isArray(ids) ? ids : [ids];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.bookingService.deleteBooking(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          },
        });
      },
    });
  }


  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}



