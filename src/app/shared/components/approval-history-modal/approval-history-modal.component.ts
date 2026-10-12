import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  inject,
  TemplateRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TranslationService } from '@/core/i18n/translation.service';
import {
  SortableFilterTableComponent,
  SortableFilterColumn,
} from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import {
  ApprovalHistoryService,
  ApprovalHistoryConfig,
  ApprovalHistoryColumn,
} from '@/shared/services/approval-history.service';
import { firstValueFrom } from 'rxjs';

/** Default column set used when config.columns is not provided. Matches the approval API response shape. */
const DEFAULT_APPROVAL_COLUMNS: SortableFilterColumn[] = [
  { key: 'documentName', header: 'Document', sortable: true, filterable: true, minWidth: '140px' },
  { key: 'level',        header: 'Level',    sortable: true, filterable: true, minWidth: '60px', align: 'center' },
  { key: 'status',       header: 'Status',   sortable: true, filterable: true, minWidth: '90px', align: 'center' },
  { key: 'amount',       header: 'Amount',   sortable: true, filterable: false, minWidth: '90px', align: 'right',
    getValue: (row: any) => row?.amount != null ? String(row.amount) : '' },
  { key: 'approvedAmount', header: 'Approved Amt', sortable: true, filterable: false, minWidth: '110px', align: 'right',
    getValue: (row: any) => row?.approvedAmount != null ? String(row.approvedAmount) : '' },
  { key: 'createdByRole', header: 'Initiated By Role', sortable: true, filterable: true, minWidth: '140px' },
  { key: 'createdAt',    header: 'Created At', sortable: true, filterable: false, minWidth: '140px' },
  { key: 'approvedBy',   header: 'Approved By', sortable: true, filterable: true, minWidth: '120px' },
  { key: 'approvedAt',   header: 'Approved At', sortable: true, filterable: false, minWidth: '140px' },
  { key: 'rejectedBy',   header: 'Rejected By', sortable: true, filterable: true, minWidth: '120px' },
  { key: 'rejectedAt',   header: 'Rejected At', sortable: true, filterable: false, minWidth: '140px' },
  { key: 'remarks',      header: 'Remarks',  sortable: false, filterable: true, wrap: true, minWidth: '160px' },
];

/**
 * Self-contained Approval History modal.
 *
 * Accepts a `ApprovalHistoryConfig` + the selected `row` object and opens
 * a dialog with the approval history displayed in a `SortableFilterTable`.
 *
 * ── Usage ────────────────────────────────────────────────────────────────────
 *
 * ```html
 * <app-approval-history-modal
 *   [(visible)]="showApprovalHistory"
 *   [config]="approvalHistoryConfig"
 *   [row]="selectedRow">
 * </app-approval-history-modal>
 * ```
 *
 * Optionally pass a `headerTemplate` for a fully custom dialog header, or an
 * `actionTemplate` for per-row action cells in the table.
 */
@Component({
  selector: 'app-approval-history-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    DialogModule,
    ButtonModule,
    ProgressSpinnerModule,
    SortableFilterTableComponent,
  ],
  templateUrl: './approval-history-modal.component.html',
  styleUrl: './approval-history-modal.component.scss',
})
export class ApprovalHistoryModalComponent implements OnChanges {
  private readonly approvalHistoryService = inject(ApprovalHistoryService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  // ── Inputs ───────────────────────────────────────────────────────────────

  /** Full approval history configuration. */
  @Input() config?: ApprovalHistoryConfig;

  /** The currently selected row object. */
  @Input() row?: any;

  /** Controls dialog visibility (two-way bindable with `[(visible)]`). */
  @Input() visible = false;

  /**
   * Optional custom header template.
   * Context: `{ $implicit: dialogTitle: string }`.
   */
  @Input() headerTemplate?: TemplateRef<{ $implicit: string }>;

  /**
   * Optional per-row action cell template for the approval history table.
   * Context: `{ $implicit: row, origIdx: number }`.
   */
  @Input() actionTemplate?: TemplateRef<{ $implicit: any; origIdx: number }> | null;

  /**
   * Optional custom cell templates map (keyed by column key).
   */
  @Input() cellTemplates: { [key: string]: TemplateRef<any> } = {};

  // ── Outputs ──────────────────────────────────────────────────────────────

  @Output() visibleChange = new EventEmitter<boolean>();

  // ── Internal state ───────────────────────────────────────────────────────

  loading = false;
  historyData: any[] = [];
  errorMessage: string | null = null;

  get dialogTitle(): string {
    return this.config?.dialogTitle
      ?? this.t('label.approvalHistory', 'Approval History');
  }

  get tableColumns(): SortableFilterColumn[] {
    if (!this.config?.columns?.length) return DEFAULT_APPROVAL_COLUMNS;
    return this.config.columns.map((col: ApprovalHistoryColumn): SortableFilterColumn => ({
      key: col.key,
      header: col.header,
      getValue: col.getValue,
      sortable: col.sortable,
      filterable: col.filterable,
      minWidth: col.minWidth,
      align: col.align,
      wrap: col.wrap,
    }));
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────

  ngOnChanges(changes: SimpleChanges): void {
    const openedNow =
      changes['visible'] &&
      changes['visible'].currentValue === true &&
      changes['visible'].previousValue !== true;

    const rowChanged =
      changes['row'] && !changes['row'].firstChange && this.visible;

    if (openedNow || rowChanged) {
      this.loadHistory();
    }
  }

  // ── Public methods ───────────────────────────────────────────────────────

  onDialogVisibleChange(isOpen: boolean): void {
    this.visible = isOpen;
    this.visibleChange.emit(isOpen);
    if (!isOpen) {
      this.historyData = [];
      this.errorMessage = null;
      this.loading = false;
    }
  }

  // ── Private helpers ──────────────────────────────────────────────────────

  private async loadHistory(): Promise<void> {
    if (!this.config || !this.row) return;

    this.loading = true;
    this.historyData = [];
    this.errorMessage = null;
    this.cdr.markForCheck();

    try {
      const response = await firstValueFrom(
        this.approvalHistoryService.fetchHistory(this.config, this.row)
      );

      // ── 1. Custom transformer (highest priority) ─────────────────────────
      // Allows callers to handle any arbitrary response shape.
      if (this.config.responseTransformer) {
        this.historyData = this.config.responseTransformer(response) ?? [];
      }
      // ── 2. { status, data: { data: { approvals: [...] } } } ─────────────
      // ORM details API (and similar nested-double-data shapes)
      else if (Array.isArray(response?.data?.data?.approvals)) {
        this.historyData = response.data.data.approvals;
      }
      // ── 3. { data: { approvals: [...] } } ───────────────────────────────
      else if (Array.isArray(response?.data?.approvals)) {
        this.historyData = response.data.approvals;
      }
      // ── 4. { data: [{ approvals: [...] }, ...] } (array of items) ────────
      else if (response?.data && Array.isArray(response.data)) {
        const nested = response.data.flatMap((item: any) =>
          Array.isArray(item?.approvals) ? item.approvals : []
        );
        this.historyData = nested.length > 0 ? nested : response.data;
      }
      // ── 5. { approvals: [...] } ──────────────────────────────────────────
      else if (Array.isArray(response?.approvals)) {
        this.historyData = response.approvals;
      }
      // ── 6. { items: [...] } ──────────────────────────────────────────────
      else if (Array.isArray(response?.items)) {
        this.historyData = response.items;
      }
      // ── 7. Bare array ────────────────────────────────────────────────────
      else if (Array.isArray(response)) {
        this.historyData = response;
      }
      // ── 8. Fallback ──────────────────────────────────────────────────────
      else {
        this.historyData = [];
      }
    } catch (err: any) {
      console.error('[ApprovalHistoryModal] fetch error', err);
      this.errorMessage =
        err?.error?.message ??
        err?.message ??
        this.t('errorMessages.fetchFailed', 'Failed to load approval history.');
      this.historyData = [];
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }
}
