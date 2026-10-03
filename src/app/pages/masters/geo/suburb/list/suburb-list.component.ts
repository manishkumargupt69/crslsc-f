import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ColDef } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import {
  FormFieldComponent,
  MasterListComponent,
  MasterListPaginationEvent,
  MasterListToolbarAction,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { RoleManagementService } from '@/core/services/role-management.service';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { TranslationService, TranslatePipe } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { GeoMastersService } from '../../../geo-masters.service';

@Component({
  selector: 'app-suburb-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MasterListComponent,
    DialogModule,
    ButtonModule,
    SelectModule,
    FormFieldComponent,
    TranslatePipe,
  ],
  templateUrl: './suburb-list.component.html',
  styleUrl: './suburb-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ConfirmationService],
})
export class SuburbListComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly translationService = inject(TranslationService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tableData = signal<any[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');

  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: true,
  });

  // Facility Type Dialog State
  readonly showFacilityDialog = signal<boolean>(false);
  readonly isFacilitySubmitting = signal<boolean>(false);
  readonly locationOptions = signal<{ label: string; value: any }[]>([]);
  readonly selectedRow = signal<any>(null);

  readonly facilityForm: FormGroup = this.fb.group({
    suburbId: ['', [Validators.required]],
    salesOfficeId: ['', [Validators.required]],
    pickupBranchId: ['', [Validators.required]],
    deliveryBranchId: ['', [Validators.required]],
    hubId: ['', [Validators.required]],
  });

  readonly columnDefs = signal<ColDef[]>([
    {
      headerName: this.translationService.translate('label.suburbCode', 'Suburb Code'),
      field: 'code',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 120,
    },
    {
      headerName: this.translationService.translate('label.suburbName', 'Suburb Name'),
      field: 'name',
      sortable: true,
      filter: true,
      flex: 1.5,
      minWidth: 160,
    },
    {
      headerName: this.translationService.translate('label.country', 'Country'),
      field: 'country.nameCode',
      valueGetter: (params) => params.data?.country?.nameCode || params.data?.country?.name || params.data?.countryId || '',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 130,
    },
    {
      headerName: this.translationService.translate('label.state', 'State'),
      field: 'state.nameCode',
      valueGetter: (params) => params.data?.state?.nameCode || params.data?.state?.name || params.data?.stateId || '',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 130,
    },
    {
      headerName: this.translationService.translate('label.city', 'City'),
      field: 'city.name',
      valueGetter: (params) => params.data?.city?.name || params.data?.city?.nameCode || params.data?.cityId || '',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 130,
    },
    {
      headerName: this.translationService.translate('label.createdAt', 'Created At'),
      field: 'createdAt',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 140,
    },
  ]);

  readonly rowActions = signal<RowActionConfig[]>([
    {
      action: 'view',
      label: 'buttons.view',
      icon: 'pi pi-eye',
      tooltip: 'tooltips.view',
    },
    {
      action: 'edit',
      label: 'buttons.edit',
      icon: 'pi pi-pencil',
      tooltip: 'tooltips.edit',
    },
    {
      action: 'facility',
      label: 'label.facilityType',
      icon: 'pi pi-cog',
      tooltip: 'label.facilityType',
    },
    {
      action: 'delete',
      label: 'buttons.delete',
      icon: 'pi pi-trash',
      severity: 'danger',
      tooltip: 'tooltips.delete',
    },
  ]);

  readonly customToolbarActions = signal<MasterListToolbarAction[]>([
    {
      id: 'facilityType',
      label: 'label.facilityType',
      icon: 'pi pi-cog',
      tooltip: 'label.facilityType',
    },
  ]);

  ngOnInit(): void {
    const perms = this.roleManagementService.getPermissionsForComponent('operation', 'suburb');
    this.permissions.set(perms);
    this.loadData();
    this.loadLocations();
  }

  private loadLocations(): void {
    this.geoMastersService
      .getLocations({ page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const opts = items.map((loc: any) => ({
            label: loc.nameCode || `${loc.name} (${loc.code})` || loc.name || loc.code || String(loc.id),
            value: loc.id,
          }));
          this.locationOptions.set(opts);
        },
        error: () => {
          this.locationOptions.set([]);
        },
      });
  }

  loadData(): void {
    this.loading.set(true);
    const payload = {
      page: this.currentPage(),
      limit: this.pageSize(),
      search: this.currentSearch() ? { name: this.currentSearch() } : {},
      sort: { createdAt: 'desc' },
      include: {
        country: true,
        state: true,
        city: true,
        clientWiseSuburb: true,
        MST_ADM_GEO_Suburb_ClientWise: true,
      },
    };

    this.geoMastersService
      .search('suburb', payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const count = body?.totalRecords ?? body?.total ?? rows.length;
          this.tableData.set(rows);
          this.totalRecords.set(count);
          this.loading.set(false);
        },
        error: () => {
          this.tableData.set([]);
          this.totalRecords.set(0);
          this.loading.set(false);
        },
      });
  }

  onSearch(term: string): void {
    this.currentSearch.set(term);
    this.currentPage.set(1);
    this.loadData();
  }

  onPageChange(event: MasterListPaginationEvent): void {
    this.currentPage.set(event.page);
    this.pageSize.set(event.rows);
    this.loadData();
  }

  onAdd(): void {
    const returnUrl = ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.LIST;
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.FORM], {
      state: {
        info: {
          returnUrl,
          initialValue: {},
          mode: 'add',
        },
      },
    });
  }

  onEdit(selected: any): void {
    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'errorMessages.clientOwnershipMismatch',
          'You do not have permission to edit records belonging to another client',
        ),
      });
      return;
    }

    const returnUrl = ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.LIST;
    const formUrl = `${ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.FORM}/${selected.id}`;
    this.router.navigate([formUrl], {
      state: {
        info: {
          id: selected.id,
          returnUrl,
          initialValue: selected,
          mode: 'edit',
        },
      },
    });
  }

  onView(selected: any): void {
    const returnUrl = ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.LIST;
    const formUrl = `${ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.FORM}/${selected.id}`;
    this.router.navigate([formUrl], {
      state: {
        info: {
          id: selected.id,
          returnUrl,
          initialValue: selected,
          viewOnly: true,
          mode: 'view',
        },
      },
    });
  }

  onRowAction(event: RowActionClickEvent): void {
    switch (event.action) {
      case 'view':
        this.onView(event.data);
        break;
      case 'edit':
        this.onEdit(event.data);
        break;
      case 'facility':
        this.openFacilityDialog(event.data);
        break;
      case 'delete':
        this.confirmDelete([(event.data as any)?.id]);
        break;
    }
  }

  onCustomAction(event: { action: MasterListToolbarAction; row: any }): void {
    if (event.action.id === 'facilityType') {
      const target = event.row || this.selectedRow();
      if (!target) {
        this.messageService.add({
          severity: 'warn',
          summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
          detail: this.translationService.translate(
            'dialogs.selectRowToConfigureFacility',
            'Please select a row to configure facility type.',
          ),
        });
        return;
      }
      this.openFacilityDialog(target);
    }
  }

  openFacilityDialog(record: any): void {
    if (!this.permissions().write) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('errorMessages.unauthorized', 'Unauthorized'),
      });
      return;
    }

    if (!record) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('dialogs.selectRowToConfigureFacility', 'Please select a suburb'),
      });
      return;
    }

    this.selectedRow.set(record);
    const cw = Array.isArray(record.MST_ADM_GEO_Suburb_ClientWise) && record.MST_ADM_GEO_Suburb_ClientWise.length > 0
      ? record.MST_ADM_GEO_Suburb_ClientWise[0]
      : Array.isArray(record.clientWiseSuburb) && record.clientWiseSuburb.length > 0
        ? record.clientWiseSuburb[0]
        : {};

    this.facilityForm.patchValue({
      suburbId: record.id,
      salesOfficeId: cw.salesOfficeId || record.salesOfficeId || '',
      pickupBranchId: cw.pickupBranchId || record.pickupBranchId || '',
      deliveryBranchId: cw.deliveryBranchId || record.deliveryBranchId || '',
      hubId: cw.hubId || record.hubId || '',
    });

    this.showFacilityDialog.set(true);
  }

  closeFacilityDialog(): void {
    this.showFacilityDialog.set(false);
    this.facilityForm.reset({
      suburbId: '',
      salesOfficeId: '',
      pickupBranchId: '',
      deliveryBranchId: '',
      hubId: '',
    });
  }

  onSubmitFacility(): void {
    if (this.facilityForm.invalid) {
      this.facilityForm.markAllAsTouched();
      return;
    }

    const payload = this.facilityForm.getRawValue();
    this.isFacilitySubmitting.set(true);

    this.geoMastersService
      .facility('suburb', payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.isFacilitySubmitting.set(false);
          const msg = res?.message || this.translationService.translate(
            'dialogs.facilitySavedSuccessfully',
            'Facility configuration saved successfully'
          );
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail: msg,
          });
          this.closeFacilityDialog();
          this.loadData();
        },
        error: (err: any) => {
          this.isFacilitySubmitting.set(false);
          const msg = err?.error?.message || this.translationService.translate('errorMessages.serverError', 'Facility configuration failed');
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: msg,
          });
        },
      });
  }

  onDelete(row: any): void {
    const items = Array.isArray(row) ? row : row ? [row] : [];
    if (items.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('dialogs.details', 'No rows selected'),
      });
      return;
    }
    const ids = items.map((r: any) => r.id).filter(Boolean);
    this.confirmDelete(ids);
  }

  private confirmDelete(ids: string[]): void {
    this.confirmationService.confirm({
      message: this.translationService.translate(
        'dialogs.confirmDeleteMessage',
        'Are you sure you want to delete this record? This action cannot be undone.',
      ),
      header: this.translationService.translate('dialogs.confirmDeleteTitle', 'Confirm Delete'),
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: this.translationService.translate('buttons.delete', 'Delete'),
      rejectLabel: this.translationService.translate('buttons.cancel', 'Cancel'),
      accept: () => {
        this.loading.set(true);
        this.geoMastersService
          .delete('suburb', ids)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res: any) => {
              const msg = res?.message || this.translationService.translate('common.deletedSuccessfully', 'Deleted successfully');
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.translate('dialogs.successTitle', 'Success'),
                detail: msg,
              });
              this.loadData();
            },
            error: (err: any) => {
              this.loading.set(false);
              const errDetail = err?.error?.message || this.translationService.translate('errorMessages.serverError', 'Error occurred');
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
                detail: errDetail,
              });
            },
          });
      },
    });
  }
}
