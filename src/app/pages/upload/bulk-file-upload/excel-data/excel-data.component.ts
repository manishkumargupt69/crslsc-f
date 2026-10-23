import { Component, OnInit, ViewChild, TemplateRef } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { UtilityService } from '@/layout/service/utility.service';
import { UploadService } from '../../upload.service';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { AutofocusDirective } from '@/shared/directives/autofocus.directive';

@Component({
  selector: 'app-excel-data',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    InputTextModule,
    FormsModule,
    DialogModule,
    TooltipModule,
    SortableFilterTableComponent,
    AutofocusDirective,
  ],
  templateUrl: './excel-data.component.html',
  styleUrl: './excel-data.component.scss'
})
export class ExcelDataComponent implements OnInit {

  tableData: any[] = [];
  filteredTableData: any[] = [];
  selectedFilter: 'ALL' | 'SUCCESS' | 'ERROR' = 'ALL';
  tableColumns: SortableFilterColumn[] = [];
  dataColumns: { field: string; header: string }[] = [];
  globalFilterFields: string[] = [];
  isMultiSheet = false;
  sheetNames: string[] = [];
  activeSheet = '';
  sheetsRawDataMap: { [sheetName: string]: any[] } = {};
  sheetsTableDataMap: { [sheetName: string]: any[] } = {};
  sheetCountsMap: { [sheetName: string]: { total: number; success: number; error: number } } = {};

  @ViewChild('dataCellTpl') dataCellTpl!: TemplateRef<any>;
  @ViewChild('statusTpl') statusTpl!: TemplateRef<any>;
  @ViewChild('errorMsgTpl') errorMsgTpl!: TemplateRef<any>;

  isSubmitting = false;
  tempId = '';
  totalRecords = 0;
  successCount = 0;
  errorCount = 0;

  showErrorDialog = false;
  errorRows: any[] = [];
  currentErrorIndex = 0;
  isDialogEditing = false;
  isDialogSaving = false;
  dialogEditBuffer: any = {};

  constructor(
    private router: Router,
    private uploadService: UploadService,
    private utilityService: UtilityService
  ) {
    const nav = this.router.getCurrentNavigation();
    const state = nav?.extras?.state || history.state;
    const rawData = state?.['rawData'] || [];
    this.tempId = state?.['tempId'] || '';
    this.totalRecords = state?.['totalRecords'] || 0;
    this.successCount = state?.['successCount'] || 0;
    this.errorCount = state?.['errorCount'] || 0;
    this.initSheets(rawData);
  }

  ngOnInit(): void { }

  get cellTemplates(): { [key: string]: TemplateRef<any> } {
    const map: { [key: string]: TemplateRef<any> } = {};
    if (this.dataCellTpl) {
      this.dataColumns.forEach(col => {
        map[col.field] = this.dataCellTpl;
      });
    }
    if (this.statusTpl) map['status'] = this.statusTpl;
    if (this.errorMsgTpl) map['errorMessage'] = this.errorMsgTpl;
    return map;
  }

  capitalizeFirst(text: string): string {
    if (!text) return text;
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  initSheets(rawData: any): void {
    this.sheetsRawDataMap = {};
    this.sheetsTableDataMap = {};
    this.sheetCountsMap = {};
    this.sheetNames = [];

    if (Array.isArray(rawData)) {
      this.isMultiSheet = false;
      this.activeSheet = '';
      this.loadRows(rawData);
      return;
    }

    if (rawData && typeof rawData === 'object') {
      this.sheetNames = Object.keys(rawData).filter(key => Array.isArray(rawData[key]));
      this.isMultiSheet = this.sheetNames.length > 1 || !!rawData['isMultiSheet'];

      this.sheetNames.forEach(sheetKey => {
        this.sheetsRawDataMap[sheetKey] = rawData[sheetKey] || [];
        this.prepareSheetTableData(sheetKey);
      });

      this.activeSheet = this.sheetNames[0] || '';
      if (this.activeSheet) {
        this.loadSheetData(this.activeSheet);
      }
    }
  }

  private loadRows(rawRows: any[]): void {
    this.tableData = this.buildTableRows(rawRows);
    this.errorRows = this.tableData.filter(r => r.errorMessage);
    this.totalRecords = this.tableData.length;
    this.errorCount = this.errorRows.length;
    this.successCount = Math.max(0, this.totalRecords - this.errorCount);
    this.buildColumns(rawRows);
    this.selectedFilter = this.errorCount > 0 ? 'ERROR' : 'ALL';
    this.updateFilteredData();
  }

  private prepareSheetTableData(sheetKey: string): void {
    const rawRows = this.sheetsRawDataMap[sheetKey] || [];
    const sortedRows = this.buildTableRows(rawRows);
    this.sheetsTableDataMap[sheetKey] = sortedRows;
    const errCount = sortedRows.filter(r => r.errorMessage).length;
    const totCount = sortedRows.length;
    const succCount = Math.max(0, totCount - errCount);
    this.sheetCountsMap[sheetKey] = { total: totCount, success: succCount, error: errCount };
  }

  private normalizeValue(val: any, isKnownBoolean = false, isKnownNumber = false): any {
    if (val === null || val === undefined) return val;
    if (typeof val === 'boolean') return val;

    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (/^true$/i.test(trimmed)) return true;
      if (/^false$/i.test(trimmed)) return false;

      if (isKnownBoolean) {
        if (/^(yes|y|1)$/i.test(trimmed)) return true;
        if (/^(no|n|0)$/i.test(trimmed)) return false;
      }

      if (isKnownNumber && trimmed !== '' && !isNaN(Number(trimmed))) {
        return Number(trimmed);
      }
    }

    if (isKnownBoolean && typeof val === 'number') {
      if (val === 1) return true;
      if (val === 0) return false;
    }

    return val;
  }

  private sanitizeRowData(data: Record<string, any>, referenceRow?: Record<string, any>): Record<string, any> {
    if (!data || typeof data !== 'object') return data;
    const sanitized: Record<string, any> = {};
    for (const key of Object.keys(data)) {
      if (key === 'errorMessage' || key === 'rowIndex' || key === '_originalData' || key === '_modifiedFields') {
        continue;
      }
      const isKnownBool = typeof referenceRow?.[key] === 'boolean';
      const isKnownNum = typeof referenceRow?.[key] === 'number';
      sanitized[key] = this.normalizeValue(data[key], isKnownBool, isKnownNum);
    }
    return sanitized;
  }

  private buildTableRows(rawRows: any[]): any[] {
    if (!rawRows || !rawRows.length) return [];

    const allKeysSet = new Set<string>();
    rawRows.forEach(item => {
      if (item.data && typeof item.data === 'object') {
        Object.keys(item.data).forEach(k => {
          if (!k.endsWith('Id')) allKeysSet.add(k);
        });
      }
    });
    const filteredKeys = Array.from(allKeysSet);

    const allRows = rawRows.map(item => {
      const filteredData: any = {};
      filteredKeys.forEach(key => {
        filteredData[key] = this.normalizeValue(item.data?.[key]);
      });
      return {
        ...filteredData,
        errorMessage: item.errorMessage,
        rowIndex: item.rowIndex
      };
    });

    return [
      ...allRows.filter(r => r.errorMessage),
      ...allRows.filter(r => !r.errorMessage)
    ];
  }

  private buildColumns(rawRows: any[]): void {
    const allKeysSet = new Set<string>();
    rawRows.forEach(item => {
      if (item.data && typeof item.data === 'object') {
        Object.keys(item.data).forEach(k => {
          if (!k.endsWith('Id')) allKeysSet.add(k);
        });
      }
    });
    const filteredKeys = Array.from(allKeysSet);

    this.dataColumns = filteredKeys.map(key => ({ field: key, header: this.capitalizeFirst(key) }));
    this.globalFilterFields = [...this.dataColumns.map(c => c.field), 'errorMessage'];

    const dynamicCols: SortableFilterColumn[] = filteredKeys.map(key => ({
      key: key,
      header: this.capitalizeFirst(key),
      minWidth: '90px'
    }));

    this.tableColumns = [
      {
        key: 'rowIndex',
        header: 'Row Index',
        minWidth: '85px',
        align: 'center',
        getValue: (row: any) => row.rowIndex != null ? String(row.rowIndex) : '-'
      },
      ...dynamicCols,
      {
        key: 'status',
        header: 'Status',
        minWidth: '90px',
        getValue: (row: any) => row.errorMessage ? 'Failed' : 'Success'
      },
      {
        key: 'errorMessage',
        header: 'Error Message',
        minWidth: '110px',
        getValue: (row: any) => row.errorMessage || '-'
      }
    ];
  }

  loadSheetData(sheetKey: string): void {
    if (this.editingCell) {
      this.cancelInlineEdit();
    }
    this.stagedBatchRows = [];
    this.activeSheet = sheetKey;

    this.tableData = this.sheetsTableDataMap[sheetKey] || [];
    this.errorRows = this.tableData.filter(r => r.errorMessage);
    const counts = this.sheetCountsMap[sheetKey] || { total: 0, success: 0, error: 0 };
    this.totalRecords = counts.total;
    this.errorCount = counts.error;
    this.successCount = counts.success;

    const rawRows = this.sheetsRawDataMap[sheetKey] || [];
    this.buildColumns(rawRows);
    this.selectedFilter = this.errorCount > 0 ? 'ERROR' : 'ALL';
    this.updateFilteredData();
  }

  get exportFileName(): string {
    const sheetPrefix = this.isMultiSheet && this.activeSheet ? `${this.activeSheet}-` : '';
    if (this.selectedFilter === 'SUCCESS') return `${sheetPrefix}excel-upload-valid-data`;
    if (this.selectedFilter === 'ERROR') return `${sheetPrefix}excel-upload-error-data`;
    return `${sheetPrefix}excel-upload-all-data`;
  }

  setFilter(filter: 'ALL' | 'SUCCESS' | 'ERROR'): void {
    this.selectedFilter = filter;
    this.updateFilteredData();
  }

  updateFilteredData(): void {
    if (this.selectedFilter === 'SUCCESS') {
      this.filteredTableData = this.tableData.filter(r => !r.errorMessage);
    } else if (this.selectedFilter === 'ERROR') {
      this.filteredTableData = this.tableData.filter(r => !!r.errorMessage);
    } else {
      this.filteredTableData = [...this.tableData];
    }
  }

  openErrorDialog(row: any, startInEditMode = false): void {
    const idx = this.errorRows.findIndex(r => r.rowIndex === row.rowIndex);
    this.currentErrorIndex = idx >= 0 ? idx : 0;
    this.isDialogEditing = false;
    this.isDialogSaving = false;
    if (startInEditMode) this.startDialogEdit();
    this.showErrorDialog = true;
  }

  onDelete(row: any): void {
    const payload: any = { rowIndexes: [row.rowIndex] };
    if (this.isMultiSheet && this.activeSheet) {
      payload.sheetName = this.activeSheet;
    }
    this.uploadService.deleteTempData(this.tempId, payload).subscribe({
      next: (res: any) => {
        this.tableData = this.tableData.filter(r => r.rowIndex !== row.rowIndex);
        if (this.isMultiSheet && this.activeSheet) {
          this.sheetsTableDataMap[this.activeSheet] = this.tableData;
        }
        this.errorRows = this.tableData.filter(r => r.errorMessage);
        this.totalRecords = Math.max(0, this.totalRecords - 1);
        this.errorCount = Math.max(0, this.errorCount - 1);
        this.successCount = Math.max(0, this.totalRecords - this.errorCount);
        if (this.isMultiSheet && this.activeSheet) {
          this.sheetCountsMap[this.activeSheet] = {
            total: this.totalRecords,
            success: this.successCount,
            error: this.errorCount
          };
        }
        this.updateFilteredData();
        this.utilityService.showSuccess(res?.message);
      },
      error: (err: any) => this.utilityService.showError(err?.error?.message)
    });
  }

  private syncRowUpdate(rowIndex: number, updatedRow: any): void {
    const tIdx = this.tableData.findIndex(r => r.rowIndex === rowIndex);
    if (tIdx !== -1) {
      this.tableData[tIdx] = { ...updatedRow };
      this.tableData = [...this.tableData]; // update reference to trigger signal in child table
    }
    this.sheetsTableDataMap[this.activeSheet] = this.tableData;
    this.errorRows = this.tableData.filter(r => r.errorMessage);
    this.errorCount = this.errorRows.length;
    this.successCount = this.tableData.filter(r => !r.errorMessage).length;
    this.totalRecords = this.tableData.length;
    this.sheetCountsMap[this.activeSheet] = {
      total: this.totalRecords,
      success: this.successCount,
      error: this.errorCount
    };
    this.updateFilteredData();
  }

  startDialogEdit(): void {
    const row = this.errorRows[this.currentErrorIndex];
    // copy only the data fields (exclude meta)
    const { errorMessage, rowIndex, _originalData, _modifiedFields, ...dataFields } = row;
    this.dialogEditBuffer = { ...dataFields };
    this.isDialogEditing = true;
  }

  cancelDialogEdit(): void {
    this.dialogEditBuffer = {};
    this.isDialogEditing = false;
  }

  onDialogSave(): void {
    const row = this.errorRows[this.currentErrorIndex];
    const { errorMessage, rowIndex, ..._ } = row;

    const sanitizedData = this.sanitizeRowData(this.dialogEditBuffer, row);

    const payload: any = {
      rows: [{ rowIndex, data: sanitizedData }]
    };
    if (this.isMultiSheet && this.activeSheet) {
      payload.sheetName = this.activeSheet;
    }

    this.isDialogSaving = true;

    this.uploadService.updateTempData(payload, this.tempId).subscribe({
      next: (res: any) => {
        this.isDialogSaving = false;
        const result = res?.data?.results?.[0];

        if (result?.status === 'error') {
          // API still returns error — update errorMessage in both arrays
          this.utilityService.showError(result?.error || res?.message);
          this.syncRowUpdate(rowIndex, {
            ...sanitizedData,
            errorMessage: result?.error || row.errorMessage,
            rowIndex
          });
          this.isDialogEditing = false;
          this.dialogEditBuffer = {};
          return;
        }

        // Success — error is fixed, remove from errorRows
        this.utilityService.showSuccess(res?.message);
        this.syncRowUpdate(rowIndex, {
          ...sanitizedData,
          errorMessage: null, // cleared
          rowIndex
        });

        this.isDialogEditing = false;
        this.dialogEditBuffer = {};

        // if no more error rows, close dialog
        if (this.errorRows.length === 0) {
          this.showErrorDialog = false;
          return;
        }

        // stay in dialog, adjust index if needed
        if (this.currentErrorIndex >= this.errorRows.length) {
          this.currentErrorIndex = this.errorRows.length - 1;
        }
      },
      error: (err: any) => {
        this.isDialogSaving = false;
        this.utilityService.showError(err?.error?.message);
      }
    });
  }

  // ── Delete inside dialog ──────────────────────────────────
  onDialogDelete(): void {
    const row = this.errorRows[this.currentErrorIndex];
    const payload: any = { rowIndexes: [row.rowIndex] };
    if (this.isMultiSheet && this.activeSheet) {
      payload.sheetName = this.activeSheet;
    }

    this.isDialogSaving = true;

    this.uploadService.deleteTempData(this.tempId, payload).subscribe({
      next: (res: any) => {
        this.isDialogSaving = false;
        this.utilityService.showSuccess(res?.message);

        // remove from tableData and errorRows
        this.tableData = this.tableData.filter(r => r.rowIndex !== row.rowIndex);
        this.sheetsTableDataMap[this.activeSheet] = this.tableData;
        this.errorRows = this.tableData.filter(r => r.errorMessage);
        this.totalRecords = Math.max(0, this.totalRecords - 1);
        this.errorCount = Math.max(0, this.errorCount - 1);
        this.successCount = Math.max(0, this.totalRecords - this.errorCount);
        this.sheetCountsMap[this.activeSheet] = {
          total: this.totalRecords,
          success: this.successCount,
          error: this.errorCount
        };
        this.updateFilteredData();

        if (this.errorRows.length === 0) {
          this.showErrorDialog = false;
          return;
        }

        if (this.currentErrorIndex >= this.errorRows.length) {
          this.currentErrorIndex = this.errorRows.length - 1;
        }
      },
      error: (err: any) => {
        this.isDialogSaving = false;
        this.utilityService.showError(err?.error?.message);
      }
    });
  }

  // ── Prev / Next ───────────────────────────────────────────
  prevError(): void {
    if (this.isDialogEditing) this.cancelDialogEdit();
    if (this.currentErrorIndex > 0) this.currentErrorIndex--;
  }

  nextError(): void {
    if (this.isDialogEditing) this.cancelDialogEdit();
    if (this.currentErrorIndex < this.errorRows.length - 1) this.currentErrorIndex++;
  }

  onDialogHide(): void {
    this.isDialogEditing = false;
    this.isDialogSaving = false;
    this.dialogEditBuffer = {};
  }

  // ── Inline Cell Double-Click Editing ──────────────────────
  editingCell: { rowIndex: number; key: string } | null = null;
  editingValue: string = '';

  isEditingCell(rowIndex: number, key: string): boolean {
    return this.editingCell?.rowIndex === rowIndex && this.editingCell?.key === key;
  }

  startInlineEdit(row: any, key: string, event?: MouseEvent): void {
    if (event) {
      event.stopPropagation();
    }
    if (!row || row.rowIndex == null) return;

    // If another cell is being edited, save it first
    if (this.editingCell) {
      const prevRow = this.tableData.find(r => r.rowIndex === this.editingCell?.rowIndex);
      if (prevRow) {
        this.saveInlineEdit(prevRow, this.editingCell.key);
      }
    }

    this.editingCell = { rowIndex: row.rowIndex, key };
    this.editingValue = row[key] != null ? String(row[key]) : '';
  }

  cancelInlineEdit(): void {
    this.editingCell = null;
    this.editingValue = '';
  }

  onInputBlur(row: any, key: string): void {
    setTimeout(() => {
      if (this.isEditingCell(row?.rowIndex, key)) {
        this.saveInlineEdit(row, key);
      }
    }, 120);
  }

  saveInlineEdit(row: any, key: string): void {
    if (!row || !this.isEditingCell(row.rowIndex, key)) return;

    const rowIndex = row.rowIndex;
    const newVal = this.editingValue.trim();
    const currentVal = String(row[key] ?? '').trim();

    this.editingCell = null;
    this.editingValue = '';

    if (newVal === currentVal) {
      return;
    }

    const tIdx = this.tableData.findIndex(r => r.rowIndex === rowIndex);
    if (tIdx === -1) return;

    const existingRow = this.tableData[tIdx];
    const isKnownBool = typeof existingRow[key] === 'boolean';
    const isKnownNum = typeof existingRow[key] === 'number';
    const normalizedVal = this.normalizeValue(newVal, isKnownBool, isKnownNum);

    const backupData = existingRow._originalData || { ...existingRow };
    const existingModified = existingRow._modifiedFields || [];
    const combinedModified = Array.from(new Set([...existingModified, key]));

    const updatedRow = {
      ...existingRow,
      [key]: normalizedVal,
      _originalData: backupData,
      _modifiedFields: combinedModified
    };

    this.tableData[tIdx] = updatedRow;

    // Build full data payload for this row
    const rowData: any = {};
    this.dataColumns.forEach(col => {
      rowData[col.field] = updatedRow[col.field];
    });

    const sanitizedRowData = this.sanitizeRowData(rowData, existingRow);

    const stagedIdx = this.stagedBatchRows.findIndex(b => b.rowIndex === rowIndex);
    if (stagedIdx !== -1) {
      this.stagedBatchRows[stagedIdx] = {
        rowIndex,
        data: sanitizedRowData,
        modifiedFields: combinedModified
      };
    } else {
      this.stagedBatchRows.push({
        rowIndex,
        data: sanitizedRowData,
        modifiedFields: combinedModified
      });
    }

    this.tableData = [...this.tableData];
    this.updateFilteredData();
  }

  // ── Corrected Excel Upload & Proceed Fix Errors Flow ──────
  stagedBatchRows: { rowIndex: number; data: any; modifiedFields: string[] }[] = [];
  isSavingStaged = false;

  triggerExcelUpload(fileInput: HTMLInputElement): void {
    fileInput.click();
  }

  onExcelFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e: any) => {
      import('xlsx').then(XLSX => {
        try {
          const buffer = new Uint8Array(e.target.result);
          const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

          let targetSheetName = workbook.SheetNames[0];
          if (this.isMultiSheet && this.activeSheet) {
            const matchingName = workbook.SheetNames.find(
              name => name.trim().toLowerCase() === this.activeSheet.trim().toLowerCase()
            );
            if (matchingName) {
              targetSheetName = matchingName;
            }
          }
          const sheet = workbook.Sheets[targetSheetName];
          const rawRows: any[] = XLSX.utils.sheet_to_json(sheet, { raw: false, defval: '' });

          if (!rawRows.length) {
            this.utilityService.showError('The uploaded Excel file is empty.');
            input.value = '';
            return;
          }

          const batchRows: { rowIndex: number; data: any; modifiedFields: string[] }[] = [];

          for (const rawRow of rawRows) {
            const rowIndex = this.extractRowIndex(rawRow);
            if (rowIndex == null) continue;

            const existingRow = this.tableData.find(r => r.rowIndex === rowIndex);
            if (!existingRow) continue;

            const updatedData: any = {};
            const modifiedFields: string[] = [];

            this.dataColumns.forEach(col => {
              const uploadedVal = this.getUploadedValue(rawRow, col);
              if (uploadedVal !== undefined) {
                const isKnownBool = typeof existingRow[col.field] === 'boolean';
                const isKnownNum = typeof existingRow[col.field] === 'number';
                const normalizedVal = this.normalizeValue(uploadedVal, isKnownBool, isKnownNum);
                updatedData[col.field] = normalizedVal;

                const oldValStr = String(existingRow[col.field] ?? '').trim().toLowerCase();
                const newValStr = String(normalizedVal ?? '').trim().toLowerCase();
                if (oldValStr !== newValStr) {
                  modifiedFields.push(col.field);
                }
              } else {
                updatedData[col.field] = existingRow[col.field];
              }
            });

            if (modifiedFields.length > 0) {
              const sanitized = this.sanitizeRowData(updatedData, existingRow);
              batchRows.push({ rowIndex, data: sanitized, modifiedFields });
            }
          }

          input.value = '';

          if (batchRows.length === 0) {
            this.utilityService.showError("No modified rows matching 'Row Index' were found in the uploaded file.");
            return;
          }

          // Apply staged changes locally for UI diff display
          batchRows.forEach(bRow => {
            const tIdx = this.tableData.findIndex(r => r.rowIndex === bRow.rowIndex);
            if (tIdx !== -1) {
              const existingRow = this.tableData[tIdx];
              // Backup original data if not already backed up
              const backupData = existingRow._originalData || { ...existingRow };
              const existingModified = existingRow._modifiedFields || [];
              const combinedModified = Array.from(new Set([...existingModified, ...bRow.modifiedFields]));

              this.tableData[tIdx] = {
                ...existingRow,
                ...bRow.data,
                _originalData: backupData,
                _modifiedFields: combinedModified
              };
            }
          });

          this.stagedBatchRows = batchRows;
          this.tableData = [...this.tableData];
          this.updateFilteredData();

          this.utilityService.showSuccess(
            `Loaded ${batchRows.length} modified row(s) from Excel. Review the diff highlighted below and click 'Proceed Fix Errors' to submit.`
          );

        } catch (err: any) {
          input.value = '';
          this.utilityService.showError('Failed to parse the uploaded Excel file.');
        }
      });
    };
    reader.readAsArrayBuffer(file);
  }

  proceedFixErrors(): void {
    if (!this.stagedBatchRows.length || this.isSavingStaged) return;

    this.isSavingStaged = true;
    const payload: any = {
      rows: this.stagedBatchRows.map(b => {
        const existingRow = this.tableData.find(r => r.rowIndex === b.rowIndex);
        return {
          rowIndex: b.rowIndex,
          data: this.sanitizeRowData(b.data, existingRow)
        };
      })
    };
    if (this.isMultiSheet && this.activeSheet) {
      payload.sheetName = this.activeSheet;
    }

    this.uploadService.updateTempData(payload, this.tempId).subscribe({
      next: (res: any) => {
        this.isSavingStaged = false;
        const resultsList = res?.data?.results || [];

        this.stagedBatchRows.forEach(bRow => {
          const bResult = resultsList.find((r: any) => r.rowIndex === bRow.rowIndex);
          const isErr = bResult?.status === 'error';
          const newErrMsg = isErr ? (bResult?.error || 'Validation failed') : null;

          const tIdx = this.tableData.findIndex(r => r.rowIndex === bRow.rowIndex);
          if (tIdx !== -1) {
            const existingRow = this.tableData[tIdx];
            this.tableData[tIdx] = {
              ...existingRow,
              errorMessage: newErrMsg,
              _originalData: undefined // Clear backup after successful save
            };
          }
        });

        this.sheetsTableDataMap[this.activeSheet] = this.tableData;
        this.stagedBatchRows = [];
        this.tableData = [...this.tableData];
        this.errorRows = this.tableData.filter(r => r.errorMessage);
        this.errorCount = this.errorRows.length;
        this.successCount = this.tableData.filter(r => !r.errorMessage).length;
        this.totalRecords = this.tableData.length;
        this.sheetCountsMap[this.activeSheet] = {
          total: this.totalRecords,
          success: this.successCount,
          error: this.errorCount
        };
        this.updateFilteredData();

        this.utilityService.showSuccess(res?.message || 'Fixed errors submitted successfully.');
      },
      error: (err: any) => {
        this.isSavingStaged = false;
        this.utilityService.showError(err?.error?.message || 'Failed to update temp data from file.');
      }
    });
  }

  discardStagedChanges(): void {
    if (!this.stagedBatchRows.length) return;

    this.stagedBatchRows.forEach(bRow => {
      const tIdx = this.tableData.findIndex(r => r.rowIndex === bRow.rowIndex);
      if (tIdx !== -1) {
        const row = this.tableData[tIdx];
        if (row._originalData) {
          this.tableData[tIdx] = {
            ...row._originalData,
            _modifiedFields: undefined,
            _originalData: undefined
          };
        } else {
          row._modifiedFields = undefined;
        }
      }
    });

    this.tableData = [...this.tableData];
    this.stagedBatchRows = [];
    this.updateFilteredData();
    this.utilityService.showInfo('Staged Excel diff changes discarded.');
  }

  private extractRowIndex(row: any): number | null {
    for (const key of Object.keys(row)) {
      const cleanKey = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      if (cleanKey === 'rowindex' || cleanKey === 'rowid' || cleanKey === 'uniqueid' || cleanKey === 'index') {
        const val = parseInt(row[key], 10);
        if (!isNaN(val)) return val;
      }
    }
    return null;
  }

  private getUploadedValue(rawRow: any, col: { field: string; header: string }): any {
    for (const key of Object.keys(rawRow)) {
      const cleanKey = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanField = col.field.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanHeader = col.header.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

      if (cleanKey === cleanField || cleanKey === cleanHeader) {
        return rawRow[key];
      }
    }
    return undefined;
  }

}
