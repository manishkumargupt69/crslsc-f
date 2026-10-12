import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { ButtonModule } from 'primeng/button';
import { TYRE_MASTER_ENDPOINTS, VEHICLE_ENDPOINTS, QUICK_CODE_ENDPOINTS, LOCATION_ENDPOINTS, STORE_ENDPOINTS, ON_HAND_INVENTORY_ENDPOINTS, INVENTORY_STATUS_ENDPOINTS } from '@/apiEndPoint';
import { FleetService } from '@/pages/masterData/fleet/fleet.service';
import { FleetMaintenanceService } from '@/pages/fleet-maintenance/fleet-maintenance.service';
import { DatePicker } from 'primeng/datepicker';
import { ApiClientService } from '@/core/api/api-client.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { FormsModule } from '@angular/forms';
import { UtilityService } from '@/layout/service/utility.service';
import {
  VEHICLE_CONFIGURATIONS,
  VehicleConfigurationDefinition,
  WheelPositionCode,
  WheelSide,
  WheelPart,
  AxleGroupDefinition,
  steeringAxle,
  dualAxle
} from './vehicle-tyre-configurations';
import { DropdownModule } from 'primeng/dropdown';
import { VehicleTyreDiagramComponent } from '@/shared/components/vehicle-tyre-diagram/vehicle-tyre-diagram.component';
import { TyreClickEvent } from '@/shared/components/vehicle-tyre-diagram/vehicle-tyre-diagram.types';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';

interface VehicleOption {
  id: string;
  vehicleNumber?: string;
  controllingLocationId?: string | null;
  totalKilometer?: number | null;
  ownershipType?: string;
  modelId?: string | null;
  model?: { id?: string; modelName?: string } | null;
}

interface VehicleDetail {
  id?: string;
  vehicleNumber?: string;
  totalKilometer?: number | null;
  totalTyres?: number | null;
  noOfTyresWithoutStepney?: number | null;
  noOfStepney?: number | null;
  controllingLocationId?: string | null;
  controllingLocation?: { nameCode?: string | null } | null;
  modelId?: string | null;
  model?: {
    id?: string;
    modelName?: string;
    totalTyres?: number | null;
    noOfTyresWithoutStephne?: number | null;
    noOfStephne?: number | null;
  } | null;
  currentTyres?: TyreDetail[];
  ownershipType?: string;
  [key: string]: unknown;
}

interface PendingIssueItem {
  positionCode: string;
  positionLabel: string;
  wheelPositionId: string;
  tyreId: string;
  tyreNumber: string;
  issueNsd: number | null;
}
interface PendingReceiptItem {
  tyreId: string;
  tyreNumber: string;
  positionCode: string;
  currentDepth: number | null;
  inventoryStatusId?: string | null;
  inventoryStatusLabel?: string | null;
}
interface TyreDetail {
  id?: string;
  tyreNumber?: string;
  wheelPositionId?: string | null;
  currentKms?: number | null;
  currentDepth?: number | null;
  wheelPosition?: { id?: string; codeValue?: string } | null;
  status?: { codeValue?: string } | null;
  stockStatus?: { status?: string } | null;
  [key: string]: unknown;
}
interface TyreStatusMeta {
  cssClass: string;
  label: string;
  legendColor: string;
}

interface StepneyView {
  label: string;
  tyre: TyreDetail | null;
  statusMeta: TyreStatusMeta;
}

interface StepneyColumn {
  left: StepneyView;
  right: StepneyView | null;
}
interface StockTyreOption {
  id: string;
  tyreNumber?: string;
  currentKms?: number | null;
  currentDepth?: number | null;
  currentLocationId?: string | null;
  currentStoreId?: string | null;
  currentStore?: { id?: string; storeName?: string } | null;
}
interface WheelPositionOption {
  id: string;
  codeValue?: string;
}

export type ActionMode = 'issue' | 'receipt' | null;

interface GenericPositionView {
  code: string;
  label: string;
  side: WheelSide;
  wheel?: WheelPart;
  tyre: TyreDetail | null;
  statusMeta: TyreStatusMeta;
}
interface SteeringAxleView {
  axleCode: string;
  label: string;
  left: GenericPositionView;
  right: GenericPositionView;
}
interface DualAxleView {
  axleCode: string;
  unit: 'Tractor' | 'Trailer';
  label: string;
  leftOuter: GenericPositionView | null;
  leftInner: GenericPositionView | null;
  rightInner: GenericPositionView | null;
  rightOuter: GenericPositionView | null;
}

const STEPNEY_LABEL = 'Stepney';
const TYRE_STATUS_META: Record<string, TyreStatusMeta> = {
  ISSUED: { cssClass: 'status-issued', label: 'Issued', legendColor: '#86efac' },
};
const EMPTY_STATUS_META: TyreStatusMeta = { cssClass: 'status-empty', label: 'Empty', legendColor: '#f87171' };
const OTHER_STATUS_META: TyreStatusMeta = { cssClass: 'status-other', label: 'Other', legendColor: '#fde68a' };

@Component({
  selector: 'app-tyre-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DatePicker, FormsModule, LazyDropdownComponent, DialogModule, InputNumberModule, ButtonModule, DropdownModule, VehicleTyreDiagramComponent],
  templateUrl: './tyre-management.component.html',
  styleUrl: './tyre-management.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TyreManagementComponent {
  private readonly fleetService = inject(FleetService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly vehicleEndpoint = VEHICLE_ENDPOINTS.GET_ALL;
  readonly vehiclePayload = {
    sortBy: 'vehicleNumber',
    sortOrder: 'asc',
    filters: { ownershipType: "Own" },
    select: { id: true, vehicleNumber: true, controllingLocationId: true, totalKilometer: true, ownershipType: true, modelId: true }
  };
  readonly vehicleTotalKilometer = signal<number | null>(null);
  readonly selectedVehicle = signal<VehicleOption | null>(null);
  readonly selectedVehicleId = signal<string | null>(null);
  readonly vehicleDetail = signal<VehicleDetail | null>(null);
  readonly loading = signal(false);

  readonly summaryVehicleNumber = computed<string>(() => {
    return this.vehicleDetail()?.vehicleNumber || this.selectedVehicle()?.vehicleNumber || '';
  });

  readonly summaryLocation = computed<string>(() => {
    return this.vehicleDetail()?.controllingLocation?.nameCode || this.commonLocationOption()?.nameCode || 'N/A';
  });

  readonly summaryOwnership = computed<string>(() => {
    return this.vehicleDetail()?.ownershipType || 'Own';
  });

  readonly summaryTotalKm = computed<string>(() => {
    const km = this.vehicleTotalKilometer() ?? this.vehicleDetail()?.totalKilometer;
    return km != null ? `${km.toLocaleString()} KM` : 'N/A';
  });

  readonly summaryRunningTyres = computed<number>(() => {
    const detail = this.vehicleDetail();
    if (detail?.noOfTyresWithoutStepney) {
      return detail.noOfTyresWithoutStepney;
    }
    const modelConfig = this.vehicleTyreModelConfig();
    if (modelConfig?.noOfTyresWithoutStephne) {
      return modelConfig.noOfTyresWithoutStephne;
    }
    return this.activeVehicleConfig()?.totalTyresWithoutStepney ?? 0;
  });

  readonly summaryTotalTyres = computed<number>(() => {
    const detail = this.vehicleDetail();
    if (detail?.totalTyres != null && detail.totalTyres > 0) {
      return detail.totalTyres;
    }
    return this.summaryRunningTyres() + this.summaryStepneyTyres();
  });

  readonly summaryStepneyTyres = computed<number>(() => {
    return this.vehicleDetail()?.noOfStepney ?? 0;
  });

  readonly summaryInstalledTyres = computed<number>(() => {
    const tyres = this.vehicleDetail()?.currentTyres;
    if (!Array.isArray(tyres)) return 0;
    return tyres.filter((t) => t && t.tyreNumber && t.tyreNumber.trim().length > 0).length;
  });

  readonly summaryEmptyTyres = computed<number>(() => {
    const total = this.summaryTotalTyres();
    const installed = this.summaryInstalledTyres();
    return Math.max(0, total - installed);
  });
  private readonly fleetMaintenanceService = inject(FleetMaintenanceService);
  private readonly fb = inject(FormBuilder);
  readonly actionMode = signal<ActionMode>(null);
  readonly pendingIssueItems = signal<PendingIssueItem[]>([]);
  readonly pendingReceiptItems = signal<PendingReceiptItem[]>([]);
  readonly commonReceiptDate = signal<Date>(new Date(Date.now()));
  readonly pendingIssuePositionCodes = computed<Set<string>>(
    () => new Set(this.pendingIssueItems().map((i) => i.positionCode))
  );
  readonly pendingReceiptTyreIds = computed<Set<string>>(
    () => new Set(this.pendingReceiptItems().map((i) => i.tyreId))
  );
  actionModes = [
    { option: 'Issue Tyre', value: 'issue' },
    { option: 'Receipt Tyre', value: 'receipt' }
  ];
  readonly removeConfirmVisible = signal(false);
  readonly removeConfirmTyreNumber = signal<string>('');
  private pendingRemoveTarget: { mode: 'issue' | 'receipt'; key: string } | null = null;
  readonly pendingIssueTyreNumbers = computed<Set<string>>(
    () => new Set(this.pendingIssueItems().map((i) => i.tyreNumber))
  );
  readonly hasCommonPendingItems = computed<boolean>(() => {
    const mode = this.actionMode();
    if (mode === 'issue') return this.pendingIssueItems().length > 0;
    if (mode === 'receipt') return this.pendingReceiptItems().length > 0;
    return false;
  });

  onCommonSubmit(): void {
    if (this.actionMode() === 'issue') {
      this.submitAllIssues();
    } else if (this.actionMode() === 'receipt') {
      this.submitAllReceipts();
    }
  }

  /** Pending select hote hi node ka color badalne ke liye — API call/logic same rehta h, sirf display. */
  getNodeStatusClass(tyre: TyreDetail | null, positionCode: string, fallbackClass: string): string {
    return this.isPending(tyre, positionCode) ? 'status-pending' : fallbackClass;
  }

  /** Issue mode m pending tyre ka number turant node pe dikhane ke liye (data refresh se pehle hi). */
  getNodeLabel(tyre: TyreDetail | null, positionCode: string, fallbackLabel: string): string {
    if (this.actionMode() === 'issue') {
      const pending = this.pendingIssueItems().find((i) => i.positionCode === positionCode);
      if (pending) {
        return pending.tyreNumber;
      }
    }
    return tyre?.tyreNumber || fallbackLabel;
  }

  onActionModeChange(mode: ActionMode): void {
    this.actionMode.set(mode);
    // Switching modes discards whatever was queued for the previous mode —
    // lists are never merged/kept in parallel.
    this.pendingIssueItems.set([]);
    this.pendingReceiptItems.set([]);
  }

  readonly receiptDialogVisible = signal(false);
  readonly selectedTyreForReceipt = signal<TyreDetail | null>(null);
  readonly selectedTyrePositionLabel = signal<string>('');
  readonly submittingReceipt = signal(false);

  readonly inventoryStatusEndpoint = INVENTORY_STATUS_ENDPOINTS.GET_ALL;
  readonly inventoryStatusPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true, status: true, code: true }
  };
  readonly selectedReceiptInventoryStatusOption = signal<any>(null);
  private defaultUsedInventoryStatus: { id: string; nameCode: string } | null = null;

  readonly receiptForm = this.fb.group({
    currentDepth: this.fb.control<number | null>(null),
    inventoryStatusId: this.fb.control<string | null>(null, Validators.required)
  });

  readonly issueForm = this.fb.group({
    issueNsd: this.fb.control<number | null>(null)
  });

  private readonly apiClient = inject(ApiClientService);

  readonly tyreMasterEndpoint = TYRE_MASTER_ENDPOINTS.GET_ALL;
  readonly isStepneySelected = computed<boolean>(() => {
    if (this.issueMode() === 'position') {
      const code = this.selectedPositionLabelForIssue();
      return this.normalize(code).startsWith('STEPNEY');
    }
    const posOption = this.selectedWheelPositionOption();
    const code = posOption?.codeValue ?? '';
    return this.normalize(code).startsWith('STEPNEY');
  });

  readonly tyreMasterDropdownPayload = computed(() => {
    this.onHandInventoryRefreshTick(); // dependency trigger
    const isStepney = this.isStepneySelected();

    const filters: Record<string, any> = {
      stepney: isStepney,
      stockStatus: { status: 'Available' }
    };

    const locId = this.commonLocationId();
    if (locId) {
      filters['currentLocationId'] = { equals: locId };
    }

    const storeId = this.commonStoreId();
    if (storeId) {
      filters['currentStoreId'] = { equals: storeId };
    }

    return {
      sortBy: 'tyreNumber',
      sortOrder: 'asc',
      filters,
      select: {
        id: true,
        tyreNumber: true,
        size: true,
        currentKms: true,
        currentDepth: true,
        currentLocationId: true,
        currentStoreId: true
      }
    };
  });

  tyreMasterTransform = (response: unknown): StockTyreOption[] => {
    const record = this.asRecord(response);
    const data = this.asRecord(record['data']);
    const list = (data['data'] ?? record['data'] ?? response) as any[];
    if (!Array.isArray(list)) {
      return [];
    }
    const pendingNumbers = this.pendingIssueTyreNumbers();
    return list
      .filter((tyre: any) => tyre && tyre.tyreNumber && !pendingNumbers.has(tyre.tyreNumber))
      .sort((a, b) => (a.tyreNumber ?? '').localeCompare(b.tyreNumber ?? '', undefined, { numeric: true }));
  };

  readonly wheelPositionEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly wheelPositionPayload = {
    sortBy: 'codeValue',
    sortOrder: 'asc',
    filters: { codeType: 'TyreWheelPosition' },
    select: { id: true, codeValue: true, codeDescription: true }
  };
  readonly globalWheelPositionOptions = signal<WheelPositionOption[]>([]);
  readonly vehicleTyreModelConfig = signal<any | null>(null);

  readonly issueDialogVisible = signal(false);
  readonly issueMode = signal<'position' | 'general'>('position');
  readonly selectedPositionLabelForIssue = signal<string>('');
  readonly selectedWheelPositionId = signal<string | null>(null);
  readonly selectedWheelPositionOption = signal<WheelPositionOption | null>(null);
  readonly selectedTyreForIssue = signal<StockTyreOption | null>(null);
  readonly selectedTyreIdForIssue = signal<string | null>(null);
  readonly submittingIssue = signal(false);

  readonly locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  readonly locationPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true }
  };

  private readonly utilityService = inject(UtilityService);

  readonly commonLocationOption = signal<{ id: string; nameCode?: string | null } | null>(this.getInitialBranchOption());
  readonly commonLocationId = computed(() => this.commonLocationOption()?.id ?? null);
  readonly commonStoreOption = signal<{ id: string; storeName?: string | null } | null>(null);
  readonly commonStoreId = computed(() => this.commonStoreOption()?.id ?? null);
  readonly commonStorePayload = computed(() => ({
    sortBy: 'storeName', sortOrder: 'asc',
    filters: this.commonLocationId() ? { locationId: this.commonLocationId() } : {}
  }));
  readonly commonIssueDate = signal<Date>(new Date(Date.now()));

  private getInitialBranchOption(): { id: string; nameCode?: string | null } | null {
    const id = localStorage.getItem('selectBranchId');
    const name = localStorage.getItem('selectedBranch');
    return id ? { id, nameCode: name ?? undefined } : null;
  }

  onCommonLocationSelect(option: { id: string; nameCode?: string | null } | null): void {
    this.commonLocationOption.set(option);
    this.commonStoreOption.set(null);
  }

  onCommonStoreSelect(option: { id: string; storeName?: string | null } | null): void {
    this.commonStoreOption.set(option);
  }

  readonly storeEndpoint = STORE_ENDPOINTS.GET_ALL;
  private readonly onHandInventoryRefreshTick = signal(0);

  readonly issueDropdownVisible = signal(true);
  private reopenIssueDropdown(): void {
    this.issueDropdownVisible.set(false);
    setTimeout(() => this.issueDropdownVisible.set(true));
  }
  constructor() {
    this.loadWheelPositionOptions();
    // this.loadDefaultUsedInventoryStatus();
  }

  readonly activeVehicleConfig = computed<VehicleConfigurationDefinition | null>(() => {
    const modelConfig = this.vehicleTyreModelConfig();
    if (modelConfig) {
      const generated = this.buildConfigFromTyreModelConfig(modelConfig);
      if (generated && generated.axleGroups.length > 0) {
        return generated;
      }
    }

    const detail = this.vehicleDetail();
    const total = detail?.noOfTyresWithoutStepney;
    if (total == null) {
      return null;
    }
    return VEHICLE_CONFIGURATIONS.find((c) => c.totalTyresWithoutStepney === total) ?? null;
  });

  /** True once a vehicle is loaded but its tyre count doesn't match any known configuration. */
  readonly configNotFound = computed<boolean>(() => {
    const detail = this.vehicleDetail();
    if (!detail) return false;
    if (this.vehicleTyreModelConfig()) {
      return !this.activeVehicleConfig();
    }
    return detail.noOfTyresWithoutStepney != null && !this.activeVehicleConfig();
  });

  private buildPositionView(pos: WheelPositionCode, tyres: TyreDetail[]): GenericPositionView {
    const tyre = this.findTyreByCode(pos.code, tyres);
    return {
      code: pos.code,
      label: pos.code,
      side: pos.side,
      wheel: pos.wheel,
      tyre,
      statusMeta: this.statusMetaFor(tyre)
    };
  }

  private findTyreByCode(code: string, tyres: TyreDetail[]): TyreDetail | null {
    const target = this.normalize(code);
    return (
      tyres.find((tyre) => {
        const tyreCode = this.normalize(tyre.wheelPosition?.codeValue ?? '');
        if (tyreCode === target) return true;
        if ((target === 'SL' && tyreCode === 'S1L') || (target === 'S1L' && tyreCode === 'SL')) return true;
        if ((target === 'SR' && tyreCode === 'S1R') || (target === 'S1R' && tyreCode === 'SR')) return true;
        return false;
      }) ?? null
    );
  }

  /** All Steering-type axle groups for the active config. Handles single OR twin steer
   *  configs uniformly — the template always loops over this, never assumes exactly one. */
  readonly steeringAxles = computed<SteeringAxleView[]>(() => {
    const config = this.activeVehicleConfig();
    const detail = this.vehicleDetail();
    if (!config || !detail) {
      return [];
    }
    const tyres = detail.currentTyres ?? [];

    const steeringGroups = config.axleGroups.filter((g) => g.axleType === 'Steering');
    const isSingleSteer = steeringGroups.length === 1;

    return steeringGroups.map((g) => {
      const left = g.positions.find((p) => p.side === 'Left');
      const right = g.positions.find((p) => p.side === 'Right');
      const suffix = g.axleCode.replace(/^S/, '');
      const label = isSingleSteer ? 'Steering Axle' : suffix ? `Steering Axle ${suffix}` : 'Steering Axle';
      return {
        axleCode: g.axleCode,
        label,
        left: left ? this.buildPositionView(left, tyres) : this.emptyPositionView('Left'),
        right: right ? this.buildPositionView(right, tyres) : this.emptyPositionView('Right')
      };
    });
  });

  private emptyPositionView(side: WheelSide): GenericPositionView {
    return { code: '', label: '', side, tyre: null, statusMeta: EMPTY_STATUS_META };
  }

  readonly steeringAxlesForDiagram = computed<SteeringAxleView[]>(() =>
    [...this.steeringAxles()].reverse()
  );

  /** All Drive + Trailer axle groups for the active config, dual-wheel layout.
   *  `unit` tells the template whether to render it under the tractor or trailer section. */
  readonly dualAxles = computed<DualAxleView[]>(() => {
    const config = this.activeVehicleConfig();
    const detail = this.vehicleDetail();
    if (!config || !detail) {
      return [];
    }
    const tyres = detail.currentTyres ?? [];

    return config.axleGroups
      .filter((g) => g.axleType === 'Drive' || g.axleType === 'Trailer')
      .map((g) => {
        const find = (side: WheelSide, wheel: WheelPart) =>
          g.positions.find((p) => p.side === side && p.wheel === wheel);
        const lo = find('Left', 'Outer');
        const li = find('Left', 'Inner');
        const ri = find('Right', 'Inner');
        const ro = find('Right', 'Outer');
        return {
          axleCode: g.axleCode,
          unit: g.unit,
          label: `${g.axleType === 'Trailer' ? 'Trailer' : 'Drive'} Axle ${g.axleCode.replace(/^[DT]/, '')}`,
          leftOuter: lo ? this.buildPositionView(lo, tyres) : null,
          leftInner: li ? this.buildPositionView(li, tyres) : null,
          rightInner: ri ? this.buildPositionView(ri, tyres) : null,
          rightOuter: ro ? this.buildPositionView(ro, tyres) : null
        };
      });
  });

  /** Tractor-unit dual axles, rendered in the existing rear-axle section (drive axles nearest
   *  the cab shown last / closest, matching the old "sort descending" visual order). */
  readonly tractorDualAxles = computed<DualAxleView[]>(() =>
    [...this.dualAxles()]
      .filter((a) => a.unit === 'Tractor')
      .sort((a, b) => b.axleCode.localeCompare(a.axleCode))
  );

  /** Trailer-unit dual axles — rendered in their own separate section, visually distinct
   *  from the tractor's axles (only present for 18W/22W-style configs). */
  readonly trailerDualAxles = computed<DualAxleView[]>(() =>
    [...this.dualAxles()]
      .filter((a) => a.unit === 'Trailer')
      .sort((a, b) => b.axleCode.localeCompare(a.axleCode))
  );

  /** Pairs stepney tyres into left/right columns, same visual pattern as axle columns.
   *  Odd one out gets a column with only `left` filled (right stays null → renders empty). */
  readonly stepneyColumns = computed<StepneyColumn[]>(() => {
    const detail = this.vehicleDetail();
    const stepneyCapacity = detail?.noOfStepney ?? 0;
    if (!detail || stepneyCapacity <= 0) {
      return [];
    }

    const currentTyres = detail.currentTyres ?? [];
    const stepneyTyres = currentTyres.filter((tyre) =>
      this.normalize(tyre.wheelPosition?.codeValue ?? '').startsWith(this.normalize(STEPNEY_LABEL))
    );
    const slotCount = Math.max(stepneyCapacity, stepneyTyres.length);
    const views: StepneyView[] = Array.from({ length: slotCount }, (_, index) => {
      const tyre = stepneyTyres[index] ?? null;
      const positionCode = `${STEPNEY_LABEL} ${index + 1}`;
      return {
        slotKey: positionCode,
        label: positionCode,
        tyre,
        statusMeta: this.statusMetaFor(tyre)
      };
    });

    const columns: StepneyColumn[] = [];
    for (let i = 0; i < views.length; i += 2) {
      columns.push({ left: views[i], right: views[i + 1] ?? null });
    }
    return columns;
  });

  readonly legendItems = [
    ...Object.values(TYRE_STATUS_META).filter(
      (meta, index, all) => all.findIndex((m) => m.label === meta.label) === index
    ),
    { cssClass: 'status-pending', label: 'Pending', legendColor: '#818cf8' },
    EMPTY_STATUS_META,
    OTHER_STATUS_META
  ];

  onVehicleSelect(option: VehicleOption | null): void {
    this.selectedVehicle.set(option);
    this.selectedVehicleId.set(option?.id ?? null);
    this.vehicleDetail.set(null);
    this.vehicleTyreModelConfig.set(null);
    this.vehicleTotalKilometer.set(option?.totalKilometer ?? null);
    this.pendingIssueItems.set([]);
    this.pendingReceiptItems.set([]);

    if (!option?.id) return;
    this.loadVehicleDetail(option.id);
  }

  private loadVehicleDetail(vehicleId: string): void {
    this.loading.set(true);

    const payload = {
      include: {
        controllingLocation: { select: { id: true, nameCode: true } },
        model: {
          select: {
            id: true,
            modelName: true,
            totalTyres: true,
            noOfTyresWithoutStephne: true,
            noOfStephne: true
          }
        },
        currentTyres: {
          include: {
            wheelPosition: { select: { id: true, codeValue: true } },
            status: { select: { id: true, codeValue: true } },
            stockStatus: { select: { id: true, nameCode: true, status: true } },
            oemVehicle: { select: { id: true, vehicleNumber: true } },
            currentVehicle: { select: { id: true, vehicleNumber: true } }
          }
        }
      }
    };

    this.fleetService.detailVehicle(vehicleId, payload)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response: unknown) => {
          const detail = this.extractData<VehicleDetail>(response) ?? {};
          this.vehicleDetail.set(detail);
          this.vehicleTotalKilometer.set((detail.totalKilometer as number | null) ?? null);

          // Fetch tyre model configuration for the vehicle master model
          this.loadTyreModelConfigForVehicle(detail);
        },
        error: () => {
          this.vehicleDetail.set(null);
          this.vehicleTyreModelConfig.set(null);
        }
      });
  }

  private loadTyreModelConfigForVehicle(detail: VehicleDetail): void {
    const modelId = (detail.modelId as string) || (detail.model?.id as string) || this.selectedVehicle()?.modelId || null;
    if (!modelId) {
      this.vehicleTyreModelConfig.set(null);
      return;
    }

    const count = detail.noOfTyresWithoutStepney ?? detail.model?.noOfTyresWithoutStephne;

    const payload = {
      filters: {
        productModelDetails: {
          some: {
            productModelId: modelId
          }
        },
        ...(count ? { noOfTyresWithoutStephne: count } : {})
      },
      include: {
        positionDetails: {
          include: {
            wheelPosition: { select: { id: true, codeValue: true, codeDescription: true } }
          }
        },
        productModelDetails: {
          include: {
            productModel: { select: { id: true, modelName: true } }
          }
        }
      }
    };

    this.fleetService.getTyreModelConfigure(payload).subscribe({
      next: (res: any) => {
        const list = res?.data?.data ?? res?.data;
        const records = Array.isArray(list) ? list : [];
        if (records.length > 0 && records[0]?.positionDetails?.length > 0) {
          this.vehicleTyreModelConfig.set(records[0]);
        } else {
          this.vehicleTyreModelConfig.set(null);
        }
      },
      error: () => {
        this.vehicleTyreModelConfig.set(null);
      }
    });
  }

  private buildConfigFromTyreModelConfig(configRecord: any): VehicleConfigurationDefinition | null {
    const rawPositions = configRecord.positionDetails || [];
    const configuredList: { id: string; codeValue: string }[] = rawPositions
      .map((item: any) => ({
        id: item.wheelPositionId || item.wheelPosition?.id || item.id,
        codeValue: item.wheelPosition?.codeValue || item.codeValue
      }))
      .filter((p: any) => !!p.codeValue);

    if (configuredList.length === 0) {
      return null;
    }

    const norm = (s: string) => this.normalize(s);

    const findConfiguredMatch = (idealCode: string): string | null => {
      const direct = configuredList.find((p) => norm(p.codeValue) === norm(idealCode));
      if (direct) return direct.codeValue;

      // Handle aliases: SL <=> S1L, SR <=> S1R
      if (norm(idealCode) === norm('S1L')) {
        const alias = configuredList.find((p) => norm(p.codeValue) === norm('SL'));
        if (alias) return alias.codeValue;
      }
      if (norm(idealCode) === norm('SL')) {
        const alias = configuredList.find((p) => norm(p.codeValue) === norm('S1L'));
        if (alias) return alias.codeValue;
      }
      if (norm(idealCode) === norm('S1R')) {
        const alias = configuredList.find((p) => norm(p.codeValue) === norm('SR'));
        if (alias) return alias.codeValue;
      }
      if (norm(idealCode) === norm('SR')) {
        const alias = configuredList.find((p) => norm(p.codeValue) === norm('S1R'));
        if (alias) return alias.codeValue;
      }

      // Single tyre on dual axle aliases (e.g. D1L <=> D1LO, D1R <=> D1RO)
      for (const prefix of ['D1', 'D2', 'D3', 'D4', 'T1', 'T2', 'T3', 'T4']) {
        if (norm(idealCode) === norm(`${prefix}LO`)) {
          const alias = configuredList.find((p) => norm(p.codeValue) === norm(`${prefix}L`));
          if (alias) return alias.codeValue;
        }
        if (norm(idealCode) === norm(`${prefix}RO`)) {
          const alias = configuredList.find((p) => norm(p.codeValue) === norm(`${prefix}R`));
          if (alias) return alias.codeValue;
        }
      }

      return null;
    };

    const axleTemplates: AxleGroupDefinition[] = [
      steeringAxle('S1'),
      steeringAxle('S2'),
      dualAxle('D1', 'Drive', 'Tractor'),
      dualAxle('D2', 'Drive', 'Tractor'),
      dualAxle('D3', 'Drive', 'Tractor'),
      dualAxle('D4', 'Drive', 'Tractor'),
      dualAxle('T1', 'Trailer', 'Trailer'),
      dualAxle('T2', 'Trailer', 'Trailer'),
      dualAxle('T3', 'Trailer', 'Trailer'),
      dualAxle('T4', 'Trailer', 'Trailer')
    ];

    const matchedAxles: AxleGroupDefinition[] = [];

    for (const axle of axleTemplates) {
      const validPositions: WheelPositionCode[] = [];

      for (const pos of axle.positions) {
        const matchedCode = findConfiguredMatch(pos.code);
        if (matchedCode) {
          validPositions.push({
            code: matchedCode,
            side: pos.side,
            wheel: pos.wheel
          });
        }
      }

      if (validPositions.length > 0) {
        matchedAxles.push({
          axleCode: axle.axleCode,
          axleType: axle.axleType,
          unit: axle.unit,
          wheelSequence: axle.wheelSequence,
          positions: validPositions
        });
      }
    }

    if (matchedAxles.length === 0) {
      return null;
    }

    const totalRunning = configRecord.noOfTyresWithoutStephne || configuredList.length;

    return {
      configCode: 'TYRE_MODEL_CONFIG',
      name: 'Tyre Model Configuration',
      totalTyresWithoutStepney: totalRunning,
      axleGroups: matchedAxles
    };
  }

  private statusMetaFor(tyre: TyreDetail | null): TyreStatusMeta {
    if (!tyre) {
      return EMPTY_STATUS_META;
    }
    const code = this.normalize(tyre.status?.codeValue ?? tyre.stockStatus?.status ?? '');
    return TYRE_STATUS_META[code] ?? OTHER_STATUS_META;
  }

  private normalize(value: string): string {
    return value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  }

  private extractData<T>(response: unknown): T | null {
    const record = this.asRecord(response);
    const data = this.asRecord(record['data']);
    return (data['data'] ?? record['data'] ?? response) as T;
  }

  /** Only tyres issued to a vehicle are receipt-eligible; clicking any other status does nothing. */
  isIssued(tyre: TyreDetail | null): boolean {
    if (!tyre) {
      return false;
    }
    const stockStatusCode = this.normalize(tyre.stockStatus?.status ?? '');
    return stockStatusCode === 'ISSUED';
  }

  closeReceiptDialog(): void {
    this.receiptDialogVisible.set(false);
    this.selectedTyreForReceipt.set(null);
  }

  addReceiptToPending(): void {
    if (this.receiptForm.invalid) {
      this.receiptForm.markAllAsTouched();
      return;
    }

    const tyre = this.selectedTyreForReceipt();
    const vehicleId = this.selectedVehicleId();
    const locationId = this.commonLocationId();
    const storeId = this.commonStoreId();
    const positionCode = this.selectedTyrePositionLabel();
    const { currentDepth, inventoryStatusId } = this.receiptForm.getRawValue();
    const selectedOpt = this.selectedReceiptInventoryStatusOption();

    if (!tyre?.id || !vehicleId || !locationId || !storeId) {
      return;
    }

    this.pendingReceiptItems.update((items) => [
      ...items,
      {
        tyreId: tyre.id as string,
        tyreNumber: tyre.tyreNumber ?? (tyre.id as string),
        positionCode,
        currentDepth: currentDepth ?? null,
        inventoryStatusId: inventoryStatusId ?? undefined,
        inventoryStatusLabel: selectedOpt?.nameCode || selectedOpt?.status || 'Used'
      }
    ]);

    this.closeReceiptDialog();
  }

  /** Removes a queued row from the side panel — once removed, that tyre's position becomes
   *  clickable again (it's excluded from pendingReceiptTyreIds, which isPositionClickable checks). */
  removeReceiptPendingItem(tyreId: string): void {
    this.pendingReceiptItems.update((items) => items.filter((i) => i.tyreId !== tyreId));
  }

  submitAllReceipts(): void {
    const vehicleId = this.selectedVehicleId();
    const locationId = this.commonLocationId();
    const storeId = this.commonStoreId();
    const receiptDate = this.commonReceiptDate();
    const items = this.pendingReceiptItems();

    if (!vehicleId || !locationId || !storeId || !receiptDate || !items.length) {
      return;
    }

    const payload = {
      vehicleId,
      locationId,
      storeId,
      receiptDate: this.formatDateForApi(receiptDate),
      vehicleCurrentKm: this.vehicleTotalKilometer(),
      tyres: items.map((item) => ({
        tyreId: item.tyreId,
        currentDepth: item.currentDepth,
        ...(item.inventoryStatusId ? { inventoryStatusId: item.inventoryStatusId } : {})
      }))
    };

    this.submittingReceipt.set(true);
    this.fleetMaintenanceService.receiptTyre(payload)
      .pipe(finalize(() => this.submittingReceipt.set(false)))
      .subscribe({
        next: (response: any) => {
          this.utilityService.showSuccess(response?.message || 'Tyres receipted successfully');
          this.pendingReceiptItems.set([]);
          this.loadVehicleDetail(vehicleId);
          this.onHandInventoryRefreshTick.update((v) => v + 1);
        },
        error: (err: any) => {
          this.utilityService.showError(err?.error?.message || 'Failed to receipt tyres');
        }
      });
  }

  private formatDateForApi(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    const y = date.getFullYear();
    const m = pad(date.getMonth() + 1);
    const d = pad(date.getDate());
    const h = pad(date.getHours());
    const min = pad(date.getMinutes());
    const s = pad(date.getSeconds());
    return `${y}-${m}-${d} ${h}:${min}:${s}`;
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  }

  /** Fetched once — used to resolve the UUID behind a position code (e.g. "D2RO")
   *  so we can auto-fill + lock the wheel position field when issuing to a known empty slot. */
  private loadWheelPositionOptions(): void {
    this.apiClient.post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, this.wheelPositionPayload).subscribe({
      next: (response: unknown) => {
        const list = this.extractData<WheelPositionOption[]>(response) ?? [];
        this.globalWheelPositionOptions.set(Array.isArray(list) ? list : []);
      },
      error: () => {
        this.globalWheelPositionOptions.set([]);
      }
    });
  }

  private resolveWheelPositionId(code: string): string | null {
    const target = this.normalize(code);
    const configPositions = this.vehicleTyreModelConfig()?.positionDetails;
    if (Array.isArray(configPositions)) {
      for (const pos of configPositions) {
        const wp = pos.wheelPosition;
        if (wp?.codeValue && this.normalize(wp.codeValue) === target && (wp.id || pos.wheelPositionId)) {
          return wp.id || pos.wheelPositionId;
        }
      }
    }

    const list = this.globalWheelPositionOptions();
    const direct = list.find((opt) => this.normalize(opt.codeValue ?? '') === target);
    if (direct?.id) return direct.id;

    // Handle aliases: SL <=> S1L, SR <=> S1R
    if (target === 'SL') return list.find((opt) => this.normalize(opt.codeValue ?? '') === 'S1L')?.id ?? null;
    if (target === 'S1L') return list.find((opt) => this.normalize(opt.codeValue ?? '') === 'SL')?.id ?? null;
    if (target === 'SR') return list.find((opt) => this.normalize(opt.codeValue ?? '') === 'S1R')?.id ?? null;
    if (target === 'S1R') return list.find((opt) => this.normalize(opt.codeValue ?? '') === 'SR')?.id ?? null;

    // Single tyre on dual axle aliases (D1L <=> D1LO, D1R <=> D1RO, etc.)
    for (const prefix of ['D1', 'D2', 'D3', 'D4', 'T1', 'T2', 'T3', 'T4']) {
      if (target === `${prefix}L`) return list.find((opt) => this.normalize(opt.codeValue ?? '') === `${prefix}LO`)?.id ?? null;
      if (target === `${prefix}LO`) return list.find((opt) => this.normalize(opt.codeValue ?? '') === `${prefix}L`)?.id ?? null;
      if (target === `${prefix}R`) return list.find((opt) => this.normalize(opt.codeValue ?? '') === `${prefix}RO`)?.id ?? null;
      if (target === `${prefix}RO`) return list.find((opt) => this.normalize(opt.codeValue ?? '') === `${prefix}R`)?.id ?? null;
    }

    return null;
  }

  isEmpty(tyre: TyreDetail | null): boolean {
    return !tyre;
  }

  isPositionClickable(tyre: TyreDetail | null, positionCode: string): boolean {
    const mode = this.actionMode();
    if (mode === 'issue') {
      return this.isEmpty(tyre) && !this.pendingIssuePositionCodes().has(positionCode);
    }
    if (mode === 'receipt') {
      return this.isIssued(tyre) && !!tyre?.id && !this.pendingReceiptTyreIds().has(tyre.id);
    }
    return false;
  }

  isPending(tyre: TyreDetail | null, positionCode: string): boolean {
    const mode = this.actionMode();
    if (mode === 'issue') {
      return this.pendingIssuePositionCodes().has(positionCode);
    }
    if (mode === 'receipt') {
      return !!tyre?.id && this.pendingReceiptTyreIds().has(tyre.id);
    }
    return false;
  }

  private openRemoveConfirm(mode: ActionMode, tyre: TyreDetail | null, positionCode: string): void {
    if (mode === 'issue') {
      const item = this.pendingIssueItems().find((i) => i.positionCode === positionCode);
      if (!item) return;
      this.pendingRemoveTarget = { mode: 'issue', key: item.positionCode };
      this.removeConfirmTyreNumber.set(item.tyreNumber);
    } else if (mode === 'receipt') {
      const item = this.pendingReceiptItems().find((i) => i.tyreId === tyre?.id);
      if (!item) return;
      this.pendingRemoveTarget = { mode: 'receipt', key: item.tyreId };
      this.removeConfirmTyreNumber.set(item.tyreNumber);
    }
    this.removeConfirmVisible.set(true);
  }

  confirmRemovePendingItem(): void {
    const target = this.pendingRemoveTarget;
    if (!target) {
      this.closeRemoveConfirm();
      return;
    }
    if (target.mode === 'issue') {
      this.removeIssuePendingItem(target.key);
    } else {
      this.removeReceiptPendingItem(target.key);
    }
    this.closeRemoveConfirm();
  }

  closeRemoveConfirm(): void {
    this.removeConfirmVisible.set(false);
    this.pendingRemoveTarget = null;
  }

  onTyreNodeClick(tyre: TyreDetail | null, positionCode: string): void {
    const mode = this.actionMode();
    if (!mode) {
      this.utilityService.showWarn('Please select "Issue Tyre" or "Receipt Tyre" from the Action dropdown first.');
      return;
    }

    if (this.isPending(tyre, positionCode)) {
      this.openRemoveConfirm(mode, tyre, positionCode);
      return;
    }

    if (!this.isPositionClickable(tyre, positionCode)) {
      return;
    }
    if (mode === 'issue') {
      this.openIssueDialogForPosition(positionCode);
    } else {
      this.openReceiptDialog(tyre as TyreDetail, positionCode);
    }
  }

  onDiagramTyreClick(event: TyreClickEvent): void {
    this.onTyreNodeClick(event.tyre, event.positionCode);
  }

  private loadDefaultUsedInventoryStatus(): void {
    const payload = {
      filters: {
        status: 'Used'
      },
      select: { id: true, nameCode: true, status: true }
    };

    this.apiClient.post<any>(this.inventoryStatusEndpoint, payload).subscribe({
      next: (res: any) => {
        const list = this.extractData<any[]>(res) ?? [];
        const item = Array.isArray(list) ? list[0] : list;
        if (item?.id) {
          this.defaultUsedInventoryStatus = {
            id: item.id,
            nameCode: item.nameCode
          };
          if (this.receiptDialogVisible() && !this.receiptForm.get('inventoryStatusId')?.value) {
            this.receiptForm.patchValue({ inventoryStatusId: item.id });
            this.selectedReceiptInventoryStatusOption.set(this.defaultUsedInventoryStatus);
          }
        }
      }
    });
  }

  onReceiptInventoryStatusChange(value: string | null): void {
    this.receiptForm.get('inventoryStatusId')?.setValue(value);
  }

  onReceiptInventoryStatusSelect(option: any): void {
    this.selectedReceiptInventoryStatusOption.set(option);
    if (option?.id) {
      this.receiptForm.get('inventoryStatusId')?.setValue(option.id);
    }
  }

  private openReceiptDialog(tyre: TyreDetail, positionCode: string): void {
    if (!this.commonLocationId() || !this.commonStoreId()) {
      this.utilityService.showWarn('Please select Location and Store first');
      return;
    }
    this.selectedTyreForReceipt.set(tyre);
    this.selectedTyrePositionLabel.set(positionCode);

    const defaultId = this.defaultUsedInventoryStatus?.id ?? null;
    const defaultOption = this.defaultUsedInventoryStatus;

    this.receiptForm.reset({
      currentDepth: (tyre.currentDepth as number | null) ?? null,
      inventoryStatusId: defaultId
    });
    this.selectedReceiptInventoryStatusOption.set(defaultOption);

    if (!defaultId) {
      this.loadDefaultUsedInventoryStatus();
    }

    this.receiptDialogVisible.set(true);
  }

  openIssueDialogForPosition(positionCode: string): void {
    if (!this.commonLocationId() || !this.commonStoreId() || !this.commonIssueDate()) {
      this.utilityService.showWarn('Please select Location, Store and Issue Date first');
      return;
    }
    const wheelPositionId = this.resolveWheelPositionId(positionCode);
    if (!wheelPositionId) {
      this.utilityService.showWarn(
        `Wheel Position "${positionCode}" is not set up in Quick Code Master yet. Please add it before issuing a tyre to this slot.`
      );
      return;
    }
    this.issueMode.set('position');
    this.selectedPositionLabelForIssue.set(positionCode);
    this.selectedWheelPositionId.set(wheelPositionId);
    this.selectedTyreForIssue.set(null);
    this.selectedTyreIdForIssue.set(null);
    this.onHandInventoryRefreshTick.update((v) => v + 1);

    this.issueForm.reset({ issueNsd: null });
    this.issueDialogVisible.set(true);
    this.reopenIssueDropdown();
  }

  openGeneralIssueDialog(): void {
    if (!this.commonLocationId() || !this.commonStoreId() || !this.commonIssueDate()) {
      this.utilityService.showWarn('Please select Location, Store and Issue Date first');
      return;
    }
    this.issueMode.set('general');
    this.selectedPositionLabelForIssue.set('');
    this.selectedWheelPositionId.set(null);
    this.selectedWheelPositionOption.set(null);
    this.selectedTyreForIssue.set(null);
    this.selectedTyreIdForIssue.set(null);
    this.onHandInventoryRefreshTick.update((v) => v + 1);

    this.issueForm.reset({ issueNsd: null });
    this.issueDialogVisible.set(true);
    this.reopenIssueDropdown();
  }

  onIssueTyreSelect(option: StockTyreOption | null): void {
    this.selectedTyreForIssue.set(option ?? null);
    this.selectedTyreIdForIssue.set(option?.id ?? null);

    if (option) {
      this.issueForm.patchValue({
        issueNsd: option.currentDepth ?? null
      });
    } else {
      this.issueForm.reset({ issueNsd: null });
    }
  }

  onIssueWheelPositionSelect(option: WheelPositionOption | null): void {
    this.selectedWheelPositionOption.set(option);
    this.selectedWheelPositionId.set(option?.id ?? null);
    this.selectedTyreForIssue.set(null);
    this.selectedTyreIdForIssue.set(null);
    this.reopenIssueDropdown();
  }

  closeIssueDialog(): void {
    this.issueDialogVisible.set(false);
  }

  /** Confirm button inside the per-position Issue popup routes here when issueMode === 'position'.
   *  Queues the row into pendingIssueItems instead of calling the API — the side panel's bulk
   *  button is what actually submits. The General Issue dialog (issueMode === 'general') is
   *  untouched and still calls submitIssue() directly, unchanged from before. */
  onIssueDialogConfirm(): void {
    if (this.issueMode() === 'general') {
      this.submitIssue();
      return;
    }
    this.addIssueToPending();
  }

  private addIssueToPending(): void {
    if (this.issueForm.invalid || !this.selectedTyreIdForIssue() || !this.selectedWheelPositionId()) {
      this.issueForm.markAllAsTouched();
      if (!this.selectedTyreIdForIssue()) {
        this.utilityService.showWarn('Please select a Tyre before adding.');
      } else if (!this.selectedWheelPositionId()) {
        this.utilityService.showWarn('Wheel Position is not resolved. Please select a Wheel Position.');
      }
      return;
    }

    const tyreId = this.selectedTyreIdForIssue() as string;
    const wheelPositionId = this.selectedWheelPositionId() as string;
    const positionCode = this.selectedPositionLabelForIssue();
    const tyre = this.selectedTyreForIssue();
    const { issueNsd } = this.issueForm.getRawValue();

    this.pendingIssueItems.update((items) => [
      ...items,
      {
        positionCode,
        positionLabel: positionCode,
        wheelPositionId,
        tyreId,
        tyreNumber: tyre?.tyreNumber ?? tyreId,
        issueNsd: issueNsd ?? null
      }
    ]);

    this.closeIssueDialog();
  }

  /** Removes a queued row from the side panel — once removed, that position becomes
   *  clickable again (excluded from pendingIssuePositionCodes, which isPositionClickable checks). */
  removeIssuePendingItem(positionCode: string): void {
    this.pendingIssueItems.update((items) => items.filter((i) => i.positionCode !== positionCode));
  }

  submitAllIssues(): void {
    const vehicleId = this.selectedVehicleId();
    const locationId = this.commonLocationId();
    const storeId = this.commonStoreId();
    const issueDate = this.commonIssueDate();
    const items = this.pendingIssueItems();

    if (!vehicleId || !locationId || !storeId || !issueDate || !items.length) {
      return;
    }

    const payload = {
      vehicleId,
      locationId,
      storeId,
      issueDate: this.formatDateForApi(issueDate),
      vehicleCurrentKm: this.vehicleTotalKilometer(),
      tyres: items.map((item) => ({
        tyreId: item.tyreId,
        wheelPositionId: item.wheelPositionId,
        stepney: this.normalize(item.positionCode).startsWith('STEPNEY'),
        issueNsd: item.issueNsd
      }))
    };

    this.submittingIssue.set(true);
    this.fleetMaintenanceService.issuedTyre(payload)
      .pipe(finalize(() => this.submittingIssue.set(false)))
      .subscribe({
        next: (res: any) => {
          this.utilityService.showSuccess(res?.message || 'Tyres issued successfully');
          this.pendingIssueItems.set([]);
          this.loadVehicleDetail(vehicleId);
          this.onHandInventoryRefreshTick.update((v) => v + 1);
        },
        error: (err: any) => {
          this.utilityService.showError(err?.error?.message || 'Failed to issue tyres');
        }
      });
  }

  submitIssue(): void {
    if (this.issueForm.invalid || !this.selectedTyreIdForIssue() || !this.selectedWheelPositionId()) {
      this.issueForm.markAllAsTouched();
      if (!this.selectedTyreIdForIssue()) {
        this.utilityService.showWarn('Please select a Tyre before issuing.');
      } else if (!this.selectedWheelPositionId()) {
        this.utilityService.showWarn('Wheel Position is not resolved. Please select a Wheel Position.');
      }
      return;
    }

    const vehicleId = this.selectedVehicleId();
    const tyreId = this.selectedTyreIdForIssue();
    const wheelPositionId = this.selectedWheelPositionId();
    const locationId = this.commonLocationId();
    const storeId = this.commonStoreId();
    const issueDate = this.commonIssueDate();
    const { issueNsd } = this.issueForm.getRawValue();

    if (!vehicleId || !locationId || !storeId || !tyreId || !wheelPositionId || !issueDate) {
      return;
    }

    const positionCode = this.issueMode() === 'position'
      ? this.selectedPositionLabelForIssue()
      : (this.selectedWheelPositionOption()?.codeValue ?? '');

    const payload = {
      vehicleId,
      locationId,
      storeId,
      issueDate: this.formatDateForApi(issueDate),
      vehicleCurrentKm: this.vehicleTotalKilometer(),
      tyres: [{
        tyreId,
        wheelPositionId,
        stepney: this.normalize(positionCode).startsWith('STEPNEY'),
        issueNsd
      }]
    };

    this.submittingIssue.set(true);
    this.fleetMaintenanceService.issuedTyre(payload)
      .pipe(finalize(() => this.submittingIssue.set(false)))
      .subscribe({
        next: (res: any) => {
          this.utilityService.showSuccess(res?.message || 'Tyre issued successfully');
          this.closeIssueDialog();
          this.loadVehicleDetail(vehicleId);
          this.onHandInventoryRefreshTick.update((v) => v + 1);
        },
        error: (err: any) => {
          this.utilityService.showError(err?.error?.message || 'Failed to issue tyre');
        }
      });
  }
}