import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ProcurementService } from '../procurement.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-material-request',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './material-request.component.html',
  styleUrl: './material-request.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class MaterialRequestComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private procurementService = inject(ProcurementService);
  private roleManagementService = inject(RoleManagementService);
  private translationService = inject(TranslationService);
  private destroy$ = new Subject<void>();
  private route = inject(ActivatedRoute);

  readonly t = this.translationService.translate.bind(this.translationService);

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
    return this.procurementService.getMaterialRequest(finalPayload);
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
      ...(this.lastPayload.search ? { search: { mrNumber: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        department: { select: { nameCode: true, name: true } },
        store: { select: { storeName: true } },
        itemGroup: { select: { nameCode: true, itemGroupName: true } },
        status: { select: { codeValue: true } },
        company: { select: { nameCode: true, name: true } },
        vehicleType: { select: { nameCode: true, vehicleTypeName: true } },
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
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  getData(payload: any) {
    this.procurementService.getMaterialRequest(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  viewData(row: any) {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/procurement/material-request/material-request-form'], {
      state: {
        info: {
          master: 'MATERIAL-REQUEST',
          initialValue: selected,
          returnUrl: this.router.url,
          viewOnly: true
        }
      }
    });
  }

  async addData() {
    this.router.navigate(['/procurement/material-request/material-request-form'], {
      state: {
        info: {
          master: 'MATERIAL-REQUEST',
          initialValue: {},
          returnUrl: this.router.url,
          options: { showSubmitButton: true }
        }
      }
    });
  }

  private isEditableStatus(row: any): { canEdit: boolean; status?: string } {
    const statusVal =
      row?.status?.codeValue ||
      (typeof row?.status === 'string' ? row.status : '') ||
      row?.statusName ||
      row?.statusCodeValue ||
      row?.status?.name ||
      '';
    const normalized = String(statusVal).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
    if (normalized === 'draft') {
      return { canEdit: true, status: String(statusVal).trim() };
    }
    return { canEdit: false, status: String(statusVal).trim() };
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(
        this.translationService.translate('errorMessages.selectRowToEdit', 'Please select a row to edit.')
      );
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;

    const statusCheck = this.isEditableStatus(selected);
    if (!statusCheck.canEdit) {
      const displayStatus = statusCheck.status || 'This';
      const message = this.translationService.translate(
        'errorMessages.cannotEditMRStatus',
        `${displayStatus} Material Request cannot be edited.`,
        { status: displayStatus }
      );
      this.utilityService.showWarn(message);
      return;
    }

    this.router.navigate(['/procurement/material-request/material-request-form'], {
      state: {
        info: {
          master: 'MATERIAL-REQUEST',
          initialValue: selected,
          returnUrl: this.router.url,
          options: { showSubmitButton: true }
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
        this.procurementService.deleteMaterialRequest(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
