import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, forkJoin } from 'rxjs';
import { FleetService } from '../fleet.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-tyre-model-config',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './tyre-model-config.component.html',
  styleUrl: './tyre-model-config.component.scss'
})
export class TyreModelConfigComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private fleetService = inject(FleetService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private translationService = inject(TranslationService);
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
  columnDefs = [];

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

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.fleetService.getTyreModelConfigure(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page || 1,
      limit: this.lastPayload.limit || 25,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra,
      include: {
        positionDetails: {
          include: { wheelPosition: { select: { codeValue: true } } }
        },
        productModelDetails: {
          include: { productModel: { select: { modelName: true } } }
        }
      }
    };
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
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  getData(payload: any) {
    this.fleetService.getTyreModelConfigure(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || response?.data || [];
      this.totalItems = response?.data?.totalRecords || response?.totalRecords || this.rowData.length;
    });
  }

  async addData() {
    this.router.navigate(['/masterData/fleet/tyre-model-config/tyre-model-config-form'], {
      info: {
        master: 'tyre-model-config',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/fleet/tyre-model-config/tyre-model-config-form'], {
      info: {
        master: 'tyre-model-config',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/fleet/tyre-model-config/tyre-model-config-form'], {
      info: {
        master: 'tyre-model-config',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item)
      ? item.map((row: any) => row.id || row).filter((id: any) => !!id)
      : typeof item === 'string'
        ? [item]
        : item && typeof item === 'object' && item.id
          ? [item.id]
          : [];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const deleteCalls = idArray.map((id: string) => this.fleetService.deleteTyreModelConfigure(id));
        forkJoin(deleteCalls).subscribe({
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
