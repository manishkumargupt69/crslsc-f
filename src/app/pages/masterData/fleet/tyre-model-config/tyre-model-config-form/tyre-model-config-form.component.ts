import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { FleetService } from '../../fleet.service';
import { GlobalService } from '@/pages/masterData/global/global.service';
import { UtilityService } from '@/layout/service/utility.service';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { MultiSelectModule } from 'primeng/multiselect';
import { InputTextModule } from 'primeng/inputtext';
import { VehicleTyreDiagramComponent } from '@/shared/components/vehicle-tyre-diagram/vehicle-tyre-diagram.component';
import { DualAxleView, GenericPositionView, SteeringAxleView, TyreClickEvent, WheelPart, WheelSide } from '@/shared/components/vehicle-tyre-diagram/vehicle-tyre-diagram.types';
import { AxleGroupDefinition, ALL_WHEELER_CONFIG, steeringAxle, dualAxle, WheelPositionCode } from '@/pages/fleet-maintenance/tyre-management/vehicle-tyre-configurations';

@Component({
  selector: 'app-tyre-model-config-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    DropdownModule,
    MultiSelectModule,
    InputTextModule,
    VehicleTyreDiagramComponent
  ],
  templateUrl: './tyre-model-config-form.component.html',
  styleUrl: './tyre-model-config-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TyreModelConfigFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fleetService = inject(FleetService);
  private readonly globalService = inject(GlobalService);
  private readonly utilityService = inject(UtilityService);
  private readonly navigationInfo = (this.router.getCurrentNavigation()?.extras as any)?.info;

  private readonly EMPTY_STATUS_META = {
    cssClass: 'status-empty',
    label: 'Available',
    legendColor: '#94a3b8'
  };

  private readonly MOUNTED_STATUS_META = {
    cssClass: 'status-mounted',
    label: 'Selected',
    legendColor: '#10b981'
  };

  readonly tyreCountOptions = [
    { label: '4 Tyres', value: 4 },
    { label: '6 Tyres', value: 6 },
    { label: '8 Tyres', value: 8 },
    { label: '10 Tyres', value: 10 },
    { label: '12 Tyres', value: 12 },
    { label: '14 Tyres', value: 14 },
    { label: '16 Tyres', value: 16 },
    { label: '18 Tyres', value: 18 },
    { label: '20 Tyres', value: 20 },
    { label: '22 Tyres', value: 22 },
    { label: '24 Tyres', value: 24 },
    { label: '28 Tyres', value: 28 }
  ];

  form!: FormGroup;
  modelId: string | null = null;
  isViewOnly = false;
  returnUrl = '/masterData/fleet/tyre-model-config';

  readonly isSubmitting = signal<boolean>(false);
  readonly isLoadingDetails = signal<boolean>(false);
  readonly productModelOptions = signal<any[]>([]);
  readonly selectedPositions = signal<Set<string>>(new Set());
  readonly targetCount = signal<number>(0);
  readonly wheelPositions = signal<any[]>([]);
  readonly positionSearch = signal<string>('');

  readonly filteredWheelPositions = computed(() => {
    const list = this.wheelPositions();
    const query = this.positionSearch().trim().toLowerCase();
    if (!query) return list;
    return list.filter(
      (pos: any) =>
        (pos.codeValue && pos.codeValue.toLowerCase().includes(query)) ||
        (pos.codeDescription && pos.codeDescription.toLowerCase().includes(query))
    );
  });

  ngOnInit(): void {
    this.initForm();
    this.extractNavigationState();
    this.loadWheelPositions();

    if (this.modelId) {
      this.loadDetail(this.modelId);
    }
  }

  loadWheelPositions(): void {
    const payload = {
      filters: {
        codeType: 'TyreWheelPosition'
      },
      page: 1,
      limit: 100,
      sortBy: 'codeValue',
      sortOrder: 'asc',
      select: {
        id: true,
        codeValue: true,
        codeDescription: true
      }
    };
    this.globalService.getQuickCode(payload).subscribe({
      next: (res: any) => {
        const list = res?.data?.data || [];
        this.wheelPositions.set(list);
      },
      error: () => {
        this.wheelPositions.set([]);
      }
    });
  }

  private initForm(): void {
    this.form = this.fb.group({
      noOfTyresWithoutStephne: [null, [Validators.required]],
      productModelId: [[], [Validators.required]]
    });
  }

  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const info =
      this.navigationInfo ||
      (nav?.extras as any)?.info ||
      nav?.extras?.state?.['info'] ||
      (history.state && history.state['info']);

    if (info) {
      if (info.returnUrl) {
        this.returnUrl = info.returnUrl;
      }
      this.isViewOnly = !!info.viewOnly;

      const initial = info.initialValue;
      if (initial) {
        this.modelId = initial.id || initial._id || null;
      } else if (info.id) {
        this.modelId = info.id;
      }
    }

    if (!this.modelId) {
      this.modelId = this.route.snapshot.queryParams['id'] || this.route.snapshot.params['id'] || null;
    }
    if (this.route.snapshot.queryParams['viewOnly'] === 'true') {
      this.isViewOnly = true;
    }

    if (this.isViewOnly) {
      this.form.disable();
    }
  }

  loadDetail(id: string): void {
    this.isLoadingDetails.set(true);
    const payload = {
      include: {
        positionDetails: {
          include: { wheelPosition: { select: { codeValue: true, id: true } } }
        },
        productModelDetails: {
          include: { productModel: { select: { modelName: true, id: true } } }
        }
      }
    }
    this.fleetService.detailTyreModelConfigure(id, payload)
      .pipe(finalize(() => this.isLoadingDetails.set(false)))
      .subscribe({
        next: (res: any) => {
          this.patchDetailData(res?.data?.data);
        },
        error: () => {
          this.utilityService.showError('Failed to load tyre model configuration details.');
        }
      });
  }

  private patchDetailData(detail: any): void {
    if (!detail) return;

    const count = detail.noOfTyresWithoutStephne || 6;
    const modelIds = detail.productModelDetails?.map((item: any) => item.productModelId) || [];

    if (detail.productModelDetails?.length) {
      this.productModelOptions.set(
        detail.productModelDetails.map((item: any) => ({
          id: item.productModelId,
          modelName: item.productModel?.modelName
        }))
      );
    }

    this.targetCount.set(count);

    const positionCodes = detail.positionDetails?.map(
      (item: any) => item.wheelPosition?.codeValue || item.codeValue
    ).filter(Boolean) || [];

    this.selectedPositions.set(
      new Set(positionCodes.length ? positionCodes : (detail.selectedPosition || detail.selectedPositions || []))
    );

    this.form.patchValue({
      noOfTyresWithoutStephne: count,
      productModelId: modelIds
    });

    this.loadProductModels(count);

    if (this.isViewOnly) {
      this.form.disable();
    }
  }

  onTyreCountChange(count: number): void {
    if (!count) {
      this.targetCount.set(0);
      this.productModelOptions.set([]);
      this.form.patchValue({ productModelId: [] });
      this.selectedPositions.set(new Set());
      return;
    }

    this.targetCount.set(count);
    this.loadProductModels(count);
  }

  loadProductModels(count: number): void {
    const payload = {
      filters: {
        noOfTyresWithoutStephne: count
      },
      page: 1,
      limit: 10,
      sortBy: 'modelName',
      sortOrder: 'asc',
      select: {
        id: true,
        modelName: true,
        noOfTyresWithoutStephne: true
      }
    };
    this.fleetService.getProductModel(payload)
      .subscribe({
        next: (res: any) => {
          const list = res?.data?.data || [];
          this.productModelOptions.set(list);
        },
        error: () => { }
      });
  }

  readonly fullVehicleAxleGroups: AxleGroupDefinition[] = [
    steeringAxle('S1'),
    steeringAxle('S2'),
    dualAxle('D1', 'Drive', 'Tractor'),
    dualAxle('D2', 'Drive', 'Tractor'),
    dualAxle('D3', 'Drive', 'Tractor'),
    dualAxle('T1', 'Trailer', 'Trailer'),
    dualAxle('T2', 'Trailer', 'Trailer'),
    dualAxle('T3', 'Trailer', 'Trailer')
  ];

  readonly activeAxleGroups = computed<AxleGroupDefinition[]>(() => this.fullVehicleAxleGroups);

  private resolvePositionCode(idealCode: string): string {
    const list = this.wheelPositions();
    if (!list || list.length === 0) return idealCode;

    const exact = list.find((p: any) => p.codeValue === idealCode);
    if (exact) return idealCode;

    if (idealCode === 'SL') {
      const s1l = list.find((p: any) => p.codeValue === 'S1L');
      if (s1l) return 'S1L';
    }
    if (idealCode === 'SR') {
      const s1r = list.find((p: any) => p.codeValue === 'S1R');
      if (s1r) return 'S1R';
    }
    if (idealCode === 'S1L') {
      const sl = list.find((p: any) => p.codeValue === 'SL');
      if (sl) return 'SL';
    }
    if (idealCode === 'S1R') {
      const sr = list.find((p: any) => p.codeValue === 'SR');
      if (sr) return 'SR';
    }

    return idealCode;
  }

  private emptyPositionView(side: WheelSide): GenericPositionView {
    return { code: '', label: '', side, tyre: null, statusMeta: this.EMPTY_STATUS_META };
  }

  private buildPositionView(pos: WheelPositionCode): GenericPositionView {
    const code = this.resolvePositionCode(pos.code);
    const isSelected = this.selectedPositions().has(code);
    return {
      code,
      label: code,
      side: pos.side,
      wheel: pos.wheel,
      tyre: null,
      statusMeta: isSelected ? this.MOUNTED_STATUS_META : this.EMPTY_STATUS_META
    };
  }

  readonly steeringAxles = computed<SteeringAxleView[]>(() => {
    const groups = this.activeAxleGroups();
    return groups
      .filter((g) => g.axleType === 'Steering')
      .map((g) => {
        const left = g.positions.find((p) => p.side === 'Left');
        const right = g.positions.find((p) => p.side === 'Right');
        const suffix = g.axleCode.replace(/^S/, '');
        return {
          axleCode: g.axleCode,
          label: suffix ? `Steering Axle ${suffix}` : 'Steering Axle',
          left: left ? this.buildPositionView(left) : this.emptyPositionView('Left'),
          right: right ? this.buildPositionView(right) : this.emptyPositionView('Right')
        };
      });
  });

  readonly dualAxles = computed<DualAxleView[]>(() => {
    const groups = this.activeAxleGroups();
    return groups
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
          leftOuter: lo ? this.buildPositionView(lo) : null,
          leftInner: li ? this.buildPositionView(li) : null,
          rightInner: ri ? this.buildPositionView(ri) : null,
          rightOuter: ro ? this.buildPositionView(ro) : null
        };
      });
  });

  readonly tractorDualAxles = computed<DualAxleView[]>(() =>
    [...this.dualAxles()]
      .filter((a) => a.unit === 'Tractor')
      .sort((a, b) => b.axleCode.localeCompare(a.axleCode))
  );

  readonly trailerDualAxles = computed<DualAxleView[]>(() =>
    [...this.dualAxles()]
      .filter((a) => a.unit === 'Trailer')
      .sort((a, b) => b.axleCode.localeCompare(a.axleCode))
  );

  nodeStatusClassFn = (tyre: any, positionCode: string): string => {
    return this.selectedPositions().has(positionCode) ? 'status-mounted' : 'status-empty';
  };

  nodeLabelFn = (tyre: any, positionCode: string, fallbackLabel: string): string => {
    return positionCode || fallbackLabel;
  };

  isClickableFn = (_tyre: any, positionCode: string): boolean => {
    return !this.isViewOnly && !!positionCode;
  };

  onDiagramTyreClick(event: TyreClickEvent): void {
    if (this.isViewOnly) return;
    if (event.positionCode) {
      this.togglePosition(event.positionCode);
    }
  }

  togglePosition(code: string): void {
    if (this.isViewOnly) return;
    if (!code) return;

    this.selectedPositions.update((current) => {
      const updated = new Set(current);
      if (updated.has(code)) {
        updated.delete(code);
      } else {
        updated.add(code);
      }
      return updated;
    });
  }

  clearPositions(): void {
    if (this.isViewOnly) return;
    this.selectedPositions.set(new Set());
  }

  onSubmit(): void {
    if (this.isViewOnly) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.utilityService.showWarn('Please select No. of Tyres and at least one Product Model.');
      return;
    }

    const selectedCodes = Array.from(this.selectedPositions());
    const target = this.targetCount();

    if (selectedCodes.length !== target) {
      this.utilityService.showWarn(
        `Selected positions count (${selectedCodes.length}) does not match No. of Tyres (${target}). Please select exactly ${target} positions.`
      );
      return;
    }

    const raw = this.form.getRawValue();
    const modelIds = Array.isArray(raw.productModelId) ? raw.productModelId : [raw.productModelId];

    if (!modelIds || modelIds.length === 0) {
      this.utilityService.showWarn('Please select at least one Product Model.');
      return;
    }

    this.isSubmitting.set(true);

    const positions = this.wheelPositions();
    const selectedIds = selectedCodes.map(
      (code) => positions.find((p: any) => p.codeValue === code)?.id || code
    );

    const payload = {
      productModelDetails: modelIds,
      noOfTyresWithoutStephne: raw.noOfTyresWithoutStephne,
      positionDetails: selectedIds
    };

    const request$ = this.modelId
      ? this.fleetService.updateTyreModelConfigure(this.modelId, payload)
      : this.fleetService.addTyreModelConfigure(payload);

    request$
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.goBack();
        }
      });
  }

  goBack(): void {
    this.router.navigateByUrl(this.returnUrl);
  }
}
