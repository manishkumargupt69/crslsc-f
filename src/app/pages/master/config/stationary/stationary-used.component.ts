import { Component, ViewEncapsulation, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfigService } from '../config.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { Subject, takeUntil } from 'rxjs';
import { ColDef } from 'ag-grid-community';

@Component({
  selector: 'app-stationary-used',
  standalone: true,
  imports: [MasterListComponent],
  templateUrl: './stationary-used.component.html',
  styleUrl: './stationary-used.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class StationaryUsedComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private config_Service = inject(ConfigService);
  private translationService = inject(TranslationService);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  readonly t = this.translationService.translate.bind(this.translationService);

  statusFilter: 'unused' | 'used' = 'unused';
  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';
  columnDefs: ColDef[] = [];
  defaultColDef: ColDef = {
    resizable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150
  };

  gridOptions: any = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.config_Service.getUnusedStationaries(finalPayload);
  };

  buildPayload(extra: any = {}) {
    const statusCondition =
      this.statusFilter === 'used'
        ? { codeValue: 'Used' }
        : { codeValue: { not: 'Used' } };

    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      ...(this.lastPayload.sortBy ? { sortBy: this.lastPayload.sortBy } : {}),
      ...(this.lastPayload.sortOrder ? { sortOrder: this.lastPayload.sortOrder } : {}),
      ...extra,
      filters: {
        ...(this.lastPayload.filters || {}),
        ...(extra?.filters || {}),
        status: statusCondition
      },
      include: {
        status: { select: { codeValue: true } },
        stationaryBook: { select: { bookName: true } },
        ...(extra?.include || {})
      }
    };
  }

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }

      if (params['stationaryBookId']) {
        this.lastPayload.filters = {
          ...(this.lastPayload.filters || {}),
          stationaryBookId: params['stationaryBookId']
        };
      }
    });
    this.getData(this.lastPayload);
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onFilterUnused(): void {
    this.statusFilter = 'unused';
    this.lastPayload.page = 1;
    this.getData(this.lastPayload);
  }

  onFilterUsed(): void {
    this.statusFilter = 'used';
    this.lastPayload.page = 1;
    this.getData(this.lastPayload);
  }

  getData(payload: any) {
    this.config_Service
      .getUnusedStationaries(this.buildPayload())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.rowData = Array.isArray(response?.data?.data)
            ? response.data.data
            : Array.isArray(response?.data)
              ? response.data
              : [];
          this.totalItems = response?.data?.totalRecords ?? this.rowData.length;
          this.cdr.markForCheck();
        },
        error: () => {
          this.rowData = [];
          this.totalItems = 0;
          this.cdr.markForCheck();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
