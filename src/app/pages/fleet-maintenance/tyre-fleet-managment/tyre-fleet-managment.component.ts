import { Component, inject, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MasterListComponent } from '@/shared/master-list.component';
import { TyreFleetService } from './tyre-fleet.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import type { ColDef } from 'ag-grid-community';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-tyre-fleet-managment',
  standalone: true,
  imports: [CommonModule, MasterListComponent, ConfirmDialogModule],
  providers: [ConfirmationService, MessageService],
  templateUrl: './tyre-fleet-managment.component.html',
  styleUrl: './tyre-fleet-managment.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TyreFleetManagmentComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private tyreFleetService = inject(TyreFleetService);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly tableKey = 'TYRE-FLEET-ORDER-BILL';

  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = {
    page: 1,
    limit: 10,
    search: '',
    sortBy: '',
    sortOrder: '',
  };

  columnDefs: (ColDef & { isDate?: boolean; isDateTime?: boolean })[] = [];

  ngOnInit(): void {
    this.getData(this.lastPayload);
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  getData(payload: any): void {
    const finalPayload = {
      page: payload.page,
      limit: payload.limit,
      sortBy: payload.sortBy || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      search: payload.search ? { orderType: payload.search } : undefined,
      filters: payload.filters || undefined,
      include: {
        // id: true,
        // vendorId: true,
        // locationId: true,
        // storeId: true,
        // orderType: true,
        // noOfTyres: true,
        // balanceQty: true,
        // scrapDate: true,
        // saleRemarks: true,
        // createdAt: true,
        status: { select: { codeValue: true } },
        vendor: { select: { id: true, nameCode: true } },
        location: { select: { id: true, nameCode: true } },
        store: { select: { id: true, storeName: true } },
        tyres: {
          select: {
            id: true,
            tyreId: true,
            remarks: true,
            saleAmount: true,
            currentDepth: true,
            initialDepth: true,
            currentKm: true,
            initialKm: true,
            tyre: {
              select: {
                id: true,
                tyreNumber: true,
                make: true,
                model: true,
                size: true,
                totalKms: true,
                currentDepth: true,
                initialDepth: true,
                currentKm: true,
                initialKm: true,
                purchaseDate: true,
                currentCost: true,
                purchaseCost: true,
                life: true,
                stockStatus: {
                  select: {
                    id: true,
                    status: true,
                    nameCode: true,
                  },
                },
                inventoryStatus: {
                  select: {
                    id: true,
                    status: true,
                    nameCode: true,
                  },
                },
              },
            },
          },
        },
      },
    };

    this.tyreFleetService.getOrderBillList(finalPayload).subscribe({
      next: (response) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
        this.cdr.markForCheck();
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.loadOrderBillError', 'Failed to load tyre order bill data'));
      },
    });
  }

  onAddAction(): void {
    this.router.navigate(['/fleet-maintenance/tyre-fleet-managment/order-bill-form'], {
      info: {
        initialValue: {},
        returnUrl: this.router.url,
      },
    } as any);
  }

  onEditAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;
    this.router.navigate(['/fleet-maintenance/tyre-fleet-managment/order-bill-form'], {
      info: {
        initialValue: selected,
        returnUrl: this.router.url,
      },
    } as any);
  }

  onViewAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;
    this.router.navigate(['/fleet-maintenance/tyre-fleet-managment/order-bill-form'], {
      queryParams: { viewOnly: 'true' },
      info: {
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true,
      },
    } as any);
  }



  onDeleteAction(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item : [item];
    const ids = selected.map((i) => (typeof i === 'string' ? i : i?.id)).filter(Boolean);
    if (ids.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        'Are you sure you want to delete {count} record(s)?',
        { count: ids.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const deleteCalls = ids.map((id) => this.tyreFleetService.deleteOrderBill(id));
        forkJoin(deleteCalls).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          },
        });
      },
    });
  }

  onSendToVendor(item: any): void {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmSendToVendor',
        'Do you really want to send this tyre order to vendor?'
      ),
      header: this.t('dialogs.confirmSendToVendorHeader', 'Confirm Send to Vendor'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.tyreFleetService.closeTyreOrder(selected.id).subscribe({
          next: (res) => {
            this.utilityService.showSuccess(
              res?.message || this.t('info.sendToVendorSuccess', 'Tyre order sent to vendor successfully.')
            );
            this.getData(this.lastPayload);
          },
        });
      },
    });
  }
}
