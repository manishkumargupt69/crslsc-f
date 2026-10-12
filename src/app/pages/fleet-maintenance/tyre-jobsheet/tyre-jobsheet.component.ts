import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';

import { MasterListComponent, MasterListEditConfig } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { ListStateService } from '@/shared/services/list-state.service';
import { TyreJobsheetService } from './tyre-jobsheet.service';
import { TYRE_JOBSHEET_ENDPOINTS } from '@/apiEndPoint';
import { PrintConfig } from '@/shared/services/print-preview.service';
import type { ColDef } from 'ag-grid-community';

@Component({
  selector: 'app-tyre-jobsheet',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MasterListComponent,
    ConfirmDialogModule
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './tyre-jobsheet.component.html',
  styleUrl: './tyre-jobsheet.component.scss'
})
export class TyreJobsheetComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly tyreJobsheetService = inject(TyreJobsheetService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  private readonly listStateService = inject(ListStateService);

  readonly t = this.translationService.translate.bind(this.translationService);

  readonly tableKey = 'TYRE-JOBSHEET';

  printConfig: PrintConfig = {
    endPoint: TYRE_JOBSHEET_ENDPOINTS.GET_DETAIL,
    print: true
  };

  readonly editConfig: MasterListEditConfig = {
    apiEndpoint: TYRE_JOBSHEET_ENDPOINTS.UPDATE,
    httpMethod: 'PUT'
  };

  selectedRow: any = null;
  rowData: any[] = [];
  totalItems = 0;

  lastPayload: any = {
    page: 1,
    limit: 20,
    search: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    include: {
      location: {
        select: { id: true, locationName: true, nameCode: true }
      },
      tyreSupervisor: {
        select: { id: true, name: true, nameCode: true }
      }
    }
  };

  columnDefs: (ColDef & { isDate?: boolean; isDateTime?: boolean })[] = [];

  ngOnInit(): void {
    this.getData(this.lastPayload);
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  exportFn = (payload: any) => {
    const finalPayload = {
      ...payload,
      sortBy: payload.sortBy || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      include: {
        location: {
          select: { id: true, locationName: true, nameCode: true }
        },
        tyreSupervisor: {
          select: { id: true, name: true, nameCode: true }
        }
      }
    };
    return this.tyreJobsheetService.searchTyreJobSheet(finalPayload);
  };

  getData(payload: any): void {
    const finalPayload = {
      page: payload.page || 1,
      limit: payload.limit || 20,
      sortBy: payload.sortBy || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      search: payload.search || '',
      filters: payload.filters || {},
      include: {
        location: {
          select: { id: true, locationName: true, nameCode: true }
        },
        tyreSupervisor: {
          select: { id: true, name: true, nameCode: true }
        }
      }
    };

    this.tyreJobsheetService.searchTyreJobSheet(finalPayload).subscribe({
      next: (response: any) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      },
      error: (err: any) => {
        const errorMsg =
          err?.error?.message ||
          err?.error?.error ||
          err?.message ||
          this.t('errorMessages.failedToLoadData', 'Failed to load Tyre JobSheet data');
        this.utilityService.showError(errorMsg);
      }
    });
  }

  onAddAction(): void {
    this.router.navigate(['/fleet-maintenance/tyre-jobsheet/form'], {
      info: {
        initialValue: {},
        returnUrl: '/fleet-maintenance/tyre-jobsheet',
        viewOnly: false
      },
      state: {
        info: {
          initialValue: {},
          returnUrl: '/fleet-maintenance/tyre-jobsheet',
          viewOnly: false
        }
      }
    } as any);
  }

  onEditAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.router.navigate(['/fleet-maintenance/tyre-jobsheet/form', selected.id], {
      info: {
        initialValue: selected,
        returnUrl: '/fleet-maintenance/tyre-jobsheet',
        viewOnly: false
      },
      state: {
        info: {
          initialValue: selected,
          returnUrl: '/fleet-maintenance/tyre-jobsheet',
          viewOnly: false
        }
      }
    } as any);
  }

  onViewAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.router.navigate(['/fleet-maintenance/tyre-jobsheet/form', selected.id], {
      info: {
        initialValue: selected,
        returnUrl: '/fleet-maintenance/tyre-jobsheet',
        viewOnly: true
      },
      state: {
        info: {
          initialValue: selected,
          returnUrl: '/fleet-maintenance/tyre-jobsheet',
          viewOnly: true
        }
      }
    } as any);
  }

  onDeleteAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.confirmationService.confirm({
      message: this.t('dialogs.deleteTyreJobSheetConfirm', 'Are you sure you want to delete this Tyre JobSheet?'),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.tyreJobsheetService.deleteTyreJobSheet(selected.id).subscribe({
          next: () => {
            this.utilityService.showSuccess('Tyre JobSheet deleted successfully');
            this.getData(this.lastPayload);
          },
          error: (err: any) => {
            const errorMsg =
              err?.error?.message ||
              err?.error?.error ||
              err?.message ||
              this.t('errorMessages.failedToDelete', 'Failed to delete Tyre JobSheet');
            this.utilityService.showError(errorMsg);
          }
        });
      }
    });
  }
}
