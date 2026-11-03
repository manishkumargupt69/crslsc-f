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
import { GN, TRIP_ENDPOINTS } from '@/apiEndPoint';
import { primeNgModules } from '@/importPrimeNg';
import { FormsModule } from '@angular/forms';
import { GhuLabelPrintService } from '@/shared/services/ghu-label-print.service';
import { cnManagementService } from '../cn-management/services/cn-managementService';
import { PrintPreviewModalComponent } from '@/shared/print-preview-modal/print-preview-modal.component';
import { HubManagementService } from '../hub-management/hub.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SimpleDocumentUploadComponent } from '@/shared/components/simple-document-upload/simple-document-upload.component';
import { FileUploadConfig, UploadedFile } from '@/shared/components/file-upload';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { finalize } from 'rxjs';
import { OperationsService } from '../operations.service';
import { TransportJobPlanningComponent } from '../transport-job-planning/transport-job-planning.component';
import { QuickFilterComponent, QuickFilterOption } from '@/shared/components/quick-filter/quick-filter.component';
import { ListStateService } from '@/shared/services/list-state.service';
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
    primeNgModules,
    LazyDropdownComponent,
    SimpleDocumentUploadComponent,
    SortableFilterTableComponent,
    TransportJobPlanningComponent,
    QuickFilterComponent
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
  private hubManagementService = inject(HubManagementService);
  private operationsService = inject(OperationsService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();
  printConfig = {
    endPoint: GN.GET_DETAIL,
    print: true
  }
  // ─── Quick Filter State ───────────────────────────────────────────────────────
  activeStatusFilter: string | null = null;
  statusFilterOptions: QuickFilterOption[] = [{ label: 'All', value: null }];
  private readonly FILTER_STATE_KEY = 'CONSIGNMENT_NOTE::filter-state';
  private listStateService = inject(ListStateService);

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
  showDepsButton = false;
  showAddTrip = true;
  showTrackButton = true;
  enableTrack = false;
  showDueTripButton = true;
  isDueTripFilterActive = false;
  showAddToExistingTrip = true;
  enableAddToExistingTrip = false;
  showAddToExistingTripPopup = false;
  selectedExistingTripId: string | null = null;
  selectedExistingTripData: any = null;
  selectedCnsForExistingTrip: any[] = [];
  isAddingToTrip = false;

  tripSearchEndpoint = TRIP_ENDPOINTS.GET_ALL;
  tripSearchPayload: any = {
    page: 1,
    limit: 25,
    sortBy: 'createdAt',
    sortOrder: 'desc',
    filters: {
      status: {
        codeValue: {
          in: ['Created', 'Quotation Received', 'Started', 'Released']
        }
      },
      isCancelled: false
    },
    select: {
      id: true,
      tripNumber: true,
      status: { select: { codeValue: true } },
      vehicleType: { select: { vehicleType: true, capacity: true } },
      vendor: { select: { id: true, name: true, code: true } },
      vehicle: { select: { vehicleNumber: true } },
      driver: { select: { nameCode: true } },
      branch: { select: { id: true, branchName: true, branchCode: true } },
      tripSheet: {
        select: {
          vehicle: { select: { id: true, vehicleNumber: true } },
          driver: { select: { id: true, nameCode: true } }
        }
      }
    }
  };

  // Trip planning popup state
  showTripPlanningPopup = false;
  tripPlanningJobs: any[] = [];
  tripPlanningFilters: any = null;
  isFetchingTripJobs = false;

  // CN DEPS popup state (GHU serial list + CN-wise DEPS history)
  showCnDepsPopup = false;
  selectedCnForDeps: any = null;
  selectedCnNumber = '';
  selectedCnId = '';
  cnGhuSerialList: Array<{ ghuName: string; serialNo: string; shipmentId?: string; ghuId?: string }> = [];
  cnDepsHistoryList: any[] = [];
  loadingCnDeps = false;
  activeHistoryImage: string | null = null;

  // DEPS Marking dialog state (Incident creation matching trip execution / hub loading)
  showDepsDialog = false;
  selectedGhuForDamage = '';
  isGhuFieldDisabled = true;
  selectedCnForDamage = '';
  selectedCnIdForDamage = '';
  depsType: 'Damage' | 'Pilferage' = 'Damage';
  depsImages: UploadedFile[] = [];
  maxDate = new Date();
  isMarkingDamage = false;
  loadingGhuHistory = false;
  ghuHistoryList: any[] = [];

  damageDialogData: {
    damageRemark: string;
    damageType: string;
    damageSeverity: string;
    incidentDateTime: Date | null;
  } = {
      damageRemark: '',
      damageType: '',
      damageSeverity: '',
      incidentDateTime: new Date()
    };

  quickCodeUrl = QUICK_CODE_ENDPOINTS.GET_ALL;
  depsSeverityPayload = { filters: { codeType: 'DEPSDamageSeverity' } };
  depsTypePayload = { filters: { codeType: 'DEPSDamageType' } };

  imageUploadConfig: FileUploadConfig = {
    maxFileSize: 5,
    allowedFileTypes: ['.jpg', '.jpeg', '.png'],
    multipleFiles: true,
    showPreview: true,
    showDownload: false,
    showDelete: true,
    viewMode: 'grid'
  };

  ghuTableColumns: SortableFilterColumn[] = [];
  historyTableColumns: SortableFilterColumn[] = [];

  showLabelSelectionPopup: boolean = false;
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
      filters: (() => {
        const f: any = {
          ...(this.lastPayload.filters || {}),
          ...((extra as any)?.filters || {}),
        };
        if (this.activeStatusFilter) {
          if (this.isUuid(this.activeStatusFilter)) {
            f.gcStatusId = this.activeStatusFilter;
            delete f.gcStatus;
          } else {
            f.gcStatus = { codeValue: this.activeStatusFilter };
            delete f.gcStatusId;
          }
        } else {
          delete f.gcStatusId;
        }
        if (this.isDueTripFilterActive) {
          f.booking = {
            bookingJobs: {
              some: {
                jobType: 'TRANSPORT',
                status: 'Due'
              }
            }
          };
        } else {
          delete f.booking;
        }
        return f;
      })(),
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
    const savedFilter = this.listStateService.getExtra(this.FILTER_STATE_KEY);
    if (savedFilter) {
      this.activeStatusFilter = savedFilter.activeStatusFilter ?? null;
      if (savedFilter.statusFilterOptions?.length > 1) {
        this.statusFilterOptions = savedFilter.statusFilterOptions;
      } else {
        this.statusFilterOptions = [{ label: this.t('label.all', 'All'), value: null }];
      }
    } else {
      this.statusFilterOptions = [{ label: this.t('label.all', 'All'), value: null }];
    }

    this.getData(this.lastPayload);
    this.setToolbarPermissions();
    this.initTableColumns();
  }

  private buildFilterOptionsFromStatusSummary(byStatus: any[], totalCount: number): void {
    const allLabel = this.t('label.all', 'All');
    this.statusFilterOptions = [
      { label: `${allLabel} (${totalCount})`, value: null },
      ...byStatus.map((s: any) => {
        const label = s.statusName || s.status?.codeValue || s.gcStatus?.codeValue || s.codeValue || s.name || s.status || s.statusId;
        const val = s.gcStatusId ?? s.statusId ?? s.status?.id ?? s.gcStatus?.id ?? s.id ?? s.codeValue ?? s.statusCode ?? s.statusName ?? s.status;
        const count = s.count ?? s.total ?? s.totalCount ?? 0;
        return {
          label: `${label} (${count})`,
          value: val
        };
      })
    ];
  }

  onStatusFilterChange(statusId: string | null): void {
    this.activeStatusFilter = statusId;
    this.lastPayload = { ...this.lastPayload, page: 1 };
    this.listStateService.saveExtra(this.FILTER_STATE_KEY, {
      activeStatusFilter: statusId,
      statusFilterOptions: this.statusFilterOptions
    });
    this.getData(this.lastPayload);
  }

  toggleDueTripFilter(): void {
    this.isDueTripFilterActive = !this.isDueTripFilterActive;
    if (!this.isDueTripFilterActive && this.lastPayload?.filters) {
      delete this.lastPayload.filters.bookingId;
      delete this.lastPayload.filters.booking;
    }
    this.lastPayload = { ...this.lastPayload, page: 1 };
    this.getData(this.lastPayload);
  }

  private isUuid(val: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
  }

  initTableColumns(): void {
    this.ghuTableColumns = [
      { key: 'seq', header: this.t('label.slNo', 'SL No'), width: '60px', align: 'center', sortable: false, filterable: false },
      { key: 'ghuName', header: this.t('label.ghuName', 'GHU Name'), minWidth: '180px', sortable: true, filterable: true },
      { key: 'serialNo', header: this.t('label.serialNo', 'Serial No'), minWidth: '160px', sortable: true, filterable: true }
    ];

    this.historyTableColumns = [
      { key: 'seq', header: this.t('label.seq', 'Seq'), width: '55px', align: 'center', sortable: false, filterable: false },
      { key: 'depsCaseNumber', header: this.t('label.caseNumber', 'Case No.'), minWidth: '110px', sortable: true, filterable: true },
      { key: 'depsIncidentNumber', header: this.t('label.incidentNumber', 'Incident No.'), minWidth: '110px', sortable: true, filterable: true },
      { key: 'packageNumbers', header: this.t('label.ghuNumber', 'GHU / Serial'), minWidth: '120px', sortable: true, filterable: true, getValue: (r: any) => r.packageNumbers?.join(', ') || r.ghuSerialNo || '-' },
      { key: 'locationEvent', header: this.t('label.locationEvent', 'Location / Event'), minWidth: '140px', sortable: true, filterable: true, getValue: (r: any) => `${r.incidentEvent || ''} ${r.incidentLocation ? '@ ' + r.incidentLocation : ''}`.trim() || '-' },
      { key: 'incidentDateTime', header: this.t('label.incidentDate', 'Incident Date'), minWidth: '140px', sortable: true, filterable: true, getValue: (r: any) => r.incidentDateTime ? new Date(r.incidentDateTime).toLocaleDateString() : '-' },
      { key: 'incidentReportingDateTime', header: this.t('label.reportedDate', 'Reported Date'), minWidth: '140px', sortable: true, filterable: true, getValue: (r: any) => r.incidentReportingDateTime ? new Date(r.incidentReportingDateTime).toLocaleDateString() : '-' },
      { key: 'depsType', header: this.t('label.type', 'Type'), width: '90px', align: 'center', sortable: true, filterable: true },
      { key: 'damageType', header: this.t('label.damageType', 'Damage Type'), minWidth: '110px', sortable: true, filterable: true },
      { key: 'damageSeverity', header: this.t('label.severity', 'Severity'), width: '95px', align: 'center', sortable: true, filterable: true },
      { key: 'damageRemark', header: this.t('label.remarks', 'Remarks'), minWidth: '130px', sortable: true, filterable: true },
      { key: 'images', header: this.t('label.images', 'Images'), width: '90px', align: 'center', sortable: false, filterable: false }
    ];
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
    this.showDepsButton = permissions.includes('write');
    this.showAddTrip = permissions.includes('write');
    this.showTrackButton = permissions.includes('read') || permissions.includes('write');
    this.showAddToExistingTrip = permissions.includes('write');
    this.showDueTripButton = permissions.length === 0 || permissions.includes('read') || permissions.includes('write');
  }


  printGhuLabel(row: any) {
    const target = row !== undefined && row !== null ? row : this.selectedRow;
    if (!target || (Array.isArray(target) && target.length === 0)) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToPrintLabel', 'Please select a row to print label.'));
      return;
    }
    if (Array.isArray(target) && target.length > 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecordOnly', 'Please Select Single record only.'));
      return;
    }
    const selected = Array.isArray(target) ? target[0] : target;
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
            "material": { select: { id: true, materialName: true, nameCode: true } },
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
        deliveryBranch: { select: { branchName: true, branchCode: true, nameCode: true } },
        customer: { select: { nameCode: true, name: true } },
      }
    };
    this.cnManagementService.getBookingById(selected.id, payload).subscribe(response => {
      if (response && response?.data?.data?.shipmentDetails && response?.data?.data?.shipmentDetails?.length > 0) {
        const cnData = response.data.data;
        const shipments = cnData.shipmentDetails || [];
        this.printAllSerialsList = [];

        const servingBranchName = cnData.servingBranch?.branchName || '';
        const deliveryBranchName = cnData.deliveryBranch?.branchName || '';
        const customerName = cnData.customer?.name || cnData.customer?.nameCode || '';
        const deliveryBranchCode = cnData.deliveryBranch?.branchCode || cnData.deliveryBranch?.nameCode || '';

        shipments.forEach((shipment: any) => {
          const serials = shipment.labelSerials || [];
          if (serials.length > 0) {
            const ghuName = shipment.ghuName || shipment.ghuDescription || '';
            const weight = shipment.weight;
            const weightUom = shipment.weightUom || '-';

            const printData = {
              customerName,
              cnNo: cnData.gcNumber || "-",
              originBranch: servingBranchName,
              deliveryBranch: deliveryBranchName,
              deliveryBranchCode,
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
          if (this.showLabelSelectionPopup) {
            this.showPrintAllSelection = true;
          } else {
            this.confirmPrintAll();
          }
        } else {
          this.utilityService.showWarn(this.t('errorMessages.noGhuLabelsAvailable', 'No GHU Labels available to print for this Consignment Note.'));
        }
      } else {
        this.utilityService.showWarn(this.t('errorMessages.noShipmentDetailsAvailable', 'No shipment details available for this Consignment Note.'));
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
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneLabelToPrint', 'Please select at least one label to print.'));
    }
  }

  openCnDeps(row: any): void {
    const target = row !== undefined && row !== null ? row : this.selectedRow;
    if (!target || (Array.isArray(target) && target.length === 0)) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToMarkDeps', 'Please select a row to view DEPS.'));
      return;
    }
    if (Array.isArray(target) && target.length > 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecordOnly', 'Please Select Single record only.'));
      return;
    }
    const selected = Array.isArray(target) ? target[0] : target;
    this.selectedCnForDeps = selected;
    this.selectedCnNumber = selected.gcNumber || selected.docNumber || '';
    this.selectedCnId = selected.id || '';
    this.fetchCnDepsDetail(selected);
  }

  fetchCnDepsDetail(selected: any): void {
    if (!selected?.id) return;
    this.loadingCnDeps = true;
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
            "material": { select: { id: true, materialName: true, nameCode: true } },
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
        deliveryBranch: { select: { branchName: true, branchCode: true, nameCode: true } },
        customer: { select: { nameCode: true, name: true } },
      }
    };

    this.cnManagementService.getBookingById(selected.id, payload).pipe(
      finalize(() => {
        this.loadingCnDeps = false;
      })
    ).subscribe({
      next: (response: any) => {
        const cnData = response?.data?.data || response?.data || response;
        const shipments = cnData?.shipmentDetails || [];
        this.selectedCnNumber = cnData?.gcNumber || this.selectedCnNumber;
        this.selectedCnId = cnData?.id || this.selectedCnId;

        this.cnGhuSerialList = [];
        shipments.forEach((shipment: any) => {
          const serials = shipment.labelSerials || shipment.serials || [];
          const ghuName = shipment.ghuName || shipment.ghuDescription || shipment.ghuCode || '-';
          if (Array.isArray(serials) && serials.length > 0) {
            serials.forEach((s: any) => {
              const serialNo = s.serialNo || s.serial || (typeof s === 'string' ? s : '');
              if (serialNo) {
                this.cnGhuSerialList.push({
                  ghuName,
                  serialNo,
                  shipmentId: shipment.id,
                  ghuId: shipment.ghuid || shipment.id
                });
              }
            });
          }
        });

        // Parse deps history if present in the detail response
        const directDeps = cnData?.deps || cnData?.depsHistory || cnData?.depsCases;
        if (directDeps && (Array.isArray(directDeps) ? directDeps.length > 0 : true)) {
          this.cnDepsHistoryList = this.flattenDepsHistory(directDeps);
        }

        // Also fetch from dedicated DEPS endpoint to ensure complete CN history
        this.hubManagementService.getGhuDepsHistory(selected.id, {}).subscribe({
          next: (res: any) => {
            const data = res?.data?.data || res?.data || res || [];
            const history = this.flattenDepsHistory(data);
            if (history.length > 0 || !this.cnDepsHistoryList.length) {
              this.cnDepsHistoryList = history;
            }
          },
          error: (err) => {
            console.error('Error fetching CN DEPS history:', err);
          }
        });

        if (this.cnGhuSerialList.length > 0) {
          this.showCnDepsPopup = true;
        } else {
          this.utilityService.showWarn(
            this.t('errorMessages.noGhuLabelsAvailableForDeps', 'No GHU labels available for this Consignment Note.')
          );
        }
      },
      error: (err: any) => {
        console.error('Error fetching CN detail for DEPS:', err);
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.somethingWentWrong', 'Something went wrong.'));
      }
    });
  }

  private flattenDepsHistory(data: any): any[] {
    const rawList = Array.isArray(data) ? data : (data && typeof data === 'object' ? [data] : []);
    const flattenedList: any[] = [];
    rawList.forEach((item: any) => {
      if (!item) return;
      const incidents = Array.isArray(item.incidents) ? item.incidents : (item.depsType ? [item] : []);
      incidents.forEach((inc: any) => {
        if (!inc) return;
        flattenedList.push({
          caseId: item.id || inc.depsCaseId,
          depsCaseNumber: item.depsCaseNumber || inc.depsCaseNumber || '-',
          createdAt: item.createdAt || inc.createdAt || inc.incidentDateTime,
          totalClaimAmount: item.totalClaimAmount,
          incidentId: inc.id,
          depsIncidentNumber: inc.depsIncidentNumber || '-',
          incidentLocation: inc.incidentLocation || '',
          incidentEvent: inc.incidentEvent || '',
          incidentDateTime: inc.incidentDateTime,
          incidentReportingDateTime: inc.incidentReportingDateTime,
          damageType: inc.damageType || '-',
          damageSeverity: inc.damageSeverity || '-',
          damageRemark: inc.damageRemark || '',
          depsType: inc.depsType || item.depsType || 'Damage',
          packageNumbers: inc.packageNumbers || (item.packageNumber ? [item.packageNumber] : []),
          images: Array.isArray(inc.photosVideos)
            ? inc.photosVideos.map((img: any) => img.signedUrl || img.url || img.attachmentUrl)
            : (Array.isArray(inc.images) ? inc.images : [])
        });
      });
    });
    return flattenedList;
  }

  isGhuNumberBlank(ghu?: string | null): boolean {
    if (ghu === null || ghu === undefined) return true;
    const trimmed = String(ghu).trim();
    return trimmed === '' || trimmed === '-' || trimmed.toLowerCase() === 'unknown' || trimmed.toLowerCase() === 'null';
  }

  openMarkDepsDialog(item?: { ghuName?: string; serialNo?: string }): void {
    this.maxDate = new Date();
    const isBlank = this.isGhuNumberBlank(item?.serialNo);
    this.selectedGhuForDamage = isBlank ? '' : String(item?.serialNo || '').trim();
    this.isGhuFieldDisabled = !isBlank;
    this.selectedCnForDamage = this.selectedCnNumber;
    this.selectedCnIdForDamage = this.selectedCnId;
    this.depsType = 'Damage';
    this.depsTypePayload = { filters: { codeType: 'DEPSDamageType' } };
    this.damageDialogData = {
      damageRemark: '',
      damageType: '',
      damageSeverity: '',
      incidentDateTime: new Date()
    };
    this.depsImages = [];
    this.showDepsDialog = true;
    this.fetchGhuDepsHistory(this.selectedGhuForDamage || null, this.selectedCnId);
  }

  fetchGhuDepsHistory(ghu: string | null, cnId: string): void {
    if (!cnId) return;
    this.loadingGhuHistory = true;
    this.ghuHistoryList = [];
    const payload = ghu ? { ghuSerialNo: ghu } : {};

    this.hubManagementService.getGhuDepsHistory(cnId, payload).pipe(
      finalize(() => {
        this.loadingGhuHistory = false;
      })
    ).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || res || [];
        this.ghuHistoryList = this.flattenDepsHistory(data);
      },
      error: (err: any) => {
        console.error('Fetch GHU DEPS history error:', err);
      }
    });
  }

  onDepsTypeChange(newType: 'Damage' | 'Pilferage'): void {
    this.depsType = newType;
    this.depsTypePayload = { filters: { codeType: newType === 'Damage' ? 'DEPSDamageType' : 'DEPSPilferageType' } };
    this.damageDialogData.damageType = '';
    this.damageDialogData.damageSeverity = '';
  }

  onDepsImagesChange(files: UploadedFile[]): void {
    this.depsImages = [...files];
  }

  updateMaxDate(): void {
    this.maxDate = new Date();
  }

  closeDamageDialog(): void {
    this.showDepsDialog = false;
    this.selectedGhuForDamage = '';
    this.isGhuFieldDisabled = true;
    this.depsImages = [];
  }

  confirmDepsSubmit(): void {
    const cnNumber = this.selectedCnForDamage;
    const ghu = this.selectedGhuForDamage?.trim();
    const type = this.depsType;

    if (this.isGhuNumberBlank(ghu)) {
      this.utilityService.showWarn(
        this.t('errorMessages.ghuNumberRequired', 'GHU Number is required to save DEPS case.')
      );
      return;
    }
    if (!cnNumber) return;

    if (
      !this.damageDialogData.damageRemark ||
      !this.damageDialogData.damageType ||
      !this.damageDialogData.damageSeverity ||
      !this.damageDialogData.incidentDateTime
    ) {
      this.utilityService.showWarn(
        this.t('errorMessages.requiredValidation', 'Please fill all required fields.')
      );
      return;
    }

    if (this.depsImages.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.depsImageRequired', 'Please upload at least one document.')
      );
      return;
    }

    const payloadData = {
      cnId: this.selectedCnIdForDamage || '',
      damagePurpose: 'loading',
      docNumber: cnNumber,
      packageNumber: ghu,
      damageRemark: this.damageDialogData.damageRemark,
      damageType: this.damageDialogData.damageType,
      damageSeverity: this.damageDialogData.damageSeverity,
      incidentDateTime: this.damageDialogData.incidentDateTime
        ? new Date(this.damageDialogData.incidentDateTime).toISOString()
        : null,
      depsType: type
    };

    this.isMarkingDamage = true;

    const formData = new FormData();
    formData.append('data', JSON.stringify(payloadData));

    this.depsImages.forEach(file => {
      if (file.originalFile instanceof File) {
        formData.append('files', file.originalFile, file.name);
      }
    });

    this.hubManagementService.markGhuDeps(formData).pipe(
      finalize(() => {
        this.isMarkingDamage = false;
      })
    ).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(
          res?.message || this.t('info.depsMarkedSuccessfully', 'Case marked successfully.')
        );
        this.closeDamageDialog();

        // Refresh CN detail and CN-wise DEPS history
        if (this.selectedCnForDeps) {
          this.fetchCnDepsDetail(this.selectedCnForDeps);
        }
      },
      error: (err: any) => {
        console.error('Mark DEPS error:', err);
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.depsMarkFailed', 'Failed to mark case.')
        );
      }
    });
  }

  getData(payload: any = {}) {
    if (payload) {
      this.lastPayload = { ...this.lastPayload, ...payload };
    }
    const apiPayload = this.buildPayload();
    if (payload?.filters) {
      apiPayload.filters = { ...apiPayload.filters, ...payload.filters };
    }
    this.masterDataService.getAllConsignmentNotes(apiPayload).subscribe({
      next: (response: any) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;

        const dataObj = response?.data;
        const statusSummary = dataObj?.statusSummary || dataObj?.summary || response?.statusSummary || response?.summary;
        const byStatus = statusSummary?.byStatus || dataObj?.byStatus || response?.byStatus || (Array.isArray(statusSummary) ? statusSummary : []);
        const totalCount = statusSummary?.summary?.totalCount ?? statusSummary?.totalCount ?? statusSummary?.total ?? dataObj?.totalRecords ?? 0;

        if (byStatus.length > 0 && (this.activeStatusFilter === null || this.statusFilterOptions.length <= 1)) {
          this.buildFilterOptionsFromStatusSummary(byStatus, totalCount);
          this.listStateService.saveExtra(this.FILTER_STATE_KEY, {
            activeStatusFilter: this.activeStatusFilter,
            statusFilterOptions: this.statusFilterOptions
          });
        }
      },
      error: (err: any) => {
        console.error('Error fetching consignment note data:', err);
        this.utilityService.showError(this.t('errorMessages.somethingWentWrong', 'Something went wrong.'));
      }
    });
  }

  onSelectionChange(selected: any) {
    this.selectedRow = selected;
    const count = Array.isArray(selected) ? selected.length : (selected ? 1 : 0);
    this.enableAddToExistingTrip = count > 0;
    if (Array.isArray(selected)) {
      this.enableConfirm = selected.length === 1 && selected[0]?.gcStatus?.codeValue === 'Submitted';
      this.enableTrack = selected.length === 1;
    } else {
      this.enableConfirm = selected?.gcStatus?.codeValue === 'Submitted';
      this.enableTrack = !!selected;
    }
  }

  addTrip(rows?: any): void {
    const selected = rows !== undefined && rows !== null ? rows : this.selectedRow;
    const selectedList: any[] = Array.isArray(selected)
      ? selected
      : (selected ? [selected] : []);

    const selectedIds: string[] = selectedList
      .map((item: any) => item?.id)
      .filter((id: any) => id !== undefined && id !== null && id !== '');

    if (selectedIds.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneCn', 'Please select at least one Consignment Note.')
      );
      return;
    }

    const payload = {
      cnIds: selectedIds
    };

    this.isFetchingTripJobs = true;
    this.operationsService.fetchTripJobs(payload)
      .pipe(
        finalize(() => {
          this.isFetchingTripJobs = false;
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response: any) => {
          const rawJobs = response?.data?.data || response?.data || response?.jobs || [];
          const jobs = Array.isArray(rawJobs) ? rawJobs : [];

          if (jobs.length > 0) {
            this.tripPlanningJobs = jobs;
            this.tripPlanningFilters = {
              cnIds: selectedIds
            };
            this.showTripPlanningPopup = true;
          } else {
            this.utilityService.showWarn(
              this.t('errorMessages.noJobsFoundForSelectedCns', 'No jobs found for the selected Consignment Note(s).')
            );
          }
        },
        error: (err: any) => {
          this.utilityService.showError(
            err?.error?.message || err?.message || this.t('errorMessages.serverError', 'Server Error')
          );
        }
      });
  }

  transformTripSearchResponse = (res: any) => {
    const rawList = res?.data?.data || res?.data || [];
    const list = Array.isArray(rawList) ? rawList : [];
    return list.map((item: any) => ({
      ...item,
      tripNumber: item?.tripNumber || item?.tripNo || item?.id
    }));
  };

  openAddToExistingTripPopup(rows?: any): void {
    const selected = rows !== undefined && rows !== null ? rows : this.selectedRow;
    const selectedList: any[] = Array.isArray(selected)
      ? selected
      : (selected ? [selected] : []);

    if (selectedList.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneCn', 'Please select at least one Consignment Note.')
      );
      return;
    }

    this.selectedCnsForExistingTrip = [...selectedList];
    this.selectedExistingTripId = null;
    this.selectedExistingTripData = null;
    this.showAddToExistingTripPopup = true;
  }

  closeAddToExistingTripPopup(): void {
    this.showAddToExistingTripPopup = false;
    this.selectedExistingTripId = null;
    this.selectedExistingTripData = null;
    this.selectedCnsForExistingTrip = [];
    this.isAddingToTrip = false;
  }

  onExistingTripSelected(trip: any): void {
    this.selectedExistingTripData = trip || null;
    this.selectedExistingTripId = trip?.id || null;
  }

  onExistingTripValueChange(val: any): void {
    if (!val) {
      this.selectedExistingTripData = null;
    }
  }

  removeCnFromSelection(index: number): void {
    this.selectedCnsForExistingTrip.splice(index, 1);
    this.selectedCnsForExistingTrip = [...this.selectedCnsForExistingTrip];
    if (this.selectedCnsForExistingTrip.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneCn', 'Please select at least one Consignment Note.')
      );
    }
  }

  addCnsToExistingTrip(): void {
    if (!this.selectedExistingTripId) {
      this.utilityService.showWarn(
        this.t('errorMessages.pleaseSelectTrip', 'Please select a trip.')
      );
      return;
    }

    const cnIds = this.selectedCnsForExistingTrip
      .map((cn: any) => cn?.id)
      .filter((id: any) => id !== undefined && id !== null && id !== '');

    if (cnIds.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneCn', 'Please select at least one Consignment Note.')
      );
      return;
    }

    const payload = {
      tripId: this.selectedExistingTripId,
      cnIds: cnIds
    };

    this.isAddingToTrip = true;
    this.operationsService.addCnsToTrip(payload)
      .pipe(
        finalize(() => {
          this.isAddingToTrip = false;
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response: any) => {
          this.utilityService.showSuccess(
            response?.message || this.t('info.cnsAddedToTripSuccess', 'Consignment Notes added to trip successfully.')
          );
          this.closeAddToExistingTripPopup();
          this.getData(this.lastPayload);
        },
        error: (err: any) => {
          this.utilityService.showError(
            err?.error?.message || err?.message || this.t('errorMessages.failedToAddCnsToTrip', 'Failed to add Consignment Notes to trip.')
          );
        }
      });
  }

  private extractTripInfo(result: any): { tripNumber: string; tripId: string } {
    if (!result) return { tripNumber: '', tripId: '' };

    const candidates = [
      result?.data?.data,
      result?.data?.trip,
      result?.data,
      result?.trip,
      result
    ];

    let tripNumber = '';
    let tripId = '';

    for (const c of candidates) {
      if (!c) continue;
      const item = Array.isArray(c) ? c[0] : c;
      if (!item || typeof item !== 'object') continue;

      if (!tripNumber && (item.tripNumber || item.tripNo)) {
        tripNumber = String(item.tripNumber || item.tripNo).trim();
      }
      if (!tripId && (item.id || item.tripId)) {
        tripId = String(item.id || item.tripId).trim();
      }
      if (tripNumber && tripId) break;
    }

    if (!tripNumber && typeof result?.message === 'string') {
      const match = result.message.match(/Trip\s+([A-Za-z0-9\-_/]+)/i);
      if (match && match[1]) {
        tripNumber = match[1].trim();
      }
    }

    return { tripNumber, tripId };
  }

  onTripPlanningSaved(_result: any): void {
    this.showTripPlanningPopup = false;
    this.tripPlanningJobs = [];
    this.tripPlanningFilters = null;

    const { tripNumber, tripId } = this.extractTripInfo(_result);

    if (tripNumber || tripId) {
      this.listStateService.save('TRIP', {
        filterModel: null,
        sortModel: null,
        page: 1,
        searchString: tripNumber || '',
        selectedRow: { id: tripId, tripNumber: tripNumber, tripNo: tripNumber }
      });
    }

    this.router.navigate(['/masterData/fleet/trip'], {
      queryParams: {
        ...(tripNumber ? { tripNumber, search: tripNumber } : {}),
        ...(tripId ? { tripId } : {})
      }
    });
  }

  closeTripPlanningDialog(): void {
    this.showTripPlanningPopup = false;
    this.tripPlanningJobs = [];
    this.tripPlanningFilters = null;
  }

  async addData() {
    this.router.navigate(['operations/consignment/form'], {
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
      this.utilityService.showWarn(this.t('errorMessages.selectRowToConfirm', 'Please select a row to confirm.'));
      return;
    }
    if (Array.isArray(row) && row.length > 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecordOnly', 'Please Select Single record only.'));
      return;
    }
    // Before calling api, resolve your options:
    const selected = Array.isArray(row) ? row[0] : row;
    this.masterDataService.confirmCn(selected?.id).subscribe(response => {
      if (response && response['status'] === 'success') {
        this.utilityService.showSuccess(this.t('successMessages.cnConfirmedSuccess', 'CN confirmed successfully.'));
        this.getData(this.lastPayload);
      }
    });
  }
  async editData(row: any) {
    const target = row !== undefined && row !== null ? row : this.selectedRow;
    if (!target || (Array.isArray(target) && target.length === 0)) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    if (Array.isArray(target) && target.length > 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecordOnly', 'Please Select Single record only.'));
      return;
    }
    const selected = Array.isArray(target) ? target[0] : target;
    this.router.navigate(['operations/consignment/form'], {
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
    const target = row !== undefined && row !== null ? row : this.selectedRow;
    if (!target || (Array.isArray(target) && target.length === 0)) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToView', 'Please select a row to view.'));
      return;
    }
    if (Array.isArray(target) && target.length > 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecordOnly', 'Please Select Single record only.'));
      return;
    }
    const selected = Array.isArray(target) ? target[0] : target;
    this.router.navigate(['operations/consignment/form'], {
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

  trackCn(row?: any): void {
    const isEvent = row && (row instanceof Event || 'target' in row || 'stopPropagation' in row);
    const target = (!isEvent && row !== undefined && row !== null) ? row : this.selectedRow;
    if (!target || (Array.isArray(target) && target.length === 0)) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToTrack', 'Please select a row to track.'));
      return;
    }
    if (Array.isArray(target) && target.length > 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecordOnly', 'Please Select Single record only.'));
      return;
    }
    const selected = Array.isArray(target) ? target[0] : (target?.data ? target.data : target);
    const cnNumber =
      selected?.gcNumber ||
      selected?.gcNo ||
      selected?.cnNumber ||
      selected?.cnNo ||
      selected?.docNumber ||
      selected?.consignmentNo ||
      selected?.booking?.gcNumber ||
      selected?.number ||
      '';
    if (!cnNumber) {
      this.utilityService.showWarn(this.t('errorMessages.noCnNumberFound', 'No Consignment Number found for selected record.'));
      return;
    }

    this.router.navigate(['/visibility/cn-tracking'], {
      queryParams: {
        cnNumber: cnNumber,
        gcNumber: cnNumber,
        ...(selected?.id ? { id: selected.id } : {})
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
