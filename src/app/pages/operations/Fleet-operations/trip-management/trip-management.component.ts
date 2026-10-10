import { Component, ChangeDetectorRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject } from 'rxjs';
import { ExecutionService } from '../../execution/execution.service';
import { TRIP_ENDPOINTS } from '@/apiEndPoint';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TripService } from '@/pages/masterData/fleet/trip/trip.service';
import { TripExecutionStatusDialogComponent } from '@/shared/components/trip-execution-status-dialog/trip-execution-status-dialog.component';

@Component({
  selector: 'app-trip-management',
  standalone: true,
  providers: [ConfirmationService, TranslationService],
  imports: [MasterListComponent, ConfirmDialogModule, CommonModule, TripExecutionStatusDialogComponent],
  templateUrl: './trip-management.component.html',
  styleUrl: './trip-management.component.scss'
})
export class TripManagementComponent {
  private executionService = inject(ExecutionService);
  private roleManagementService = inject(RoleManagementService);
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
  showTripExecutionStatus = false;
  t :any = null;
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

  printConfig = {
    endPoint: TRIP_ENDPOINTS.GET_DETAIL,
    print: true
  }

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.executionService.getTrip(finalPayload);
  };

  constructor(
    private route: ActivatedRoute,
    private translationService: TranslationService,
    
  ) { 
   this.t= this.translationService.translate.bind(this.translationService);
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


  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
    // If selection is part of payload, update selectedRow
    if (payload.selectedRow) {
      this.selectedRow = payload.selectedRow;
    }
  }

  private utilityService = inject(UtilityService);
  private tripService = inject(TripService);
  private cdr = inject(ChangeDetectorRef);

  showTripStatusDialog = signal<boolean>(false);
  statusRouteSegments = signal<any[]>([]);
  statusTripNumber = signal<string>('');

  openTripExecutionStatusDialog(event: any): void {
    const selected = Array.isArray(event) ? event[0] : event;
    if (!selected?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToUpdate', 'Please select a row first')
      );
      return;
    }

    const payloadObj = this.buildPayload() as any;
    delete payloadObj.filters;
    this.tripService.detailTrip(selected.id, payloadObj).subscribe({
      next: (res: any) => {
        const tripData = res?.data?.data || res?.data;
        const routeSegments = tripData?.routeSegment || [];
        if (routeSegments.length) {
          this.statusRouteSegments.set(routeSegments);
          this.statusTripNumber.set(tripData.tripNumber || tripData.tripNo || selected.tripNumber || '');
          this.showTripStatusDialog.set(true);
        } else {
          this.utilityService.showWarn(
            this.t('errorMessages.noRouteSegments', 'No route segments found for the selected trip')
          );
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Error fetching trip detail:', err);
        this.utilityService.showError(
          this.t('errorMessages.tripDataFetchFailed', 'Error fetching trip data.')
        );
        this.cdr.markForCheck();
      }
    });
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.showTripExecutionStatus = permissions.includes('write');
  }

  getData(payload: any) {
    const apiPayload = this.buildPayload();
    this.executionService.getTrip(apiPayload).subscribe((response: any) => {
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
      include: {
        hubLoadings: true,
        hubReceivings: true,
        hubScanSessions: true,
        bookingJobs: true,
        branch: { select: { id: true, branchName: true, branchCode: true } },
        tripEvents: { select: { eventName: true, eventDate: true } },
        routeSegment: { include: { operationEvents: {include: {podDocuments:true}} } },
        vehicleInfos: { select: { driverName: true, driverCode: true, vehicleNumber: true } },
        status: { select: { codeValue: true } },
        vehicleType: { select: { vehicleType: true, capacity: true } },
        vendor: { select: { id: true, name: true, code: true } },
        vehicle: { select: { vehicleNumber: true } },
        driver: { select: { nameCode: true } },
        tripHandlers: {
          include: {
            bid: {
              include: { bidSuppliers: { include: { vendor: true, bidSupplierResponses: true } } }
            },
            details: {
              include: {
                role: { select: { id: true, roleName: true } },
                handlerInfo: {
                  select: {
                    employeeName: true,
                    empCode: true,
                    employeeContact: true,
                    vendorEmployeeId: true,
                    employeeId: true
                  }
                }
              }
            }
          }
        },
        tripEquipments: {
          include: {
            bid: {
              include: {
                bidSuppliers: {
                  include: { vendor: true, bidSupplierResponses: true }
                }
              }
            },
            details: {
              include: {
                equipment: {
                  select: { id: true, itemId: true, nameCode: true }
                },
                equipmentInfo: {
                  select: {
                    operatorName: true,
                    operatorContact: true,
                    equipmentSrNo: true
                  }
                }
              }
            }
          }
        },
        bid: {
          where: { tripHandler: null, tripEquipment: null },
          include: {
            bidSuppliers: {
              include: { vendor: true, bidSupplierResponses: true }
            }
          }
        },
        tripSheet: {
          include: {
            vehicle: {
              select: {
                id: true,
                vehicleNumber: true
              }
            },
            driver: {
              select: { id: true, nameCode: true }
            }
          }
        }
      }
    };
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
