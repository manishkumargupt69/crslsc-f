import { CustomDropdownFilterComponent } from './filters/custom-dropdown-filter.component';
import { TmsDatePipe } from '@/shared/pipe/tms-date.pipe';
import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges, ChangeDetectorRef, effect, inject, OnDestroy, ViewChild, TemplateRef } from '@angular/core';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
import { ListStateService } from '@/shared/services/list-state.service';
import { ActionToolbarComponent } from './action-toolbar.component';
import { GlobalSearchComponent } from './global-search.component';
import { PaginationComponent } from './pagination/pagination.component';
import { AgGridModule, type ICellEditorAngularComp } from 'ag-grid-angular';
import { DatePickerModule } from 'primeng/datepicker';
import { themeQuartz } from 'ag-grid-community';
import type { GridApi, ColDef, ColumnState, ICellEditorComp, ICellEditorParams } from 'ag-grid-community';
import { CommonModule, NgIf } from '@angular/common';
import { ExportButtonsComponent } from './export-button.component';
import { ColumnSettingsComponent, ColumnSetting } from './ColumnSetting.component';
import { ColumnSettingDto } from '@/pages/master/config/config.service';
import { TableSettingDto } from '@/pages/master/config/config.service';
import { IndexedDbStoreService } from '@/core/i18n/indexeddb-store.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { SortAlwaysHeaderComponent } from './sortingIcons.components';

import type { RowSelectionOptions } from 'ag-grid-community';
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community';
import { Observable, isObservable, firstValueFrom } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { UtilityService } from '@/layout/service/utility.service';
import { DialogModule } from 'primeng/dialog';
import { primeNgModules } from "@/importPrimeNg";
import { ConfigService } from '@/pages/master/config/config.service';
import { PrintPreviewService, PrintConfig } from '@/shared/services/print-preview.service';
import { PrintPreviewModalComponent } from '@/shared/print-preview-modal/print-preview-modal.component';
import { ApprovalHistoryModalComponent } from '@/shared/components/approval-history-modal/approval-history-modal.component';
import { ApprovalHistoryConfig } from '@/shared/services/approval-history.service';
import { SortableFilterTableComponent, SortableFilterColumn } from './components/sortable-filter-table/sortable-filter-table.component';
ModuleRegistry.registerModules([AllCommunityModule]);

export interface CellEditEvent {
  row: any;
  field: string;
  newValue: any;
  oldValue: any;
  colDef: ColDef;
  gridApi: GridApi;
  node: any;
  event: any;
}

export interface MasterListEditConfig {
  /** API endpoint to call on cell edit. Can be a static string URL or a function returning URL based on (row, field, newValue) */
  apiEndpoint?: string | ((row: any, field: string, newValue: any) => string);
  /** HTTP Method to use for API call. Defaults to 'PUT' */
  httpMethod?: 'PUT' | 'PATCH' | 'POST';
  /** Custom payload mapper. Defaults to sending { id: row.id, [field]: newValue } */
  payloadMapper?: (row: any, field: string, newValue: any, oldValue: any) => any;
  /** Optional callback executed before edit/API call. Returning false (or resolving false) cancels update & reverts cell value */
  beforeEdit?: (event: CellEditEvent) => boolean | Promise<boolean> | Observable<boolean>;
  /** Alias callback for beforeEdit */
  callback?: (event: CellEditEvent) => boolean | Promise<boolean> | Observable<boolean>;
  /** Optional callback on API call success */
  onSuccess?: (response: any, event: CellEditEvent) => void;
  /** Optional callback on API call error */
  onError?: (error: any, event: CellEditEvent) => void;
}

export interface NestedTooltipParams {
  data: any;
  value?: any;
  row?: any;
  colDef?: any;
  field?: string;
  column?: any;
  params?: any;
}

export interface NestedDialogState {
  visible: boolean;
  header: string;
  rowData: any[];
  columns: SortableFilterColumn[];
  cellTemplates: { [key: string]: TemplateRef<any> };
  buttonConfigs: { [key: string]: any };
  nestedColDefs?: { [key: string]: any };
}

@Component({
  selector: 'app-date-cell-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePickerModule],
  template: `
    <div class="w-full h-full flex items-center bg-white dark:bg-gray-800 p-0 overflow-visible">
      <p-datepicker
        [(ngModel)]="dateValue"
        [showTime]="isDateTime"
        [hourFormat]="'12'"
        [showOnFocus]="false"
        dateFormat="dd-M-yy"
        [appendTo]="'body'"
        [showIcon]="true"
        [style]="{ width: '100%', height: '100%' }"
        [inputStyle]="{ width: '100%', height: '100%', padding: '2px 6px', fontSize: '12px', border: '1px solid #3b82f6', borderRadius: '4px' }"
      ></p-datepicker>
    </div>
  `
})
export class DateCellEditor implements ICellEditorAngularComp {
  params: any;
  dateValue: Date | null = null;
  initialValue: any;
  isDateTime: boolean = false;

  agInit(params: ICellEditorParams & { isDateTime?: boolean; isDate?: boolean }): void {
    this.params = params;
    this.initialValue = params.value;
    this.isDateTime = !!params.isDateTime;
    if (params.value) {
      const d = new Date(params.value);
      if (!isNaN(d.getTime())) {
        this.dateValue = d;
      }
    }
  }

  getValue(): any {
    if (!this.dateValue) return null;
    if (this.dateValue instanceof Date && !isNaN(this.dateValue.getTime())) {
      if (this.initialValue) {
        const initObj = new Date(this.initialValue);
        if (!isNaN(initObj.getTime())) {
          if (this.isDateTime) {
            if (Math.floor(initObj.getTime() / 60000) === Math.floor(this.dateValue.getTime() / 60000)) {
              return this.initialValue;
            }
          } else {
            if (
              initObj.getFullYear() === this.dateValue.getFullYear() &&
              initObj.getMonth() === this.dateValue.getMonth() &&
              initObj.getDate() === this.dateValue.getDate()
            ) {
              return this.initialValue;
            }
          }
        }
      }
      return this.dateValue.toISOString();
    }
    return this.dateValue;
  }
}

@Component({
  selector: 'app-html-tooltip',
  standalone: true,
  imports: [CommonModule],
  template: `<div [innerHTML]="value" style="max-width:480px;max-height:400px;overflow:auto;padding:8px 12px;background:var(--topbar-bg, #ffffff);color:var(--topbar-item-text-color, #333333);border:1px solid #ddd;border-radius:4px;font-size:12px;line-height:1.6;box-shadow:0 2px 8px rgba(0,0,0,.25);white-space:normal;word-break:break-word;      pointer-events: auto !important;
      user-select: text !important;
      -webkit-user-select: text !important;
      cursor: text;"></div>`,
})
export class HtmlTooltipComponent {
  value: string = '';
  agInit(params: any): void { this.value = params.value ?? ''; }
}

@Component({
  selector: 'app-master-list',
  standalone: true,
  imports: [
    AgGridModule,
    ActionToolbarComponent,
    GlobalSearchComponent,
    PaginationComponent,
    ColumnSettingsComponent,
    CommonModule,
    ExportButtonsComponent,
    NgIf,
    DialogModule,
    primeNgModules,
    PrintPreviewModalComponent,
    ApprovalHistoryModalComponent,
    SortableFilterTableComponent,
  ],
  template: `
<div class="master-list-shell">
  <!-- Toolbar -->
  <div class="master-list-toolbar">

    <div class="master-list-actions-bar" *ngIf="showActionToolbar || approvalHistoryConfig || printConfig">
      <app-action-toolbar
        *ngIf="showActionToolbar"
        [showAdd]="showAdd"
        [showEdit]="showEdit"
        [showDelete]="showDelete"
        [showView]="showView"
        [showAddLabel]="showAddLabel"
        [showEditLabel]="showEditLabel"
        [showDeleteLabel]="showDeleteLabel"
        [showViewLabel]="showViewLabel"
        [enableAdd]="enableAdd"
        [enableView]="enableView"
       
        [enableDelete]="selectedRow"
        [enableCustomize]="!isReadOnlySettings"
        [showCustomize]="isOwner"
        [showClearFilters]="true"
        [enableClearFilters]="true"
        [enableEdit]="enableEdit"
        [showAddRfq]="showAddRfq"
        [enableAddRfq]="enableAddRfq"
        (addRfq)="addRfq.emit()"
        [showAddPo]="showAddPo"
        [enableAddPo]="enableAddPo"
        (addPo)="addPo.emit()"
    [showAddApproval]="tableKey === 'APPROVAL' ? showAddApproval : false"
    [enableAddApproval]="tableKey === 'APPROVAL' ? enableAddApproval : false"
    (addApproval)="addApproval.emit()"
    [showAddCodeType]="showAddCodeType"
    [enableAddCodeType]="showAddCodeType"
        [showDispatch]="tableKey === 'PENDING-DISPATCH' || tableKey === 'REPAIR-ORDER'"
        [showReceive]="tableKey === 'ISTN-RECEIVE' "
        [enableDispatch]="(tableKey === 'PENDING-DISPATCH' || tableKey === 'REPAIR-ORDER') ? (tableKey === 'REPAIR-ORDER' ? !!selectedRow : enableDispatch) : !!selectedRow"
        [enableReceive]="tableKey === 'ISTN-RECEIVE' ? enableReceive : !!selectedRow"
        [showRetry]="tableKey === 'NOTIFICATION'"
        [enableRetry]="enableRetry"
        (retry)="onRetryClicked()"
        (add)="add.emit()"

        [showUpsert]="(tableKey === 'SERVICE' || tableKey === 'JOB' || tableKey === 'JOB-MASTER')  && showUpsert"
        [enableUpsert]="!!selectedRow"
        [upsertButtonLabel]="upsertButtonLabel"
        [upsertButtonIcon]="upsertButtonIcon"
        (upsert)="upsert.emit(selectedRow)"

        [button1Show]="(tableKey === 'BR-EXECUTION-PLAN'||tableKey==='ON-HAND-INVENTORY' || tableKey === 'CONSIGNMENT-NOTE' || tableKey==='QUESTIONARY-CONFIG'||tableKey === 'TRIP'||tableKey === 'PROCESS'||tableKey === 'VEHICLE_EVENT' || tableKey === 'TRIP' || tableKey === 'API-MODULE' || tableKey === 'FIXED-ASSET'
        ||tableKey === 'CLIENT' || tableKey === 'UOM' || tableKey === 'AUTO-MAIL' || tableKey === 'BULK-UPLOAD' || tableKey === 'TRIP-ADVANCE-MASTER' || tableKey === 'TRIP-ADVANCE-REQUEST' || tableKey === 'ITEM_GROUP' || tableKey === 'MATERIAL-AGAINST-JS' || tableKey === 'MATERIAL-AGAINST-JS-PENDING' || tableKey === 'OEM' || tableKey === 'TRIP-BUDGET-ASSIGNMENT'
        ||tableKey === 'EMPTY-TRIP' ||tableKey === 'SUPPORT-TICKET'||tableKey === 'BIDDING_LIST'|| tableKey === 'USER' || tableKey === 'STATUS'||tableKey === 'QUICK-CODE'||tableKey === 'ACCESS-MANAGEMENT'||tableKey === 'VENDOR'||tableKey === 'CITY'|| tableKey === 'MODULE' || tableKey === 'POSTAL-CODE' || tableKey === 'SUBURB' || tableKey === 'ITEM-WORK-GROUP'
        || tableKey === 'TRIP-ADVANCE-DISBURSE' || tableKey === 'MECHANIC-WORK' || tableKey === 'JOBSHEET-WORK-ITEM' || tableKey === 'JOBSHEET-WORK-REASSIGN' || tableKey === 'VEHICLE' || tableKey === 'JOB-SHEET' 
        || tableKey === 'TYRE-FLEET-ORDER-BILL' || tableKey === 'PM-SCHEDULE-MASTER' || tableKey === 'TRIPSHEET' || tableKey === 'TYRE' || tableKey === 'VOICE-CALL-LOG' || tableKey === 'AI-DOCUMENT-TYPE' || tableKey === 'WORK-ITEM-SKILL-MAPPING' || tableKey === 'ORM' || tableKey === 'EMPLOYEE' || tableKey === 'ASSESSMENT-REQUEST')  && button1Show"
        [button1Label]="button1Label"
        [button1Icon]="button1Icon"
        [button1Tooltip]="button1Tooltip"
        [button1Enable]="button1Enable"
        (button1Function)="button1Function.emit(selectedRow)"

        [button2Show]="(tableKey === 'BR-EXECUTION-PLAN' || tableKey === 'BIDDING_LIST' || tableKey==='QUESTIONARY-CONFIG'|| tableKey === 'EMPTY-TRIP'|| tableKey === 'CONSIGNMENT-NOTE' || tableKey === 'CLIENT' ||tableKey==='ON-HAND-INVENTORY' || tableKey === 'TRIP'||tableKey === 'SUPPORT-TICKET' || tableKey === 'API-MODULE' || tableKey === 'USER' || tableKey === 'TRIP-ADVANCE-DISBURSE' || tableKey === 'MECHANIC-WORK' || tableKey === 'TRIPSHEET' || tableKey === 'JOB-SHEET' || tableKey === 'TYRE'|| tableKey === 'MATERIAL-AGAINST-JS' || tableKey === 'JOBSHEET-WORK-REASSIGN' || tableKey === 'VEHICLE' || tableKey === 'ASSESSMENT-REQUEST')  && button2Show"
        [button2Label]="button2Label"
        [button2Icon]="button2Icon"
        [button2Tooltip]="button2Tooltip"
        [button2Enable]="button2Enable"
        (button2Function)="button2Function.emit(selectedRow)"

        [button3Show]="(tableKey === 'TRIP'  || tableKey==='QUESTIONARY-CONFIG'|| tableKey === 'API-MODULE' || tableKey === 'SUPPORT-TICKET' || tableKey === 'CLIENT' || tableKey === 'TRIP-ADVANCE-DISBURSE' || tableKey === 'MECHANIC-WORK' || tableKey === 'TRIPSHEET' || tableKey === 'JOB-SHEET')  && button3Show"
        [button3Label]="button3Label"
        [button3Icon]="button3Icon"
        [button3Tooltip]="button3Tooltip"
        [button3Enable]="button3Enable"
        (button3Function)="button3Function.emit(selectedRow)"

        [button4Show]="(tableKey === 'SUPPORT-TICKET' || tableKey === 'TRIP' || tableKey === 'TRIP-ADVANCE-DISBURSE' || tableKey === 'MECHANIC-WORK' || tableKey === 'CLIENT' || tableKey === 'TRIPSHEET') && button4Show"
        [button4Label]="button4Label"
        [button4Icon]="button4Icon"
        [button4Tooltip]="button4Tooltip"
        [button4Enable]="button4Enable"
        (button4Function)="button4Function.emit(selectedRow)"

        [button5Show]="(tableKey === 'TRIP' || tableKey === 'TRIP-ADVANCE-DISBURSE' || tableKey === 'MECHANIC-WORK' || tableKey === 'CLIENT') && button5Show"
        [button5Label]="button5Label"
        [button5Icon]="button5Icon"
        [button5Tooltip]="button5Tooltip"
        [button5Enable]="button5Enable||!!selectedRow"
        (button5Function)="button5Function.emit(selectedRow)"

        [button6Show]="(tableKey === 'TRIP' || tableKey === 'TRIP-ADVANCE-DISBURSE') && button6Show"
        [button6Label]="button6Label"
        [button6Icon]="button6Icon"
        [button6Tooltip]="button6Tooltip"
        [button6Enable]="button6Enable||!!selectedRow"
        (button6Function)="button6Function.emit(selectedRow)"

        [button7Show]="(tableKey === 'TRIP') && button7Show"
        [button7Label]="button7Label"
        [button7Icon]="button7Icon"
        [button7Tooltip]="button7Tooltip"
        [button7Enable]="button7Enable||!!selectedRow"
        (button7Function)="button7Function.emit(selectedRow)"

        [button8Show]="(tableKey === 'TRIP') && button8Show"
        [button8Label]="button8Label"
        [button8Icon]="button8Icon"
        [button8Tooltip]="button8Tooltip"
        [button8Enable]="button8Enable||!!selectedRow"
        (button8Function)="button8Function.emit(selectedRow)"

        [button9Show]="(tableKey === 'TRIP') && button9Show"
        [button9Label]="button9Label"
        [button9Icon]="button9Icon"
        [button9Tooltip]="button9Tooltip"
        [button9Enable]="button9Enable||!!selectedRow"
        (button9Function)="button9Function.emit(selectedRow)"

        [button10Show]="(tableKey === 'TEST') && button10Show"
        [button10Label]="button10Label"
        [button10Icon]="button10Icon"
        [button10Tooltip]="button10Tooltip"
        [button10Enable]="button10Enable||!!selectedRow"
        (button10Function)="button10Function.emit(selectedRow)"

        (edit)="edit.emit(selectedRow)"
        (view)="view.emit(selectedRow)"
        (customize)="openColumnSettings()"
        (delete)="emitSelectedIdsForDelete()"
        (clearFilters)="onClearFilters()"
        (dispatch)="dispatch.emit(selectedRow)"
        (receive)="receive.emit(selectedRow)"
        [showRejectApproval]="tableKey === 'APPROVAL' ? showRejectApproval : false"
        [enableRejectApproval]="tableKey === 'APPROVAL' ? enableRejectApproval : false"
        (rejectApproval)="rejectApproval.emit()"
        [showConfirmBr]="showConfirmBr"
        [enableConfirmBr]="enableConfirmBr"
        (confirmBr)="confirmBr.emit(selectedRow)"
        [showResponse]="showResponse"
        [enableResponse]="enableResponse"
        (response)="response.emit()"
        [showConfirmCn]="showConfirmCn"
        [enableConfirmCn]="enableConfirmCn"
        (confirmCn)="confirmCn.emit(selectedRow)"
        (addCodeType)="addCodeType.emit()"
      ></app-action-toolbar>
      @if(approvalHistoryConfig) {
        <button
          pButton
          type="button"
          icon="pi pi-history"
          class="p-button-sm master-list-approval-history-btn"
          [pTooltip]="t('tooltips.approvalHistory', 'Approval History')"
          tooltipPosition="top"
          [disabled]="!isSingleRowSelected"
          (click)="openApprovalHistory()"
          aria-label="Open approval history"
          id="btn-approval-history">
        </button>
      }
      @if(printConfig) {
        <button
          pButton
          type="button"
          icon="pi pi-print"
          class="p-button-sm master-list-preview-btn"
          pTooltip="Print Preview"
          tooltipPosition="top"
          [disabled]="!selectedRow"
          (click)="showPrintPreviewDialog = true"
          aria-label="Open print preview">
        </button>
      }
    </div>

    <div class="master-list-search-filter">
      <app-global-search class="master-list-search" *ngIf="showGlobalSearch" [searchStringValue]="searchString" (search)="onSearch($event)"></app-global-search>
      <div
        class="master-list-sort-hint"
        aria-label="Sort mode toggle">

        <i class="pi pi-sort-alt" aria-hidden="true"></i>
        <span>{{ isMultiSortEnabled ? 'Multi' : 'Single' }}</span>
        <button
          type="button"
          class="master-list-sort-toggle"
          role="switch"
          [attr.aria-checked]="isMultiSortEnabled"
          [attr.aria-label]="isMultiSortEnabled ? 'Switch to single sort' : 'Switch to multi sort'"
          [class.master-list-sort-toggle--on]="isMultiSortEnabled"
          (click)="onSortModeToggle()">
          <span class="master-list-sort-toggle__track">
            <span class="master-list-sort-toggle__thumb"></span>
          </span>
          <span class="master-list-sort-toggle__label">{{ isMultiSortEnabled ? 'ON' : 'OFF' }}</span>
        </button>

        <button
          pButton
          type="button"
          icon="pi pi-filter-slash"
          class="p-button-text p-button-sm master-list-sort-clear"
          [disabled]="!sortModel"
          pTooltip="Clear all sorting"
          tooltipPosition="left"
          (click)="clearAllSorting()"
          aria-label="Clear all sorting">
        </button>
      </div>
    </div>

  </div>

  <!-- Column settings modal -->
  <app-column-settings
    [visible]="showColumnSettings"
    [columnSettings]="columnSettings"
    [tableName]="tableKey"
    (save)="applyColumnSettings($event)"
    (close)="onColumnSettingsClose()"
  >
  </app-column-settings>

  <!-- Grid container -->
  <div class="master-list-grid">
    <ag-grid-angular
      *ngIf="isSettingsLoaded"
      class="master-list-grid-table"
      [ngClass]="theme.className"
      [ngStyle]="theme.style"
      [rowData]="rowData"
      [columnDefs]="columnDefs"
      [defaultColDef]="defaultColDef"
      [gridOptions]="gridOptions"
      [rowSelection]="rowSelection"
      [pagination]="false"
      (columnMoved)="onColumnMoved($event)"
      (columnResized)="onColumnResized($event)"
      (columnVisible)="onColumnVisible($event)"
      (rowClicked)="onRowClicked($event)"
      (selectionChanged)="onSelectionChanged($event)"
      (sortChanged)="onSortChanged($event)"
      (gridReady)="onGridReady($event)"
      (filterChanged)="onFilterChanged($event)"
      (cellValueChanged)="onCellValueChanged($event)"
    ></ag-grid-angular>

    <p-dialog
      *ngFor="let dialog of nestedDialogStack; let i = index"
      [header]="dialog.header || t('label.details', 'Details')"
      [(visible)]="dialog.visible"
      [modal]="true"
      [style]="{width: '90dvw'}"
      [maximizable]="true"
      [resizable]="true"
      (onHide)="closeNestedDialog(i)">
      <app-sortable-filter-table
        [data]="dialog.rowData"
        [columns]="dialog.columns"
        [cellTemplates]="dialog.cellTemplates"
        [rowsVisible]="20"
        [download]="true">
      </app-sortable-filter-table>
    </p-dialog>

    <ng-template #nestedButtonTemplate let-row let-key="key">
      <button
        type="button"
        style="padding: 4px 10px; margin: 2px 0; background-color: rgb(133, 165, 197); color: #ffffff; border: 1px solid #ccc; border-radius: 4px; font-size: 12px; line-height: 1; cursor: pointer;"
        (click)="onNestedButtonClick(row, key)">
        {{ getNestedButtonLabel(key) }}
      </button>
    </ng-template>

    <ng-template #nestedViewTemplate let-row let-key="key" let-col="col">
      <button
        type="button"
        style="padding: 4px 10px; margin: 2px 0; background-color: rgb(133, 165, 197); color: #ffffff; border: 1px solid #ccc; border-radius: 4px; font-size: 12px; line-height: 1; cursor: pointer;"
        [pTooltip]="getNestedViewTooltip(row, key, col)"
        [tooltipDisabled]="!getNestedViewTooltip(row, key, col)"
        tooltipPosition="top"
        (click)="onNestedViewClick(row, key)">
        View
      </button>
    </ng-template>
    <p-dialog header="Preview" [(visible)]="showHtmlDialog" [modal]="true" [style]="{width: '90dvw', maxHeight: '80vh'}" [maximizable]="true" [resizable]="true">
      <div [innerHTML]="htmlDialogContent" style="padding: 0.5rem; overflow: auto;"></div>
    </p-dialog>
  </div>

  <!-- Print Preview Modal -->
  <app-print-preview-modal
    [(visible)]="showPrintPreviewDialog"
    [config]="printConfig"
    [row]="selectedRow">
  </app-print-preview-modal>

  <!-- Approval History Modal -->
  @if(approvalHistoryConfig) {
    <app-approval-history-modal
      [(visible)]="showApprovalHistoryDialog"
      [config]="approvalHistoryConfig"
      [row]="selectedRow">
    </app-approval-history-modal>
  }

  <!-- Footer -->
  <div class="master-list-footer">
  @if(showExportButtons) {
    <app-export-buttons
      [exportFn]="exportFn"
      [sortBy]="sortModel?.[0]?.colId || ''"
      [sortOrder]="sortModel?.[0]?.sort || ''"
      [filters]="parseFilterModel(lastFilterModel)"
      [search]="searchString"
      [totalItems]="totalItems"
      (limitChange)="onExportLimitChange($event)"
    ></app-export-buttons>
  }
  @if(showPagination) {
    <app-pagination
      [totalItems]="totalItems"
      [itemsPerPage]="limit"
      [currentPage]="page"
      (pageChange)="goToPage($event)"
    ></app-pagination>
  }
  </div>
</div>

`,
  styles: [`
  :host {
    display: block;
    height: 100%;
    min-height: 0;
  }

  .master-list-shell {
    display: flex;
    flex-direction: column;
    height: calc(100dvh - 8.2rem);
    min-height: 0;
    overflow: hidden;
    padding: 0;
    box-sizing: border-box;
    gap: 0;
  }

  .master-list-toolbar,
  .master-list-footer {
    flex-shrink: 0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
  }

  .master-list-toolbar {
    margin-top: 0;
    padding-bottom: 0.3rem;
    padding-top: 0;
    width: 100%;
    box-sizing: border-box;
  }

  .master-list-actions-bar {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex: 1 1 auto;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
    white-space: nowrap;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--surface-border, #cbd5e1) transparent;
    padding-bottom: 2px;
  }

  .master-list-actions-bar::-webkit-scrollbar {
    height: 3px;
  }

  .master-list-actions-bar::-webkit-scrollbar-track {
    background: transparent;
  }

  .master-list-actions-bar::-webkit-scrollbar-thumb {
    background: var(--surface-border, #cbd5e1);
    border-radius: 3px;
  }

  .master-list-actions-bar app-action-toolbar {
    overflow: visible !important;
    flex-shrink: 0;
  }

  .master-list-actions-bar app-action-toolbar ::ng-deep .action-toolbar {
    overflow: visible !important;
    width: auto !important;
    max-width: none !important;
  }

  .master-list-actions-bar .p-button,
  .master-list-actions-bar .icon-only-button,
  .master-list-actions-bar button {
    flex-shrink: 0 !important;
    white-space: nowrap !important;
  }

  .master-list-search-filter {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex-shrink: 0;
    min-width: 0;
  }

  .master-list-footer {
    margin-top: 0;
    padding-top: 0.3rem;
    padding-bottom: 0;
    min-height: 0;
    line-height: 1;
    gap: 0.25rem;
  }

  .master-list-footer > * {
    align-self: center;
  }

  .master-list-footer app-export-buttons,
  .master-list-footer app-pagination {
    margin-top: 0;
    margin-bottom: 0;
  }

  .master-list-search {
    flex-shrink: 0;
    min-width: 0;
  }

  .master-list-sort-hint {
    display: inline-flex;
    align-items: center;
    gap: 0.18rem;
    padding: 0 0.3rem;
    height: 2rem;
    box-sizing: border-box;
    margin: 0;
    border-radius: 6px;
    border: 1px solid #dbe3ef;
    background: #f8fbff;
    color: #334155;
    font-size: 0.7rem;
    font-weight: 600;
    white-space: nowrap;
    flex-shrink: 0;
  }


  .master-list-sort-hint i {
    font-size: 0.68rem;
    color: #2563eb;
  }

  :host ::ng-deep .master-list-preview-btn.p-button,
  :host ::ng-deep .master-list-approval-history-btn.p-button {
    background: var(--topbar-menu-button-bg) !important;
    border: 1px solid var(--topbar-menu-button-bg) !important;
    color: var(--topbar-menu-button-text-color) !important;
    font-size: 13px !important;
    min-width: 2rem !important;
    height: 2rem !important;
    border-radius: 6px !important;
    padding: 1px 5px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    margin: 0 !important;
    flex-shrink: 0 !important;
    transition: background-color 0.15s, border-color 0.15s, color 0.15s;
  }

  :host ::ng-deep .master-list-preview-btn.p-button:enabled:hover,
  :host ::ng-deep .master-list-approval-history-btn.p-button:enabled:hover {
    background: var(--topbar-menu-button-hover-bg) !important;
    border-color: var(--topbar-menu-button-hover-bg) !important;
  }

  :host ::ng-deep .master-list-preview-btn.p-button:disabled,
  :host ::ng-deep .master-list-approval-history-btn.p-button:disabled {
    opacity: 0.5 !important;
  }




  .master-list-sort-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    font-size: 0.64rem;
    font-weight: 700;
    color: #334155;
    user-select: none;
    background: transparent;
    border: 0;
    padding: 0;
    margin: 0;
    cursor: pointer;
  }

  .master-list-sort-toggle__track {
    position: relative;
    width: 1.5rem;
    height: 0.86rem;
    border-radius: 999px;
    background: #cbd5e1;
    transition: background-color 0.15s ease;
    display: inline-flex;
    align-items: center;
    padding: 0.06rem;
    box-sizing: border-box;
  }

  .master-list-sort-toggle__thumb {
    width: 0.68rem;
    height: 0.68rem;
    border-radius: 999px;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    transform: translateX(0);
    transition: transform 0.15s ease;
  }

  .master-list-sort-toggle--on .master-list-sort-toggle__track {
    background: #2563eb;
  }

  .master-list-sort-toggle--on .master-list-sort-toggle__thumb {
    transform: translateX(0.62rem);
  }

  .master-list-sort-toggle__label {
    min-width: 1rem;
    text-align: left;
  }

  :host ::ng-deep .master-list-sort-clear.p-button {
    width: 1.2rem;
    height: 1.2rem;
    min-width: 1.2rem;
    padding: 0;
    color: #334155;
    border-radius: 999px;
    margin: 0;
  }

  :host ::ng-deep .master-list-sort-clear.p-button:enabled:hover {
    background: #e6eef8;
    color: #0f172a;
  }

  :host ::ng-deep .master-list-sort-clear .p-button-icon {
    font-size: 0.72rem;
  }

  .master-list-grid {
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .master-list-grid-table {
    width: 100%;
    height: 100%;
    min-height: 0;
  }

  ::ng-deep .ag-center-header .ag-header-cell-label {
    justify-content: center;
    text-align: center;
    padding: 0.2rem 0.1rem;
  }

  /* Reduce ag-Grid row height only */
  ::ng-deep .ag-theme-quartz .ag-row {
    min-height: 1rem !important;
    height: 1rem !important;
  }

  /* ✅ Custom tooltip styling */
  ::ng-deep .ag-tooltip {
    max-width: 500px;
    white-space: normal;
    word-wrap: break-word;
    background-color: #f9f9f9 !important;
    color: #333333 !important;
    border: 1px solid #ddd !important;
    padding: 6px 10px;
    border-radius: 4px;
    font-size: 12px;
    line-height: 1.5;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
    z-index: 10000;
    opacity: 1 !important;
  }

  /* ✅ Ensure cells handle overflow with ellipsis */
  ::ng-deep .ag-cell {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* ✅ Add cursor help indicator for truncated text */
  ::ng-deep .ag-cell:not(.ag-cell-inline-editing) {
    cursor: default;
  }

  /* ✅ Ensure nested dialog tooltips work too */
  ::ng-deep .p-dialog .ag-tooltip {
    max-width: 400px;
  }

  ::ng-deep .ag-tooltip-custom {
    max-width: unset !important;
    max-height: unset !important;
    overflow: visible !important;
    white-space: normal !important;
    pointer-events: auto !important;
    background: var(--topbar-bg, #ffffff) !important;
    border: 1px solid #ddd !important;
    border-radius: 4px !important;
    padding: 0 !important;
  }

  ::ng-deep .ag-tooltip-custom div ol,
  ::ng-deep .ag-tooltip-custom div ul {
    padding-left: 1.2rem;
    margin: 0.25rem 0;
  }

  ::ng-deep .ag-tooltip-custom div li {
    margin-bottom: 0.25rem;
    white-space: normal;
    word-break: break-word;
  }

  @media (max-width: 768px) {
    .master-list-shell {
      height: calc(100dvh - 7.4rem);
      gap: 0;
    }

    .master-list-toolbar {
      flex-direction: column;
      align-items: stretch;
      gap: 0.35rem;
      width: 100%;
    }

    .master-list-actions-bar {
      width: 100%;
      max-width: 100%;
      flex: 0 0 auto;
      overflow-x: auto;
      overflow-y: hidden;
      flex-wrap: nowrap;
      white-space: nowrap;
      -webkit-overflow-scrolling: touch;
      padding-bottom: 3px;
    }

    .master-list-search-filter {
      width: 100%;
      max-width: 100%;
      display: flex;
      align-items: center;
      gap: 0.35rem;
      flex-wrap: nowrap;
      min-width: 0;
    }

    .master-list-search {
      flex: 1 1 0%;
      min-width: 0;
      width: auto;
    }

    .master-list-search ::ng-deep .global-search {
      width: 100% !important;
      min-width: 0 !important;
    }

    .master-list-search ::ng-deep .global-search-input {
      width: 100% !important;
      min-width: 0 !important;
    }

    .master-list-sort-hint {
      flex-shrink: 0;
      margin-left: 0;
    }

    .master-list-footer {
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
    }
  }
  `]

})
export class MasterListComponent implements OnInit, OnChanges, OnDestroy {

  @Output() addCodeType = new EventEmitter<void>();
  @Output() rejectApproval = new EventEmitter<void>();
  @Output() subEvent = new EventEmitter<any>();

  @Input() showResponse = false;
  @Input() get enableResponse() {
    return this._enableResponse;
  }
  set enableResponse(val: boolean) {
    this._enableResponse = val;
  }
  @Output() response = new EventEmitter<void>();
  private _enableResponse = false;

  get enableDispatch() {
    if (this.tableKey === 'STOCK-TRANSFER') {
      if (Array.isArray(this.selectedRow)) {
        return this.selectedRow.length === 1;
      }
      return !!this.selectedRow && !this.selectedRow?.dispatchDate && !this.selectedRow?.receiveDate;
    }
    return !!this.selectedRow;
  }

  get enableReceive() {
    if (this.tableKey === 'STOCK-TRANSFER') {
      if (Array.isArray(this.selectedRow)) {
        return this.selectedRow.length === 1;
      }
      return !!this.selectedRow && !!this.selectedRow?.dispatchDate && !this.selectedRow?.receiveDate;
    }
    return !!this.selectedRow;
  }

  @Input() printConfig?: PrintConfig;
  private printService = inject(PrintPreviewService);

  // ── Print Preview Modal ────────────────────────────────────────────────────
  /** Whether the print preview dialog is open. */
  showPrintPreviewDialog = false;

  // ── Approval History ───────────────────────────────────────────────────────
  /** Config for the approval history feature. When undefined the button/modal are hidden. */
  @Input() approvalHistoryConfig?: ApprovalHistoryConfig;

  /** Whether the approval history dialog is open. */
  showApprovalHistoryDialog = false;

  /**
   * Returns true only when exactly one row is selected.
   * Handles both a single-object `selectedRow` and an array `selectedRow`.
   */
  get isSingleRowSelected(): boolean {
    if (!this.selectedRow) return false;
    if (Array.isArray(this.selectedRow)) return this.selectedRow.length === 1;
    return true;
  }

  /** Opens the approval history dialog. */
  openApprovalHistory(): void {
    if (!this.isSingleRowSelected) return;
    this.showApprovalHistoryDialog = true;
  }

  ngOnDestroy() {
    this.printService.cleanup();
  }
  onRetryClicked() {
    this.retry.emit(this.selectedRow);
  }
  get enableRetry(): boolean {
    if (this.tableKey !== 'NOTIFICATION') {
      return false;
    }
    let selected = this.selectedRow;
    if (!selected) {
      return false;
    }
    if (Array.isArray(selected)) {
      const hasPending = selected.some((row: any) => (row.status?.toLowerCase?.() === 'pending'));
      return hasPending;
    }
    const isPending = selected.status?.toLowerCase?.() === 'pending';
    return isPending;
  }
  theme = themeQuartz.withParams({ accentColor: 'blue', headerBackgroundColor: '#f4f4f4', headerTextColor: '#000000', spacing: 12 }) as unknown as {
    className: string;
    style: { [key: string]: string };
  };
  @Input() exportFn!: (payload: any) => Observable<any>;
  @Input() tableKey!: string;
  @Input() rowData: any[] = [];
  @Input() totalItems: any;
  @Input() columnDefs: ColDef[] = [];
  @Input() defaultColDef: ColDef = {};
  @Input() gridOptions: any;
  @Input() rowSelection: 'single' | 'multiple' | undefined = 'multiple';
  @Input() page: number = 1;
  @Input() limit: number = 10;
  @Input() showActionToolbar: boolean = true;
  @Input() showGlobalSearch: boolean = true;
  @Input() showExportButtons: boolean = true;
  @Input() showPagination: boolean = true;
  private baseShowAdd = true;
  private baseShowEdit = true;
  private baseShowDelete = true;
  private baseShowView = true;

  private _showAdd = true;
  private _showEdit = true;
  private _showDelete = true;
  private _showView = true;

  @Input()
  set showAdd(value: boolean) {
    this.baseShowAdd = value;
    this._showAdd = value;
  }
  get showAdd(): boolean {
    return this._showAdd;
  }
  @Input() enableAdd: boolean = true;
  @Input() showUpsert = false;
  @Input() upsertButtonLabel!: string;
  @Input() upsertButtonIcon: string = 'pi pi-plus';

  // --- button1 ---
  private _button1Enable: boolean | null | undefined = undefined;
  @Input()
  set button1Enable(val: boolean | null | undefined) {
    this._button1Enable = val;
  }
  get button1Enable(): boolean {
    return this._button1Enable === true || this._button1Enable === false
      ? this._button1Enable
      : !!this.selectedRow;
  }
  @Input() button1Show: boolean = false;
  @Input() button1Label: string = '';
  @Input() button1Icon: string = '';
  @Input() button1Tooltip: string = '';
  @Output() button1Function = new EventEmitter<void>();

  // --- button2 ---
  private _button2Enable: boolean | null | undefined = undefined;
  @Input()
  set button2Enable(val: boolean | null | undefined) {
    this._button2Enable = val;
  }
  get button2Enable(): boolean {
    return this._button2Enable === true || this._button2Enable === false
      ? this._button2Enable
      : !!this.selectedRow;
  }
  @Input() button2Show: boolean = false;
  @Input() button2Label: string = '';
  @Input() button2Icon: string = '';
  @Input() button2Tooltip: string = '';
  @Output() button2Function = new EventEmitter<void>();

  // --- button3 ---
  private _button3Enable: boolean | null | undefined = undefined;
  @Input()
  set button3Enable(val: boolean | null | undefined) {
    this._button3Enable = val;
  }
  get button3Enable(): boolean {
    return this._button3Enable === true || this._button3Enable === false
      ? this._button3Enable
      : !!this.selectedRow;
  }
  @Input() button3Show: boolean = false;
  @Input() button3Label: string = '';
  @Input() button3Icon: string = '';
  @Input() button3Tooltip: string = '';
  @Output() button3Function = new EventEmitter<void>();

  // --- button4 ---
  private _button4Enable: boolean | null | undefined = undefined;
  @Input()
  set button4Enable(val: boolean | null | undefined) {
    this._button4Enable = val;
  }
  get button4Enable(): boolean {
    return this._button4Enable === true || this._button4Enable === false
      ? this._button4Enable
      : !!this.selectedRow;
  }
  @Input() button4Show: boolean = false;
  @Input() button4Label: string = '';
  @Input() button4Icon: string = '';
  @Input() button4Tooltip: string = '';
  @Output() button4Function = new EventEmitter<void>();

  // --- button5 ---
  @Input() button5Enable: boolean = false;
  @Input() button5Show: boolean = false;
  @Input() button5Label: string = '';
  @Input() button5Icon: string = '';
  @Input() button5Tooltip: string = '';
  @Output() button5Function = new EventEmitter<void>();


  // --- button6 ---
  @Input() button6Enable: boolean = false;
  @Input() button6Show: boolean = false;
  @Input() button6Label: string = '';
  @Input() button6Icon: string = '';
  @Input() button6Tooltip: string = '';
  @Output() button6Function = new EventEmitter<void>();


  // --- button7 ---
  @Input() button7Enable: boolean = false;
  @Input() button7Show: boolean = false;
  @Input() button7Label: string = '';
  @Input() button7Icon: string = '';
  @Input() button7Tooltip: string = '';
  @Output() button7Function = new EventEmitter<void>();


  // --- button8 --- 
  @Input() button8Enable: boolean = false;
  @Input() button8Show: boolean = false;
  @Input() button8Label: string = '';
  @Input() button8Icon: string = '';
  @Input() button8Tooltip: string = '';
  @Output() button8Function = new EventEmitter<void>();

  // --- button9 --- 
  @Input() button9Enable: boolean = false;
  @Input() button9Show: boolean = false;
  @Input() button9Label: string = '';
  @Input() button9Icon: string = '';
  @Input() button9Tooltip: string = '';
  @Output() button9Function = new EventEmitter<void>();


  // --- button10 --- 
  @Input() button10Enable: boolean = false;
  @Input() button10Show: boolean = false;
  @Input() button10Label: string = '';
  @Input() button10Icon: string = '';
  @Input() button10Tooltip: string = '';
  @Output() button10Function = new EventEmitter<void>();

  @Input() showAddCodeType = false;
  @Input()
  set showEdit(value: boolean) {
    this.baseShowEdit = value;
    this._showEdit = value;
  }
  get showEdit(): boolean {
    return this._showEdit;
  }
  @Input()
  set showDelete(value: boolean) {
    this.baseShowDelete = value;
    this._showDelete = value;
  }
  get showDelete(): boolean {
    return this._showDelete;
  }
  @Input()
  set showView(value: boolean) {
    this.baseShowView = value;
    this._showView = value;
  }
  get showView(): boolean {
    return this._showView;
  }
  @Input() showAddLabel = 'Add';
  @Input() showEditLabel = 'Edit';
  @Input() showDeleteLabel = 'Delete';
  @Input() showViewLabel = 'View';
  @Input() moduleName!: string;
  @Input() componentName!: string;
  @Input() showConfirmBr = false;
  @Input() enableConfirmBr = false;
  @Input() showConfirmCn = false;
  @Input() showAddApproval = false;
  @Input() enableAddApproval = false;
  @Input() showRejectApproval = false;
  @Input() enableRejectApproval = false;
  @Output() addApproval = new EventEmitter<void>();
  @Output() confirmBr = new EventEmitter<void>();
  @Output() confirmCn = new EventEmitter<void>();
  @Input() hyperLinkFields: string[] = [];
  @Input() hyperLinkLabels: { [field: string]: string } = {};

  @Output() view = new EventEmitter<any>();
  @Output() edit = new EventEmitter<any>();
  @Output() delete = new EventEmitter<any>();
  @Output() add = new EventEmitter<void>();
  @Output() upsert = new EventEmitter<void>();
  @Output() dispatch = new EventEmitter<any>();
  @Output() receive = new EventEmitter<any>();
  @Output() payloadChange = new EventEmitter<any>();
  @Output() selectionChange = new EventEmitter<any>();
  @Output() hyperLinkClicked = new EventEmitter<any>();
  @Output() addRfq = new EventEmitter<void>();
  @Output() addPo = new EventEmitter<void>();
  @Output() retry = new EventEmitter<void>();
  @Output() cellValueChanged = new EventEmitter<CellEditEvent>();
  @Input() editConfig?: MasterListEditConfig;
  @Input() nestedTooltipCallback?: (params: NestedTooltipParams) => string;

  private apiClientService = inject(ApiClientService);
  private utilityService = inject(UtilityService);

  searchString: string = '';
  selectedRow: any = null;

  private _enableAddRfq = true;
  @Input() showAddRfq = false;
  @Input() get enableAddRfq() {
    return this._enableAddRfq;
  }
  set enableAddRfq(val: boolean) {
    this._enableAddRfq = val;
  }

  private _enableAddPo = false;
  @Input() showAddPo = false;
  @Input() get enableAddPo() {
    return this._enableAddPo;
  }
  set enableAddPo(val: boolean) {
    this._enableAddPo = val;
  }
  public sortModel: Array<{ colId: string, sort: string }> | null = null;
  public lastFilterModel: any = {};
  private gridApi!: GridApi;
  isMultiSortEnabled = true;
  private suppressSortEmit = false;
  showColumnSettings = false;
  columnSettings: ColumnSetting[] = [];
  isSettingsLoaded: boolean = false;
  private settingId: string | null = null;
  private hasAppliedSavedSettings = false;
  private isColumnSettingsOpen: boolean = false;
  private isApplyingSettings = false;
  private isGridInitialized = false;
  private resizeDebounceTimer: any = null;
  private initGuardTimer: any = null;
  private currentUserId: string | null = null;
  private lastAppliedLanguageVersion: number | null = null;
  private hasInitializedGrid = false;
  private hasRestoredState = false;
  private isRestoringState = false;
  private suppressFilterEmit = false;
  public isReadOnlySettings: boolean = false;
  isOwner: boolean = false;
  settingOwnerId: string = '';
  nestedDialogStack: NestedDialogState[] = [];

  get showNestedDialog(): boolean {
    return this.nestedDialogStack.length > 0;
  }
  set showNestedDialog(val: boolean) {
    if (!val) {
      this.nestedDialogStack = [];
    }
  }
  get nestedRowData(): any[] {
    return this.nestedDialogStack[0]?.rowData || [];
  }
  set nestedRowData(val: any[]) {
    if (this.nestedDialogStack[0]) {
      this.nestedDialogStack[0].rowData = val;
    }
  }
  get nestedColumns(): SortableFilterColumn[] {
    return this.nestedDialogStack[0]?.columns || [];
  }
  set nestedColumns(val: SortableFilterColumn[]) {
    if (this.nestedDialogStack[0]) {
      this.nestedDialogStack[0].columns = val;
    }
  }
  get nestedCellTemplates(): { [key: string]: TemplateRef<any> } {
    return this.nestedDialogStack[0]?.cellTemplates || {};
  }
  set nestedCellTemplates(val: { [key: string]: TemplateRef<any> }) {
    if (this.nestedDialogStack[0]) {
      this.nestedDialogStack[0].cellTemplates = val;
    }
  }
  get nestedButtonConfigs(): { [key: string]: any } {
    return this.nestedDialogStack[0]?.buttonConfigs || {};
  }
  set nestedButtonConfigs(val: { [key: string]: any }) {
    if (this.nestedDialogStack[0]) {
      this.nestedDialogStack[0].buttonConfigs = val;
    }
  }

  @ViewChild('nestedButtonTemplate', { static: true }) nestedButtonTemplate!: TemplateRef<any>;
  @ViewChild('nestedViewTemplate', { static: true }) nestedViewTemplate!: TemplateRef<any>;
  showHtmlDialog = false;
  htmlDialogContent = '';

  tooltipShowDelay = 500;

  /** Translation helper — mirrors the pattern used in other components. */
  readonly t = (key: string, fallback: string = '') =>
    this.translationService.translate(key, fallback);

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private geoService: ConfigService,
    private router: Router,
    private navigationDataService: NavigationDataService,
    private indexedDbStoreService: IndexedDbStoreService,
    private translationService: TranslationService,
    private roleManagementService: RoleManagementService,
    private listStateService: ListStateService,
    private tmsDatePipe: TmsDatePipe
  ) {
    effect(() => {
      const activeLanguageCode = this.translationService.languageCode();
      const appliedLanguageVersion = this.translationService.languageAppliedVersion();

      if (!activeLanguageCode) {
        return;
      }

      if (this.lastAppliedLanguageVersion == null) {
        this.lastAppliedLanguageVersion = appliedLanguageVersion;
        return;
      }

      if (this.lastAppliedLanguageVersion === appliedLanguageVersion) {
        return;
      }

      this.lastAppliedLanguageVersion = appliedLanguageVersion;

      if (!this.hasInitializedGrid || !this.tableKey) {
        return;
      }

      this.settingId = null;
      this.hasAppliedSavedSettings = false;
      this.isSettingsLoaded = false;
      this.gridOptions = {
        ...this.gridOptions,
        enableRtl: document.documentElement.dir === 'rtl'
      };
      this.loadTableSettings();

      if (this.gridApi) {
        this.gridApi.refreshHeader();
      }
    });

    effect(() => {
      this.roleManagementService.permissionAppliedVersion();
      this.applyToolbarPermissionsFromStore();
    });
  }

  private isCurrentUserSuperAdmin(): boolean {
    try {
      const userDataStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        return userData?.isSuperAdmin === true || Number(userData?.clientId) === 1000;
      }
    } catch {
      return false;
    }
    return false;
  }

  private applyToolbarPermissionsFromStore(): void {
    const moduleName = (this.moduleName || sessionStorage.getItem('currentModule') || '').trim();
    const componentName = (this.componentName || sessionStorage.getItem('currentComponent') || '').trim();

    if (!moduleName || !componentName) {
      this._showView = this.baseShowView;
      this._showAdd = this.baseShowAdd;
      this._showEdit = this.baseShowEdit;
      this._showDelete = this.baseShowDelete;
      return;
    }

    const permissions = this.roleManagementService.getPermissionsForComponent(moduleName, componentName);
    if (!Array.isArray(permissions) || permissions.length === 0) {
      this._showView = this.baseShowView;
      this._showAdd = this.baseShowAdd;
      this._showEdit = this.baseShowEdit;
      this._showDelete = this.baseShowDelete;
      return;
    }

    const isSuperAdmin = this.isCurrentUserSuperAdmin();
    this._showView = this.baseShowView && (permissions.includes('read') || isSuperAdmin);
    this._showAdd = this.baseShowAdd && (permissions.includes('write') || permissions.includes('create') || isSuperAdmin);
    this._showEdit = this.baseShowEdit && (permissions.includes('write') || permissions.includes('update') || isSuperAdmin);
    this._showDelete = this.baseShowDelete && (permissions.includes('delete') || isSuperAdmin);
  }

  maskValue(val: any): string {
    if (val == null || val === '') return '';
    const str = String(val);
    if (!str) return '';
    const last4 = str.length > 4 ? str.slice(-4) : str;
    return `******${last4}`;
  }

  private normalizeTextAlign(align?: string): 'left' | 'right' | 'center' {
    if (!align) return 'left';
    const l = String(align).toLowerCase().trim();
    if (l === 'right') return 'right';
    if (l === 'center' || l === 'middle') return 'center';
    return 'left';
  }

  private getCellStyle(setting: any, matchedColDef?: any): any {
    const alignment = this.normalizeTextAlign(setting?.textAlign ?? matchedColDef?.textAlign);
    const justifyContent = alignment === 'right' ? 'flex-end' : alignment === 'center' ? 'center' : 'flex-start';
    const baseStyle = matchedColDef?.cellStyle;

    if (typeof baseStyle === 'function') {
      return (params: any) => {
        const computed = baseStyle(params) || {};
        return {
          whiteSpace: 'nowrap',
          overflowX: 'auto',
          overflowY: 'hidden',
          textOverflow: 'unset',
          display: 'flex',
          alignItems: 'center',
          ...computed,
          textAlign: alignment,
          justifyContent: justifyContent
        };
      };
    }

    return {
      whiteSpace: 'nowrap',
      overflowX: 'auto',
      overflowY: 'hidden',
      textOverflow: 'unset',
      display: 'flex',
      alignItems: 'center',
      ...(baseStyle || {}),
      textAlign: alignment,
      justifyContent: justifyContent
    };
  }

  private mapToDto(settings: ColumnSetting[]): ColumnSettingDto[] {
    const orderedSettings = this.withNormalizedOrder(settings);
    const columnState = this.gridApi?.getColumnState?.() || [];

    return orderedSettings.map((setting, index) => {
      const state = columnState.find(s => s.colId === setting.field);
      const match = orderedSettings.find(s => s.field === setting.field);
      const field = setting.field;
      const colDef = this.columnDefs.find(c => c.field === field);

      return {
        field,
        headerName: match?.headerName || field,
        hide: state?.hide ?? !setting.visible,
        filter: true,
        sortable: true,
        directValue: null,
        order: match?.order ?? index,
        width: this.gridApi.getColumn(field)?.getActualWidth() ?? setting.width ?? null,
        textAlign: setting.textAlign ?? match?.textAlign ?? (colDef as any)?.['textAlign'] ?? 'Left',
        isNested: match?.isNested ?? (colDef as any)?.isNested ?? false,
        nestedHeaders: match?.nestedHeaders ?? (colDef as any)?.nestedHeaders ?? [],
        isDate: match?.isDate ?? false,
        isDateTime: match?.isDateTime ?? false,
        isHyperLink: match?.isHyperLink ?? false,
        isHtml: match?.isHtml ?? false,
        isEditable: match?.isEditable ?? (colDef as any)?.editable ?? false,
        masked: setting.masked ?? match?.masked ?? (colDef as any)?.['masked'] ?? false,
      };
    });
  }

  private withNormalizedOrder(settings: ColumnSetting[]): ColumnSetting[] {
    return [...settings]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((setting, index) => ({
        ...setting,
        order: index
      }));
  }

  private getTableSettingsCacheKey(): string {
    const activeLanguage = (this.translationService.languageCode() || 'en').trim().toLowerCase();
    return `${activeLanguage}::${this.tableKey}`;
  }

  private finishInit() {
    this.defaultColDef = {
      ...this.defaultColDef,
      resizable: !this.isReadOnlySettings,
      sortable: true,
      tooltipValueGetter: (params) => {
        if (params.value != null) {
          if (typeof params.value === 'object') {
            return '';
          }
          return String(params.value);
        }
        return '';
      },
      cellStyle: {
        whiteSpace: 'nowrap',
        overflowX: 'auto',
        overflowY: 'hidden',
        textOverflow: 'unset'
      }
    };

    this.gridOptions = {
      ...this.gridOptions,
      suppressMovableColumns: this.isReadOnlySettings,
      suppressColumnMoveAnimation: this.isReadOnlySettings,
      suppressDragLeaveHidesColumns: this.isReadOnlySettings,
      suppressMakeColumnVisibleAfterUnGroup: this.isReadOnlySettings
    };

    this.columnDefs = this.columnDefs.map(def => {
      let updatedDef: any = {
        ...def,
        suppressMenu: this.isReadOnlySettings
      };
      delete updatedDef.tooltipField;
      if ((def as any)?.['masked']) {
        const baseFormatter = def.valueFormatter;
        updatedDef.valueFormatter = (params: any) => {
          const val = typeof baseFormatter === 'function' ? baseFormatter(params) : params.value;
          return this.maskValue(val);
        };
        const baseTooltip = def.tooltipValueGetter;
        updatedDef.tooltipValueGetter = (params: any) => {
          if (typeof baseTooltip === 'function') return this.maskValue(baseTooltip(params));
          return params.value != null ? this.maskValue(params.value) : null;
        };
      }
      const isNested = (def as any)?.isNested || ((def as any)?.nestedHeaders && (def as any).nestedHeaders.length > 0);
      if (isNested) {
        if (!updatedDef.filterValueGetter) {
          updatedDef.filterValueGetter = (params: any) => {
            const val = params.data ? this.getRawNestedValue(params.data, def.field || '') : null;
            if (val == null) return '';
            return this.extractAllValuesAsString(val);
          };
        }
        const customCallback = (def as any)?.nestedTooltipCallback ||
          (def as any)?.tooltipCallback ||
          (def as any)?.tooltipValueGetter ||
          this.nestedTooltipCallback;
        updatedDef.tooltipValueGetter = (params: any) => {
          if (typeof customCallback === 'function') {
            try {
              const res = customCallback({
                data: params.value,
                value: params.value,
                row: params.data,
                colDef: def,
                field: def.field,
                params
              });
              return res != null && typeof res !== 'object' ? String(res) : null;
            } catch {
              return null;
            }
          }
          return null;
        };
      }
      return updatedDef as ColDef;
    });

    this.isSettingsLoaded = true;
    this.cdr.detectChanges();

    if (this.gridApi && !this.hasAppliedSavedSettings) {
      this.applySettingsToGrid(this.columnSettings);
      this.hasAppliedSavedSettings = true;
    }
    this.tryRestoreListState();
  }

  ngOnInit() {
    this.hasInitializedGrid = true;
    this.applyToolbarPermissionsFromStore();

    const loginInfoRaw = localStorage.getItem('loginInfo');

    if (loginInfoRaw) {
      try {
        const loginInfo = JSON.parse(loginInfoRaw);
        const userId = loginInfo?.userData?.id;

        if (userId) {
          this.currentUserId = userId.toString();
        }
        // Allow all users to customize/resize/reorder columns
        this.isOwner = true;
        this.isReadOnlySettings = false;

      } catch (err) {
        console.warn('⚠️ Failed to parse loginInfo from localStorage', err);
      }
    }

    this.gridOptions = {
      ...this.gridOptions,
      enableRtl: document.documentElement.dir === 'rtl',
      rowHeight: 28,
      headerHeight: 22,
      tooltipShowDelay: this.tooltipShowDelay,
      tooltipHideDelay: 2147483647,
      tooltipInteraction: true,
      popupParent: document.body,
      alwaysMultiSort: this.gridOptions?.alwaysMultiSort ?? true,
      suppressMultiSort: this.gridOptions?.suppressMultiSort ?? false,
      enableBrowserTooltips: false,
      enableCellTextSelection: this.gridOptions?.enableCellTextSelection ?? true,
      ensureDomOrder: this.gridOptions?.ensureDomOrder ?? true,
      components: {
        ...(this.gridOptions?.components || {}),
        sortAlwaysHeader: SortAlwaysHeaderComponent,
        htmlTooltip: HtmlTooltipComponent,
        dateCellEditor: DateCellEditor,
      },
    };

    this.isMultiSortEnabled = (this.gridOptions?.alwaysMultiSort ?? true) && !(this.gridOptions?.suppressMultiSort ?? false);

    this.loadTableSettings();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['tableKey'] && !changes['tableKey'].firstChange) {
      this.settingId = null;
      this.hasAppliedSavedSettings = false;
      this.isSettingsLoaded = false;
      this.hasRestoredState = false;
      this.loadTableSettings();
    }

    if (changes['rowData'] && !changes['rowData'].firstChange && this.hasRestoredState) {
      this.tryRestoreSelection();
    }

    if (changes['page']) {
      this.page = changes['page'].currentValue;
    }
    if (changes['limit']) {
      this.limit = changes['limit'].currentValue;
    }

    if (changes['moduleName'] || changes['componentName']) {
      this.applyToolbarPermissionsFromStore();
    }

    if (changes['columnDefs'] && this.columnDefs?.length && this.isSettingsLoaded) {
      this.syncHeaderNamesFromColumnDefs();

      if (!this.hasAppliedSavedSettings) {
        this.applySettingsToGrid(this.columnSettings);
        this.hasAppliedSavedSettings = true;
      }
    }
  }

  private syncHeaderNamesFromColumnDefs(): void {
    if (!Array.isArray(this.columnSettings) || this.columnSettings.length === 0) {
      return;
    }

    const localizedHeaderByField = new Map<string, string>();
    this.columnDefs.forEach((col) => {
      if (col?.field && typeof col.headerName === 'string' && col.headerName.trim()) {
        localizedHeaderByField.set(col.field, col.headerName);
      }
    });

    if (localizedHeaderByField.size === 0) {
      return;
    }

    let hasHeaderChange = false;
    this.columnSettings = this.columnSettings.map((setting) => {
      const localizedHeader = localizedHeaderByField.get(setting.field);
      if (!localizedHeader || localizedHeader === setting.headerName) {
        return setting;
      }

      hasHeaderChange = true;
      return {
        ...setting,
        headerName: localizedHeader
      };
    });

    if (!hasHeaderChange) {
      return;
    }

    this.columnDefs = this.columnDefs.map((col) => {
      const localizedHeader = col.field ? localizedHeaderByField.get(col.field) : null;
      return localizedHeader ? { ...col, headerName: localizedHeader } : col;
    });

    if (this.gridApi) {
      this.applySettingsToGrid(this.columnSettings);
    }
  }

  onGridReady(params: any) {
    this.gridApi = params.api;
    if (this.isSettingsLoaded && this.columnSettings.length && !this.hasAppliedSavedSettings) {
      this.applySettingsToGrid(this.columnSettings);
      this.hasAppliedSavedSettings = true;
    }
    this.tryRestoreListState();
  }

  emitPayload(filterModel: any = this.lastFilterModel) {
    const payload: any = {
      search: this.searchString,
      page: this.page,
      limit: this.limit,
    };

    if (this.sortModel?.length) {
      payload.sortBy = this.sortModel[0].colId;
      payload.sortOrder = this.sortModel[0].sort;
      if (this.sortModel.length > 1) {
        payload.sortModels = this.sortModel;
      }
    }

    if (filterModel) {
      payload.filters = this.parseFilterModel(filterModel);
    }

    this.payloadChange.emit(payload);
    this.saveListState();
  }
  onColumnMoved(event: any) {
    if (this.isColumnSettingsOpen || this.isApplyingSettings || !this.isGridInitialized) {
      return;
    }
    this.saveColumnSettingsRemote();
  }

  onColumnResized(event: any) {
    if (event.finished && !this.isColumnSettingsOpen && !this.isApplyingSettings && this.isGridInitialized) {
      clearTimeout(this.resizeDebounceTimer);
      this.resizeDebounceTimer = setTimeout(() => this.saveColumnSettingsRemote(), 500);
    }
  }

  onColumnVisible(event: any) {
    if (this.isColumnSettingsOpen || this.isApplyingSettings || !this.isGridInitialized) {
      return;
    }
    this.saveColumnSettingsRemote();
  }

  private getNestedHeaderFields(field: string): string[] {
    const setting = this.columnSettings?.find(s => s.field === field);
    const colDef = this.columnDefs?.find(c => c.field === field) as any;
    let nestedHeaders = setting?.nestedHeaders ?? colDef?.nestedHeaders ?? [];

    if (typeof nestedHeaders === 'string') {
      try {
        nestedHeaders = JSON.parse(nestedHeaders);
      } catch {
        nestedHeaders = [];
      }
    }

    if (!Array.isArray(nestedHeaders) || nestedHeaders.length === 0) {
      return [];
    }

    return this.extractNestedFieldNames(nestedHeaders);
  }

  private extractNestedFieldNames(headers: any[]): string[] {
    const fields: string[] = [];
    for (const nh of headers) {
      if (typeof nh === 'string' && nh.trim()) {
        fields.push(nh.trim());
      } else if (nh && typeof nh === 'object') {
        if (nh.nestedHeaders && Array.isArray(nh.nestedHeaders) && nh.nestedHeaders.length > 0) {
          const subFields = this.extractNestedFieldNames(nh.nestedHeaders);
          if (subFields.length > 0) {
            fields.push(...subFields);
          } else if (nh.field && typeof nh.field === 'string' && nh.field.trim()) {
            fields.push(nh.field.trim());
          }
        } else {
          const key = nh.field || nh.key;
          if (typeof key === 'string' && key.trim()) {
            fields.push(key.trim());
          }
        }
      }
    }
    return fields;
  }

  private buildNestedCondition(path: string, condition: any): any {
    const parts = (path || '').split('.').map(p => p.trim()).filter(Boolean);
    if (!parts.length) {
      return condition;
    }
    let result: any = condition;
    for (let i = parts.length - 1; i >= 0; i--) {
      result = { [parts[i]]: result };
    }
    return result;
  }

  parseFilterModel(model: any): any {
    const parsed: any = {};
    for (const field in model) {
      const f = model[field];
      const nestedFields = this.getNestedHeaderFields(field);

      if (nestedFields.length > 0) {
        if (f && typeof f === 'object' && 'value' in f) {
          if (f.value) {
            const orConditions = nestedFields.map((childField) =>
              this.buildNestedCondition(childField, { equals: f.value })
            );
            parsed[field] = { some: { OR: orConditions } };
          }
          continue;
        }

        if (f.operator) {
          if (f.operator.toUpperCase() === 'OR') {
            const orConditions: any[] = [];
            for (const cond of f.conditions) {
              const condObj =
                cond.type === 'blank'
                  ? { blank: true }
                  : cond.type === 'notBlank'
                    ? { blank: false }
                    : { [cond.type || 'contains']: cond.filter };
              for (const childField of nestedFields) {
                orConditions.push(this.buildNestedCondition(childField, condObj));
              }
            }
            parsed[field] = { some: { OR: orConditions } };
          } else {
            const andConditions = f.conditions.map((cond: any) => {
              const condObj =
                cond.type === 'blank'
                  ? { blank: true }
                  : cond.type === 'notBlank'
                    ? { blank: false }
                    : { [cond.type || 'contains']: cond.filter };
              return {
                OR: nestedFields.map((childField) => this.buildNestedCondition(childField, condObj))
              };
            });
            parsed[field] = { some: { AND: andConditions } };
          }
        } else {
          let condObj: any;
          if (f.type === 'blank') {
            condObj = { blank: true };
          } else if (f.type === 'notBlank') {
            condObj = { blank: false };
          } else {
            condObj = { [f.type || 'contains']: f.filter };
          }
          const orConditions = nestedFields.map((childField) =>
            this.buildNestedCondition(childField, condObj)
          );
          parsed[field] = { some: { OR: orConditions } };
        }
        continue;
      }

      if (f && typeof f === 'object' && 'value' in f) {
        if (f.value) {
          parsed[field] = { equals: f.value };
        }
        continue;
      }
      if (f.operator) {
        const conditions = f.conditions.map((cond: any) => {
          if (cond.type === 'notBlank') return { blank: false };
          return { [cond.type]: cond.filter };
        });
        parsed[field] = { mode: f.operator.toUpperCase(), conditions };
      } else {
        if (f.type === 'blank') parsed[field] = { blank: true };
        else if (f.type === 'notBlank') parsed[field] = { blank: false };
        else parsed[field] = { [f.type]: f.filter };
      }
    }
    return parsed;
  }

  onSearch(search: string) {
    this.searchString = search;
    this.page = 1;
    this.emitPayload();
  }

  onRowClicked(event: any) {
    this.printService.cleanup();
    this.selectedRow = event.data;
    this._enableResponse = !!this.selectedRow;
    this.emitSelectionChange();
    this.saveListState();
  }

  onSelectionChanged(event: any) {
    this.printService.cleanup();
    const api = event.api || event;
    const selectedRows = api.getSelectedRows();
    if (selectedRows && selectedRows.length > 1) {
      this.selectedRow = selectedRows;
    } else if (selectedRows && selectedRows.length === 1) {
      this.selectedRow = selectedRows[0];
    } else {
      this.selectedRow = null;
    }
    this._enableResponse = selectedRows && selectedRows.length > 0;
    this.emitSelectionChange();
    this.saveListState();
  }

  emitSelectionChange() {
    this.selectionChange.emit(this.selectedRow);
  }

  goToPage(newPage: number) {
    this.page = newPage;
    this.emitPayload();
  }

  onSortChanged(_event: any) {
    if (this.suppressSortEmit) {
      return;
    }

    // Use grid column state as snapshot source of truth so sortIndex (priority) is captured correctly
    const columnState = this.gridApi?.getColumnState() ?? [];
    const sortedCols = columnState
      .filter(s => s.sort != null)
      .sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0));
    this.sortModel = sortedCols.length
      ? sortedCols.map(s => ({ colId: s.colId!, sort: s.sort! }))
      : null;
    this.page = 1;
    this.emitPayload();
  }

  clearAllSorting(): void {
    if (!this.gridApi) {
      return;
    }

    this.suppressSortEmit = true;
    this.gridApi.applyColumnState({ defaultState: { sort: null } });
    this.sortModel = null;
    this.page = 1;
    this.emitPayload();
    setTimeout(() => {
      this.suppressSortEmit = false;
    }, 0);
  }

  onSortModeToggle(): void {
    const enableMultiSort = !this.isMultiSortEnabled;

    this.isMultiSortEnabled = enableMultiSort;
    this.gridOptions = {
      ...this.gridOptions,
      alwaysMultiSort: enableMultiSort,
      suppressMultiSort: !enableMultiSort
    };

    if (this.gridApi) {
      (this.gridApi as any).setGridOption?.('alwaysMultiSort', enableMultiSort);
      (this.gridApi as any).setGridOption?.('suppressMultiSort', !enableMultiSort);
    }

    this.clearAllSorting();
  }

  onFilterChanged(event: any) {
    if (this.suppressFilterEmit) return;
    const filterModel = event.api.getFilterModel();
    this.lastFilterModel = filterModel;
    this.page = 1;
    this.emitPayload(filterModel);
  }

  private revertingCells = new Set<string>();

  private getCellKey(event: any): string {
    const nodeId = event?.node?.id ?? event?.node?.rowIndex ?? 'row';
    const field = event?.colDef?.field ?? 'field';
    return `${nodeId}:${field}`;
  }

  private areDatesEqual(val1: any, val2: any, isDateTime: boolean): boolean {
    if (val1 === val2) return true;
    if (!val1 && !val2) return true;
    if (!val1 || !val2) return false;

    const d1 = new Date(val1);
    const d2 = new Date(val2);

    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) {
      return String(val1).trim() === String(val2).trim();
    }

    if (isDateTime) {
      return Math.floor(d1.getTime() / 60000) === Math.floor(d2.getTime() / 60000);
    } else {
      return (
        d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate()
      );
    }
  }

  async onCellValueChanged(event: any): Promise<void> {
    const cellKey = this.getCellKey(event);
    if (this.revertingCells.has(cellKey)) {
      return;
    }

    const field = event.colDef?.field;
    const oldValue = event.oldValue;
    const newValue = event.newValue;

    // #edit condition 1: No API or callback will be called if previous == current value (no change)
    if (
      oldValue === newValue ||
      (oldValue == null && newValue == null) ||
      (oldValue == null && newValue === '') ||
      (oldValue === '' && newValue == null) ||
      String(oldValue ?? '').trim() === String(newValue ?? '').trim()
    ) {
      return;
    }

    const colDefAny = event.colDef as any;
    const isDateCol = colDefAny?.isDate || (field ? this.columnSettings.find(s => s.field === field)?.isDate : false);
    const isDateTimeCol = colDefAny?.isDateTime || (field ? this.columnSettings.find(s => s.field === field)?.isDateTime : false);

    if (isDateCol || isDateTimeCol) {
      if (this.areDatesEqual(oldValue, newValue, !!isDateTimeCol)) {
        return;
      }
    }

    const editEvent: CellEditEvent = {
      row: event.data,
      field: field || '',
      newValue: newValue,
      oldValue: oldValue,
      colDef: event.colDef,
      gridApi: event.api,
      node: event.node,
      event: event
    };

    this.cellValueChanged.emit(editEvent);

    // Call existing user gridOptions callback if present to maintain full backward compatibility
    if (this.gridOptions?.onCellValueChanged && typeof this.gridOptions.onCellValueChanged === 'function') {
      if (this.gridOptions.onCellValueChanged !== this.onCellValueChanged) {
        this.gridOptions.onCellValueChanged(event);
      }
    }

    const config = this.editConfig;
    if (!config) {
      return;
    }

    // Process beforeEdit / callback if provided by caller
    const callbackFn = config.beforeEdit || config.callback;
    if (callbackFn) {
      try {
        let callbackResult = callbackFn(editEvent);
        if (isObservable(callbackResult)) {
          callbackResult = await firstValueFrom(callbackResult);
        } else if (callbackResult && typeof (callbackResult as any).then === 'function') {
          callbackResult = await callbackResult;
        }

        if (callbackResult === false) {
          this.revertCellValue(event, oldValue);
          return;
        }
      } catch (err) {
        console.error('[MasterList] Error in cell edit callback:', err);
        this.revertCellValue(event, oldValue);
        return;
      }
    }

    // Call PUT (or specified method) endpoint if configured
    if (config.apiEndpoint) {
      let endpoint: string;
      const rowId = event.data?.id || event.data?._id;

      if (typeof config.apiEndpoint === 'function') {
        endpoint = config.apiEndpoint(event.data, field, newValue);
      } else {
        endpoint = config.apiEndpoint;
        if (rowId) {
          if (endpoint.includes('/:id')) {
            endpoint = endpoint.replace('/:id', `/${rowId}`);
          } else if (!endpoint.endsWith(`/${rowId}`)) {
            endpoint = endpoint.endsWith('/') ? `${endpoint}${rowId}` : `${endpoint}/${rowId}`;
          }
        }
      }

      const payload = config.payloadMapper
        ? config.payloadMapper(event.data, field, newValue, oldValue)
        : { [field]: newValue };

      const method = (config.httpMethod || 'PUT').toUpperCase();

      let request$: Observable<any>;
      if (method === 'PATCH') {
        request$ = this.apiClientService.patch(endpoint, payload);
      } else if (method === 'POST') {
        request$ = this.apiClientService.post(endpoint, payload);
      } else {
        request$ = this.apiClientService.put(endpoint, payload);
      }

      request$.subscribe({
        next: (res: any) => {
          if (config.onSuccess) {
            config.onSuccess(res, editEvent);
          } else {
            this.utilityService.showSuccess(this.t('successMessages.updatedSuccessfully', 'Updated successfully'));
          }
        },
        error: (err: any) => {
          this.revertCellValue(event, oldValue);
          if (config.onError) {
            config.onError(err, editEvent);
          } else {
            this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdate', 'Failed to update value'));
          }
        }
      });
    }
  }

  private revertCellValue(event: any, oldValue: any): void {
    const field = event.colDef?.field;
    if (!field || !event.node) return;

    const cellKey = this.getCellKey(event);
    this.revertingCells.add(cellKey);

    try {
      event.node.setDataValue(field, oldValue);
      if (event.api) {
        event.api.refreshCells({ rowNodes: [event.node], columns: [field], force: true });
      }
    } finally {
      setTimeout(() => {
        this.revertingCells.delete(cellKey);
      }, 0);
    }
  }

  onExportLimitChange(limit: number | 'all') {
    this.limit = limit === 'all' ? this.totalItems : limit;
    this.page = 1;
    this.emitPayload();
  }

  openColumnSettings() {
    if (!this.gridApi) return;
    this.isColumnSettingsOpen = true;
    const columnState = this.gridApi.getColumnState();
    this.columnSettings = columnState.map((state, index) => {
      const col = this.columnDefs.find(c => c.field === state.colId);
      const previousSetting = this.columnSettings.find(s => s.field === state.colId);
      return {
        field: state.colId || '',
        headerName: col?.headerName || previousSetting?.headerName || state.colId || '',
        visible: !state.hide,
        order: index,
        width: state.width ?? previousSetting?.width ?? null,
        sortable: previousSetting?.sortable ?? true,
        filter: previousSetting?.filter ?? true,
        filterType: previousSetting?.filterType,
        filterValues: previousSetting?.filterValues,
        textAlign: previousSetting?.textAlign ?? (col as any)?.['textAlign'] ?? 'Left',
        isNested: previousSetting?.isNested ?? (col as any)?.['isNested'] ?? false,
        isHyperLink: previousSetting?.isHyperLink ?? (col as any)?.['isHyperLink'] ?? false,
        nestedHeaders: previousSetting?.nestedHeaders ?? (col as any)?.['nestedHeaders'] ?? [],
        isDate: previousSetting?.isDate ?? (col as any)?.['isDate'] ?? false,
        isHtml: previousSetting?.isHtml ?? (col as any)?.['isHtml'] ?? false,
        isDateTime: previousSetting?.isDateTime ?? (col as any)?.['isDateTime'] ?? false,
        isEditable: previousSetting?.isEditable ?? (col as any)?.['editable'] ?? false,
        masked: previousSetting?.masked ?? (col as any)?.['masked'] ?? false,
      };
    });

    this.showColumnSettings = true;
  }
  onColumnSettingsClose() {
    this.showColumnSettings = false;
    this.isColumnSettingsOpen = false;
  }

  applyColumnSettings(updatedSettings: ColumnSetting[]) {
    this.showColumnSettings = false;
    this.isColumnSettingsOpen = false;
    const normalizedSettings = this.withNormalizedOrder(updatedSettings);

    normalizedSettings.forEach(setting => {
      this.gridApi.setColumnsVisible([setting.field], setting.visible);
    });

    this.gridApi.applyColumnState({
      state: normalizedSettings.map(setting => ({
        colId: setting.field,
        hide: !setting.visible,
        width: setting.width ?? undefined
      })),
      applyOrder: true
    });

    const widthUpdates = normalizedSettings
      .filter(s => s.visible && s.width != null)
      .map(s => ({ key: s.field, newWidth: s.width! }));

    if (widthUpdates.length) {
      this.gridApi.setColumnWidths(widthUpdates);
    }

    const updatedDefs = normalizedSettings
      .reduce<ColDef[]>((defs, setting) => {
        const col = this.columnDefs.find(c => c.field === setting.field);
        if (!col) return defs;

        const isMasked = setting.masked ?? (col as any)['masked'] ?? false;
        let valFormatter = col.valueFormatter;
        if (isMasked) {
          const baseFmt = col.valueFormatter;
          valFormatter = (params: any) => {
            const val = typeof baseFmt === 'function' ? baseFmt(params) : params.value;
            return this.maskValue(val);
          };
        }

        const isNestedCol = setting.isNested ?? (col as any)?.['isNested'] ?? (setting.nestedHeaders && setting.nestedHeaders.length > 0) ?? (col as any)?.['nestedHeaders']?.length > 0;

        defs.push({
          ...col,
          headerName: setting.headerName || col.headerName,
          hide: !setting.visible,
          editable: setting.isEditable ?? false,
          textAlign: setting.textAlign ?? (col as any)?.['textAlign'] ?? 'Left',
          cellStyle: this.getCellStyle(setting, col),
          ...(setting.isEditable && (setting.isDate || setting.isDateTime) ? {
            cellEditor: 'dateCellEditor',
            cellEditorParams: {
              isDateTime: !!setting.isDateTime,
              isDate: !!setting.isDate
            }
          } : {}),
          isNested: setting.isNested ?? (col as any)['isNested'],
          isHyperLink: setting.isHyperLink ?? false,
          isHtml: setting?.isHtml ?? false,
          nestedHeaders: setting.nestedHeaders ?? (col as any)['nestedHeaders'],
          masked: isMasked,
          ...(valFormatter ? { valueFormatter: valFormatter } : {}),
          ...(isNestedCol ? {
            filterValueGetter: (params: any) => {
              const val = params.data ? this.getRawNestedValue(params.data, setting.field) : null;
              if (val == null) return '';
              return this.extractAllValuesAsString(val);
            }
          } : {
            filterValueGetter: (params: any) => {
              const val = params.data ? this.getRawNestedValue(params.data, setting.field) : null;
              if (val && typeof val === 'object') {
                if (Array.isArray(val)) {
                  return this.extractAllValuesAsString(val);
                }
                return val.codeValue || val.codeDescription || val.name || val.nameCode || val.label || '';
              }
              if (setting.isDateTime && val) {
                return this.tmsDatePipe.transform(val, 'datetime') || String(val);
              }
              if (setting.isDate && val) {
                return this.tmsDatePipe.transform(val, 'date') || String(val);
              }
              return val != null ? String(val) : '';
            }
          })
        } as ColDef);

        return defs;
      }, []);

    const missingDefs = this.columnDefs.filter(col => {
      return !normalizedSettings.some(setting => setting.field === col.field);
    });

    this.columnDefs = [...updatedDefs, ...missingDefs];
    this.columnSettings = normalizedSettings;
    this.cdr.detectChanges();

    this.gridApi.refreshHeader();
    this.gridApi.refreshCells({ force: true });

    this.saveSettingsToRemote(normalizedSettings);
  }

  private saveColumnSettingsRemote() {
    if (this.isColumnSettingsOpen) {
      return;
    }

    if (!this.gridApi || !this.tableKey) return;

    const columnState = this.gridApi.getColumnState();

    const newSettings: ColumnSetting[] = columnState.map((state, index) => {
      const colDef = this.columnDefs.find(c => c.field === state.colId);
      const prevSetting = this.columnSettings.find(s => s.field === state.colId);
      return {
        field: state.colId,
        headerName: colDef?.headerName || state.colId,
        visible: !state.hide,
        order: index,
        width: state.width ?? null,
        textAlign: prevSetting?.textAlign ?? (colDef as any)?.['textAlign'] ?? 'Left',
        isNested: (colDef as any)?.['isNested'] ?? false,
        nestedHeaders: (colDef as any)?.['nestedHeaders'] ?? [],
        isDate: (colDef as any)?.['isDate'] ?? prevSetting?.isDate ?? false,
        isDateTime: (colDef as any)?.['isDateTime'] ?? prevSetting?.isDateTime ?? false,
        isHyperLink: (colDef as any)?.['isHyperLink'] ?? prevSetting?.isHyperLink ?? false,
        isHtml: (colDef as any)?.['isHtml'] ?? prevSetting?.isHtml ?? false,
        isEditable: (colDef as any)?.['editable'] ?? prevSetting?.isEditable ?? false,
        masked: (colDef as any)?.['masked'] ?? prevSetting?.masked ?? false,
      };
    });

    const hasAnyDiff = newSettings.some((newSetting, index) => {
      const old = this.columnSettings[index];

      // Fallback: if no matching old setting exists, treat it as a diff
      if (!old) return true;

      return (
        old.field !== newSetting.field ||
        old.visible !== newSetting.visible ||
        old.order !== newSetting.order ||
        old.width !== newSetting.width ||
        old.textAlign !== newSetting.textAlign ||
        old.isNested !== newSetting.isNested ||
        old.isHyperLink !== newSetting.isHyperLink ||
        old.isHtml !== newSetting.isHtml ||
        old.masked !== newSetting.masked ||
        JSON.stringify(old.nestedHeaders) !== JSON.stringify(newSetting.nestedHeaders)
      );
    });

    if (!hasAnyDiff) {
      return;
    }

    this.columnSettings = newSettings;
    this.cdr.detectChanges();
    this.saveSettingsToRemote(newSettings);
  }

  private saveSettingsToRemote(settings: ColumnSetting[]) {
    const dtoSettings = this.mapToDto(settings);

    const payload: { tableName: string; settings: any[]; targetUserId?: string } = {
      tableName: this.tableKey,
      settings: dtoSettings
    };

    this.geoService.saveTableSetting(payload).subscribe({
      next: (res: any) => {
        if (res?.data?.id) {
          this.settingId = res.data.id;
          void this.indexedDbStoreService.saveTableSetting(this.getTableSettingsCacheKey(), res?.data || null);
        }
      },
      error: (err: any) => {
        console.error('❌ Failed to save settings remotely', err);
      }
    });
  }

  private saveListState(): void {
    if (!this.tableKey || this.isRestoringState) return;
    // Snapshot sort state directly from the grid so sortIndex (multi-level priority) is preserved
    const rawColumnState = this.gridApi?.getColumnState() ?? [];
    const sortSnapshot = rawColumnState
      .filter(s => s.sort != null)
      .map(s => ({ colId: s.colId, sort: s.sort, sortIndex: s.sortIndex }));
    this.listStateService.save(this.tableKey, {
      filterModel: this.lastFilterModel,
      sortModel: sortSnapshot.length ? sortSnapshot : null,
      page: this.page,
      searchString: this.searchString,
      selectedRow: Array.isArray(this.selectedRow) ? null : this.selectedRow,
    });
  }

  private tryRestoreListState(): void {
    if (!this.gridApi || !this.isSettingsLoaded || this.hasRestoredState) return;
    this.hasRestoredState = true;

    const saved = this.listStateService.get(this.tableKey);
    if (!saved) return;

    this.isRestoringState = true;
    this.searchString = saved.searchString ?? '';
    this.page = saved.page ?? 1;
    this.sortModel = saved.sortModel ?? null;
    this.lastFilterModel = saved.filterModel ?? {};

    if (saved.filterModel && Object.keys(saved.filterModel).length > 0) {
      this.suppressFilterEmit = true;
      this.gridApi.setFilterModel(saved.filterModel);
      this.suppressFilterEmit = false;
    }

    if (saved.sortModel) {
      this.suppressSortEmit = true;
      const snapshots: any[] = Array.isArray(saved.sortModel) ? saved.sortModel : [saved.sortModel];
      // Sort by sortIndex to restore exact multi-level sort priority
      const ordered = [...snapshots].sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0));
      this.sortModel = ordered.map(s => ({ colId: s.colId, sort: s.sort }));
      this.gridApi.applyColumnState({
        state: snapshots.map(s => ({ colId: s.colId, sort: s.sort, sortIndex: s.sortIndex ?? 0 }))
      });
      setTimeout(() => { this.suppressSortEmit = false; }, 0);
    }

    this.emitPayload(this.lastFilterModel);
    this.isRestoringState = false;
  }

  private tryRestoreSelection(): void {
    const saved = this.listStateService.get(this.tableKey);
    if (!saved?.selectedRow?.id || !this.gridApi) return;

    const savedId = saved.selectedRow.id;
    setTimeout(() => {
      if (!this.gridApi) return;
      this.gridApi.forEachNode((node: any) => {
        if (node.data?.id === savedId) {
          node.setSelected(true, true);
          this.selectedRow = node.data;
          this.gridApi.ensureNodeVisible(node);
          this.emitSelectionChange();
        }
      });
    }, 0);
  }

  resetSettings() {
    this.settingId = null;
    this.columnSettings = this.columnDefs.map(col => ({
      field: col.field || '',
      headerName: col.headerName || col.field || '',
      visible: true,
      textAlign: (col as any)?.['textAlign'] || 'Left'
    }));
    this.applySettingsToGrid(this.columnSettings);
  }

  applySettingsToGrid(settings: ColumnSetting[]) {
    this.isApplyingSettings = true;
    this.isGridInitialized = false;
    clearTimeout(this.initGuardTimer);
    const sortedSettings = [...settings].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const columnState = sortedSettings.map(setting => ({
      colId: setting.field,
      hide: !setting.visible,
      width: setting.width ?? undefined,
      order: setting.order ?? 0
    }));

    const orderedDefs = [...this.columnDefs].sort((a, b) => {
      const aOrder = settings.find(s => s.field === a.field)?.order ?? 0;
      const bOrder = settings.find(s => s.field === b.field)?.order ?? 0;
      return aOrder - bOrder;
    });

    this.columnDefs = [...orderedDefs];

    this.gridApi.applyColumnState({
      state: columnState,
      applyOrder: true
    });

    setTimeout(() => {
      const widthUpdates = settings
        .filter(s => s.width != null)
        .map(s => ({ key: s.field, newWidth: s.width! }));

      this.gridApi.setColumnWidths(widthUpdates);
      this.isApplyingSettings = false;
      this.initGuardTimer = setTimeout(() => { this.isGridInitialized = true; }, 500);

    }, 100);
    const updatedDefs = this.columnDefs.map(col => {
      const match = settings.find(s => s.field === col.field);
      const isMasked = match?.masked ?? (col as any)['masked'] ?? false;
      let valFormatter = col.valueFormatter;
      if (isMasked) {
        const baseFmt = col.valueFormatter;
        valFormatter = (params: any) => {
          const val = typeof baseFmt === 'function' ? baseFmt(params) : params.value;
          return this.maskValue(val);
        };
      }
      return {
        ...col,
        headerName: match?.headerName || col.headerName,
        textAlign: match?.textAlign ?? (col as any)?.['textAlign'] ?? 'Left',
        cellStyle: this.getCellStyle(match || col, col),
        isNested: match?.isNested ?? (col as any)['isNested'],
        isHyperLink: match?.isHyperLink ?? false,
        isHtml: match?.isHtml ?? false,
        nestedHeaders: match?.nestedHeaders ?? (col as any)['nestedHeaders'],
        masked: isMasked,
        ...(valFormatter ? { valueFormatter: valFormatter } : {})
      };
    });

    this.columnDefs = [...updatedDefs];
    this.columnSettings = settings;
    this.cdr.detectChanges();

    this.gridApi.refreshHeader();
    this.gridApi.refreshCells({ force: true });
  }

  loadTableSettings() {
    if (!this.tableKey) return;
    this.settingId = null;
    this.hasAppliedSavedSettings = false;
    this.isSettingsLoaded = false;
    const tableSettingsCacheKey = this.getTableSettingsCacheKey();
    this.indexedDbStoreService.getTableSetting(tableSettingsCacheKey).then((tableSetting) => {
      if (tableSetting) {
        this.applyTableSettings(tableSetting);
        return;
      }

      this.geoService.getEffectiveSettingByTableName({ tableName: this.tableKey }).subscribe({
        next: (res) => {
          this.applyTableSettings(res?.data || null);
          void this.indexedDbStoreService.saveTableSetting(tableSettingsCacheKey, res?.data || null);
          this.finishInit();
        },
        error: () => {
          this.isReadOnlySettings = false;
          this.isOwner = true;
          this.finishInit();
        }
      });
    }).catch(() => {
      this.geoService.getEffectiveSettingByTableName({ tableName: this.tableKey }).subscribe({
        next: (res) => {
          this.applyTableSettings(res?.data || null);
          this.finishInit();
        },
        error: () => {
          this.isReadOnlySettings = false;
          this.isOwner = true;
          this.finishInit();
        }
      });
    });
  }

  applyTableSettings(settingForCurrentTable: any) {
    if (settingForCurrentTable) {
      this.settingId = settingForCurrentTable.id;

      const ownerId = settingForCurrentTable.userId?.toString?.() ?? '';

      this.settingOwnerId = ownerId;
      // Allow all users to customize/resize/reorder columns
      this.isOwner = true;
      this.isReadOnlySettings = false;

      const currentColumnDefs = [...this.columnDefs];
      const resolveHeaderName = (field: string, fallback: string): string => {
        const localizedDef = currentColumnDefs.find((col) => col.field === field);
        const localizedHeader = typeof localizedDef?.headerName === 'string' ? localizedDef.headerName : '';
        return fallback || localizedHeader || field;
      };

      this.columnSettings = settingForCurrentTable.settings.map((s: any) => {
        const colDef = currentColumnDefs.find((col) => col.field === s.field);
        return {
          field: s.field,
          headerName: resolveHeaderName(s.field, s.headerName),
          visible: s.hide === false,
          order: s.order ?? null,
          width: s.width ?? null,
          sortable: s.sortable ?? true,
          filter: s.filter ?? true,
          textAlign: s.textAlign ?? (colDef as any)?.['textAlign'] ?? 'Left',
          isNested: s.isNested ?? (colDef as any)?.['isNested'] ?? false,
          isHyperLink: s.isHyperLink ?? (colDef as any)?.['isHyperLink'] ?? false,
          isHtml: s.isHtml ?? (colDef as any)?.['isHtml'] ?? false,
          nestedHeaders: s.nestedHeaders ?? (colDef as any)?.['nestedHeaders'] ?? [],
          isDate: s.isDate ?? (colDef as any)?.['isDate'] ?? false,
          isDateTime: s.isDateTime ?? (colDef as any)?.['isDateTime'] ?? false,
          isEditable: s.isEditable ?? (colDef as any)?.['editable'] ?? (colDef as any)?.['isEditable'] ?? false,
          masked: s.masked ?? (colDef as any)?.['masked'] ?? false,
          filterType: s.filterType,
          filterValues: s.filterValues
        };
      });

      this.columnDefs = this.columnSettings.map((setting, index) => {
        const isFirstColumn = index === 0;
        const headerTextLength = (setting.headerName || setting.field || '').length;
        const approxCharWidth = 8;
        const iconSpace = 48;
        const padding = 20;
        const firstVisibleIndex = this.columnSettings.findIndex(s => s.visible);

        const minWidth = Math.max(
          headerTextLength * approxCharWidth + iconSpace + padding,
          120
        );
        const showCheckboxes = this.rowSelection === 'multiple' && index === firstVisibleIndex;

        const matchedColDef = currentColumnDefs.find((col) => col.field === setting.field);
        let valueFormatter: ((params: any) => any) | undefined = undefined;
        if (setting.field === 'fromGoogleLoc' || setting.field === 'toGoogleLoc') {
          valueFormatter = (params: any) => {
            const loc = params.value;
            return loc && loc.latitude && loc.longitude
              ? `${loc.latitude} - ${loc.longitude}`
              : '';
          };
        }
        if (setting.isDateTime) {
          valueFormatter = (params: any) => this.tmsDatePipe.transform(params.value, 'datetime');
        } else if (setting.isDate) {
          valueFormatter = (params: any) => this.tmsDatePipe.transform(params.value, 'date');
        } else if (matchedColDef?.valueFormatter) {
          const baseFmt = matchedColDef.valueFormatter;
          valueFormatter = (params: any) => typeof baseFmt === 'function' ? baseFmt(params) : params.value;
        } else {
          valueFormatter = (params: any) => {
            const val = params.value;
            if (val && typeof val === 'object' && !Array.isArray(val)) {
              return val.codeValue || val.codeDescription || val.name || val.nameCode || val.label || '';
            }
            return val;
          };
        }

        if (setting.masked) {
          const baseFormatter = valueFormatter;
          valueFormatter = (params: any) => {
            const val = typeof baseFormatter === 'function' ? baseFormatter(params) : params.value;
            return this.maskValue(val);
          };
        }

        let filter: boolean | undefined = typeof setting.filter === 'boolean' ? setting.filter : undefined;
        let filterComponent = undefined;
        let filterParams = undefined;
        if (
          setting.filter === 'customFilter' &&
          setting.filterType === 'dropdown' &&
          Array.isArray(setting.filterValues)
        ) {
          filterComponent = CustomDropdownFilterComponent;
          filterParams = { filterValues: setting.filterValues };
          filter = undefined;
        } else if (setting.filter === 'customFilter') {
          console.warn('[ColDef Mapping][Warning] customFilter specified but filterType or filterValues missing:', setting);
        }

        const isNestedCol = setting.isNested || (setting.nestedHeaders && setting.nestedHeaders.length > 0) || (matchedColDef as any)?.nestedHeaders?.length > 0 || (matchedColDef as any)?.isNested;

        const colDef: ColDef = {
          field: setting.field,
          headerName: setting.headerName,
          hide: !setting.visible,
          sortable: setting.sortable,
          textAlign: setting.textAlign || (matchedColDef as any)?.['textAlign'] || 'Left',
          ...(setting.masked ? { masked: true } as any : {}),
          ...(filter !== undefined ? { filter } : {}),
          ...(filterComponent ? { filter: filterComponent } : {}),
          ...(filterParams ? { filterParams } : {}),
          editable: setting.isEditable ?? false,
          ...(isNestedCol ? {
            filterValueGetter: (params: any) => {
              const val = params.data ? this.getRawNestedValue(params.data, setting.field) : null;
              if (val == null) return '';
              return this.extractAllValuesAsString(val);
            }
          } : {
            filterValueGetter: (params: any) => {
              const val = params.data ? this.getRawNestedValue(params.data, setting.field) : null;
              if (val && typeof val === 'object') {
                if (Array.isArray(val)) {
                  return this.extractAllValuesAsString(val);
                }
                return val.codeValue || val.codeDescription || val.name || val.nameCode || val.label || '';
              }
              if (setting.isDateTime && val) {
                return this.tmsDatePipe.transform(val, 'datetime') || String(val);
              }
              if (setting.isDate && val) {
                return this.tmsDatePipe.transform(val, 'date') || String(val);
              }
              return val != null ? String(val) : '';
            }
          }),
          ...(setting.isEditable && (setting.isDate || setting.isDateTime) ? {
            cellEditor: 'dateCellEditor',
            cellEditorParams: {
              isDateTime: !!setting.isDateTime,
              isDate: !!setting.isDate
            }
          } : {}),
          valueFormatter,
          width: setting.width ?? 250,
          minWidth,
          resizable: true,
          headerComponent: 'sortAlwaysHeader',

          tooltipValueGetter: (params) => {
            if (setting.masked) {
              const val = valueFormatter ? valueFormatter(params) : (params.value != null ? String(params.value) : '');
              return this.maskValue(val);
            }
            if (setting.field === 'fromGoogleLoc' || setting.field === 'toGoogleLoc') {
              const loc = params.value;
              return loc && loc.latitude && loc.longitude
                ? `Location: ${loc.latitude}, ${loc.longitude}`
                : null;
            }
            if (setting.isDate && params.value) {
              const date = new Date(params.value);
              if (!isNaN(date.getTime())) {
                return date.toLocaleString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });
              }
            }
            if (isNestedCol) {
              const customCallback = (matchedColDef as any)?.nestedTooltipCallback ||
                (matchedColDef as any)?.tooltipCallback ||
                (matchedColDef as any)?.tooltipValueGetter ||
                (setting as any)?.nestedTooltipCallback ||
                (setting as any)?.tooltipCallback ||
                this.nestedTooltipCallback;
              if (typeof customCallback === 'function') {
                try {
                  const res = customCallback({
                    data: params.value,
                    value: params.value,
                    row: params.data,
                    colDef: matchedColDef || colDef,
                    field: setting.field,
                    params
                  });
                  return res != null && typeof res !== 'object' ? String(res) : null;
                } catch {
                  return null;
                }
              }
              return null;
            }
            if (params.value != null) {
              if (typeof params.value === 'object') {
                const customCallback = (matchedColDef as any)?.nestedTooltipCallback ||
                  (matchedColDef as any)?.tooltipCallback ||
                  (matchedColDef as any)?.tooltipValueGetter ||
                  (setting as any)?.nestedTooltipCallback ||
                  (setting as any)?.tooltipCallback ||
                  this.nestedTooltipCallback;
                if (typeof customCallback === 'function') {
                  try {
                    const res = customCallback({
                      data: params.value,
                      value: params.value,
                      row: params.data,
                      colDef: matchedColDef || colDef,
                      field: setting.field,
                      params
                    });
                    return res != null && typeof res !== 'object' ? String(res) : null;
                  } catch {
                    return null;
                  }
                }
                return null;
              }
              if (params.value != null && typeof params.value === 'object' && !Array.isArray(params.value)) {
                return params.value.codeValue || params.value.codeDescription || params.value.name || params.value.nameCode || params.value.label || '';
              }
              return String(params.value);
            }
            return null;
          },

          cellStyle: this.getCellStyle(setting, matchedColDef),

          ...(showCheckboxes && {
            checkboxSelection: true,
            headerCheckboxSelection: true,
          }),

          ...(isNestedCol && {
            cellRenderer: () => {
              return `<button style="background: var(--topbar-menu-button-bg); border: 1px solid var(--topbar-menu-button-bg);
                  color: var(--topbar-menu-button-text-color); border: 1px solid #ccc; border-radius: 4px; cursor: pointer;"> View </button>`;
            },
            onCellClicked: (params: any) => {
              this.openNestedDialog(params.value, { ...setting, ...(matchedColDef || {}), router: this.router });
            }
          }),

          ...(setting.isHtml && {
            cellRenderer: (params: any) => {
              return `<button style="background: var(--topbar-menu-button-bg); border: 1px solid var(--topbar-menu-button-bg); color: var(--topbar-menu-button-text-color); border: 1px solid #ccc; border-radius: 4px; cursor: pointer;"> View </button>`;
            },
            onCellClicked: (params: any) => {
              if (params.value) {
                this.htmlDialogContent = params.value;
                this.showHtmlDialog = true;
              }
            },
            tooltipComponent: 'htmlTooltip',
            tooltipValueGetter: (params: any) => (params.value && typeof params.value === 'string') ? params.value : null,
          }),

          ...(setting.isHyperLink && {
            cellRenderer: (params: any) => {
              return `<a 
                    href="javascript:void(0)" 
                    style="color: #1976d2 !important; text-decoration: underline!important; cursor: pointer!important; transition: color 0.2s ease !important;"
                    onmouseover="this.style.color='#1976d2 !important'"
                    onmouseout="this.style.color='#071cfa !important'"
                  >${params.value || 'View'}</a>`;
            },
            onCellClicked: (params: any) => {
              const val = params.value;
              const isUrl = typeof val === 'string' &&
                !val.includes(' ') &&
                (
                  val.startsWith('http://') ||
                  val.startsWith('https://') ||
                  val.startsWith('/') ||
                  /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}(\/.*)?$/.test(val)
                );
              if (isUrl) {
                let targetUrl = val;
                if (!val.startsWith('http://') && !val.startsWith('https://') && !val.startsWith('/')) {
                  targetUrl = 'https://' + val;
                }
                window.open(targetUrl, '_blank');
              }
              if (this.hyperLinkFields && this.hyperLinkFields.length > 1) {
                this.hyperLinkClicked.emit({ row: params.data, field: setting.field });
              } else {
                this.hyperLinkClicked.emit(params.data);
              }
            }
          }),

        };

        return colDef;
      });
      this.finishInit();
    } else {
      this.isReadOnlySettings = false;
      this.isOwner = true;
      this.finishInit();
    }
  }

  private resolveNestedValue(row: any, field: string): string {
    if (!row || !field) return '';
    let val: any;
    if (Object.prototype.hasOwnProperty.call(row, field)) {
      val = row[field];
    } else {
      const parts = field.split('.');
      val = row;
      for (const part of parts) {
        if (val == null) return '';
        val = val[part];
      }
    }
    if (val == null) return '';
    if (typeof val === 'object') {
      return '';
    }
    return String(val);
  }

  private getRawNestedValue(row: any, field: string): any {
    if (!row || !field) return null;
    if (Object.prototype.hasOwnProperty.call(row, field)) {
      return row[field];
    }
    const parts = field.split('.');
    let val = row;
    for (const part of parts) {
      if (val == null) return null;
      val = val[part];
    }
    return val;
  }

  private extractAllValuesAsString(val: any): string {
    if (val == null) return '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      return String(val);
    }
    if (Array.isArray(val)) {
      return val.map(item => this.extractAllValuesAsString(item)).filter(Boolean).join(' ');
    }
    if (typeof val === 'object') {
      return Object.values(val).map(item => this.extractAllValuesAsString(item)).filter(Boolean).join(' ');
    }
    return '';
  }

  onNestedButtonClick(row: any, field: string): void {
    const dialog = [...this.nestedDialogStack].reverse().find(d => d.buttonConfigs && d.buttonConfigs[field]);
    const config = dialog?.buttonConfigs[field] || this.nestedButtonConfigs[field];
    if (!config) return;
    const router = config.router || this.router;
    if (!router) return;

    if (config.passRowData) {
      this.navigationDataService.setData(row);
    }
    router.navigate([config.path], {
      queryParams: {
        mode: 'edit',
        returnUrl: router.url
      }
    });
  }

  getNestedButtonLabel(field: string): string {
    const dialog = [...this.nestedDialogStack].reverse().find(d => d.buttonConfigs && d.buttonConfigs[field]);
    return dialog?.buttonConfigs[field]?.buttonLabel || this.nestedButtonConfigs[field]?.buttonLabel || 'Add';
  }

  getNestedViewTooltip(row: any, field: string, col?: any): string {
    const dialog = [...this.nestedDialogStack].reverse().find(d => d.rowData && d.rowData.includes(row)) || this.nestedDialogStack[this.nestedDialogStack.length - 1];
    const colDef = dialog?.nestedColDefs?.[field] || { field, headerName: field };
    const rawData = this.getRawNestedValue(row, field);

    const customCallback = colDef?.nestedTooltipCallback ||
      colDef?.tooltipCallback ||
      colDef?.tooltipValueGetter ||
      colDef?.getTooltip ||
      this.nestedTooltipCallback;

    if (typeof customCallback === 'function') {
      try {
        const res = customCallback({
          data: rawData,
          value: rawData,
          row: row,
          colDef: colDef,
          field: field,
          column: col
        });
        return res != null && typeof res !== 'object' ? String(res) : '';
      } catch (err) {
        console.warn('Error in nested tooltip callback', err);
        return '';
      }
    }
    return '';
  }

  onNestedViewClick(row: any, field: string): void {
    const dialog = [...this.nestedDialogStack].reverse().find(d => d.rowData && d.rowData.includes(row)) || this.nestedDialogStack[this.nestedDialogStack.length - 1];
    const colDef = dialog?.nestedColDefs?.[field] || { field, headerName: field };
    const rawData = this.getRawNestedValue(row, field);
    this.openNestedDialog(rawData, colDef);
  }

  openNestedDialog(nestedData: any[], parentColDef?: any) {
    let rawData = nestedData;
    if (rawData != null && !Array.isArray(rawData) && typeof rawData === 'object') {
      rawData = [rawData];
    }
    if (!Array.isArray(rawData)) {
      rawData = [];
    }

    const header = parentColDef?.headerName || parentColDef?.header || parentColDef?.field || this.t('label.details', 'Details');
    const cellTemplates: { [key: string]: TemplateRef<any> } = {};
    const buttonConfigs: { [key: string]: any } = {};
    const nestedColDefs: { [key: string]: any } = {};
    let columns: SortableFilterColumn[] = [];

    if (parentColDef?.nestedHeaders && Array.isArray(parentColDef.nestedHeaders)) {
      const router = parentColDef.router || this.router;
      columns = parentColDef.nestedHeaders.map((nh: any) => {
        const fieldKey = nh.field;
        nestedColDefs[fieldKey] = { ...nh, router };
        if (nh.button === true && nh.path) {
          buttonConfigs[fieldKey] = { ...nh, router };
          if (this.nestedButtonTemplate) {
            cellTemplates[fieldKey] = this.nestedButtonTemplate;
          }
        } else if (nh.isNested || (nh.nestedHeaders && Array.isArray(nh.nestedHeaders) && nh.nestedHeaders.length > 0)) {
          if (this.nestedViewTemplate) {
            cellTemplates[fieldKey] = this.nestedViewTemplate;
          }
        }
        return {
          key: fieldKey,
          header: nh.headerName || fieldKey,
          sortable: true,
          filterable: true,
          getValue: (row: any) => this.resolveNestedValue(row, fieldKey)
        };
      });
    } else if (rawData.length > 0) {
      columns = Object.keys(rawData[0]).map(key => {
        const sampleVal = rawData[0][key];
        const isNested = Array.isArray(sampleVal) || (sampleVal != null && typeof sampleVal === 'object');
        if (isNested) {
          nestedColDefs[key] = { field: key, headerName: key, isNested: true };
          if (this.nestedViewTemplate) {
            cellTemplates[key] = this.nestedViewTemplate;
          }
        }
        return {
          key: key,
          header: key.charAt(0).toUpperCase() + key.slice(1),
          sortable: true,
          filterable: true,
          getValue: (row: any) => this.resolveNestedValue(row, key)
        };
      });
    }

    this.nestedDialogStack.push({
      visible: true,
      header: header,
      rowData: rawData,
      columns: columns,
      cellTemplates: cellTemplates,
      buttonConfigs: buttonConfigs,
      nestedColDefs: nestedColDefs
    });
  }

  closeNestedDialog(index: number): void {
    if (index >= 0 && index < this.nestedDialogStack.length) {
      this.nestedDialogStack.splice(index);
    }
  }

  onClearFilters() {
    if (this.gridApi) {
      this.searchString = '';
      this.gridApi.setFilterModel(null);
      this.gridApi.onFilterChanged();
      this.lastFilterModel = {};
      this.page = 1;
      this.selectedRow = null;
      this.listStateService.clear(this.tableKey);
      // this.emitPayload();
    }
  }

  emitSelectedIdsForDelete() {
    if (Array.isArray(this.selectedRow)) {
      if (this.selectedRow.length === 0) return;
      const idsOnly = this.selectedRow.map((row: any) => row.id);
      this.delete.emit(idsOnly);
    } else if (this.selectedRow && this.selectedRow.id) {
      this.delete.emit(this.selectedRow.id);
    }
  }

  get enableEdit() {
    if (Array.isArray(this.selectedRow)) {
      return this.selectedRow.length === 1;
    }
    return !!this.selectedRow;
  }

  get enableView() {
    if (Array.isArray(this.selectedRow)) {
      return this.selectedRow.length === 1;
    }
    return !!this.selectedRow;
  }
  get enableConfirmCn() {
    if (Array.isArray(this.selectedRow)) {
      return this.selectedRow.length === 1;
    }
    return !!this.selectedRow;
  }
}