import { MasterListComponent } from '@/shared/master-list.component';
import { Component, inject, OnInit } from '@angular/core';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ActivatedRoute, Router } from '@angular/router';
import { FleetMaintenanceService } from '../fleet-maintenance.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import type { ColDef } from 'ag-grid-community';
import { forkJoin } from 'rxjs';
import { ApprovalHistoryConfig } from '@/shared/services/approval-history.service';
import { ORM_FLEET_MAINTENANCE } from '@/apiEndPoint';

@Component({
  selector: 'app-orm',
  standalone: true,
  imports: [MasterListComponent, ConfirmDialogModule],
  providers: [ConfirmationService, MessageService],
  templateUrl: './orm.component.html',
  styleUrl: './orm.component.scss'
})
export class OrmComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private fleetService = inject(FleetMaintenanceService);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly tableKey = 'ORM';

  /** Approval History config — calls the ORM details endpoint and reads the nested approvals. */
  readonly approvalHistoryConfig: ApprovalHistoryConfig = {
    endpoint: `${ORM_FLEET_MAINTENANCE.GET_DETAIL}/:id`,
    payload: { select: { approvals: true } },
    idResolver: (row: any) => row?.id,
  };

  selectedRow: any = null;
  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = {
    page: 1, limit: 10, search: '', sortBy: '', sortOrder: ''
  };

  get isSingleRowSelected(): boolean {
    if (!this.selectedRow) return false;
    return Array.isArray(this.selectedRow) ? this.selectedRow.length === 1 : true;
  }

  get selectedItem(): any {
    if (!this.selectedRow) return null;
    return Array.isArray(this.selectedRow) ? this.selectedRow[0] : this.selectedRow;
  }

  get isCompleteButtonEnabled(): boolean {
    if (!this.isSingleRowSelected) return false;
    const selected = this.selectedItem;
    if (!selected || !selected.id) return false;
    const statusCode = selected.status?.codeValue || selected.status?.nameCode || (typeof selected.status === 'string' ? selected.status : '');
    return statusCode?.toLowerCase() === 'approved';
  }

  columnDefs: (ColDef & { isDate?: boolean; isDateTime?: boolean })[] = []
  printConfig = {
    endPoint: ORM_FLEET_MAINTENANCE.GET_DETAIL,
    print: true
  }
  ngOnInit(): void {
    this.getData(this.lastPayload);
  }

  onSelectionChange(selected: any): void {
    this.selectedRow = selected;
  }

  onTablePayload(payload: any): void {
    this.selectedRow = null;
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  getData(payload: any): void {
    const finalPayload = {
      page: payload.page,
      limit: payload.limit,
      sortBy: payload.sortBy || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      search: payload.search ? { ormNumber: payload.search } : undefined,
      filters: payload.filters || undefined,
      "select": {
        "id": true,
        "ormNumber": true,
        "ormDate": true,
        "tripsheetNo": true,
        "driverName": true,
        "maintenanceSupervisorName": true,
        "ormCreationDateTime": true,
        "ormPlace": true,
        "approxAmount": true,
        "approvedAmount": true,
        "paidByDriver": true,
        "paidToVendorId": true,
        "paidAmount": true,
        "isVendorRegister": true,
        "registeredVendor": true,
        "vendorName": true,
        "vendorAddress": true,
        "vendorPhone": true,
        "vendorContactNo": true,
        "vendorEmail": true,
        "createdBy": true,
        "createdAt": true,
        "driverComments": true,
        "fleetSupervisorRemarks": true,
        "maintenanceSupervisorRemarks": true,
        "verificationRemarks": true,
        "verifiedBy": true,
        "parts": {
          "select": {
            "itemGroup": {
              "select": {
                "nameCode": true,
                "itemGroupName": true
              }
            },
            "itemSubGroup": {
              "select": {
                "itemSubGroupName": true,
                "nameCode": true
              }
            },
            "item": {
              "select": {
                "nameCode": true,
                "itemName": true
              }
            },
            "lineNo": true,
            "qty": true,
            "oldPartsReturnRequired": true,
            "stockStatus": {
              "select": {
                "nameCode": true
              }
            },
            "inventoryStatus": {
              "select": {
                "nameCode": true
              }
            }
          }
        },
        "status": {
          "select": {
            "codeValue": true
          }
        },
        "maintenanceSupervisor": {
          "select": {
            "nameCode": true
          }
        },
        "ormNature": {
          "select": {
            "codeValue": true
          }
        },
        "ormType": {
          "select": {
            "codeValue": true
          }
        },
        "vehicle": {
          "select": {
            "vehicleNumber": true,
            "ownershipType": true,
            "fleetTraffic": {
              "select": {
                "fleetSupervisor": { "select": { "nameCode": true } }
              }
            }
          }
        },
        "workGroup": {
          "select": {
            "itemWorkSubGroup": {
              "select": {
                "codeValue": true
              }
            }
          }
        }
      }
    };

    this.fleetService.getOrmList(finalPayload).subscribe({
      next: (response) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      },
      error: () => {
        this.utilityService.showError('Failed to load ORM data');
      }
    });
  }

  onAddAction(): void {
    this.router.navigate(['/fleet-maintenance/orm/orm-form'], {
      info: {
        master: 'orm',
        initialValue: {},
        returnUrl: this.router.url,
        options: {
          showSubmitButton: true,
        }
      }
    });
  }

  onEditAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    const rawStatus = (
      selected.status?.codeValue ||
      selected.status?.nameCode ||
      (typeof selected.status === 'string' ? selected.status : '') ||
      ''
    ).toString().trim();
    const statusLower = rawStatus.toLowerCase();

    const blockedStatuses = ['submitted', 'submited', 'approved', 'complete', 'completed', 'settled'];
    if (blockedStatuses.includes(statusLower)) {
      const displayStatus = rawStatus || statusLower;
      const message = this.translationService.translate(
        'errorMessages.cannotEditORMStatus',
        `Cannot edit an ORM that is ${displayStatus}.`,
        { status: displayStatus }
      );
      this.utilityService.showWarn(message);
      return;
    }

    this.router.navigate(['/fleet-maintenance/orm/orm-form'], {
      info: {
        master: 'orm',
        initialValue: selected,
        returnUrl: this.router.url,
        options: {
          showSubmitButton: true,
        }
      }
    });
  }

  onViewAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;
    this.router.navigate(['/fleet-maintenance/orm/orm-form'], {
      info: {
        master: 'orm',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  onDeleteAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item : [item];
    const ids = selected.map(i => typeof i === 'string' ? i : i?.id).filter(Boolean);
    if (ids.length === 0) return;

    this.confirmationService.confirm({
      message: `Are you sure you want to delete ${ids.length} ORM record(s)?`,
      header: 'Confirm Deletion',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const deleteCalls = ids.map(id => this.fleetService.deleteOrm(id));
        forkJoin(deleteCalls).subscribe({
          next: () => {
            this.utilityService.showSuccess('ORM deleted successfully');
            this.selectedRow = null;
            this.getData(this.lastPayload);
          },
          error: () => {
            this.utilityService.showError('Failed to delete ORM');
          }
        });
      }
    });
  }

  onCompleteAction(item?: any): void {
    const selected = item || this.selectedItem;
    if (!selected || !selected.id) return;

    const statusCode = selected.status?.codeValue || selected.status?.nameCode || (typeof selected.status === 'string' ? selected.status : '');
    if (statusCode?.toLowerCase() !== 'approved') {
      const message = this.t(
        'errorMessages.onlyApprovedOrmCanBeCompleted',
        'Only ORM with status Approved can be completed.'
      );
      this.utilityService.showWarn(message);
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmCompleteORM',
        'Are you sure you want to complete this ORM?'
      ),
      header: this.t('dialogs.confirmComplete', 'Confirm Complete'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.fleetService.completeOrm(selected.id).subscribe({
          next: () => {
            this.utilityService.showSuccess(
              this.t('info.ormCompleted', 'ORM completed successfully.')
            );
            this.selectedRow = null;
            this.getData(this.lastPayload);
          },
          error: () => {
            this.utilityService.showError(
              this.t('errorMessages.failedToCompleteORM', 'Failed to complete ORM.')
            );
          }
        });
      }
    });
  }
}
