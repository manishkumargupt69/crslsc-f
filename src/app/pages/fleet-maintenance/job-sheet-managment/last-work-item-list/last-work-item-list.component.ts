import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { MasterListComponent } from '@/shared/master-list.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { JobSheetFormService } from '../job-sheet-form.service';
import { UtilityService } from '@/layout/service/utility.service';
import type { ColDef } from 'ag-grid-community';

@Component({
  selector: 'app-last-work-item-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    LazyDropdownComponent,
    MasterListComponent
  ],
  templateUrl: './last-work-item-list.component.html',
  styleUrl: './last-work-item-list.component.scss'
})
export class LastWorkItemListComponent implements OnInit {
  private readonly jobSheetService = inject(JobSheetFormService);
  private readonly translationService = inject(TranslationService);
  private readonly utilityService = inject(UtilityService);

  readonly t = this.translationService.translate.bind(this.translationService);
  readonly tableKey = 'LAST-WORK-ITEM-LIST';

  vehicleEndpoint = 'vehicle/search-vehicle';
  vehiclePayload = {
    page: 1,
    limit: 100,
    sortBy: 'createdAt',
    sortOrder: 'desc',
    select: {
      id: true,
      vehicleNumber: true,
      ownershipType: true
    },
    filters: {
      ownershipType: 'Own'
    }
  };

  selectedVehicleId: string | null = null;
  selectedVehicleOption: any = null;
  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = {
    page: 1,
    limit: 10,
    search: '',
    sortBy: 'currentDate',
    sortOrder: 'desc'
  };

  columnDefs: ColDef[] = [];

  ngOnInit(): void {
    this.initColumns();
  }

  private initColumns(): void {
    this.columnDefs = [
      {
        headerName: this.t('label.jobSheetNo', 'Job Sheet No'),
        field: 'jobSheet.jobSheetNumber',
        sortable: true,
        filter: true,
        flex: 1
      },
      {
        headerName: this.t('label.workItem', 'Work Item'),
        field: 'workItem.itemName',
        sortable: true,
        filter: true,
        flex: 1
      },
      {
        headerName: this.t('label.historyDate', 'Date'),
        field: 'currentDate',
        sortable: true,
        filter: true,
        flex: 1
      },
      {
        headerName: this.t('label.kmReading', 'KM Reading'),
        field: 'kmReading',
        sortable: true,
        filter: true,
        flex: 1
      },
      {
        headerName: this.t('label.workshopType', 'Workshop Type'),
        field: 'workShopType',
        sortable: true,
        filter: true,
        flex: 1
      },
      {
        headerName: this.t('label.nextServiceKm', 'Next Service KM'),
        field: 'nextServiceKm',
        sortable: true,
        filter: true,
        flex: 1
      },
      {
        headerName: this.t('label.remarks', 'Remarks'),
        field: 'remarks',
        sortable: true,
        filter: true,
        flex: 2
      }
    ];
  }

  vehicleResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      ...item,
      label: item.vehicleNumber || 'Unknown Vehicle',
      value: item.id,
      vehicle: item
    }));
  };

  onVehicleOptionSelect(event: any): void {
    this.selectedVehicleOption = event;
    this.selectedVehicleId = event?.value || null;
    this.rowData = [];
    this.totalItems = 0;
    this.lastPayload.page = 1;
    if (this.selectedVehicleId) {
      this.getData(this.lastPayload);
    }
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    if (this.selectedVehicleId) {
      this.getData(this.lastPayload);
    }
  }

  exportFn = (payload: any) => {
    const requestPayload = {
      page: 1,
      limit: 1000,
      sortBy: payload.sortBy || 'currentDate',
      sortOrder: payload.sortOrder || 'desc',
      include: {
        jobSheet: {
          select: {
            jobSheetNumber: true
          }
        },
        workItem: {
          select: {
            itemName: true
          }
        }
      },
      filters: {
        vehicleId: this.selectedVehicleId
      }
    };
    return this.jobSheetService.searchWorkItems(requestPayload);
  };

  getData(payload: any): void {
    if (!this.selectedVehicleId) return;

    const requestPayload = {
      page: payload.page,
      limit: payload.limit,
      sortBy: payload.sortBy || 'currentDate',
      sortOrder: payload.sortOrder || 'desc',
      include: {
        jobSheet: {
          select: {
            jobSheetNumber: true
          }
        },
        workItem: {
          select: {
            itemName: true
          }
        }
      },
      filters: {
        vehicleId: this.selectedVehicleId
      }
    };

    this.jobSheetService.searchWorkItems(requestPayload).subscribe({
      next: (response) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.total || response?.data?.totalRecords || 0;
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.failedToLoadData', 'Failed to load last work items data'));
      }
    });
  }
}
