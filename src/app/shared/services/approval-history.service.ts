import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';

/** Column definition for the approval history table. */
export interface ApprovalHistoryColumn {
  key: string;
  header: string;
  getValue?: (row: any) => string;
  sortable?: boolean;
  filterable?: boolean;
  minWidth?: string;
  align?: 'left' | 'center' | 'right';
  wrap?: boolean;
}

/**
 * Configuration object for the Approval History feature on `app-master-list`.
 *
 * ── Minimal usage ────────────────────────────────────────────────────────────
 *
 * ```ts
 * approvalHistoryConfig: ApprovalHistoryConfig = {
 *   endpoint: '/approval/history/:id',
 * };
 * ```
 *
 * ── With custom payload and columns ──────────────────────────────────────────
 *
 * ```ts
 * approvalHistoryConfig: ApprovalHistoryConfig = {
 *   endpoint: '/approval/history/:id',
 *   payload: { select: { approvals: true, comments: true } },
 *   columns: [
 *     { key: 'level', header: 'Level' },
 *     { key: 'approver', header: 'Approver' },
 *     { key: 'status', header: 'Status' },
 *   ],
 * };
 * ```
 */
export interface ApprovalHistoryConfig {
  /**
   * Endpoint template. `:id` is replaced at runtime with the resolved row ID.
   * Example: `'/approval/history/:id'`
   */
  endpoint: string;

  /**
   * POST body sent to the API.
   * Defaults to `{ select: { approvals: true } }` when not provided.
   */
  payload?: Record<string, any>;

  /**
   * Optional function to extract the record ID from the selected row object.
   * Falls back to `row?.id` when omitted.
   */
  idResolver?: (row: any) => string | number;

  /**
   * Optional column definitions for the approval history table.
   * When omitted, a default set is rendered from the response data.
   */
  columns?: ApprovalHistoryColumn[];

  /**
   * Optional dialog header text.
   * Defaults to `'Approval History'`.
   */
  dialogTitle?: string;

  /**
   * Optional custom extractor function applied to the raw API response before
   * the normalization waterfall runs. Use this when your API response does not
   * match any of the built-in shapes.
   *
   * Return the **flat array of approval rows** you want displayed in the table.
   *
   * @example
   * // ORM details response: { status, data: { data: { approvals: [...] } } }
   * responseTransformer: (res) => res?.data?.data?.approvals ?? []
   *
   * @example
   * // Flat response: { approvalList: [...] }
   * responseTransformer: (res) => res?.approvalList ?? []
   */
  responseTransformer?: (response: any) => any[];
}

const DEFAULT_PAYLOAD = { select: { approvals: true } };

@Injectable({ providedIn: 'root' })
export class ApprovalHistoryService {
  private readonly apiClient = inject(ApiClientService);

  /**
   * Build the endpoint URL by replacing `:id` with the resolved row ID.
   */
  resolveEndpoint(config: ApprovalHistoryConfig, row: any): string {
    const id = config.idResolver ? config.idResolver(row) : (row?.id ?? '');
    return config.endpoint.replace(':id', String(id));
  }

  /**
   * POST to the resolved endpoint and return the observable response.
   */
  fetchHistory(config: ApprovalHistoryConfig, row: any): Observable<any> {
    const url = this.resolveEndpoint(config, row);
    const body = config.payload ?? DEFAULT_PAYLOAD;
    return this.apiClient.post<any>(url, body);
  }
}
