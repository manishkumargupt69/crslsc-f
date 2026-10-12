import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ProcurementService } from '../procurement.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-supplier-return-items',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './supplier-return-items.component.html',
  styleUrl: './supplier-return-items.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class SupplierReturnItemsComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private procurementService = inject(ProcurementService);
  private roleManagementService = inject(RoleManagementService);
  private translationService = inject(TranslationService);
  private destroy$ = new Subject<void>();
  private route = inject(ActivatedRoute);

  readonly t = this.translationService.translate.bind(this.translationService);

  readonly tableKey = 'SUPPLIER-RETURN-ITEMS';
  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };

  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;

  moduleName = '';
  componentName = '';

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.procurementService.getSupplierReturn(finalPayload);
  };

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

  buildPayload(extra: any = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        vendor: { select: { id: true, nameCode: true } },
        gsrn: { select: { id: true, gsrnNumber: true, gsrnDate: true } },
        itemGroup: { select: { id: true, nameCode: true } },
        branch: { select: { id: true, nameCode: true } },
        store: { select: { id: true, storeName: true } },
        status: { select: { id: true, codeValue: true } },
      },
      ...extra
    };
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read') || permissions.length === 0;
    this.showAdd = permissions.includes('write') || permissions.length === 0;
    this.showEdit = permissions.includes('write') || permissions.length === 0;
    this.showDelete = permissions.includes('delete') || permissions.length === 0;
  }

  getData(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.procurementService.getSupplierReturn(this.buildPayload()).subscribe({
      next: (response: any) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      },
      error: () => {
        this.rowData = [];
        this.totalItems = 0;
      }
    });
  }

  addData() {
    this.router.navigate(['/procurement/return-items/form'], {
      state: {
        info: {
          master: 'supplier-return-items',
          initialValue: null,
          returnUrl: this.router.url
        }
      }
    });
  }

  private isSubmittedStatus(row: any): boolean {
    const code =
      row?.status?.codeValue ||
      row?.status?.nameCode ||
      (typeof row?.status === 'string' ? row?.status : '') ||
      row?.statusCode ||
      row?.statusName ||
      row?.codeValue ||
      '';
    return String(code).trim().toLowerCase() === 'submitted';
  }

  editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (this.isSubmittedStatus(selected)) {
      this.utilityService.showWarn(
        this.t('errorMessages.cannotEditSubmittedReturn', 'Submitted return items cannot be edited.')
      );
      return;
    }
    this.router.navigate(['/procurement/return-items/form', selected.id], {
      state: {
        info: {
          master: 'supplier-return-items',
          initialValue: selected,
          returnUrl: this.router.url
        }
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/procurement/return-items/form', selected.id], {
      state: {
        info: {
          master: 'supplier-return-items',
          initialValue: selected,
          returnUrl: this.router.url,
          viewOnly: true
        }
      }
    });
  }

  confirmDelete(ids: string | string[]) {
    const idArray = Array.isArray(ids) ? ids : [ids];
    if (idArray.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
      );
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        'Are you sure you want to delete {count} record(s)?',
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.procurementService.deleteSupplierReturn(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
