import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  signal,
  computed
} from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormArray,
  AbstractControl,
  Validators,
  ReactiveFormsModule,
  FormsModule
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';

import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import {
  SortableFilterTableComponent,
  SortableFilterColumn
} from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { TyreJobsheetService } from '../tyre-jobsheet.service';
import {
  TyreDetailItem,
  TyreJobSheetHeader,
  TyreChecklistItem,
  WheelPositionRef
} from '../tyre-jobsheet.interfaces';
import {
  VEHICLE_ENDPOINTS,
  LOCATION_ENDPOINTS,
  USER_ENDPOINTS,
  QUICK_CODE_ENDPOINTS
} from '@/apiEndPoint';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { CardModule } from 'primeng/card';
import { TooltipModule } from 'primeng/tooltip';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TraceTyreComponent } from '../../trace-tyre/trace-tyre.component';
import {
  VEHICLE_CONFIGURATIONS,
  ALL_WHEELER_CONFIG,
  VehicleConfigurationDefinition,
  WheelPositionCode,
  WheelSide,
  WheelPart,
  dualAxle,
  steeringAxle
} from '../../tyre-management/vehicle-tyre-configurations';

export interface TyreStatusMeta {
  cssClass: string;
  label: string;
  legendColor: string;
}

export interface GenericPositionView {
  code: string;
  label: string;
  side: WheelSide;
  wheel?: WheelPart;
  tyre: any;
  statusMeta: TyreStatusMeta;
}

export interface SteeringAxleView {
  axleCode: string;
  label: string;
  left: GenericPositionView;
  right: GenericPositionView;
}

export interface DualAxleView {
  axleCode: string;
  unit: 'Tractor' | 'Trailer';
  label: string;
  leftOuter: GenericPositionView | null;
  leftInner: GenericPositionView | null;
  rightInner: GenericPositionView | null;
  rightOuter: GenericPositionView | null;
}

export interface StepneyView {
  label: string;
  tyre: any;
  statusMeta: TyreStatusMeta;
}

export interface StepneyColumn {
  left: StepneyView;
  right: StepneyView | null;
}

const STEPNEY_LABEL = 'Stepney';
const TYRE_STATUS_META: Record<string, TyreStatusMeta> = {
  ISSUED: { cssClass: 'status-issued', label: 'Issued / Healthy', legendColor: '#86efac' },
  WARNING: { cssClass: 'status-other', label: 'Low NSD (<= 3mm)', legendColor: '#fde68a' },
  STEPNEY: { cssClass: 'status-stepney', label: 'Stepney', legendColor: '#c084fc' }
};
const EMPTY_STATUS_META: TyreStatusMeta = { cssClass: 'status-empty', label: 'Empty', legendColor: '#f87171' };

@Component({
  selector: 'app-tyre-jobsheet-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    LazyDropdownComponent,
    SortableFilterTableComponent,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    CardModule,
    TooltipModule,
    DatePickerModule,
    SelectModule,
    DialogModule,
    CheckboxModule,
    TextareaModule,
    ConfirmDialogModule,
    SelectButtonModule,
    TraceTyreComponent
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './tyre-jobsheet-form.component.html',
  styleUrls: [
    './tyre-jobsheet-form.component.scss',
    '../../tyre-management/tyre-management.component.scss'
  ]
})
export class TyreJobsheetFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly tyreJobsheetService = inject(TyreJobsheetService);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly t = this.translationService.translate.bind(this.translationService);

  // Navigation data captured in constructor
  private readonly navigationInfo: any;

  // Endpoints & Payloads for LazyDropdowns
  readonly vehicleEndpoint = VEHICLE_ENDPOINTS.GET_ALL;
  readonly vehiclePayload = {
    sortBy: 'vehicleNumber',
    sortOrder: 'asc',
    select: {
      id: true,
      vehicleNumber: true,
      modelName: true,
      totalTyres: true,
      noOfTyresWithoutStepney: true,
      noOfStepney: true,
      totalKilometer: true,
      currentDriverId: true,
      currentDriverName: true,
      currentDriverCode: true,
      currentDriverMobile: true,
      controllingLocationId: true
    }
  };

  readonly locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  readonly locationPayload = {
    sortBy: 'locationName',
    sortOrder: 'asc',
    select: {
      id: true,
      locationName: true,
      locationCode: true,
      nameCode: true
    }
  };

  readonly userEndpoint = USER_ENDPOINTS.GET_ALL;
  readonly supervisorPayload = {
    sortBy: 'name',
    sortOrder: 'asc',
    select: {
      id: true,
      name: true,
      nameCode: true,
      code: true
    }
  };

  readonly wheelPositionEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly wheelPositionPayload = {
    filters: {
      codeType: 'TyreWheelPosition'
    },
    select: {
      id: true,
      codeValue: true,
      codeDescription: true
    },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  // Prefilled LazyDropdown Option Data
  selectedLocationOption: any = null;
  selectedVehicleOption: any = null;
  selectedSupervisorOption: any = null;

  // Trace Tyre Modal State
  showTraceModal = false;
  activeTraceTyreId: string | null = null;
  activeTraceTyreNumber: string | null = null;

  // Wheel positions loaded from General Code API (codeType: 'TyreWheelPosition')
  wheelPositionOptions = signal<WheelPositionRef[]>([]);

  // Baseline cache of initial tyre readings to detect modifications for save (draft)
  private readonly initialTyreValuesMap = new Map<string, {
    currentWheelPositionId: string | null;
    currentPSI: number | null;
    currentNSD: number | null;
    currentWPDate: string | null;
  }>();

  // State Signals
  activeView = signal<'form' | 'visual'>('form');
  readonly viewOptions = computed(() => [
    { label: this.t('tabs.form', 'Form'), value: 'form', icon: 'pi pi-file' },
    { label: this.t('tabs.visualTyreMap', 'Visual Tyre Map'), value: 'visual', icon: 'pi pi-sitemap' }
  ]);
  isViewOnly = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  isLoading = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);
  showChecklistModal = signal<boolean>(false);

  jobSheetId: string | null = null;
  returnUrl = '/fleet-maintenance/tyre-jobsheet';

  maxAllowedTyres = 11;
  form!: FormGroup;

  // SortableFilterTable Column Definitions
  tyreTableColumns: SortableFilterColumn[] = [
    {
      key: 'index',
      header: '#',
      minWidth: '45px',
      align: 'center',
      sortable: false,
      filterable: false
    },
    {
      key: 'tyreNumberLife',
      header: this.t('label.tyreNumberLife', 'Tyre Number (Life)'),
      minWidth: '150px',
      sortable: true,
      filterable: true,
      getValue: (row) => `${row?.get('tyreNumber')?.value || ''} (L: ${row?.get('life')?.value ?? 0})`
    },
    {
      key: 'stepney',
      header: this.t('label.stepney', 'Stepney'),
      minWidth: '80px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => (row?.get('stepney')?.value ? 'Yes' : 'No')
    },
    {
      key: 'old',
      header: this.t('label.old', 'Old'),
      minWidth: '70px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => (row?.get('old')?.value ? 'Yes' : 'No')
    },
    {
      key: 'makeModel',
      header: this.t('label.makeModel', 'Make & Model'),
      minWidth: '150px',
      sortable: true,
      filterable: true,
      getValue: (row) => `${row?.get('make')?.value || ''} ${row?.get('model')?.value || ''}`.trim()
    },
    {
      key: 'inventoryStatus',
      header: this.t('label.inventoryStatus', 'Inventory Status'),
      minWidth: '130px',
      sortable: true,
      filterable: true,
      getValue: (row) => row?.get('inventoryStatus')?.value || ''
    },
    {
      key: 'lastDate',
      header: this.t('label.lastWpDate', 'Last WP Date'),
      minWidth: '110px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => row?.get('lastWPDate')?.value || row?.get('lastDate')?.value || ''
    },
    {
      key: 'currentDate',
      header: this.t('label.currentWpDate', 'Current WP Date'),
      minWidth: '140px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => {
        const val = row?.get('currentWPDate')?.value || row?.get('wpDate')?.value;
        if (val instanceof Date) return val.toISOString().slice(0, 10);
        return val || '';
      }
    },
    {
      key: 'lastWp',
      header: 'Last WP',
      minWidth: '85px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => row?.get('lastWp')?.value || this.getWpCodeById(row?.get('lastWheelPositionId')?.value) || ''
    },
    {
      key: 'currentWp',
      header: 'Current WP',
      minWidth: '140px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => row?.get('currentWp')?.value || this.getWpCodeById(row?.get('currentWheelPositionId')?.value) || ''
    },
    {
      key: 'lastPsi',
      header: 'Last PSI',
      minWidth: '85px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => String(row?.get('lastPSI')?.value ?? row?.get('lastPsi')?.value ?? '')
    },
    {
      key: 'currentPsi',
      header: 'Current PSI',
      minWidth: '85px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => String(row?.get('currentPSI')?.value ?? row?.get('psi')?.value ?? '')
    },
    {
      key: 'lastNsd',
      header: this.t('label.lastNsdMm', 'Last NSD (mm)'),
      minWidth: '95px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => String(row?.get('lastNSD')?.value ?? row?.get('lastNsd')?.value ?? '')
    },
    {
      key: 'currentNsd',
      header: this.t('label.currentNsdMm', 'Current NSD (mm)'),
      minWidth: '95px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => String(row?.get('currentNSD')?.value ?? row?.get('nsd')?.value ?? '')
    },
    {
      key: 'prevKm',
      header: 'Prev KM',
      minWidth: '85px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => String(row?.get('prevKmRun')?.value ?? '')
    },
    {
      key: 'totalKm',
      header: 'Total KM',
      minWidth: '85px',
      align: 'center',
      sortable: true,
      filterable: true,
      getValue: (row) => String(row?.get('totalKmRun')?.value ?? '')
    }
  ];

  // Checklist items
  checklistItems: TyreChecklistItem[] = [
    {
      id: 1,
      itemKey: 'tyrePressureCheck',
      itemText: 'Tyre Pressure Checked & Corrected to Specification',
      checked: true,
      remarks: 'All tyres inflated to specification standard'
    },
    {
      id: 2,
      itemKey: 'wheelNutTorqueCheck',
      itemText: 'Wheel Nut Torque & Rim Inspection Completed',
      checked: true,
      remarks: 'Torqued to standard 650 Nm'
    },
    {
      id: 3,
      itemKey: 'stepneyMountingCheck',
      itemText: 'Stepney Mounting & Carrier Lock Verified',
      checked: true,
      remarks: 'Locked securely in carrier'
    },
    {
      id: 4,
      itemKey: 'nsdComplianceCheck',
      itemText: 'Non-Skid Depth (NSD) Minimum Compliance (> 3mm)',
      checked: true,
      remarks: 'All fitted tyres meet safety tread limits'
    }
  ];

  constructor() {
    const nav: any = this.router.getCurrentNavigation();
    this.navigationInfo =
      nav?.extras?.info ||
      nav?.extras?.state?.info ||
      (window.history.state ? window.history.state.info : null);
  }

  ngOnInit(): void {
    this.initForm();
    this.loadWheelPositions();
    this.loadInitialState();
  }

  loadWheelPositions(): void {
    this.tyreJobsheetService.getWheelPositions().subscribe({
      next: (res: any) => {
        const list = res?.data?.data || res?.data || [];
        if (Array.isArray(list) && list.length > 0) {
          this.wheelPositionOptions.set(list);
          this.syncTyresWithWheelPositions();
        }
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  private syncTyresWithWheelPositions(): void {
    this.tyresArray.controls.forEach((ctrl) => {
      const detailId = ctrl.get('id')?.value;
      const cWp = ctrl.get('currentWp')?.value;
      const cWpId = ctrl.get('currentWheelPositionId')?.value;
      if (!cWpId && cWp) {
        const match = this.wheelPositionOptions().find(
          (o) => o.codeValue?.toLowerCase() === cWp.toLowerCase()
        );
        if (match) {
          ctrl.patchValue({ currentWheelPositionId: match.id });
          if (detailId && this.initialTyreValuesMap.has(detailId)) {
            const entry = this.initialTyreValuesMap.get(detailId)!;
            entry.currentWheelPositionId = match.id || null;
          }
        }
      } else if (cWpId && !cWp) {
        const match = this.wheelPositionOptions().find((o) => o.id === cWpId);
        if (match) {
          ctrl.patchValue({ currentWp: match.codeValue });
        }
      }

      const lWp = ctrl.get('lastWp')?.value;
      const lWpId = ctrl.get('lastWheelPositionId')?.value;
      if (!lWpId && lWp) {
        const match = this.wheelPositionOptions().find(
          (o) => o.codeValue?.toLowerCase() === lWp.toLowerCase()
        );
        if (match) {
          ctrl.patchValue({ lastWheelPositionId: match.id });
        }
      } else if (lWpId && !lWp) {
        const match = this.wheelPositionOptions().find((o) => o.id === lWpId);
        if (match) {
          ctrl.patchValue({ lastWp: match.codeValue });
        }
      }
    });
  }

  getWheelPositionOption(id: string | null | undefined, code?: string | null): WheelPositionRef | null {
    if (id) {
      const match = this.wheelPositionOptions().find((o) => o.id === id);
      if (match) return match;
      return { id, codeValue: code || id };
    }
    if (code) {
      const match = this.wheelPositionOptions().find(
        (o) => o.codeValue?.toLowerCase() === code.toLowerCase()
      );
      if (match) return match;
      return { codeValue: code };
    }
    return null;
  }

  getWpCodeById(id: string | null | undefined): string {
    if (!id) return '';
    const match = this.wheelPositionOptions().find((o) => o.id === id);
    return match?.codeValue || '';
  }

  resolveWheelPositionId(val: string | null | undefined): string | null {
    if (!val) return null;
    const match = this.wheelPositionOptions().find(
      (o) => o.id === val || (o.codeValue && o.codeValue.toLowerCase() === val.toLowerCase())
    );
    return match?.id || (val.length === 36 ? val : null);
  }

  /**
   * Transforms API response for app-lazy-dropdown so that wheel positions
   * already selected by other tyre rows are excluded (ensuring unique WP choices).
   */
  getWpResponseTransform(ctrl: AbstractControl | FormGroup): (res: any) => any[] {
    return (res: any) => {
      const list = Array.isArray(res) ? res : res?.data?.data || res?.data || [];
      const currentId = ctrl.get('currentWheelPositionId')?.value;
      const currentCode = ctrl.get('currentWp')?.value;

      const assignedOtherIds = new Set<string>();
      const assignedOtherCodes = new Set<string>();

      for (const otherCtrl of this.tyresArray.controls) {
        if (otherCtrl === ctrl) continue;
        const wpId = otherCtrl.get('currentWheelPositionId')?.value;
        const wpCode = otherCtrl.get('currentWp')?.value;
        if (wpId) assignedOtherIds.add(wpId);
        if (wpCode) assignedOtherCodes.add(wpCode.toLowerCase());
      }

      return list.filter((item: any) => {
        const itemId = item.id;
        const itemCode = item.codeValue;
        const isCurrentSelection =
          (currentId && itemId === currentId) ||
          (currentCode && itemCode && itemCode.toLowerCase() === currentCode.toLowerCase());
        if (isCurrentSelection) return true;

        if (itemId && assignedOtherIds.has(itemId)) return false;
        if (itemCode && assignedOtherCodes.has(itemCode.toLowerCase())) return false;
        return true;
      });
    };
  }

  /**
   * Handles user selection of a Wheel Position on a tyre row.
   * If the chosen position is already taken by another tyre, reassigns it cleanly with user notification.
   */
  onWheelPositionSelectChange(ctrl: AbstractControl | FormGroup, selectedWpId: string | null): void {
    if (!selectedWpId) {
      ctrl.patchValue({
        currentWheelPositionId: null,
        currentWp: null
      });
      ctrl.get('currentWheelPositionId')?.markAsDirty();
      ctrl.markAsDirty();
      this.cdr.markForCheck();
      return;
    }

    const match = this.wheelPositionOptions().find((o) => o.id === selectedWpId);
    const codeValue = match?.codeValue || selectedWpId;

    // Check if another tyre row already has this wheel position
    const duplicateRow = this.tyresArray.controls.find(
      (c) => c !== ctrl && (c.get('currentWheelPositionId')?.value === selectedWpId ||
        (c.get('currentWp')?.value && match?.codeValue && c.get('currentWp')?.value?.toLowerCase() === match.codeValue.toLowerCase()))
    );

    if (duplicateRow) {
      const fromTyre = duplicateRow.get('tyreNumber')?.value || 'another tyre';
      const toTyre = ctrl.get('tyreNumber')?.value || 'current tyre';
      duplicateRow.patchValue({
        currentWheelPositionId: null,
        currentWp: null
      });
      duplicateRow.get('currentWheelPositionId')?.markAsDirty();
      duplicateRow.markAsDirty();

      this.utilityService.showWarn(
        this.t(
          'info.wpReassigned',
          `Wheel position '${codeValue}' was reassigned from Tyre ${fromTyre} to Tyre ${toTyre}.`,
          { code: codeValue, fromTyre, toTyre }
        )
      );
    }

    ctrl.patchValue({
      currentWheelPositionId: selectedWpId,
      currentWp: codeValue
    });
    ctrl.get('currentWheelPositionId')?.markAsDirty();
    ctrl.markAsDirty();
    this.cdr.markForCheck();
  }

  onLazyWheelPositionSelect(ctrl: AbstractControl | FormGroup, option: any): void {
    if (option) {
      const wpId = option.id || null;
      const codeValue = option.codeValue || null;

      // Check if another tyre row already has this wheel position
      const duplicateRow = this.tyresArray.controls.find(
        (c) =>
          c !== ctrl &&
          ((wpId && c.get('currentWheelPositionId')?.value === wpId) ||
            (codeValue &&
              c.get('currentWp')?.value &&
              c.get('currentWp')?.value?.toLowerCase() === codeValue.toLowerCase()))
      );

      if (duplicateRow) {
        const fromTyre = duplicateRow.get('tyreNumber')?.value || 'another tyre';
        const toTyre = ctrl.get('tyreNumber')?.value || 'current tyre';
        duplicateRow.patchValue({
          currentWheelPositionId: null,
          currentWp: null
        });
        duplicateRow.get('currentWheelPositionId')?.markAsDirty();
        duplicateRow.markAsDirty();

        this.utilityService.showWarn(
          this.t(
            'info.wpReassigned',
            `Wheel position '${codeValue || wpId}' was reassigned from Tyre ${fromTyre} to Tyre ${toTyre}.`,
            { code: codeValue || wpId, fromTyre, toTyre }
          )
        );
      }

      ctrl.patchValue({
        currentWheelPositionId: wpId,
        currentWp: codeValue
      });
      ctrl.get('currentWheelPositionId')?.markAsDirty();
      ctrl.markAsDirty();
      this.cdr.markForCheck();
    } else {
      this.onWheelPositionSelectChange(ctrl, null);
    }
  }

  onLazyWheelPositionChange(ctrl: AbstractControl | FormGroup, id: string | null): void {
    this.onWheelPositionSelectChange(ctrl, id);
  }

  /**
   * Count of tyres that currently have a valid Wheel Position assigned.
   */
  assignedWpCount(): number {
    let count = 0;
    for (const ctrl of this.tyresArray.controls) {
      if (ctrl.get('currentWheelPositionId')?.value || ctrl.get('currentWp')?.value) {
        count++;
      }
    }
    return count;
  }

  /**
   * Count of tyres currently unassigned.
   */
  unassignedWpCount(): number {
    return Math.max(0, this.tyresArray.length - this.assignedWpCount());
  }

  private initForm(): void {
    const today = new Date();
    const expDate = new Date(today.getTime() + 24 * 60 * 60 * 1000);

    this.form = this.fb.group({
      id: [''],
      tyrejobSheetNumber: [''],
      locationId: [''],
      locationName: [''],
      vehicleId: [''],
      vehicleNumber: [''],
      driverId: [''],
      driverName: [''],
      driverMobile: [''],
      driverLicExpiry: [''],
      type: ['Tyre'],
      modelName: [''],
      totalTyres: [6],
      vehicleInDate: [today],
      prevKmReading: [0],
      kmReading: [0],
      addKmRun: [0],
      kmRun: [{ value: 0, disabled: true }],
      expectedCompletionDate: [expDate],
      actualCompletionDate: [null],
      tyreSupervisorId: [''],
      tyreSupervisorName: [''],
      statusId: [''],
      remarks: [''],
      tyreJobSheetDetails: this.fb.array([])
    });
  }

  get tyresArray(): FormArray {
    return this.form.get('tyreJobSheetDetails') as FormArray;
  }

  private loadInitialState(): void {
    const info =
      this.navigationInfo ||
      (window.history.state ? window.history.state.info : null) ||
      (window.history.state && window.history.state.initialValue ? { initialValue: window.history.state.initialValue } : null);

    if (info?.returnUrl && !info.returnUrl.includes('/form')) {
      this.returnUrl = info.returnUrl;
    } else {
      this.returnUrl = '/fleet-maintenance/tyre-jobsheet';
    }

    if (info?.viewOnly) {
      this.isViewOnly.set(true);
      this.form.disable();
    }

    const routeId = this.route.snapshot.paramMap.get('id');
    const initialValue = info?.initialValue;

    if (initialValue && (initialValue.id || initialValue.tyrejobSheetNumber || initialValue.vehicleId)) {
      if (initialValue.id) {
        this.jobSheetId = initialValue.id;
        this.isEditMode.set(true);
      }
      // Instantly prefill with initial values from list
      this.populateForm(initialValue);

      // Also fetch full detail from backend to get complete details
      if (initialValue.id) {
        this.loadJobSheetDetail(initialValue.id);
      }
    } else if (routeId) {
      this.jobSheetId = routeId;
      this.isEditMode.set(true);
      this.loadJobSheetDetail(routeId);
    }
  }

  private loadJobSheetDetail(id: string): void {
    this.isLoading.set(true);
    this.tyreJobsheetService.getTyreJobSheetDetail(id).subscribe({
      next: (response: any) => {
        const data = response?.data?.data || response?.data || response;
        if (data) {
          this.populateForm(data);
        }
        this.isLoading.set(false);
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        const errorMsg = this.extractErrorMessage(
          err,
          this.t('errorMessages.failedToLoadDetails', 'Failed to load Tyre JobSheet details')
        );
        this.utilityService.showError(errorMsg);
        this.isLoading.set(false);
        this.cdr.markForCheck();
      }
    });
  }

  private populateForm(data: any): void {
    if (!data) return;

    const jsNumber =
      data.tyrejobSheetNumber ||
      data.tyreJobSheetNumber ||
      data.jobSheetNumber ||
      this.form.get('tyrejobSheetNumber')?.value ||
      '';

    const locationId = data.locationId || data.location?.id || '';
    const locationName =
      data.locationName ||
      data.location?.nameCode ||
      data.location?.locationName ||
      '';

    const vehicleId = data.vehicleId || data.vehicle?.id || '';
    const vehicleNumber =
      data.vehicleNumber ||
      data.vehicle?.vehicleNumber ||
      '';

    const driverId = data.driverId || data.vehicle?.currentDriverId || '';
    const driverName =
      data.driverName ||
      (data.vehicle?.currentDriverName
        ? `${data.vehicle.currentDriverName} (${data.vehicle.currentDriverCode || ''})`
        : '');
    const driverMobile = data.driverMobile || data.vehicle?.currentDriverMobile || '';

    const modelName =
      data.modelName ||
      data.vehicle?.modelName ||
      data.vehicle?.model?.modelName ||
      '';

    const totalTyres =
      data.totalTyres ||
      data.vehicle?.totalTyres ||
      data.vehicle?.noOfTyresWithoutStepney ||
      6;

    const tyreSupervisorId =
      data.tyreSupervisorId ||
      data.tyreSupervisor?.id ||
      '';
    const tyreSupervisorName =
      data.tyreSupervisorName ||
      data.tyreSupervisor?.nameCode ||
      data.tyreSupervisor?.name ||
      '';

    const prevKm = data.prevKmReading ?? data.vehicle?.initialKm ?? 0;
    const currKm = data.kmReading ?? data.vehicle?.totalKilometer ?? prevKm;
    const addKm = data.addKmRun ?? 0;

    // Set Option Data for LazyDropdowns
    if (locationId) {
      this.selectedLocationOption = {
        id: locationId,
        nameCode: locationName || locationId,
        locationName: locationName
      };
    }

    if (vehicleId) {
      this.selectedVehicleOption = {
        id: vehicleId,
        vehicleNumber: vehicleNumber || vehicleId
      };
    }

    if (tyreSupervisorId) {
      this.selectedSupervisorOption = {
        id: tyreSupervisorId,
        nameCode: tyreSupervisorName || tyreSupervisorId,
        name: tyreSupervisorName
      };
    }

    this.form.patchValue({
      id: data.id || this.form.get('id')?.value || '',
      tyrejobSheetNumber: jsNumber,
      locationId: locationId,
      locationName: locationName,
      vehicleId: vehicleId,
      vehicleNumber: vehicleNumber,
      driverId: driverId,
      driverName: driverName,
      driverMobile: driverMobile,
      driverLicExpiry: data.driverLicExpiry || 'Valid',
      type: 'Tyre',
      modelName: modelName,
      totalTyres: totalTyres,
      vehicleInDate: data.vehicleInDate ? new Date(data.vehicleInDate) : new Date(),
      prevKmReading: prevKm,
      kmReading: currKm,
      addKmRun: addKm,
      expectedCompletionDate: data.expectedCompletionDate ? new Date(data.expectedCompletionDate) : null,
      actualCompletionDate: data.actualCompletionDate ? new Date(data.actualCompletionDate) : null,
      tyreSupervisorId: tyreSupervisorId,
      tyreSupervisorName: tyreSupervisorName,
      statusId: data.statusId || '',
      remarks: data.remarks || ''
    });

    this.maxAllowedTyres = totalTyres + 1;
    this.calculateKmRun();

    // Populate tyre rows from backend response
    const details = data.tyreJobSheetDetails || data.tyres || data.details || [];
    if (Array.isArray(details) && details.length > 0) {
      this.initialTyreValuesMap.clear();
      this.tyresArray.clear();
      details.forEach((item) => this.addTyreRow(item));
      this.syncTyresWithWheelPositions();
    }

    if (data.checklist && Array.isArray(data.checklist) && data.checklist.length > 0) {
      this.checklistItems = data.checklist;
    }

    if (this.isViewOnly()) {
      this.form.disable();
    }

    this.cdr.markForCheck();
  }

  calculateKmRun(): void {
    const prevKm = Number(this.form.get('prevKmReading')?.value) || 0;
    const currKm = Number(this.form.get('kmReading')?.value) || 0;
    const addKm = Number(this.form.get('addKmRun')?.value) || 0;

    const diff = Math.max(0, currKm - prevKm);
    const totalKmRun = diff + addKm;

    this.form.get('kmRun')?.setValue(totalKmRun);
    this.cdr.markForCheck();
  }

  addTyreRow(item?: Partial<TyreDetailItem>): void {
    // Resolve wheel position IDs and codes
    const lastWpId =
      item?.lastWheelPositionId ||
      item?.lastWheelPosition?.id ||
      (item?.lastWp ? this.resolveWheelPositionId(item.lastWp) : null);

    const lastWpCode =
      item?.lastWheelPosition?.codeValue ||
      item?.lastWp ||
      this.getWpCodeById(lastWpId) ||
      null;

    const currWpId =
      item?.currentWheelPositionId ||
      item?.currentWheelPosition?.id ||
      (item?.currentWp ? this.resolveWheelPositionId(item.currentWp) : null);

    const currentWpCode =
      item?.currentWheelPosition?.codeValue ||
      item?.currentWp ||
      this.getWpCodeById(currWpId) ||
      null;

    const isStepney = item?.stepney ?? item?.isStepney ?? false;
    const isOld = item?.old ?? item?.isOld ?? false;
    const lifeVal = item?.life ?? 0;

    // Historical display values (from backend)
    const lastWpDateVal = item?.lastWPDate || item?.lastDate || null;
    const lastPsiVal = item?.lastPSI != null ? item.lastPSI : (item?.lastPsi != null ? item.lastPsi : null);
    const lastNsdVal = item?.lastNSD != null ? item.lastNSD : (item?.lastNsd != null ? item.lastNsd : null);

    // Current input values (user enters these; null by default unless already entered/saved)
    const currWpDateVal = item?.currentWPDate ? new Date(item.currentWPDate) : (item?.wpDate ? new Date(item.wpDate) : null);
    const currPsiVal = item?.currentPSI != null ? item.currentPSI : (item?.psi != null ? item.psi : null);
    const currNsdVal = item?.currentNSD != null ? item.currentNSD : (item?.nsd != null ? item.nsd : null);
    const prevKmVal = item?.prevKmRun != null ? item.prevKmRun : null;
    const totalKmVal = item?.totalKmRun != null ? item.totalKmRun : null;

    const rowGroup = this.fb.group({
      id: [item?.id || ''],
      tyreJobSheetHeaderId: [item?.tyreJobSheetHeaderId || ''],
      tyreId: [item?.tyreId || ''],
      tyreNumber: [item?.tyreNumber || ''],
      stepney: [isStepney],
      isStepney: [isStepney],
      old: [isOld],
      isOld: [isOld],
      life: [lifeVal],
      make: [item?.make || ''],
      model: [item?.model || ''],
      size: [item?.size || ''],
      tyreType: [item?.tyreType || ''],
      inventoryStatus: [item?.inventoryStatus || ''],
      lastWheelPositionId: [lastWpId],
      lastWp: [lastWpCode],
      lastWPDate: [lastWpDateVal],
      lastDate: [lastWpDateVal],
      lastPSI: [lastPsiVal],
      lastPsi: [lastPsiVal],
      lastNSD: [lastNsdVal],
      lastNsd: [lastNsdVal],
      currentWheelPositionId: [currWpId],
      currentWp: [currentWpCode],
      currentWPDate: [currWpDateVal],
      wpDate: [currWpDateVal],
      currentPSI: [currPsiVal, [Validators.min(0)]],
      psi: [currPsiVal, [Validators.min(0)]],
      currentNSD: [currNsdVal, [Validators.min(0)]],
      nsd: [currNsdVal, [Validators.min(0)]],
      prevKmRun: [prevKmVal],
      totalKmRun: [totalKmVal],
      remarks: [item?.remarks || null]
    });

    if (this.isViewOnly()) {
      rowGroup.disable();
    }

    if (item?.id) {
      this.initialTyreValuesMap.set(item.id, {
        currentWheelPositionId: currWpId,
        currentPSI: currPsiVal != null ? Number(currPsiVal) : null,
        currentNSD: currNsdVal != null ? Number(currNsdVal) : null,
        currentWPDate: currWpDateVal ? currWpDateVal.toISOString() : null
      });
    }

    this.tyresArray.push(rowGroup);
    this.cdr.markForCheck();
  }

  switchView(view: 'form' | 'visual'): void {
    if (view) {
      this.activeView.set(view);
      this.cdr.markForCheck();
    }
  }

  openChecklist(): void {
    this.showChecklistModal.set(true);
  }

  closeChecklist(): void {
    this.showChecklistModal.set(false);
  }

  saveChecklist(): void {
    this.showChecklistModal.set(false);
    this.utilityService.showSuccess(
      this.t('info.checklistSavedSuccess', 'Job Completion Checklist verified & linked to Tyre JobSheet!')
    );
  }

  readonly treadRows = Array.from({ length: 9 }, (_, index) => index);

  readonly legendItems = [
    { label: 'Issued / Healthy', legendColor: '#86efac' },
    { label: 'Low NSD (<= 3mm)', legendColor: '#fde68a' },
    { label: 'Stepney', legendColor: '#c084fc' },
    { label: 'Empty Position', legendColor: '#f87171' }
  ];

  readonly activeVehicleConfig = computed<VehicleConfigurationDefinition | null>(() => {
    // Start with the comprehensive 34-position All-Wheeler base configuration:
    // S1, S2 (4 wheels) + D1, D2, D3 (12 wheels) + T1, T2, T3, T4 (16 wheels) + 2 Stepneys = 34 positions
    const baseGroups = [...ALL_WHEELER_CONFIG.axleGroups];
    const options = this.wheelPositionOptions();

    // Check if options or assigned tyres specify D4
    const hasD4 = options.some((o) => o.codeValue && /d4|r4/i.test(o.codeValue)) ||
      this.tyresArray.controls.some((ctrl) => {
        const curr = this.normalize(ctrl.get('currentWp')?.value || this.getWpCodeById(ctrl.get('currentWheelPositionId')?.value));
        const last = this.normalize(ctrl.get('lastWp')?.value || this.getWpCodeById(ctrl.get('lastWheelPositionId')?.value));
        return curr.startsWith('d4') || curr.startsWith('r4') || last.startsWith('d4') || last.startsWith('r4');
      });

    if (hasD4 && !baseGroups.some((g) => g.axleCode === 'D4')) {
      baseGroups.push(dualAxle('D4', 'Drive', 'Tractor'));
    }

    // Check if options or assigned tyres specify T5
    const hasT5 = options.some((o) => o.codeValue && /t5|tr5/i.test(o.codeValue)) ||
      this.tyresArray.controls.some((ctrl) => {
        const curr = this.normalize(ctrl.get('currentWp')?.value || this.getWpCodeById(ctrl.get('currentWheelPositionId')?.value));
        const last = this.normalize(ctrl.get('lastWp')?.value || this.getWpCodeById(ctrl.get('lastWheelPositionId')?.value));
        return curr.startsWith('t5') || curr.startsWith('tr5') || last.startsWith('t5') || last.startsWith('tr5');
      });

    if (hasT5 && !baseGroups.some((g) => g.axleCode === 'T5')) {
      baseGroups.push(dualAxle('T5', 'Trailer', 'Trailer'));
    }

    return {
      ...ALL_WHEELER_CONFIG,
      axleGroups: baseGroups
    };
  });

  private normalize(value: string | null | undefined): string {
    return (value ?? '').trim().toLowerCase().replace(/[\s\-_]/g, '');
  }

  private statusMetaFor(tyre: any): TyreStatusMeta {
    if (!tyre) return EMPTY_STATUS_META;
    const nsd = Number(tyre.currentNSD ?? tyre.nsd ?? tyre.lastNSD) || 0;
    if (nsd > 0 && nsd <= 3) {
      return TYRE_STATUS_META['WARNING'];
    }
    if (tyre.stepney) {
      return TYRE_STATUS_META['STEPNEY'];
    }
    return TYRE_STATUS_META['ISSUED'];
  }

  private findTyreByPositionCode(code: string): any {
    const target = this.normalize(code);
    if (!target) return null;

    // Search directly in tyresArray
    for (const ctrl of this.tyresArray.controls) {
      const currCode = ctrl.get('currentWp')?.value || this.getWpCodeById(ctrl.get('currentWheelPositionId')?.value);
      const lastCode = ctrl.get('lastWp')?.value || this.getWpCodeById(ctrl.get('lastWheelPositionId')?.value);

      if (this.normalize(currCode) === target || this.normalize(lastCode) === target) {
        return this.mapFormCtrlToTyre(ctrl);
      }
    }

    // Normalized aliases (e.g. SL <-> S1L, FL <-> SL, D1LO <-> RL1, T1LO <-> TL1)
    const aliases: Record<string, string[]> = {
      sl: ['s1l', 'fl', 'frontleft', 'steeringleft'],
      sr: ['s1r', 'fr', 'frontright', 'steeringright'],
      s1l: ['sl', 'fl', 'frontleft1'],
      s1r: ['sr', 'fr', 'frontright1'],
      s2l: ['fl2', 'frontleft2'],
      s2r: ['fr2', 'frontright2'],
      d1lo: ['rl1', 'rearleft1', 'rearleftouter', 'rlo'],
      d1li: ['rl2', 'rearleft2', 'rearleftinner', 'rli'],
      d1ri: ['rr2', 'rearright2', 'rearrightinner', 'rri'],
      d1ro: ['rr1', 'rearright1', 'rearrightouter', 'rro'],
      d2lo: ['r2l1', 'rear2leftouter'],
      d2li: ['r2l2', 'rear2leftinner'],
      d2ri: ['r2r2', 'rear2rightinner'],
      d2ro: ['r2r1', 'rear2rightouter'],
      d3lo: ['r3l1', 'rear3leftouter'],
      d3li: ['r3l2', 'rear3leftinner'],
      d3ri: ['r3r2', 'rear3rightinner'],
      d3ro: ['r3r1', 'rear3rightouter'],
      d4lo: ['r4l1', 'rear4leftouter'],
      d4li: ['r4l2', 'rear4leftinner'],
      d4ri: ['r4r2', 'rear4rightinner'],
      d4ro: ['r4r1', 'rear4rightouter'],
      t1lo: ['tl1', 'trailer1leftouter', 't1l1', 'trl1'],
      t1li: ['tl2', 'trailer1leftinner', 't1l2', 'trl2'],
      t1ri: ['tr2', 'trailer1rightinner', 't1r2', 'trr2'],
      t1ro: ['tr1', 'trailer1rightouter', 't1r1', 'trr1'],
      t2lo: ['t2l1', 'trailer2leftouter', 'tr2l1'],
      t2li: ['t2l2', 'trailer2leftinner', 'tr2l2'],
      t2ri: ['t2r2', 'trailer2rightinner', 'tr2r2'],
      t2ro: ['t2r1', 'trailer2rightouter', 'tr2r1'],
      t3lo: ['t3l1', 'trailer3leftouter', 'tr3l1'],
      t3li: ['t3l2', 'trailer3leftinner', 'tr3l2'],
      t3ri: ['t3r2', 'trailer3rightinner', 'tr3r2'],
      t3ro: ['t3r1', 'trailer3rightouter', 'tr3r1'],
      t4lo: ['t4l1', 'tl4', 'trailer4leftouter', 't4l1', 'tr4l1'],
      t4li: ['t4l2', 'tl4inner', 'trailer4leftinner', 't4l2', 'tr4l2'],
      t4ri: ['t4r2', 'tr4inner', 'trailer4rightinner', 't4r2', 'tr4r2'],
      t4ro: ['t4r1', 'tr4', 'trailer4rightouter', 't4r1', 'tr4r1'],
      stepney1: ['sp1', 'st1', 'stepney', 'spare1', 'stepney01', 'stepney-1'],
      sp1: ['stepney1', 'st1', 'stepney', 'spare1'],
      st1: ['stepney1', 'sp1', 'stepney', 'spare1'],
      stepney2: ['sp2', 'st2', 'spare2', 'stepney02', 'stepney-2'],
      sp2: ['stepney2', 'st2', 'spare2'],
      st2: ['stepney2', 'sp2', 'spare2'],
      ext1: ['extra1', 'ext01', 'external1', 'aux1', 'ext-1'],
      extra1: ['ext1', 'ext01', 'external1', 'aux1'],
      ext2: ['extra2', 'ext02', 'external2', 'aux2', 'ext-2'],
      extra2: ['ext2', 'ext02', 'external2', 'aux2']
    };

    const list = aliases[target] || [];
    for (const alias of list) {
      for (const ctrl of this.tyresArray.controls) {
        const currCode = ctrl.get('currentWp')?.value || this.getWpCodeById(ctrl.get('currentWheelPositionId')?.value);
        const lastCode = ctrl.get('lastWp')?.value || this.getWpCodeById(ctrl.get('lastWheelPositionId')?.value);

        if (this.normalize(currCode) === alias || this.normalize(lastCode) === alias) {
          return this.mapFormCtrlToTyre(ctrl);
        }
      }
    }

    return null;
  }

  private mapFormCtrlToTyre(ctrl: any): any {
    const tyreNumber = ctrl.get('tyreNumber')?.value;
    const id = ctrl.get('tyreId')?.value || ctrl.get('id')?.value;
    const psi = ctrl.get('currentPSI')?.value ?? ctrl.get('psi')?.value ?? ctrl.get('lastPSI')?.value;
    const nsd = ctrl.get('currentNSD')?.value ?? ctrl.get('nsd')?.value ?? ctrl.get('lastNSD')?.value;
    const isStepney = !!(ctrl.get('stepney')?.value || ctrl.get('isStepney')?.value);
    const make = ctrl.get('make')?.value;
    const model = ctrl.get('model')?.value;

    return {
      id,
      tyreNumber,
      currentKms: ctrl.get('kmRun')?.value || ctrl.get('totalKmRun')?.value,
      currentDepth: nsd,
      currentPSI: psi,
      currentNSD: nsd,
      stepney: isStepney,
      make,
      model,
      ctrl
    };
  }

  private buildPositionView(pos: WheelPositionCode): GenericPositionView {
    const tyre = this.findTyreByPositionCode(pos.code);
    return {
      code: pos.code,
      label: pos.code,
      side: pos.side,
      wheel: pos.wheel,
      tyre,
      statusMeta: this.statusMetaFor(tyre)
    };
  }

  readonly steeringAxles = computed<SteeringAxleView[]>(() => {
    const config = this.activeVehicleConfig();
    if (!config) return [];

    return config.axleGroups
      .filter((g) => g.axleType === 'Steering')
      .map((g) => {
        const left = g.positions.find((p) => p.side === 'Left');
        const right = g.positions.find((p) => p.side === 'Right');
        const suffix = g.axleCode.replace(/^S/, '');
        return {
          axleCode: g.axleCode,
          label: suffix ? `Steering Axle ${suffix}` : 'Steering Axle',
          left: left ? this.buildPositionView(left) : { code: '', label: '', side: 'Left', tyre: null, statusMeta: EMPTY_STATUS_META },
          right: right ? this.buildPositionView(right) : { code: '', label: '', side: 'Right', tyre: null, statusMeta: EMPTY_STATUS_META }
        };
      });
  });

  readonly steeringAxlesForDiagram = computed<SteeringAxleView[]>(() =>
    [...this.steeringAxles()].reverse()
  );

  readonly dualAxles = computed<DualAxleView[]>(() => {
    const config = this.activeVehicleConfig();
    if (!config) return [];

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

  readonly stepneyColumns = computed<StepneyColumn[]>(() => {
    const formTyres = this.tyresArray.controls.map((ctrl) => this.mapFormCtrlToTyre(ctrl));
    const defaultCodes = ['Stepney 1', 'Stepney 2', 'EXT1', 'EXT2'];

    const options = this.wheelPositionOptions();
    const isAuxiliaryCode = (c: string) => {
      const n = this.normalize(c);
      return (
        n.includes('stepney') ||
        n.startsWith('st') ||
        n.startsWith('sp') ||
        n.startsWith('ext') ||
        n.includes('spare') ||
        n.includes('aux')
      );
    };

    const optionAuxCodes = options
      .map((o) => o.codeValue)
      .filter((cv): cv is string => !!cv && isAuxiliaryCode(cv));

    // Ordered slot codes: ensure Stepney 1, Stepney 2, EXT1, EXT2 first
    const slotCodes: string[] = [];
    for (const def of defaultCodes) {
      const match = optionAuxCodes.find((o) => this.normalize(o) === this.normalize(def));
      slotCodes.push(match || def);
    }
    for (const optCode of optionAuxCodes) {
      if (!slotCodes.some((sc) => this.normalize(sc) === this.normalize(optCode))) {
        slotCodes.push(optCode);
      }
    }

    const assignedCtrlSet = new Set<any>();

    // 1. First, bind tyres specifically matching the slot code
    const views: StepneyView[] = slotCodes.map((slotCode) => {
      let matchedTyre: any = null;
      for (const t of formTyres) {
        if (!assignedCtrlSet.has(t.ctrl)) {
          const curr = this.normalize(t.ctrl.get('currentWp')?.value || this.getWpCodeById(t.ctrl.get('currentWheelPositionId')?.value));
          const last = this.normalize(t.ctrl.get('lastWp')?.value || this.getWpCodeById(t.ctrl.get('lastWheelPositionId')?.value));
          const target = this.normalize(slotCode);
          if (curr === target || last === target) {
            matchedTyre = t;
            assignedCtrlSet.add(t.ctrl);
            break;
          }
        }
      }

      return {
        label: slotCode,
        tyre: matchedTyre,
        statusMeta: this.statusMetaFor(matchedTyre)
      };
    });

    // 2. Second, for any remaining unassigned stepney tyres (stepney: true or isStepney: true),
    // fill empty slots or create new ones
    const unboundStepneys = formTyres.filter(
      (t) => !assignedCtrlSet.has(t.ctrl) && (t.stepney || t.ctrl.get('isStepney')?.value)
    );

    for (const st of unboundStepneys) {
      const emptySlot = views.find((v) => !v.tyre);
      if (emptySlot) {
        emptySlot.tyre = st;
        emptySlot.statusMeta = this.statusMetaFor(st);
        assignedCtrlSet.add(st.ctrl);
      } else {
        const newCode = `${STEPNEY_LABEL} ${views.length + 1}`;
        views.push({
          label: newCode,
          tyre: st,
          statusMeta: this.statusMetaFor(st)
        });
        assignedCtrlSet.add(st.ctrl);
      }
    }

    const columns: StepneyColumn[] = [];
    for (let i = 0; i < views.length; i += 2) {
      columns.push({ left: views[i], right: views[i + 1] ?? null });
    }
    return columns;
  });

  getNodeStatusClass(tyre: any, code: string, statusClass?: string): string {
    return statusClass ?? (tyre ? 'status-issued' : 'status-empty');
  }

  getNodeLabel(tyre: any, code: string, fallback: string): string {
    return tyre?.tyreNumber || fallback || code;
  }

  onVisualTyreClick(tyre: any): void {
    if (tyre?.ctrl) {
      this.openTraceTyreModal(tyre.ctrl);
    } else if (tyre?.id) {
      this.activeTraceTyreId = tyre.id;
      this.activeTraceTyreNumber = tyre.tyreNumber || '';
      this.showTraceModal = true;
      this.cdr.markForCheck();
    }
  }


  formatDateDisplay(val: any): string {
    if (!val) return '—';
    if (val instanceof Date) {
      return val.toLocaleString('en-GB', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }).replace(',', '');
    }
    return String(val);
  }

  getMinWpDate(ctrl: any): Date | null {
    if (!ctrl) return null;
    const rawLastDate = ctrl.get ? (ctrl.get('lastWPDate')?.value || ctrl.get('lastDate')?.value) : null;
    if (!rawLastDate) return null;
    try {
      const parsed = new Date(rawLastDate);
      return isNaN(parsed.getTime()) ? null : parsed;
    } catch {
      return null;
    }
  }

  preventNegative(event: KeyboardEvent): void {
    if (event.key === '-' || event.key === 'e' || event.key === 'E' || event.key === '+') {
      event.preventDefault();
    }
  }

  openTraceTyreModal(ctrl: any): void {
    const tyreId = ctrl?.get('tyreId')?.value || ctrl?.get('id')?.value;
    const tyreNumber = ctrl?.get('tyreNumber')?.value || '';
    if (!tyreId) {
      this.utilityService.showWarn(
        this.t('errorMessages.tyreIdNotFound', 'Tyre ID not found for tracing.')
      );
      return;
    }
    this.activeTraceTyreId = tyreId;
    this.activeTraceTyreNumber = tyreNumber;
    this.showTraceModal = true;
    this.cdr.markForCheck();
  }

  closeTraceTyreModal(): void {
    this.showTraceModal = false;
    this.activeTraceTyreId = null;
    this.activeTraceTyreNumber = null;
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    this.confirmationService.confirm({
      message: this.t('dialogs.confirmSubmit', 'Are you sure you want to submit?'),
      header: this.t('buttons.submit', 'Submit'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.saveTyreReadings(true);
      }
    });
  }

  saveTyreReadings(submit: boolean = false): void {
    if (this.tyresArray.length === 0) {
      this.utilityService.showWarn(
        this.t('info.noTyresToSave', 'No tyres found to update.')
      );
      return;
    }

    // Validate non-negative PSI/NSD and currentWPDate >= lastWPDate
    for (let i = 0; i < this.tyresArray.length; i++) {
      const ctrl = this.tyresArray.at(i);
      const tyreNo = ctrl.get('tyreNumber')?.value || `#${i + 1}`;

      const rawPsi = ctrl.get('currentPSI')?.value ?? ctrl.get('psi')?.value;
      if (rawPsi != null && rawPsi !== '' && Number(rawPsi) < 0) {
        this.utilityService.showWarn(
          this.t('errorMessages.psiNegative', `Current PSI cannot be negative for tyre ${tyreNo}.`)
        );
        return;
      }

      const rawNsd = ctrl.get('currentNSD')?.value ?? ctrl.get('nsd')?.value;
      if (rawNsd != null && rawNsd !== '' && Number(rawNsd) < 0) {
        this.utilityService.showWarn(
          this.t('errorMessages.nsdNegative', `Current NSD cannot be negative for tyre ${tyreNo}.`)
        );
        return;
      }

      const rawCurrDate = ctrl.get('currentWPDate')?.value || ctrl.get('wpDate')?.value;
      const minDate = this.getMinWpDate(ctrl);
      if (rawCurrDate && minDate) {
        const currDateObj = rawCurrDate instanceof Date ? rawCurrDate : new Date(rawCurrDate);
        if (!isNaN(currDateObj.getTime())) {
          const currDay = new Date(currDateObj.getFullYear(), currDateObj.getMonth(), currDateObj.getDate());
          const minDay = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
          if (currDay < minDay) {
            const minDateStr = minDate.toISOString().slice(0, 10);
            this.utilityService.showWarn(
              this.t('errorMessages.dateEarlierThanLastWp', `Current Date cannot be earlier than Last WP Date (${minDateStr}) for tyre ${tyreNo}.`)
            );
            return;
          }
        }
      }
    }

    // Validate uniqueness of current Wheel Positions across all tyre rows
    const assignedWpMap = new Map<string, string>(); // wpId/wpCode -> tyreNumber
    for (let i = 0; i < this.tyresArray.length; i++) {
      const ctrl = this.tyresArray.at(i);
      const tyreNo = ctrl.get('tyreNumber')?.value || `#${i + 1}`;
      const currPosId =
        ctrl.get('currentWheelPositionId')?.value ||
        this.resolveWheelPositionId(ctrl.get('currentWp')?.value);

      if (currPosId) {
        if (assignedWpMap.has(currPosId)) {
          const prevTyreNo = assignedWpMap.get(currPosId)!;
          const wpCode = this.getWpCodeById(currPosId) || currPosId;
          this.utilityService.showWarn(
            this.t(
              'errorMessages.duplicateWheelPosition',
              `Duplicate Wheel Position '${wpCode}' detected on Tyre ${prevTyreNo} and Tyre ${tyreNo}. Each tyre must have a unique Wheel Position.`,
              { wpCode, tyre1: prevTyreNo, tyre2: tyreNo }
            )
          );
          return;
        }
        assignedWpMap.set(currPosId, tyreNo);
      }
    }

    const formVal = this.form.getRawValue();
    const headerId = this.jobSheetId || formVal.id;

    const allTyreDetails: any[] = [];
    const updatedTyreDetails: any[] = [];

    this.tyresArray.controls.forEach((ctrl) => {
      const detailId = ctrl.get('id')?.value || ctrl.get('tyreJobSheetDetailId')?.value || undefined;
      const currPosId =
        ctrl.get('currentWheelPositionId')?.value ||
        this.resolveWheelPositionId(ctrl.get('currentWp')?.value) ||
        null;

      const rawPsi = ctrl.get('currentPSI')?.value ?? ctrl.get('psi')?.value;
      const psiVal = rawPsi != null && rawPsi !== '' ? Number(rawPsi) : null;

      const rawNsd = ctrl.get('currentNSD')?.value ?? ctrl.get('nsd')?.value;
      const nsdVal = rawNsd != null && rawNsd !== '' ? Number(rawNsd) : null;

      const rawDate = ctrl.get('currentWPDate')?.value || ctrl.get('wpDate')?.value;
      let dateIso: string | null = null;
      let dateComparisonStr: string | null = null;
      if (rawDate instanceof Date) {
        dateIso = rawDate.toISOString();
        dateComparisonStr = dateIso.slice(0, 10);
      } else if (typeof rawDate === 'string' && rawDate.trim()) {
        try {
          const parsed = new Date(rawDate);
          dateIso = isNaN(parsed.getTime()) ? rawDate : parsed.toISOString();
          dateComparisonStr = dateIso.slice(0, 10);
        } catch {
          dateIso = rawDate;
          dateComparisonStr = rawDate.slice(0, 10);
        }
      }

      const tyreItem = {
        tyreJobSheetDetailId: detailId,
        currentWheelPositionId: currPosId,
        currentPSI: psiVal,
        currentNSD: nsdVal,
        currentWPDate: dateIso
      };

      allTyreDetails.push(tyreItem);

      // Check whether this row has changes compared to initial state
      const initial = detailId ? this.initialTyreValuesMap.get(detailId) : null;
      let isUpdated = false;

      if (initial) {
        const initWp = initial.currentWheelPositionId || null;
        const initPsi = initial.currentPSI != null ? Number(initial.currentPSI) : null;
        const initNsd = initial.currentNSD != null ? Number(initial.currentNSD) : null;
        const initDate = initial.currentWPDate ? initial.currentWPDate.slice(0, 10) : null;

        isUpdated =
          currPosId !== initWp ||
          psiVal !== initPsi ||
          nsdVal !== initNsd ||
          dateComparisonStr !== initDate;
      } else {
        const isDirty =
          ctrl.dirty ||
          ctrl.get('currentWheelPositionId')?.dirty ||
          ctrl.get('currentPSI')?.dirty ||
          ctrl.get('currentNSD')?.dirty ||
          ctrl.get('currentWPDate')?.dirty;

        const hasValues = currPosId !== null || psiVal !== null || nsdVal !== null || dateIso !== null;
        isUpdated = !!isDirty || hasValues;
      }

      if (isUpdated) {
        updatedTyreDetails.push(tyreItem);
      }
    });

    if (!submit && updatedTyreDetails.length === 0) {
      this.utilityService.showInfo(
        this.t('info.noTyresUpdated', 'No tyre readings were changed.')
      );
      return;
    }

    const payload: any = {
      tyreJobSheetHeaderId: headerId,
      submit: submit,
      tyreDetails: submit ? allTyreDetails : updatedTyreDetails
    };

    this.isSubmitting.set(true);
    this.tyreJobsheetService.updateTyreReading(payload).subscribe({
      next: () => {
        this.isSubmitting.set(false);

        if (!submit) {
          updatedTyreDetails.forEach((u) => {
            if (u.tyreJobSheetDetailId) {
              this.initialTyreValuesMap.set(u.tyreJobSheetDetailId, {
                currentWheelPositionId: u.currentWheelPositionId,
                currentPSI: u.currentPSI,
                currentNSD: u.currentNSD,
                currentWPDate: u.currentWPDate
              });
            }
          });
        }

        const msg = submit
          ? this.t('info.tyreJobSheetSubmitted', 'Tyre JobSheet submitted successfully.')
          : this.t('info.tyreReadingsSaved', 'Tyre JobSheet saved successfully.');
        this.utilityService.showSuccess(msg);
        this.router.navigate(['/fleet-maintenance/tyre-jobsheet']);
      },
      error: (err: any) => {
        this.isSubmitting.set(false);
        const errorMsg = this.extractErrorMessage(
          err,
          this.t('errorMessages.failedToUpdateTyreReadings', 'Failed to update tyre readings')
        );
        this.utilityService.showError(errorMsg);
        this.cdr.markForCheck();
      }
    });
  }

  private extractErrorMessage(err: any, fallback: string): string {
    if (!err) return fallback;
    if (typeof err === 'string') return err;
    if (err?.error?.message && typeof err.error.message === 'string') return err.error.message;
    if (err?.error?.error && typeof err.error.error === 'string') return err.error.error;
    if (err?.error?.title && typeof err.error.title === 'string') return err.error.title;
    if (typeof err?.error === 'string') return err.error;
    if (Array.isArray(err?.error?.errors) && err.error.errors.length > 0) {
      return err.error.errors
        .map((e: any) => (typeof e === 'string' ? e : e?.message || JSON.stringify(e)))
        .join(', ');
    }
    if (err?.error?.errors && typeof err.error.errors === 'object') {
      const msgs = Object.values(err.error.errors).flat();
      if (msgs.length > 0) return msgs.join(', ');
    }
    if (err?.message && typeof err.message === 'string') return err.message;
    return fallback;
  }

  onReset(): void {
    if (this.isViewOnly()) return;
    const routeId = this.route.snapshot.paramMap.get('id') || this.jobSheetId;
    if (routeId) {
      this.loadJobSheetDetail(routeId);
    }
    this.utilityService.showInfo(this.t('info.formResetSuccess', 'Form reset to original values.'));
  }

  goBack(): void {
    this.router.navigate([this.returnUrl]);
  }
}
