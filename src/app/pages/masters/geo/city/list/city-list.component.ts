import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ColDef } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  FormFieldComponent,
  MasterListComponent,
  MasterListPaginationEvent,
  MasterListToolbarAction,
  RowActionClickEvent,
  RowActionConfig,
} from '@/shared';
import { GeoMastersService } from '@pages/masters/geo-masters.service';

@Component({
  selector: 'app-city-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MasterListComponent,
    DialogModule,
    ButtonModule,
    SelectModule,
    FormFieldComponent,
    TranslatePipe,
  ],
  templateUrl: './city-list.component.html',
  styleUrl: './city-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CityListComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly rowData = signal<any[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');
  readonly selectedRow = signal<any | null>(null);

  readonly permissions = signal<{ read: boolean; write: boolean; delete: boolean }>({
    read: true,
    write: true,
    delete: true,
  });

  // ── Facility Dialog State ──────────────────────────────────────────────────
  readonly showFacilityDialog = signal<boolean>(false);
  readonly isSubmittingFacility = signal<boolean>(false);
  readonly locationOptions = signal<{ label: string; value: any }[]>([]);

  readonly facilityForm: FormGroup = this.fb.group({
    cityId: ['', Validators.required],
    salesOfficeId: ['', Validators.required],
    pickupBranchId: ['', Validators.required],
    deliveryBranchId: ['', Validators.required],
    hubId: ['', Validators.required],
  });

  readonly customActions = signal<MasterListToolbarAction[]>([
    {
      id: 'facilityType',
      label: 'label.facilityType',
      icon: 'pi pi-cog',
      tooltip: 'label.facilityType',
    },
  ]);

  readonly columnDefs = signal<ColDef[]>([
    {
      headerName: this.translationService.translate('label.cityName', 'City Name'),
      field: 'name',
      sortable: true,
      filter: true,
      flex: 1.5,
      minWidth: 150,
    },
    {
      headerName: this.translationService.translate('label.country', 'Country'),
      field: 'country.nameCode',
      valueGetter: (params) => params.data?.country?.nameCode || params.data?.countryName || '',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 130,
    },
    {
      headerName: this.translationService.translate('label.state', 'State'),
      field: 'state.nameCode',
      valueGetter: (params) => params.data?.state?.nameCode || params.data?.stateName || '',
      sortable: true,
      filter: true,
      flex: 1.2,
      minWidth: 130,
    },
    {
      headerName: this.translationService.translate('label.latitude', 'Latitude'),
      field: 'latitude',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 110,
    },
    {
      headerName: this.translationService.translate('label.longitude', 'Longitude'),
      field: 'longitude',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 110,
    },
    {
      headerName: this.translationService.translate('label.createdAt', 'Created At'),
      field: 'createdAt',
      sortable: true,
      filter: true,
      flex: 1,
      minWidth: 130,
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

  ngOnInit(): void {
    const perms = this.roleManagementService.getPermissionsForComponent('operation', 'city');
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
        country: {
          select: { nameCode: true },
        },
        state: {
          select: { nameCode: true },
        },
      },
    };

    this.geoMastersService
      .search('city', payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.loading.set(false);
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body?.items)
              ? body.items
              : Array.isArray(body)
                ? body
                : [];
          const total = body?.totalRecords ?? body?.total ?? items.length;
          this.rowData.set(items);
          this.totalRecords.set(total);
        },
        error: () => {
          this.loading.set(false);
          this.rowData.set([]);
          this.totalRecords.set(0);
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

  onRefresh(): void {
    this.loadData();
  }

  onRowClick(row: any): void {
    this.selectedRow.set(row);
  }

  onSelectionChange(rows: any[]): void {
    this.selectedRow.set(rows[0] ?? null);
  }

  onAdd(): void {
    if (!this.permissions().write) return;
    void this.router.navigateByUrl(ROUTE_ENDPOINTS.MASTERS.GEO.CITY.FORM, {
      state: {
        info: {
          mode: 'add',
          initialValue: {},
          returnUrl: this.router.url,
        },
      },
    });
  }

  onView(row: any): void {
    const item = row ?? this.selectedRow();
    if (!item) return;
    const id = item.id || item.code;
    void this.router.navigateByUrl(ROUTE_ENDPOINTS.MASTERS.GEO.CITY.VIEW(id), {
      state: {
        info: {
          id,
          mode: 'view',
          initialValue: item,
          returnUrl: this.router.url,
          viewOnly: true,
        },
      },
    });
  }

  onEdit(row: any): void {
    if (!this.permissions().write) return;
    const item = row ?? this.selectedRow();
    if (!item) return;

    if (!this.commonFunctionService.canEditByClientId(item.clientId)) {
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

    const id = item.id || item.code;
    void this.router.navigateByUrl(ROUTE_ENDPOINTS.MASTERS.GEO.CITY.EDIT(id), {
      state: {
        info: {
          id,
          mode: 'edit',
          initialValue: item,
          returnUrl: this.router.url,
        },
      },
    });
  }

  onDelete(row: any): void {
    if (!this.permissions().delete) return;
    const items = Array.isArray(row) ? row : row ? [row] : this.selectedRow() ? [this.selectedRow()] : [];
    if (items.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('errorMessages.required', 'Please select a row to delete'),
      });
      return;
    }

    const ids = items.map((i) => i.id || i.code).filter(Boolean);
    const displayName = items.map((i) => i.name || i.code).join(', ');

    this.confirmationService.confirm({
      message: `${this.translationService.translate('dialogs.confirmDeleteMessage')} (${displayName})?`,
      header: this.translationService.translate('dialogs.confirmDeleteTitle'),
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: this.translationService.translate('buttons.delete'),
      rejectLabel: this.translationService.translate('buttons.cancel'),
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.geoMastersService
          .delete('city', ids)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res: any) => {
              this.messageService.add({
                severity: 'success',
                summary: this.translationService.translate('dialogs.successTitle', 'Success'),
                detail: res?.message || this.translationService.translate('common.deletedSuccessfully'),
              });
              this.loadData();
            },
            error: (err: any) => {
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
                detail: err?.error?.message || this.translationService.translate('common.somethingWentWrong'),
              });
            },
          });
      },
    });
  }

  onRowAction(event: RowActionClickEvent<any>): void {
    if (event.action === 'view') {
      this.onView(event.data);
    } else if (event.action === 'edit') {
      this.onEdit(event.data);
    } else if (event.action === 'delete') {
      this.onDelete(event.data);
    } else if (event.action === 'facility') {
      this.openFacilityDialog(event.data);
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

  openFacilityDialog(city: any): void {
    if (!this.permissions().write) return;
    this.selectedRow.set(city);

    // Prefill from first clientWiseCity entry or city's direct fields
    const clientWise = Array.isArray(city.clientWiseCity) && city.clientWiseCity.length > 0
      ? city.clientWiseCity[0]
      : {};

    this.facilityForm.patchValue({
      cityId: city.id,
      salesOfficeId: clientWise.salesOfficeId || city.salesOfficeId || '',
      pickupBranchId: clientWise.pickupBranchId || city.pickupBranchId || '',
      deliveryBranchId: clientWise.deliveryBranchId || city.deliveryBranchId || '',
      hubId: clientWise.hubId || city.hubId || '',
    });

    this.showFacilityDialog.set(true);
  }

  closeFacilityDialog(): void {
    this.showFacilityDialog.set(false);
    this.facilityForm.reset();
  }

  onSubmitFacility(): void {
    if (this.facilityForm.invalid) {
      this.facilityForm.markAllAsTouched();
      return;
    }

    this.isSubmittingFacility.set(true);
    const payload = this.facilityForm.getRawValue();

    this.geoMastersService
      .facility('city', payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.isSubmittingFacility.set(false);
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail:
              res?.message ||
              this.translationService.translate(
                'dialogs.facilitySavedSuccessfully',
                'Facility configuration saved successfully',
              ),
          });
          this.closeFacilityDialog();
          this.loadData();
        },
        error: (err: any) => {
          this.isSubmittingFacility.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: err?.error?.message || this.translationService.translate('common.somethingWentWrong'),
          });
        },
      });
  }
}
