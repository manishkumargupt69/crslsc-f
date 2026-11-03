import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DropdownModule } from 'primeng/dropdown';
import { TagModule } from 'primeng/tag';
import { TableModule } from 'primeng/table';
import type { ColDef, GridOptions } from 'ag-grid-community';
import {
  DuplicateDashboardUser,
  DuplicateDetailListRequest,
  DuplicateDetailListResponse,
  DuplicateSelection,
  DuplicateSummaryResponse,
  DuplicateSummaryTableRow,
  SelectOption,
  UserFolderDuplicateGroup
} from './duplicate-image-dashboard.models';
import { DuplicateImageDashboardDataService } from '@/pages/operations/duplicate-image-dashboard/duplicate-image-dashboard-data.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { CommonFunctionService } from '@/shared/services/common-function.service';

@Component({
  selector: 'app-duplicate-image-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    CardModule,
    DropdownModule,
    TagModule,
    ButtonModule,
    TableModule,
    MasterListComponent
  ],
  templateUrl: './duplicate-image-dashboard.component.html',
  styleUrl: './duplicate-image-dashboard.component.scss'
})

export class DuplicateImageDashboardComponent {
readonly translationService = inject(TranslationService);
readonly t = this.translationService.translate.bind(this.translationService);
  private readonly dataService: DuplicateImageDashboardDataService = inject(DuplicateImageDashboardDataService);
  private readonly commonFunctionService: CommonFunctionService = inject(CommonFunctionService);

  get sourceOptions(): SelectOption[] {
    return [
      { label: this.t('label.allSources', 'All Sources'), value: 'ALL' },
      { label: 'GCS', value: 'GCS' },
      { label: 'AWS', value: 'AWS' }
    ];
  }

  readonly detailTableKey = 'DUPLICATE-IMAGE-DASHBOARD';
  readonly detailColumnDefs: ColDef[] = [];
  readonly detailDefaultColDef: ColDef = {
    resizable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 120
  };
  readonly detailGridOptions: GridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: false,
      headerCheckbox: false
    }
  };

  selectedUserId = signal<string | null>(null);
  selectedFolderName = signal<string | null>(null);
  selectedSource = signal<'ALL' | 'GCS' | 'AWS'>('ALL');

  users = signal<DuplicateDashboardUser[]>([]);
  userOptions = signal<SelectOption[]>([]);
  folderOptions = signal<SelectOption[]>([]);

  userFolderGroups = signal<UserFolderDuplicateGroup[]>([]);
  private allUserFolderGroups = signal<UserFolderDuplicateGroup[]>([]);
  summaryTableRows = signal<DuplicateSummaryTableRow[]>([]);
  totalDuplicateCount = signal(0);

  detailRowData = signal<any[]>([]);
  detailTotalItems = signal(0);
  detailLastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  activeSelection = signal<DuplicateSelection | null>(null);

  isLoading = signal(true);
  isDetailCollapsed = signal(false);
  isDetailLoading = signal(false);
  private clientId: number | null = null;

  ngOnInit(): void {
    this.clientId = this.commonFunctionService.getCurrentUserClientId();
    if (this.clientId === null) {
      this.isLoading.set(false);
      return;
    }

    this.loadSummary();
  }

  onFilterChanged(): void {
    this.activeSelection.set(null);
    this.applyFilters();
  }

  clearFilters(): void {
    this.selectedUserId.set(null);
    this.selectedFolderName.set(null);
    this.selectedSource.set('ALL');
    this.activeSelection.set(null);
    this.applyFilters();
  }

  selectRow(row: DuplicateSummaryTableRow): void {
    this.activeSelection.set({
      userId: row.userId,
      userDisplay: this.formatUserDisplay(row.userName, row.userId, row.userDisplay),
      folderName: row.folderName,
      duplicateCount: row.duplicateCount
    });
    this.resetDetailListAndLoad();
  }

  onDetailPayloadChange(payload: any): void {
    this.detailLastPayload = { ...this.detailLastPayload, ...payload };
    this.loadDetails();
  }

  exportFn = (payload: any): Observable<any> => {
    return this.dataService.postDetailList(this.buildDetailRequest(payload));
  };

  trackRow(_index: number, item: DuplicateSummaryTableRow): string {
    return item.userId ? `${item.userId}_${item.folderName}` : item.folderName;
  }

  private loadSummary(): void {
    if (this.clientId === null) {
      this.isLoading.set(false);
      return;
    }

    this.isLoading.set(true);

    const filterPayload = {
      clientId: this.clientId
    };

    this.dataService.postUserFolderSummary(filterPayload).subscribe({
      next: (response: DuplicateSummaryResponse<UserFolderDuplicateGroup>) => {
        this.allUserFolderGroups.set(response.data.rows);

        const users = response.data.rows.map((item) => ({ id: item.userId, name: item.userName }));
        this.users.set(users);
        this.userOptions.set(users.map((item) => ({
          label: this.formatUserDisplay(item.name, item.id),
          value: item.id
        })));
        this.folderOptions.set(response.data.rows
          .flatMap((item) => item.folders.map((folder) => folder.folderName))
          .filter((value, index, arr) => arr.indexOf(value) === index)
          .map((item) => ({ label: item, value: item })));

        this.isLoading.set(false);
        this.applyFilters();
      },
      error: () => {
        this.allUserFolderGroups.set([]);
        this.userFolderGroups.set([]);
        this.summaryTableRows.set([]);
        this.totalDuplicateCount.set(0);
        this.isLoading.set(false);
        this.detailRowData.set([]);
        this.detailTotalItems.set(0);
      }
    });
  }

  private applyFilters(): void {
    let filtered = this.allUserFolderGroups();

    if (this.selectedUserId()) {
      filtered = filtered.filter((g) => g.userId === this.selectedUserId());
    }

    if (this.selectedFolderName()) {
      filtered = filtered
        .map((g) => ({ ...g, folders: g.folders.filter((f) => f.folderName === this.selectedFolderName()) }))
        .filter((g) => g.folders.length > 0);
    }

    if (this.selectedSource() !== 'ALL') {
      filtered = filtered
        .map((g) => ({ ...g, folders: g.folders.filter((f) => (f as any).source === this.selectedSource()) }))
        .filter((g) => g.folders.length > 0);
    }

    this.userFolderGroups.set(filtered);

    const summaryTableRows = filtered.flatMap((userGroup) =>
      userGroup.folders.map((folder, folderIndex): DuplicateSummaryTableRow => ({
        ...folder,
        userId: userGroup.userId,
        userName: userGroup.userName,
        userDisplay: this.formatUserDisplay(userGroup.userName, userGroup.userId, userGroup.userDisplay),
        showUserCell: folderIndex === 0,
        userRowSpan: userGroup.folders.length
      }))
    );
    this.summaryTableRows.set(summaryTableRows);

    this.totalDuplicateCount.set(summaryTableRows.reduce(
      (sum, row) => sum + (row.duplicateCount || 0), 0
    ));

    this.detailRowData.set([]);
    this.detailTotalItems.set(0);
  }

  private resetDetailListAndLoad(): void {
    this.detailLastPayload = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
    this.loadDetails();
  }

  private loadDetails(): void {
    if (!this.activeSelection() || this.clientId === null) {
      this.detailRowData.set([]);
      this.detailTotalItems.set(0);
      return;
    }

    this.isDetailLoading.set(true);
    this.dataService.postDetailList(this.buildDetailRequest()).subscribe({
      next: (response: DuplicateDetailListResponse) => {
        this.detailRowData.set(response.data.data || []);
        this.detailTotalItems.set(response.data.totalRecords || 0);
        this.detailLastPayload = {
          ...this.detailLastPayload,
          page: response.data.currentPage || this.detailLastPayload.page
        };
        this.isDetailLoading.set(false);
      },
      error: () => {
        this.detailRowData.set([]);
        this.detailTotalItems.set(0);
        this.isDetailLoading.set(false);
      }
    });
  }

  private buildDetailRequest(extra: any = {}): DuplicateDetailListRequest {
    const activeSelection = this.activeSelection();
    const resolvedSearch = extra.search ?? this.detailLastPayload.search;
    const resolvedFilters = extra.filters ?? this.detailLastPayload.filters;

    const request: DuplicateDetailListRequest = {
      detailFilter: {
        userId: activeSelection?.userId || '',
        folderName: activeSelection?.folderName || '',
      },
      page: extra.page || this.detailLastPayload.page || 1,
      limit: extra.limit || this.detailLastPayload.limit || 25,
      sortBy: extra.sortBy || this.detailLastPayload.sortBy,
      sortOrder: extra.sortOrder || this.detailLastPayload.sortOrder || 'desc',
      ...extra
    };

    if (resolvedSearch) {
      request.search = this.toSearchPayload(resolvedSearch);
    } else {
      delete request.search;
    }

    if (resolvedFilters && Object.keys(resolvedFilters).length > 0) {
      request.filters = resolvedFilters;
    } else {
      delete request.filters;
    }

    return request;
  }

  private toSearchPayload(search: unknown): string | Record<string, string> {
    if (typeof search === 'object' && search !== null) {
      return search as Record<string, string>;
    }

    const value = String(search || '').trim();
    if (!value) {
      return '';
    }

    return { name: value };
  }

  private formatUserDisplay(userName?: string, userId?: string, existingDisplay?: string): string {
    if (userName && userId) {
      return `${userName} (${userId})`;
    }

    if (existingDisplay) {
      return existingDisplay;
    }

    return userName || userId || '';
  }
}





