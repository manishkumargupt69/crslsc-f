import { Component, ViewEncapsulation, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfigService } from '../config.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { Subject, takeUntil } from 'rxjs';
import { ColDef } from 'ag-grid-community';

@Component({
  selector: 'app-stationary-unused',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MasterListComponent,
    DialogModule,
    ButtonModule,
    TextareaModule
  ],
  templateUrl: './stationary-unused.component.html',
  styleUrl: './stationary-unused.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class StationaryUnusedComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private config_Service = inject(ConfigService);
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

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

  // ── Block Modal State ──────────────────────────────────────────────────────────
  showBlockDialog: boolean = false;
  isBlocking: boolean = false;
  selectedStationary: any = null;
  blockReason: string = '';
  blockReasonSubmitted: boolean = false;

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.config_Service.getUnusedStationaries(finalPayload);
  };

  buildPayload(extra: any = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      ...(this.lastPayload.sortBy ? { sortBy: this.lastPayload.sortBy } : {}),
      ...(this.lastPayload.sortOrder ? { sortOrder: this.lastPayload.sortOrder } : {}),
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra,
      filters: {
        status: { codeValue: { not: 'Used' } }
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

  onBlockClicked(row?: any): void {
    let target = row;
    if (Array.isArray(target)) {
      if (target.length === 0) {
        this.utilityService.showWarn(
          this.t('errorMessages.selectRowToBlock', 'Please select a stationary to block.')
        );
        return;
      }
      target = target[0];
    }
    if (!target) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToBlock', 'Please select a stationary to block.')
      );
      return;
    }

    this.selectedStationary = target;
    this.blockReason = '';
    this.blockReasonSubmitted = false;
    this.showBlockDialog = true;
    this.cdr.markForCheck();
  }

  closeBlockDialog(): void {
    this.showBlockDialog = false;
    this.blockReason = '';
    this.blockReasonSubmitted = false;
    this.selectedStationary = null;
    this.cdr.markForCheck();
  }

  submitBlock(): void {
    this.blockReasonSubmitted = true;
    if (!this.blockReason || !this.blockReason.trim()) {
      return;
    }

    const id = this.selectedStationary?.id || this.selectedStationary?._id;
    if (!id) {
      this.utilityService.showWarn(
        this.t('errorMessages.invalidRecord', 'Selected record is invalid or missing ID.')
      );
      return;
    }

    this.isBlocking = true;
    this.config_Service
      .blockUnusedStationary(id, this.blockReason.trim())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.isBlocking = false;
          this.showBlockDialog = false;
          this.utilityService.showSuccess(
            res?.message || this.t('info.stationaryBlockedSuccess', 'Stationary blocked successfully.')
          );
          this.getData(this.lastPayload);
          this.selectedStationary = null;
          this.blockReason = '';
          this.blockReasonSubmitted = false;
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isBlocking = false;
          this.utilityService.showError(
            err?.error?.message ||
            this.t('errorMessages.failedToBlockStationary', 'Failed to block stationary.')
          );
          this.cdr.markForCheck();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
