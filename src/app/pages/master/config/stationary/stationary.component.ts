import { Component, ViewEncapsulation, inject, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { PaginatorModule } from 'primeng/paginator';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { MasterService } from '../../master.service';
import { ConfigService } from '../config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-stationary',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    FormsModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ButtonModule,
    DatePickerModule,
    PaginatorModule,
    SortableFilterTableComponent
  ],
  templateUrl: './stationary.component.html',
  styleUrl: './stationary.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class StationaryComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(ConfigService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private masterService = inject(MasterService);
  private roleManagementService = inject(RoleManagementService);
  private cdr = inject(ChangeDetectorRef);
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

  // ── Extend Validity Modal State ───────────────────────────────────────────────
  showExtendValidityDialog: boolean = false;
  isExtending: boolean = false;
  selectedStationary: any = null;
  extendEndDate: Date | string | null = null;
  extendEndDateSubmitted: boolean = false;

  // ── Stationary Leaf Modal State ─────────────────────────────────────────────
  showStationaryLeafDialog: boolean = false;
  selectedStationaryForLeaf: any = null;
  stationaryLeafData: any[] = [];
  selectedRows: any[] = [];
  leafPage: number = 1;
  leafLimit: number = 10;
  leafTotalRecords: number = 0;

  leafColumns: SortableFilterColumn[] = [
    {
      key: 'leafNumber',
      header: this.t('label.leafNumber', 'Leaf Number'),
      sortable: true,
      filterable: true,
      minWidth: '150px'
    },
    {
      key: 'bookName',
      header: this.t('label.bookName', 'Book Name'),
      getValue: (row) => row.stationaryBook?.bookName || row.bookName || '-',
      sortable: true,
      filterable: true,
      minWidth: '150px'
    },
    {
      key: 'status',
      header: this.t('label.status', 'Status'),
      getValue: (row) => row.status?.codeValue || row.status || '-',
      sortable: true,
      filterable: true,
      minWidth: '120px'
    },
    {
      key: 'usedInDocType',
      header: this.t('label.usedInDocType', 'Used In Doc Type'),
      getValue: (row) => row.usedInDocType || '-',
      sortable: true,
      filterable: true,
      minWidth: '150px'
    },
    {
      key: 'usedInDocNumber',
      header: this.t('label.usedInDocNumber', 'Used In Doc Number'),
      getValue: (row) => row.usedInDocNumber || '-',
      sortable: true,
      filterable: true,
      minWidth: '160px'
    },
    {
      key: 'usedAt',
      header: this.t('label.usedAt', 'Used At'),
      getValue: (row) => row.usedAt || '-',
      sortable: true,
      filterable: true,
      minWidth: '160px'
    },
    {
      key: 'usedBy',
      header: this.t('label.usedBy', 'Used By'),
      getValue: (row) => row.usedBy || '-',
      sortable: true,
      filterable: true,
      minWidth: '140px'
    }
  ];

  get isOneStationarySelected(): boolean {
    return this.selectedRows.length === 1;
  }

  onSelectionChange(selection: any): void {
    if (Array.isArray(selection)) {
      this.selectedRows = selection;
    } else if (selection) {
      this.selectedRows = [selection];
    } else {
      this.selectedRows = [];
    }
    this.cdr.markForCheck();
  }

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.config_Service.getStationaries(finalPayload);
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
      include: {
        bookType: { select: { codeValue: true } },
        bookFor: { select: { codeValue: true } },
        nature: { select: { codeValue: true } },
        status: { select: { codeValue: true } },
        party: true,
        vendor: { select: { nameCode: true } },
        customer: { select: { nameCode: true } },
        branch: { select: { nameCode: true } },
        ...(extra?.include || {})
      }
    };
  }

  constructor(private route: ActivatedRoute) { }

  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        // Store in session storage for persistence
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        // If no query params, try to get from session storage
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
    this.config_Service
      .getStationaries(this.buildPayload())
      .pipe(takeUntil(this.destroy$))
      .subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
        this.cdr.markForCheck();
      });
  }

  addData() {
    this.router.navigate(['/master/config/stationary/stationary-form'], {
      info: {
        master: 'stationary',
        initialValue: {},
        returnUrl: this.router.url,
        options: { showSubmitButton: true }
      },
      state: {
        info: {
          master: 'stationary',
          initialValue: {},
          returnUrl: this.router.url,
          options: { showSubmitButton: true }
        }
      }
    });
  }

  editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }

    const selected = Array.isArray(row) ? row[0] : row;

    if (selected?.status?.codeValue === 'Submitted') {
      this.utilityService.showWarn(
        this.t('errorMessages.cannotEditSubmittedStationary', 'Cannot edit stationary that is submitted.')
      );
      return;
    }

    this.router.navigate(['/master/config/stationary/stationary-form'], {
      info: {
        master: 'stationary',
        initialValue: selected,
        returnUrl: this.router.url,
        options: { showSubmitButton: true }
      },
      state: {
        info: {
          master: 'stationary',
          initialValue: selected,
          returnUrl: this.router.url,
          options: { showSubmitButton: true }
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
    this.router.navigate(['/master/config/stationary/stationary-form'], {
      info: {
        master: 'stationary',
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
        this.config_Service
          .deleteStationaries(idArray)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.getData(this.lastPayload);
            }
          });
      },
    });
  }

  // ── Extend Validity Actions ───────────────────────────────────────────────────

  onExtendValidityClicked(row?: any): void {
    let target = row;
    if (Array.isArray(target)) {
      if (target.length === 0) {
        this.utilityService.showWarn(
          this.t('errorMessages.selectRowToExtend', 'Please select a stationary to extend validity.')
        );
        return;
      }
      target = target[0];
    }
    if (!target) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToExtend', 'Please select a stationary to extend validity.')
      );
      return;
    }

    if (target?.status?.codeValue !== 'Submitted') {
      this.utilityService.showWarn(
        this.t('errorMessages.extendValidityOnlyForSubmit', 'Extend validity is only available when status is Submit.')
      );
      return;
    }

    this.selectedStationary = target;
    this.extendEndDateSubmitted = false;

    if (target.endDate) {
      const parsed = new Date(target.endDate);
      this.extendEndDate = !isNaN(parsed.getTime()) ? parsed : target.endDate;
    } else {
      this.extendEndDate = null;
    }

    this.showExtendValidityDialog = true;
    this.cdr.markForCheck();
  }

  closeExtendValidityDialog(): void {
    this.showExtendValidityDialog = false;
    this.selectedStationary = null;
    this.extendEndDate = null;
    this.extendEndDateSubmitted = false;
    this.cdr.markForCheck();
  }

  getFormattedEndDate(): string {
    if (!this.extendEndDate) return '';
    return this.formatDateTime(this.extendEndDate);
  }

  private formatDateTime(value: Date | string): string {
    if (!value) return '';
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
        return trimmed;
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        return `${trimmed} 23:59:59`;
      }
      const parsed = new Date(trimmed);
      if (!isNaN(parsed.getTime())) {
        return this.formatDateObj(parsed);
      }
      return trimmed;
    }
    return this.formatDateObj(value);
  }

  private formatDateObj(d: Date): string {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  }

  submitExtendValidity(): void {
    this.extendEndDateSubmitted = true;
    const formattedDate = this.getFormattedEndDate();
    if (!formattedDate) {
      return;
    }

    const id = this.selectedStationary?.id || this.selectedStationary?._id;
    if (!id) {
      this.utilityService.showWarn(
        this.t('errorMessages.invalidRecord', 'Selected record is invalid or missing ID.')
      );
      return;
    }

    this.isExtending = true;
    this.config_Service
      .extendStationaryValidity(id, formattedDate)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.isExtending = false;
          this.showExtendValidityDialog = false;
          this.utilityService.showSuccess(
            res?.message || this.t('info.validityExtendedSuccess', 'Stationary validity extended successfully.')
          );
          this.getData(this.lastPayload);
          this.selectedStationary = null;
          this.extendEndDate = null;
          this.extendEndDateSubmitted = false;
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isExtending = false;
          this.utilityService.showError(
            err?.error?.message ||
            this.t('errorMessages.failedToExtendValidity', 'Failed to extend stationary validity.')
          );
          this.cdr.markForCheck();
        }
      });
  }

  // ── Stationary Leaf Actions ──────────────────────────────────────────────────

  onStationaryLeafClicked(row?: any): void {
    let target = row;
    if (Array.isArray(target)) {
      if (target.length !== 1) {
        this.utilityService.showWarn(
          this.t('errorMessages.selectSingleStationary', 'Please select exactly one stationary.')
        );
        return;
      }
      target = target[0];
    }
    if (!target) {
      if (this.selectedRows.length === 1) {
        target = this.selectedRows[0];
      } else {
        this.utilityService.showWarn(
          this.t('errorMessages.selectSingleStationary', 'Please select exactly one stationary.')
        );
        return;
      }
    }

    const stationaryBookId = target?.id || target?._id;
    if (!stationaryBookId) {
      this.utilityService.showWarn(
        this.t('errorMessages.invalidRecord', 'Selected record is invalid or missing ID.')
      );
      return;
    }

    this.selectedStationaryForLeaf = target;
    this.showStationaryLeafDialog = true;
    this.leafPage = 1;
    this.leafLimit = 10;
    this.stationaryLeafData = [];
    this.loadStationaryLeaves();
  }

  loadStationaryLeaves(): void {
    const stationaryBookId = this.selectedStationaryForLeaf?.id || this.selectedStationaryForLeaf?._id;
    if (!stationaryBookId) return;

    this.config_Service
      .getUnusedStationaries({
        page: this.leafPage,
        limit: this.leafLimit,
        filters: {
          stationaryBookId: {
            equals: stationaryBookId
          }
        },
        include: {
          status: {
            select: {
              codeValue: true
            }
          },
          stationaryBook: {
            select: {
              bookName: true
            }
          }
        }
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.stationaryLeafData = Array.isArray(response?.data?.data)
            ? response.data.data
            : Array.isArray(response?.data)
              ? response.data
              : [];
          this.leafTotalRecords = response?.data?.totalRecords ?? response?.data?.totalCount ?? this.stationaryLeafData.length;
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.stationaryLeafData = [];
          this.leafTotalRecords = 0;
          this.utilityService.showError(
            err?.error?.message ||
            this.t('errorMessages.failedToLoadStationaryLeaves', 'Failed to load stationary leaves.')
          );
          this.cdr.markForCheck();
        }
      });
  }

  onLeafPageChange(event: any): void {
    this.leafPage = (event.page ?? 0) + 1;
    this.leafLimit = event.rows ?? 10;
    this.loadStationaryLeaves();
  }

  closeStationaryLeafDialog(): void {
    this.showStationaryLeafDialog = false;
    this.stationaryLeafData = [];
    this.selectedStationaryForLeaf = null;
    this.leafPage = 1;
    this.leafLimit = 10;
    this.leafTotalRecords = 0;
    this.cdr.markForCheck();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
