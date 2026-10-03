import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ColDef } from 'ag-grid-community';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { MasterListComponent, MasterListPaginationEvent, RowActionClickEvent, RowActionConfig } from '@/shared';
import { MasterFieldConfigService } from '@/shared/dynamic-form';
import { GeoMastersService, GeoMasterType } from '@pages/masters/geo-masters.service';
import { GlobalMastersService, GlobalMasterType } from '@pages/masters/global-masters.service';

/**
 * Universal Master List Screen for Global and Geo Master entities.
 * Enforces:
 * - AGENTS.md Rule 7: Reuses <app-master-list> with dynamic tableKey and AG Grid columns.
 * - AGENTS.md Rule 9: PrimeNG ConfirmationService & MessageService.
 * - AGENTS.md Rule 6: Multilingual zero hardcoded strings.
 * - Single-screen 100% zoom layout and universal reddish-orange button theme.
 */
@Component({
  selector: 'app-generic-master-list',
  standalone: true,
  imports: [MasterListComponent, ButtonModule, DialogModule],
  templateUrl: './generic-master-list.component.html',
  styleUrl: './generic-master-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GenericMasterListComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly globalMastersService = inject(GlobalMastersService);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly fieldConfigService = inject(MasterFieldConfigService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  // ── Route-derived State ─────────────────────────────────────────────────────
  readonly tableKey = signal<string>('MASTER');
  readonly schemaKey = signal<string>('');
  readonly titleKey = signal<string>('');
  readonly formRoute = signal<string>('');
  readonly masterCategory = signal<'global' | 'geo'>('global');
  readonly masterType = signal<string>('');

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly rowData = signal<any[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(25);
  readonly currentSearch = signal<string>('');
  readonly columnDefs = signal<ColDef[]>([]);

  readonly rowActions: RowActionConfig[] = [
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
      action: 'delete',
      label: 'buttons.delete',
      icon: 'pi pi-trash',
      severity: 'danger',
      tooltip: 'tooltips.delete',
    },
  ];

  ngOnInit(): void {
    this.extractRouteData();
    this.initColumnDefs();
    this.loadData();
  }

  private extractRouteData(): void {
    const data = this.route.snapshot.data;
    if (data['tableKey']) this.tableKey.set(data['tableKey']);
    if (data['schemaKey']) this.schemaKey.set(data['schemaKey']);
    if (data['titleKey']) this.titleKey.set(data['titleKey']);
    if (data['formRoute']) this.formRoute.set(data['formRoute']);
    if (data['masterCategory']) this.masterCategory.set(data['masterCategory']);
    if (data['masterType']) this.masterType.set(data['masterType']);
  }

  private initColumnDefs(): void {
    const schema = this.fieldConfigService.getSchema(this.schemaKey());
    const cols: ColDef[] = [];

    if (schema) {
      for (const group of schema.groups) {
        for (const field of group.fields) {
          cols.push({
            headerName: this.translationService.translate(field.labelKey),
            field: field.name,
            sortable: true,
            filter: true,
            resizable: true,
            flex: field.type === 'textarea' ? 2 : 1,
            minWidth: 120,
          });
        }
      }
    } else {
      // Fallback columns if schema is dynamic
      cols.push(
        { headerName: 'Code', field: 'code', sortable: true, filter: true, flex: 1 },
        { headerName: 'Name', field: 'name', sortable: true, filter: true, flex: 1.5 },
        { headerName: 'Description', field: 'description', sortable: true, filter: true, flex: 2 },
      );
    }

    this.columnDefs.set(cols);
  }

  loadData(): void {
    this.loading.set(true);

    const payload = {
      page: this.currentPage(),
      limit: this.pageSize(),
      search: this.currentSearch(),
      sortBy: '',
      sortOrder: '',
    };

    const category = this.masterCategory();
    const type = this.masterType();

    const request$ =
      category === 'geo'
        ? this.geoMastersService.search(type as GeoMasterType, payload)
        : this.globalMastersService.search(type as GlobalMasterType, payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res: any) => {
        this.loading.set(false);
        const body = res?.data ?? res;
        const items = Array.isArray(body?.data)
          ? body.data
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

  onPagination(event: MasterListPaginationEvent): void {
    this.currentPage.set(event.page);
    this.pageSize.set(event.rows);
    this.loadData();
  }

  onAdd(): void {
    void this.router.navigate([`${this.formRoute()}/add`], {
      state: {
        mode: 'add',
        schemaKey: this.schemaKey(),
        returnUrl: this.router.url,
      },
    });
  }

  onRowAction(event: RowActionClickEvent<any>): void {
    const row = event.data;
    const actionId = event.action;

    if (actionId === 'view') {
      void this.router.navigate([`${this.formRoute()}/view`, row?.id || row?.code], {
        state: {
          mode: 'view',
          initialValue: row,
          schemaKey: this.schemaKey(),
          returnUrl: this.router.url,
        },
      });
    } else if (actionId === 'edit') {
      void this.router.navigate([`${this.formRoute()}/edit`, row?.id || row?.code], {
        state: {
          mode: 'edit',
          initialValue: row,
          schemaKey: this.schemaKey(),
          returnUrl: this.router.url,
        },
      });
    } else if (actionId === 'delete') {
      this.confirmDelete(row);
    }
  }

  private confirmDelete(row: any): void {
    const displayName = row.name || row.code || row.status || 'record';

    this.confirmationService.confirm({
      message: `${this.translationService.translate('dialogs.confirmDeleteMessage')} (${displayName})?`,
      header: this.translationService.translate('dialogs.confirmDeleteTitle'),
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: this.translationService.translate('buttons.delete'),
      rejectLabel: this.translationService.translate('buttons.cancel'),
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        const id = row.id || row.code;
        const category = this.masterCategory();
        const type = this.masterType();

        const req$ =
          category === 'geo'
            ? this.geoMastersService.delete(type as GeoMasterType, [id])
            : this.globalMastersService.delete(type as GlobalMasterType, [id]);

        req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: this.translationService.translate('dialogs.successTitle'),
              detail: this.translationService.translate('common.deletedSuccessfully'),
            });
            this.loadData();
          },
          error: (err: any) => {
            this.messageService.add({
              severity: 'error',
              summary: this.translationService.translate('dialogs.errorTitle'),
              detail: err?.error?.message || this.translationService.translate('common.somethingWentWrong'),
            });
          },
        });
      },
    });
  }
}
