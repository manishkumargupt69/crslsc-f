import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { primeNgModules } from '@/importPrimeNg';
import { MasterListComponent, MasterListEditConfig } from '@/shared/master-list.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { EXTERNAL_JOB_SHEET_ENDPOINTS } from '@/apiEndPoint';
import { ExternalJobSheetService } from './external-job-sheet.service';
import { ExtJsPdfUploadModalComponent } from './pdf-upload-modal/pdf-upload-modal.component';
import { forkJoin } from 'rxjs';
import type { ColDef } from 'ag-grid-community';

@Component({
  selector: 'app-external-job-sheet-managment',
  standalone: true,
  imports: [
    MasterListComponent, ConfirmDialogModule, CommonModule, FormsModule,
    primeNgModules, ExtJsPdfUploadModalComponent
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './external-job-sheet-managment.component.html',
  styleUrl: './external-job-sheet-managment.component.scss',
})
export class ExternalJobSheetManagmentComponent implements OnInit {
  private router = inject(Router);
  private service = inject(ExternalJobSheetService);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  readonly t = inject(TranslationService).translate.bind(inject(TranslationService));

  @ViewChild('pdfModal') pdfModal!: ExtJsPdfUploadModalComponent;

  readonly tableKey = 'EXTERNAL-JOB-SHEET';

  readonly printConfig = {
    endPoint: EXTERNAL_JOB_SHEET_ENDPOINTS.GET_DETAIL,
    print: true,
  };

  readonly editConfig: MasterListEditConfig = {
    apiEndpoint: EXTERNAL_JOB_SHEET_ENDPOINTS.UPDATE,
    httpMethod: 'PUT',
  };

  // ── Table State ───────────────────────────────────────────────────────────
  rowData: any[] = [];
  totalItems = 0;
  columnDefs: ColDef[] = [];
  lastPayload: any = {
    page: 1, limit: 20, search: '', sortBy: '', sortOrder: '',
    include: { status: { select: { codeValue: true } } }
  };

  selectedRow: any = null;

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.getData(this.lastPayload);
  }

  // ── Data ──────────────────────────────────────────────────────────────────
  getData(payload: any): void {
    const finalPayload = {
      page:    payload.page,
      limit:   payload.limit,
      sortBy:  payload.sortBy  || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      search:  payload.search,
      filters: payload.filters || {},
      include: { status: { select: { codeValue: true } } },
    };
    this.service.getAll(finalPayload).subscribe({
      next: (response: any) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      },
      error: () => this.utilityService.showError(this.t('errorMessages.loadFailed', 'Failed to load records.'))
    });
  }

  exportFn = (payload: any) => {
    return this.service.getAll({
      ...payload,
      sortBy: payload.sortBy || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      include: { status: { select: { codeValue: true } } },
    });
  };

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  // ── CRUD Actions ──────────────────────────────────────────────────────────
  onAddAction(): void {
    this.router.navigate(['/fleet-maintenance/external-job-sheet/form'], {
      info: { initialValue: {}, returnUrl: this.router.url }
    } as any);
  }

  onEditAction(item: any): void {
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected?.id) return;
    this.router.navigate(['/fleet-maintenance/external-job-sheet/form', selected.id], {
      info: { initialValue: selected, returnUrl: this.router.url, viewOnly: false }
    } as any);
  }

  onViewAction(item: any): void {
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected?.id) return;
    this.router.navigate(['/fleet-maintenance/external-job-sheet/form', selected.id], {
      info: { initialValue: selected, returnUrl: this.router.url, viewOnly: true }
    } as any);
  }

  onDeleteAction(item: any): void {
    const selected = Array.isArray(item) ? item : [item];
    const ids = selected.map((i: any) => (typeof i === 'string' ? i : i?.id)).filter(Boolean);
    if (!ids.length) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: ids.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        forkJoin(ids.map((id: string) => this.service.delete(id))).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      }
    });
  }

  // ── PDF Upload ────────────────────────────────────────────────────────────
  openPdfUpload(): void {
    this.pdfModal.open();
  }
}

