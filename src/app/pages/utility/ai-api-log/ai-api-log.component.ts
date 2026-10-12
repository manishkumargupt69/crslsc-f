import { Component, inject, OnDestroy, OnInit, Pipe, PipeTransform } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MasterListComponent } from '@/shared/master-list.component';
import { CommonModule } from '@angular/common';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ButtonModule } from 'primeng/button';
import { AiUtilityService } from '@/pages/utility/aiUtility.service';
import { UtilityService } from '../../../layout/service/utility.service';
import { Subject } from 'rxjs';
import { primeNgModules } from '@/importPrimeNg';

@Pipe({ name: 'underscoreToSpace', standalone: true })
export class UnderscoreToSpacePipe implements PipeTransform {
  transform(value: string): string {
    return value ? value.replace(/_/g, ' ') : value;
  }
}

@Component({
  selector: 'app-ai-api-log',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    CommonModule,
    TooltipModule,
    ProgressSpinnerModule,
    ButtonModule,
    UnderscoreToSpacePipe,
    primeNgModules
  ],
  templateUrl: './ai-api-log.component.html',
  styleUrl: './ai-api-log.component.scss'
})
export class AiApiLogComponent implements OnInit, OnDestroy {

  private confirmationService = inject(ConfirmationService);
  private aiUtilityService = inject(AiUtilityService);
  private utilityService = inject(UtilityService);
  private destroy$ = new Subject<void>();

  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  moduleName = '';
  componentName = '';
  columnDefs: any[] = [];
  defaultColDef = { resizable: true, sortable: true, filter: true, flex: 1, minWidth: 150 };
  gridOptions = { rowSelection: { mode: 'multiRow', checkboxes: true, headerCheckbox: true } };
  exportFn = (payload: any) => this.aiUtilityService.getAiApiLog(this.buildPayload(payload));

  // Main dialog
  viewDialogVisible = false;
  selectedLog: any = null;
  showRawJson = false;
  requestEntries: { key: string; value: any }[] = [];
  responseDataEntries: { key: string; value: any }[] = [];
  requestArrayExpanded: Record<string, boolean> = {};
  responseArrayExpanded: Record<string, boolean> = {};

  // Image preview dialog
  imagePreviewVisible = false;
  previewImageUrl = '';

  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      this.moduleName = params['moduleName'] || sessionStorage.getItem('currentModule') || '';
      this.componentName = params['componentName'] || sessionStorage.getItem('currentComponent') || '';
    });
    this.getData();
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData();
  }

  getData() {
    this.aiUtilityService.getAiApiLog(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  buildPayload(extra: any = {}) {
    return { page: this.lastPayload.page, limit: this.lastPayload.limit, ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}), ...extra };
  }

  viewData(row: any) {
    if (!row?.id) {
      this.utilityService.showWarn('Please select a row');
      return;
    }
    this.selectedLog = null;
    this.showRawJson = false;
    this.requestArrayExpanded = {};
    this.responseArrayExpanded = {};
    this.viewDialogVisible = true;

    this.aiUtilityService.getDetailAiApiLog(row.id).subscribe({
      next: (response) => {
        this.selectedLog = response?.data?.data || null;
        this.requestEntries = this.getEntriesWithRecordsLast(this.selectedLog?.requestBody);
        this.responseDataEntries = this.getEntriesWithRecordsLast(this.selectedLog?.responseBody?.data);
      },
      error: () => {
        this.viewDialogVisible = false;
        this.utilityService.showError('Failed to fetch log details');
      }
    });
  }

  onDialogHide() {
    this.selectedLog = null;
    this.showRawJson = false;
    this.requestEntries = [];
    this.responseDataEntries = [];
    this.requestArrayExpanded = {};
    this.responseArrayExpanded = {};
  }

  toggleRawJson() {
    this.showRawJson = !this.showRawJson;
  }

  // ── Image Preview ────────────────────────────────────────────────

  openImagePreview(url: string) {
    this.previewImageUrl = url;
    this.imagePreviewVisible = true;
  }

  onImagePreviewHide() {
    this.previewImageUrl = '';
  }

  async downloadImage(url: string, fileName?: string) {
    if (!url) return;
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName || 'image';
      anchor.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      // Fallback: open in new tab if fetch fails (e.g. CORS)
      window.open(url, '_blank');
    }
  }

  // ── Generic Helpers ──────────────────────────────────────────────

  getEntries(data: any): { key: string; value: any }[] {
    if (!data || typeof data !== 'object') return [];
    return Object.entries(data).map(([key, value]) => ({ key, value }));
  }

  getEntriesWithRecordsLast(data: any): { key: string; value: any }[] {
    const entries = this.getEntries(data);
    return entries.sort((a, b) => {
      if (a.key === 'records' && b.key !== 'records') return 1;
      if (a.key !== 'records' && b.key === 'records') return -1;
      return 0;
    });
  }

  isObject(value: any): boolean {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  isArray(value: any): boolean {
    return Array.isArray(value);
  }

  toggleRequestArray(key: string) {
    this.requestArrayExpanded[key] = !this.requestArrayExpanded[key];
  }

  isRequestArrayExpanded(key: string): boolean {
    return !!this.requestArrayExpanded[key];
  }

  toggleResponseArray(key: string) {
    this.responseArrayExpanded[key] = !this.responseArrayExpanded[key];
  }

  isResponseArrayExpanded(key: string): boolean {
    return !!this.responseArrayExpanded[key];
  }

  formatValue(key: string, value: any): string {
    if (value === null || value === undefined) return '—';
    if (key.toLowerCase().includes('size') && typeof value === 'number') return this.formatFileSize(value);
    return String(value);
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return 'N/A';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  copyToClipboard(data: any) {
    if (!data) return;
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
  }

  onImageError(event: Event) {
    (event.target as HTMLImageElement).src = 'assets/images/image-not-found.png';
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
