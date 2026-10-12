import {
  Component, Input, Output, EventEmitter,
  ChangeDetectionStrategy, ChangeDetectorRef, TemplateRef,
  ViewChild, AfterViewInit, OnChanges, SimpleChanges, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { JobSheetFacadeService } from '../../job-sheet-facade.service';
import { JobSheetFormStore } from '../../job-sheet-form.store';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import type { JobSheetToolPayload } from '../../job-sheet.interfaces';

export interface VehicleToolItem {
  id: string;
  itemCode?: string;
  itemName?: string;
  nameCode?: string;
  uom?: string;
  partModel?: string | null;
}

export interface VehicleToolItemGroup {
  id: string;
  itemGroupCode?: string;
  itemGroupName?: string;
  nameCode?: string;
}

export interface VehicleToolItemSubGroup {
  id: string;
  itemSubGroupCode?: string;
  itemSubGroupName?: string;
  nameCode?: string;
}

export interface VehicleToolMaterialRequest {
  id: string;
  mrNumber?: string;
}

export interface VehicleTool {
  id: string;
  vehicleId: string;
  itemId: string;
  itemGroupId: string;
  itemSubGroupId: string;
  serialNo?: string | null;
  serialNos?: string[];
  quantity?: number;
  qty?: number;
  issueQty?: number;
  currentQty?: number;
  selectedSerialNos?: string[];
  uom?: string;
  materialRequestId?: string | null;
  mrDetailId?: string | null;
  issuedDate?: string;
  status?: string;
  remarks?: string | null;
  clientId?: number;
  companyId?: string;
  createdBy?: string;
  createdById?: string;
  createdByRole?: string;
  createdAt?: string;
  updateBy?: string | null;
  updateAt?: string | null;
  item?: VehicleToolItem;
  itemGroup?: VehicleToolItemGroup;
  itemSubGroup?: VehicleToolItemSubGroup;
  materialRequest?: VehicleToolMaterialRequest | null;
  verifications?: any[];
  verificationHistories?: any[];
  isVerified?: boolean;
  verificationStatus?: string;
  verifiedAt?: string | null;
  vehicleToolId?: string;
  vehicleTool?: any;
  // Legacy / fallback fields
  toolName?: string;
  toolCode?: string;
  toolNumber?: string;
  serialNumber?: string;
  toolType?: string;
  toolCategory?: string;
  issuedQty?: number;
  issuedBy?: string;
  issuedByName?: string;
  itemName?: string;
  itemCode?: string;
  itemGroupName?: string;
  itemSubGroupName?: string;
}

@Component({
  selector: 'app-step6-tools-verification',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, primeNgModules, SortableFilterTableComponent],
  templateUrl: './step6-tools-verification.component.html',
  styleUrl: './step6-tools-verification.component.scss'
})
export class Step6ToolsVerificationComponent implements AfterViewInit, OnChanges {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly utilityService = inject(UtilityService);
  private readonly facade = inject(JobSheetFacadeService);
  private readonly store = inject(JobSheetFormStore, { optional: true });
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() toolsList: VehicleTool[] = [];
  @Input() toolVerificationHistories?: any[] = [];
  @Input() toolsLoading = false;
  @Input() isReadOnly = false;
  @Input() jobSheetId?: string | null;
  @Input() vehicleId?: string | null;

  @Output() resyncTools = new EventEmitter<void>();
  @Output() toolsMapped = new EventEmitter<JobSheetToolPayload[]>();
  @Output() toolVerified = new EventEmitter<VehicleTool>();

  @ViewChild('itemNameCol') itemNameCol!: TemplateRef<any>;
  @ViewChild('serialNoCol') serialNoCol!: TemplateRef<any>;
  @ViewChild('itemSubGroupCol') itemSubGroupCol!: TemplateRef<any>;
  @ViewChild('quantityCol') quantityCol!: TemplateRef<any>;
  @ViewChild('currentQtyCol') currentQtyCol!: TemplateRef<any>;
  @ViewChild('uomCol') uomCol!: TemplateRef<any>;
  @ViewChild('statusCol') statusCol!: TemplateRef<any>;
  @ViewChild('historyCol') historyCol!: TemplateRef<any>;
  @ViewChild('actionCol') actionCol!: TemplateRef<any>;

  cellTemplates: Record<string, TemplateRef<any>> = {};

  // Verification dialog state
  verificationDialogVisible = false;
  currentToolIndex = 0;
  selectedVerificationStatus = 'Present';
  currentQty = 1;
  availableSerials: string[] = [];
  selectedSerialNos: string[] = [];
  isVerifying = false;

  // History dialog state
  historyDialogVisible = false;
  selectedHistoryTool: VehicleTool | null = null;

  readonly verificationStatusOptions = [
    { label: this.t('label.present', 'Present'), value: 'Present' },
    { label: this.t('label.missing', 'Missing'), value: 'Missing' },
    { label: this.t('label.damaged', 'Damaged'), value: 'Damaged' },
    { label: this.t('label.replaced', 'Replaced'), value: 'Replaced' }
  ];

  readonly tableColumns: SortableFilterColumn[] = [
    {
      key: 'itemName',
      header: this.t('label.toolName', 'Item Name'),
      minWidth: '16rem',
      getValue: (row: VehicleTool) => row.item?.nameCode || row.item?.itemName || row.toolName || row.itemName || ''
    },
    {
      key: 'serialNo',
      header: this.t('label.serialNo', 'Serial No.'),
      minWidth: '12rem',
      getValue: (row: VehicleTool) => row.serialNo || row.serialNumber || ''
    },
    {
      key: 'itemSubGroup',
      header: this.t('label.itemSubGroup', 'Item Sub Group'),
      minWidth: '14rem',
      getValue: (row: VehicleTool) => row.itemSubGroup?.itemSubGroupName || row.itemSubGroup?.nameCode || ''
    },
    {
      key: 'quantity',
      header: this.t('label.quantity', 'Qty'),
      minWidth: '6rem',
      align: 'right',
      getValue: (row: VehicleTool) => String(this.getToolEquipmentQty(row))
    },
    {
      key: 'currentQty',
      header: this.t('label.currentQty', 'Current Qty'),
      minWidth: '7.5rem',
      align: 'right',
      getValue: (row: VehicleTool) => {
        if (row.currentQty !== undefined && row.currentQty !== null) {
          return String(row.currentQty);
        }
        const history = this.getLatestVerificationHistory(row);
        if (history?.quantity !== undefined && history.quantity !== null) {
          return String(history.quantity);
        }
        if (row.quantity !== undefined && row.quantity !== null) {
          return String(row.quantity);
        }
        return '—';
      }
    },
    {
      key: 'uom',
      header: this.t('label.uom', 'UOM'),
      minWidth: '6rem',
      align: 'center',
      getValue: (row: VehicleTool) => row.uom || row.item?.uom || '—'
    },
    {
      key: 'status',
      header: this.t('label.status', 'Status'),
      minWidth: '10rem',
      align: 'center',
      getValue: (row: VehicleTool) => row.verificationStatus || (row.isVerified ? 'Verified' : 'Pending')
    },
    {
      key: 'history',
      header: this.t('label.history', 'History'),
      minWidth: '8.5rem',
      align: 'center',
      getValue: (row: VehicleTool) => String(this.getHistoriesForTool(row).length)
    }
  ];

  getHistoriesForTool(tool: VehicleTool | null | undefined): any[] {
    if (!tool) return [];
    const directHistories: any[] = Array.isArray(tool.verificationHistories)
      ? tool.verificationHistories
      : (Array.isArray(tool.vehicleTool?.verificationHistories)
        ? tool.vehicleTool.verificationHistories
        : (Array.isArray(tool.verifications) ? tool.verifications : []));

    const globalHistories: any[] = Array.isArray(this.toolVerificationHistories)
      ? this.toolVerificationHistories
      : (Array.isArray(this.store?.initialValue()?.toolVerificationHistories)
        ? this.store.initialValue().toolVerificationHistories
        : []);

    if (globalHistories.length === 0) {
      return directHistories;
    }

    const toolItemId = tool.itemId || tool.item?.id || tool.id;
    const toolVehicleToolId = tool.vehicleToolId || tool.vehicleTool?.id || tool.id;
    const toolSerial = tool.serialNo ?? tool.serialNumber ?? null;

    const matched = globalHistories.filter((h: any) => {
      if (!h) return false;
      const itemIdMatch = toolItemId && h.itemId === toolItemId;
      const vtIdMatch = toolVehicleToolId && h.vehicleToolId === toolVehicleToolId;
      if (!itemIdMatch && !vtIdMatch) return false;
      const hSerial = h.serialNo ?? null;
      if (toolSerial && hSerial && String(toolSerial).trim() !== String(hSerial).trim()) {
        return false;
      }
      return true;
    });

    const merged = [...directHistories];
    for (const h of matched) {
      const exists = merged.some((m: any) =>
        (h.id && m.id && h.id === m.id) ||
        (h.verifiedAt && m.verifiedAt && h.verifiedAt === m.verifiedAt && h.quantity === m.quantity)
      );
      if (!exists) {
        merged.push(h);
      }
    }

    return merged.sort((a: any, b: any) => {
      const timeA = new Date(a.verifiedAt || a.createdAt || 0).getTime();
      const timeB = new Date(b.verifiedAt || b.createdAt || 0).getTime();
      return timeB - timeA;
    });
  }

  openHistoryDialog(tool: VehicleTool): void {
    const histories = this.getHistoriesForTool(tool);
    this.selectedHistoryTool = {
      ...tool,
      verificationHistories: histories
    };
    this.historyDialogVisible = true;
    this.cdr.markForCheck();
  }

  closeHistoryDialog(): void {
    this.historyDialogVisible = false;
    this.selectedHistoryTool = null;
    this.cdr.markForCheck();
  }

  getLatestVerificationHistory(tool: VehicleTool | null | undefined): any | null {
    if (!tool) return null;
    const histories = this.getHistoriesForTool(tool);
    if (!histories || histories.length === 0) return null;
    return histories[0] || null;
  }

  get currentTool(): VehicleTool | null {
    if (!this.toolsList || this.toolsList.length === 0) return null;
    return this.toolsList[this.currentToolIndex] || null;
  }

  getToolEquipmentQty(tool: VehicleTool | null | undefined): number {
    if (!tool) return 1;
    if (tool.isVerified && tool.issueQty !== undefined && tool.issueQty !== null) {
      return Number(tool.issueQty);
    }
    const history = this.getLatestVerificationHistory(tool);
    if (history?.quantity !== undefined && history.quantity !== null) {
      return Number(history.quantity);
    }
    const val = tool.issueQty ?? tool.issuedQty ?? tool.vehicleTool?.quantity ?? tool.qty ?? tool.quantity;
    return (val !== undefined && val !== null) ? Number(val) : 1;
  }

  get totalToolQty(): number {
    return this.getToolEquipmentQty(this.currentTool);
  }

  get resolvedJobSheetId(): string | null {
    if (this.jobSheetId) return this.jobSheetId;
    return this.store?.jobSheetId() || this.store?.initialValue()?.id || null;
  }

  get resolvedVehicleId(): string | null {
    if (this.vehicleId) return this.vehicleId;
    const raw = this.store?.jobSheetForm?.get('basic_info.vehicleId')?.value;
    const fromForm = raw && typeof raw === 'object' ? raw.value : raw;
    if (fromForm) return fromForm;
    return this.currentTool?.vehicleId || this.store?.initialValue()?.vehicleId || null;
  }

  getAvailableSerials(tool: VehicleTool | null | undefined): string[] {
    if (!tool) return [];
    if (Array.isArray(tool.serialNos) && tool.serialNos.length > 0) {
      return tool.serialNos.map(s => String(s).trim()).filter(Boolean);
    }
    const raw = tool.serialNo || tool.serialNumber;
    if (!raw) return [];
    if (typeof raw === 'string') {
      return raw.split(',').map(s => s.trim()).filter(Boolean);
    }
    return [String(raw)];
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['toolsList'] || changes['toolVerificationHistories']) {
      this.toolsMapped.emit(this.getMappedTools());
      if (this.currentToolIndex >= this.toolsList.length) {
        this.currentToolIndex = Math.max(0, this.toolsList.length - 1);
      }
      this.syncFormWithCurrentTool();
      this.cdr.markForCheck();
    }
  }

  ngAfterViewInit(): void {
    this.cellTemplates = {
      itemName: this.itemNameCol,
      serialNo: this.serialNoCol,
      itemSubGroup: this.itemSubGroupCol,
      quantity: this.quantityCol,
      currentQty: this.currentQtyCol,
      uom: this.uomCol,
      status: this.statusCol,
      history: this.historyCol
    };
    this.cdr.markForCheck();
  }

  openVerificationDialog(tool: VehicleTool, index?: number): void {
    let idx = index !== undefined && index >= 0 ? index : -1;
    if (idx < 0) {
      idx = this.toolsList.findIndex(t => t === tool || (t.id && t.id === tool.id) || (t.itemId === tool.itemId && t.serialNo === tool.serialNo));
    }
    this.currentToolIndex = idx >= 0 ? idx : 0;
    this.syncFormWithCurrentTool();
    this.verificationDialogVisible = true;
    this.cdr.markForCheck();
  }

  closeVerificationDialog(): void {
    this.verificationDialogVisible = false;
    this.cdr.markForCheck();
  }

  private syncFormWithCurrentTool(): void {
    const tool = this.currentTool;
    if (!tool) return;
    const history = this.getLatestVerificationHistory(tool);
    const historyQty = history?.quantity;

    this.selectedVerificationStatus = (tool.isVerified && tool.verificationStatus && tool.verificationStatus !== 'Pending' && tool.verificationStatus !== 'PENDING')
      ? tool.verificationStatus
      : 'Present';
    const totalQty = this.totalToolQty;
    if (tool.currentQty !== undefined && tool.currentQty !== null) {
      this.currentQty = Number(tool.currentQty);
    } else if (historyQty !== undefined && historyQty !== null) {
      this.currentQty = Number(historyQty);
    } else if (tool.quantity !== undefined && tool.quantity !== null) {
      this.currentQty = Number(tool.quantity);
    } else {
      this.currentQty = this.selectedVerificationStatus === 'Missing' ? 0 : totalQty;
    }

    this.availableSerials = this.getAvailableSerials(tool);

    if (tool.selectedSerialNos && tool.selectedSerialNos.length > 0) {
      this.selectedSerialNos = [...tool.selectedSerialNos];
    } else if (this.availableSerials.length > 0) {
      if (this.selectedVerificationStatus === 'Missing' || this.currentQty === 0) {
        this.selectedSerialNos = [];
      } else {
        this.selectedSerialNos = this.availableSerials.slice(0, this.currentQty);
      }
    } else {
      this.selectedSerialNos = [];
    }
  }

  onCurrentQtyChange(newQty: number | null): void {
    const qtyVal = Math.max(0, Math.min(Number(newQty ?? 0), this.totalToolQty));
    this.currentQty = qtyVal;

    if (qtyVal === 0) {
      this.selectedVerificationStatus = 'Missing';
      this.selectedSerialNos = [];
    } else if (this.selectedVerificationStatus === 'Missing') {
      this.selectedVerificationStatus = 'Present';
    }

    if (this.availableSerials.length > 0) {
      if (this.selectedSerialNos.length > qtyVal) {
        this.selectedSerialNos = this.selectedSerialNos.slice(0, qtyVal);
      } else if (this.selectedSerialNos.length < qtyVal) {
        const remaining = this.availableSerials.filter(s => !this.selectedSerialNos.includes(s));
        const needed = qtyVal - this.selectedSerialNos.length;
        this.selectedSerialNos = [...this.selectedSerialNos, ...remaining.slice(0, needed)];
      }
    }
  }

  onStatusChange(newStatus: string): void {
    this.selectedVerificationStatus = newStatus;
    if (newStatus === 'Missing') {
      this.currentQty = 0;
      this.selectedSerialNos = [];
    } else if (this.currentQty === 0) {
      this.currentQty = this.totalToolQty;
      if (this.availableSerials.length > 0) {
        this.selectedSerialNos = [...this.availableSerials];
      }
    }
  }

  toggleSerialNo(serial: string): void {
    const idx = this.selectedSerialNos.indexOf(serial);
    if (idx >= 0) {
      this.selectedSerialNos.splice(idx, 1);
    } else {
      if (this.selectedSerialNos.length < this.currentQty) {
        this.selectedSerialNos.push(serial);
      } else {
        this.utilityService.showWarn(
          this.t('errorMessages.maxSerialsSelected', 'You can only select up to {count} serial numbers matching the Current Qty.', { count: this.currentQty })
        );
      }
    }
  }

  goToPreviousTool(): void {
    if (this.currentToolIndex > 0) {
      this.currentToolIndex--;
      this.syncFormWithCurrentTool();
      this.cdr.markForCheck();
    }
  }

  goToNextTool(): void {
    if (this.currentToolIndex < this.toolsList.length - 1) {
      this.currentToolIndex++;
      this.syncFormWithCurrentTool();
      this.cdr.markForCheck();
    }
  }

  verifyCurrentTool(): void {
    if (this.isReadOnly || this.isVerifying) return;
    const tool = this.currentTool;
    if (!tool) return;

    if (this.availableSerials.length > 0 && this.currentQty > 0 && this.selectedSerialNos.length !== this.currentQty) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRequiredSerials', 'Please select exactly {count} present serial number(s).', { count: this.currentQty })
      );
      return;
    }

    const jobSheetId = this.resolvedJobSheetId;
    const vehicleId = this.resolvedVehicleId;

    if (!jobSheetId || !vehicleId) {
      this.utilityService.showWarn(
        this.t('errorMessages.jobSheetOrVehicleMissingForVerification', 'Job Sheet ID and Vehicle ID are required for tool verification.')
      );
      return;
    }

    const itemId = tool.itemId || tool.item?.id || tool.id;
    if (!itemId) {
      this.utilityService.showWarn(this.t('errorMessages.itemIdRequired', 'Item ID is required for verification.'));
      return;
    }

    const serialNoPayload = this.selectedSerialNos.length > 0
      ? this.selectedSerialNos.join(', ')
      : (tool.serialNo ?? tool.serialNumber ?? null);

    const verifications = (this.toolsList && this.toolsList.length > 0 ? this.toolsList : [tool]).map((t, idx) => {
      const isCurrent = t === tool || idx === this.currentToolIndex;
      const tItemId = t.itemId || t.item?.id || t.id;
      const history = this.getLatestVerificationHistory(t);
      const totalQty = this.getToolEquipmentQty(t);

      if (isCurrent) {
        return {
          itemId: tItemId || itemId,
          isVerified: true,
          verificationStatus: this.selectedVerificationStatus,
          currentQty: this.currentQty,
          qty: this.totalToolQty,
          serialNo: serialNoPayload
        };
      }

      const tIsVerified = t.isVerified !== undefined
        ? Boolean(t.isVerified)
        : (history?.isVerified !== undefined
          ? Boolean(history.isVerified)
          : !!(t.verificationStatus && t.verificationStatus !== 'Pending' && t.verificationStatus !== 'PENDING'));
      const tStatus = t.verificationStatus || history?.verificationStatus || (tIsVerified ? 'Present' : 'PENDING');
      const tCurrentQty = t.currentQty !== undefined && t.currentQty !== null
        ? Number(t.currentQty)
        : (history?.quantity !== undefined && history?.quantity !== null
          ? Number(history.quantity)
          : (t.quantity !== undefined && t.quantity !== null && tIsVerified
            ? Number(t.quantity)
            : (tStatus === 'Missing' ? 0 : Number(totalQty))));
      const tSerial = (t.selectedSerialNos && t.selectedSerialNos.length > 0)
        ? t.selectedSerialNos.join(', ')
        : (t.serialNo ?? t.serialNumber ?? null);

      return {
        itemId: tItemId,
        isVerified: tIsVerified,
        verificationStatus: tStatus,
        currentQty: tCurrentQty,
        qty: totalQty,
        serialNo: tSerial
      };
    });

    if (!verifications.some(v => v.itemId === itemId)) {
      verifications.push({
        itemId,
        isVerified: true,
        verificationStatus: this.selectedVerificationStatus,
        currentQty: this.currentQty,
        qty: this.totalToolQty,
        serialNo: serialNoPayload
      });
    }

    const payload = {
      jobSheetId,
      vehicleId,
      verifications
    };

    this.isVerifying = true;
    this.cdr.markForCheck();

    this.facade.verifyTools(payload).subscribe({
      next: (res: any) => {
        this.isVerifying = false;
        tool.isVerified = true;
        tool.verificationStatus = this.selectedVerificationStatus;
        tool.currentQty = this.currentQty;
        tool.quantity = this.currentQty;
        tool.qty = this.totalToolQty;
        tool.issueQty = this.totalToolQty;
        tool.selectedSerialNos = [...this.selectedSerialNos];
        tool.verifiedAt = new Date().toISOString();

        const newHist = {
          id: res?.data?.id || String(Date.now()),
          jobSheetId,
          vehicleId,
          itemId,
          quantity: this.currentQty,
          issueQty: this.totalToolQty,
          isVerified: true,
          verificationStatus: this.selectedVerificationStatus,
          verifiedAt: tool.verifiedAt,
          verifiedBy: this.store?.initialValue()?.createdBy || 'Current User',
          serialNo: serialNoPayload
        };
        if (!tool.verificationHistories) {
          tool.verificationHistories = [];
        }
        tool.verificationHistories.unshift(newHist);
        if (Array.isArray(this.toolVerificationHistories)) {
          this.toolVerificationHistories.unshift(newHist);
        }

        this.utilityService.showSuccess(
          res?.message || this.t('info.toolVerifiedSuccess', 'Tool verified successfully.')
        );
        this.toolVerified.emit(tool);
        this.toolsMapped.emit(this.getMappedTools());
        this.resyncTools.emit();

        if (this.currentToolIndex < this.toolsList.length - 1) {
          this.goToNextTool();
        } else {
          this.cdr.markForCheck();
        }
      },
      error: (err: any) => {
        this.isVerifying = false;
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.failedToVerifyTool', 'Failed to verify tool.')
        );
        this.cdr.markForCheck();
      }
    });
  }

  getStatusSeverity(status: string | undefined): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    const s = (status || '').toLowerCase();
    if (s === 'present' || s === 'verified' || s === 'active') return 'success';
    if (s === 'missing') return 'danger';
    if (s === 'damaged') return 'warn';
    if (s === 'replaced') return 'info';
    return 'secondary';
  }

  mapToToolPayload(tool: VehicleTool): JobSheetToolPayload[] {
    const history = this.getLatestVerificationHistory(tool);
    const totalQty = this.getToolEquipmentQty(tool);
    const currentQty = tool.currentQty !== undefined && tool.currentQty !== null
      ? Number(tool.currentQty)
      : (history?.quantity !== undefined && history?.quantity !== null
        ? Number(history.quantity)
        : (tool.quantity !== undefined && tool.quantity !== null && (tool.isVerified || history?.isVerified)
          ? Number(tool.quantity)
          : (tool.isVerified || history?.isVerified ? ((tool.verificationStatus || history?.verificationStatus) === 'Missing' ? 0 : Number(totalQty)) : Number(totalQty))));
    const uom = tool.uom || tool.item?.uom || '';
    const availableSerials = this.getAvailableSerials(tool);
    const selectedSerials = tool.selectedSerialNos && tool.selectedSerialNos.length > 0
      ? tool.selectedSerialNos
      : (currentQty > 0 && availableSerials.length > 0 ? availableSerials.slice(0, currentQty) : []);
    const missingSerials = availableSerials.filter(s => !selectedSerials.includes(s));
    const status = tool.verificationStatus || history?.verificationStatus || (tool.isVerified || history?.isVerified ? 'Present' : 'PENDING');
    const isVerified = tool.isVerified !== undefined ? !!tool.isVerified : (history?.isVerified !== undefined ? !!history.isVerified : !!(status && status !== 'PENDING'));
    const verifiedAt = tool.verifiedAt || history?.verifiedAt || (isVerified ? new Date().toISOString() : null);

    if (isVerified && currentQty < totalQty) {
      const missingQty = totalQty - currentQty;
      const results: JobSheetToolPayload[] = [];
      if (currentQty > 0) {
        results.push({
          id: tool.id,
          itemId: tool.itemId || tool.item?.id || '',
          itemSubGroupId: tool.itemSubGroupId || tool.itemSubGroup?.id || '',
          itemGroupId: tool.itemGroupId || tool.itemGroup?.id || '',
          serialNo: selectedSerials.length > 0 ? selectedSerials.join(', ') : (tool.serialNo ?? tool.serialNumber ?? null),
          quantity: currentQty,
          issueQty: totalQty,
          qty: totalQty,
          currentQty,
          uom,
          isVerified: true,
          verificationStatus: status === 'Missing' ? 'Present' : status,
          verifiedAt
        });
      }
      results.push({
        id: undefined,
        itemId: tool.itemId || tool.item?.id || '',
        itemSubGroupId: tool.itemSubGroupId || tool.itemSubGroup?.id || '',
        itemGroupId: tool.itemGroupId || tool.itemGroup?.id || '',
        serialNo: missingSerials.length > 0 ? missingSerials.join(', ') : null,
        quantity: missingQty,
        issueQty: totalQty,
        qty: totalQty,
        currentQty: 0,
        uom,
        isVerified: true,
        verificationStatus: 'Missing',
        verifiedAt
      });
      return results;
    }

    return [{
      id: tool.id,
      itemId: tool.itemId || tool.item?.id || '',
      itemSubGroupId: tool.itemSubGroupId || tool.itemSubGroup?.id || '',
      itemGroupId: tool.itemGroupId || tool.itemGroup?.id || '',
      serialNo: selectedSerials.length > 0 ? selectedSerials.join(', ') : (tool.serialNo ?? tool.serialNumber ?? null),
      quantity: currentQty,
      issueQty: totalQty,
      qty: totalQty,
      currentQty,
      uom,
      isVerified,
      verificationStatus: status,
      verifiedAt
    }];
  }

  getMappedTools(): JobSheetToolPayload[] {
    const list: JobSheetToolPayload[] = [];
    for (const tool of (this.toolsList || [])) {
      list.push(...this.mapToToolPayload(tool));
    }
    return list;
  }
}
