import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TabsModule } from 'primeng/tabs';
import { TableModule } from 'primeng/table';
import { TranslationService } from '@/core/i18n/translation.service';
import { SESSION_KEYS, SessionContextService } from '@/core/session/session-context.service';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { FileUploadComponent, FileUploadConfig } from '@/shared/components/file-upload';
import { StepperComponent } from '@/shared/components/stepper/stepper.component';
import type { StepChangeEvent, StepItem } from '@/shared/components/stepper/stepper.interfaces';
import { FleetService } from '../../fleet.service';
import { environment } from 'src/environment/environment';
import { COMPANY_ENDPOINTS, CUSTOMER_ENDPOINTS, Fleet_TRAFFIC_ENDPOINTS, ITEM_ENDPOINTS, LOCATION_ENDPOINTS, OEM_ENDPOINTS, PRODUCT_MODEL_ENDPOINTS, QUICK_CODE_ENDPOINTS, TYRE_MODEL_CONFIGURE_ENDPOINTS, VEHICLE_TYPE_ENDPOINTS, VENDOR_ENDPOINTS } from '@/apiEndPoint';

type Mode = 'add' | 'edit' | 'view';
type InputType = 'text' | 'number' | 'date' | 'checkbox' | 'select';
type TableName = 'currentTyres' | 'ownershipHistories' | 'gpsDevices' | 'insurances' | 'preferredCustomers';

interface VehicleNavigationInfo {
  initialValue?: { id?: string };
  returnUrl?: string;
  viewOnly?: boolean;
}

interface FieldDefinition {
  name: string;
  label: string;
  fallback: string;
  type: InputType;
  required?: boolean;
  endpoint?: string;
  optionLabel?: string;
  optionValue?: string;
  payload?: Record<string, unknown>;
  readonly?: boolean;
}

@Component({
  selector: 'app-vehicle-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, InputTextModule, DatePickerModule, CheckboxModule, ButtonModule, TabsModule, TableModule, LazyDropdownComponent, FileUploadComponent, StepperComponent],
  templateUrl: './vehicle-form.component.html',
  styleUrl: './vehicle-form.component.scss'
})
export class VehicleFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly fleetService = inject(FleetService);
  private readonly utility = inject(UtilityService);
  private readonly session = inject(SessionContextService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly navigationInfo = this.router.getCurrentNavigation()?.extras.info as VehicleNavigationInfo | undefined;

  form!: FormGroup;
  mode: Mode = 'add';
  vehicleId: string | null = null;
  returnUrl = '/masterData/fleet/vehicle';
  activeTab = '0';
  currentStep = 1;
  selectedOptions: Record<string, Record<string, unknown> | null> = {};
  tableDrafts!: Record<TableName, FormGroup>;
  tableEditIndex: Partial<Record<TableName, number>> = {};
  tableSelectedOptions: Partial<Record<TableName, Record<string, Record<string, any>>>> = {};
  uploadedFiles: any[] = [];
  displayDocumentArray: any[] = [];
  readonly fileUploadConfig: FileUploadConfig = { maxFileSize: 10, allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png'], multipleFiles: true, showPreview: true, showDownload: true, showDelete: true, viewMode: 'both', groupByDocumentType: true };
  readonly steps: StepItem[] = [
    { label: 'Basic Information' }, { label: 'Manufacturer & Dealer' }, { label: 'Tyres' },
    { label: 'Ownership Histories' }, { label: 'GPS Devices' }, { label: 'Insurance' }, { label: 'Preferred Customers' }, { label: 'Documents' }
  ];
  private initialTyreKmPatched = false;
  private initialTyreDatePatched = false;
  private ledgerAutoFillLocked = false;

  readonly ownershipOptions: FieldDefinition = this.select('ownershipType', 'label.ownershipType', 'Ownership Type', QUICK_CODE_ENDPOINTS.GET_ALL, 'codeValue', 'codeValue', this.quickPayload('OwnershipType'));
  readonly basicFields: FieldDefinition[] = [
    this.select('vehicleTypeId', 'label.vehicleType', 'Vehicle Type', VEHICLE_TYPE_ENDPOINTS.GET_ALL, 'vehicleType', 'id', { sortBy: 'vehicleType', sortOrder: 'asc' }, true),
    { name: 'vehicleNumber', label: 'label.vehicleNumber', fallback: 'Vehicle Number', type: 'text', required: true },
    { name: 'registrationDate', label: 'label.registrationDate', fallback: 'Registration Date', type: 'date', required: true },
    this.ownershipOptions,
    this.select('vendorId', 'label.vendor', 'Vendor', VENDOR_ENDPOINTS.GET_ALL, 'nameCode', 'id', { vendorTypes: { some: { type: { codeValue: "Transporter" } } }, status: { codeValue: "Approved" } }, true),
    this.select('companyId', 'label.company', 'Company', COMPANY_ENDPOINTS.GET_ALL, 'nameCode', 'id', { sortBy: 'nameCode', sortOrder: 'asc' }, true, true),
    this.select('controllingLocationId', 'label.fleetHub', 'Fleet Hub', LOCATION_ENDPOINTS.GET_ALL, 'nameCode', 'id', { filters: { branchTypes: { some: { type: { codeValue: 'FleetHub' } } } } }, true),
    this.select('segmentId', 'label.segment', 'Segment', QUICK_CODE_ENDPOINTS.GET_ALL, 'codeValue', 'id', this.quickPayload('VehicleSegment'), true),
    this.select('fleetTrafficId', 'label.fleetTraffic', 'Fleet Traffic', Fleet_TRAFFIC_ENDPOINTS.GET_ALL, 'fleetTrafficName', 'id', { sortBy: 'fleetTrafficName', sortOrder: 'asc', select: { id: true, fleetTrafficName: true, fleetSupervisor: { select: { nameCode: true } } } }, true),
    { name: 'fleetSupervisor', label: 'label.fleetSupervisor', fallback: 'Fleet Supervisor', type: 'text', required: true, readonly: true },
    { name: 'dimensions', label: 'label.dimensions', fallback: 'Dimensions', type: 'number' },
    { name: 'initialKm', label: 'label.initialKM', fallback: 'Initial KM', type: 'number', required: true },
    { name: 'initialKmDate', label: 'label.initialKmDate', fallback: 'Initial KM Date', type: 'date', required: true },
    { name: 'ledgerAccountNumber', label: 'label.ledgerAccountNumber', fallback: 'Ledger Account Number', type: 'text', required: false },
    { name: 'hypothecated', label: 'label.hypothecated', fallback: 'Hypothecated', type: 'checkbox' },
    { name: 'trailer', label: 'label.trailer', fallback: 'Trailer', type: 'checkbox' },
    this.select('hythothecatedBank', 'label.hythothecatedBank', 'Hypothecated Bank', QUICK_CODE_ENDPOINTS.GET_ALL, 'codeValue', 'id', this.quickPayload('Bank')),
    { name: 'isAC', label: 'label.isAC', fallback: 'Is AC', type: 'checkbox' }
  ];
  readonly manufacturerFields: FieldDefinition[] = [
    this.select('makeId', 'label.make', 'Manufacturer', OEM_ENDPOINTS.GET_ALL, 'nameCode', 'id', { sortBy: 'nameCode', sortOrder: 'asc' }, true),
    this.select('modelId', 'label.modelNo', 'Model', PRODUCT_MODEL_ENDPOINTS.GET_ALL, 'modelName', 'id', {}, true),
    { name: 'noOfTyresWithoutStepney', label: 'label.noOfTyresWithoutStepney', fallback: 'Tyres without Stepney', type: 'number', readonly: true },
    { name: 'noOfStepney', label: 'label.noOfStepney', fallback: 'Stepney', type: 'number', readonly: true },
    { name: 'totalTyres', label: 'label.totalTyres', fallback: 'Total Tyres', type: 'number', readonly: true },
    { name: 'capacityRcTon', label: 'label.capacity', fallback: 'Capacity', type: 'number', required: true },
    { name: 'tareWeightTon', label: 'label.tareWeight', fallback: 'Tare Weight', type: 'number', required: true },
    { name: 'goodsWeightAllowedTon', label: 'label.goodsWeightAllowed', fallback: 'Goods Weight Allowed', type: 'number', required: true },
    { name: 'grossWeightAllowedTon', label: 'label.grossWeightAllowed', fallback: 'Gross Weight Allowed', type: 'number', required: true, readonly: true },
    { name: 'yearOfManufacturing', label: 'label.yearOfManufacturing', fallback: 'Year of Manufacturing', type: 'number' },
    { name: 'chassisNumber', label: 'label.chassisNumber', fallback: 'Chassis Number', type: 'text', required: true },
    { name: 'engineNumber', label: 'label.engineNumber', fallback: 'Engine Number', type: 'text' },
    this.select('emissionStandardId', 'label.emissionStandard', 'Emission Standard', QUICK_CODE_ENDPOINTS.GET_ALL, 'codeValue', 'id', this.quickPayload('EmissionStandard'), true),
    this.select('dealerTypeId', 'label.dealerType', 'Dealer Type', QUICK_CODE_ENDPOINTS.GET_ALL, 'codeValue', 'id', this.quickPayload('DealerType')),
    this.select('dealerNameId', 'label.dealerName', 'Dealer Name', VENDOR_ENDPOINTS.GET_ALL, 'nameCode', 'id', { sortBy: 'nameCode', sortOrder: 'asc', filters: { status: { codeValue: 'Approved' }, vendorTypes: { some: { type: { codeValue: 'Dealer' } } } } }),
    { name: 'purchaseDate', label: 'label.purchaseDate', fallback: 'Purchase Date', type: 'date' },
    { name: 'amcUpto', label: 'label.amcUpto', fallback: 'AMC Upto', type: 'date' }
  ];
  readonly tyreColumns: FieldDefinition[] = [
    { name: 'tyreNumber', label: 'label.tyreNumber', fallback: 'Tyre Number', type: 'text', required: true },
    this.select('tyreItemId', 'label.tyreItem', 'Tyre Item', ITEM_ENDPOINTS.GET_ALL, 'nameCode', 'id', { filters: { itemSubGroup: { itemSubGroupName: 'Tyre' } } }, true),
    { name: 'currentCost', label: 'label.currentCost', fallback: 'Current Cost', type: 'number', required: true },
    this.select('wheelPositionId', 'label.tyrePosition', 'Tyre Position', TYRE_MODEL_CONFIGURE_ENDPOINTS.GET_ALL, 'codeValue', 'wheelPositionId', {}, true),
    { name: 'initialKm', label: 'label.tyreKM', fallback: 'Tyre KM', type: 'number', required: true }, { name: 'initialKmDate', label: 'label.tyreDate', fallback: 'Tyre Date', type: 'date', required: true }
  ];

  readonly transformWheelPositions = (res: any): any[] => {
    const list = res?.data?.data || [];
    const records = Array.isArray(list) ? list : [];
    const positionsMap = new Map<string, { wheelPositionId: string; codeValue: string; id: string }>();

    records.forEach((item: any) => {
      const posDetails = item?.positionDetails || [];
      if (Array.isArray(posDetails)) {
        posDetails.forEach((pos: any) => {
          const wpId = pos?.wheelPositionId;
          const code = pos?.wheelPosition?.codeValue;
          if (wpId && !positionsMap.has(wpId)) {
            positionsMap.set(wpId, {
              wheelPositionId: wpId,
              id: wpId,
              codeValue: code || wpId
            });
          }
        });
      }
    });
    return Array.from(positionsMap.values());
  };

  get wheelPositionPayload(): Record<string, unknown> {
    const modelId = this.control('modelId')?.value;
    const selectedModel = this.selectedOptions['modelId'];
    const modelName = selectedModel?.['modelName'];
    const filters: Record<string, any> = {};

    if (modelId) {
      filters['productModelDetails'] = {
        some: {
          productModelId: modelId
        }
      };
    }

    return {
      select: {
        id: true,
        noOfTyresWithoutStephne: true,
        positionDetails: {
          select: { id: true, wheelPositionId: true, wheelPosition: { select: { codeValue: true, id: true } } }
        }
      },
      ...(Object.keys(filters).length ? { filters } : {})
    };
  }

  getFieldPayload(table: TableName, column: FieldDefinition): Record<string, unknown> | undefined {
    if (column.name === 'wheelPositionId') {
      return this.wheelPositionPayload;
    }
    return column.payload;
  }

  getResponseTransform(column: FieldDefinition): ((res: any) => any[]) | undefined {
    if (column.name === 'wheelPositionId') {
      return this.transformWheelPositions;
    }
    return undefined;
  }
  readonly ownershipColumns = this.columns([
    ['ownerName', 'label.ownerName', 'Owner Name', 'text', true],
    ['ownershipStartDate', 'label.ownershipStartDate', 'Start Date', 'date', true],
    ['ownershipEndDate', 'label.ownershipEndDate', 'End Date', 'date'],
    ['soldAmount', 'label.soldAmount', 'Sold Amount', 'number'],
    ['soldParty', 'label.soldParty', 'Sold Party', 'text'],
    ['soldPartyPhone', 'label.soldPartyPhone', 'Phone', 'text'],
    ['soldPartyAddress', 'label.soldPartyAddress', 'Address', 'text'],
    ['soldPartyPAN', 'label.soldPartyPAN', 'PAN', 'text'],
    ['soldRemarks', 'label.remarks', 'Remarks', 'text']]);
  readonly gpsColumns: FieldDefinition[] = [
    this.select('deviceTypeId', 'label.deviceType', 'Device Type', QUICK_CODE_ENDPOINTS.GET_ALL, 'codeValue', 'id', this.quickPayload('GPSDeviceType'), true),
    this.select('vendorId', 'label.vendorName', 'Vendor Name', VENDOR_ENDPOINTS.GET_ALL, 'nameCode', 'id', {
      sortBy: 'nameCode', sortOrder: 'asc',
      include: { status: { select: { codeValue: true } } },
      filters: { 'status': { 'codeValue': 'Approved' }, vendorTypes: { some: { type: { codeValue: 'IOT Service' } } } }
    }, true),
    { name: 'imeiNumber', label: 'label.imeiNumber', fallback: 'IMEI Number', type: 'text', required: true }];
  readonly insuranceColumns: FieldDefinition[] = [
    this.select('insuranceVendorId', 'label.insuranceVendor', 'Insurance Vendor', VENDOR_ENDPOINTS.GET_ALL, 'nameCode', 'id', {
      sortBy: 'nameCode', sortOrder: 'asc',
      include: { status: { select: { codeValue: true } } },
      filters: {
        'status': { 'codeValue': 'Approved' },
        vendorTypes: { some: { type: { codeValue: 'Insurance' } } }
      }
    }, true),
    this.select('insuranceCompanyId', 'label.insuranceCompany', 'Insurance Company', VENDOR_ENDPOINTS.GET_ALL, 'nameCode', 'id', {
      sortBy: 'nameCode', sortOrder: 'asc',
      include: { status: { select: { codeValue: true } } },
      filters: {
        'status': { 'codeValue': 'Approved' },
        vendorTypes: { some: { type: { codeValue: 'Insurance' } } }
      }
    }, true),
    { name: 'policyNumber', label: 'label.policyNumber', fallback: 'Policy Number', type: 'text', required: true },
    { name: 'validFrom', label: 'label.validFrom', fallback: 'Valid From', type: 'date' },
    { name: 'validUpto', label: 'label.validUpto', fallback: 'Valid Upto', type: 'date' },
    this.select('agentId', 'label.agent', 'Agent', VENDOR_ENDPOINTS.GET_ALL, 'nameCode', 'id', {
      sortBy: 'nameCode', sortOrder: 'asc',
      include: { status: { select: { codeValue: true } } },
      filters: {
        'status': { 'codeValue': 'Approved' },
        vendorTypes: { some: { type: { codeValue: 'Insurance' } } }
      }
    }, true),
    this.select('claimStatusId', 'label.claimStatus', 'Claim Status', QUICK_CODE_ENDPOINTS.GET_ALL, 'codeValue', 'id', this.quickPayload('VehicleClaimStatus')),
    { name: 'lastClaimDate', label: 'label.lastClaimDate', fallback: 'Last Claim Date', type: 'date' },
    this.select('insuranceTypeId', 'label.insuranceType', 'Insurance Type', QUICK_CODE_ENDPOINTS.GET_ALL, 'codeValue', 'id', this.quickPayload('InsuranceType'), true)];
  readonly preferredCustomerColumns: FieldDefinition[] = [this.select('customerId', 'label.customer', 'Customer', CUSTOMER_ENDPOINTS.GET_ALL, 'nameCode', 'id', {}, true)];

  ngOnInit(): void {
    this.form = this.createForm();
    this.tableDrafts = {
      currentTyres: this.row(this.tyreColumns),
      ownershipHistories: this.row(this.ownershipColumns),
      gpsDevices: this.row(this.gpsColumns), insurances: this.row(this.insuranceColumns),
      preferredCustomers: this.row(this.preferredCustomerColumns)
    };
    const info = this.navigationInfo;
    this.vehicleId = info?.initialValue?.id ?? null;
    this.returnUrl = info?.returnUrl || this.returnUrl;
    this.mode = info?.viewOnly ? 'view' : this.vehicleId ? 'edit' : 'add';
    this.bindRules();
    if (this.vehicleId) this.loadDetails(this.vehicleId);
    else this.applyOwnershipRules(this.control('ownershipType').value);
    if (this.isView) this.form.disable({ emitEvent: false });
  }

  get isView(): boolean { return this.mode === 'view'; }
  get isOwn(): boolean { return this.control('ownershipType').value === 'Own'; }
  get currentTyres(): FormArray { return this.formArray('currentTyres'); }
  formArray(name: TableName): FormArray { return this.control(name) as FormArray; }
  tableDraft(name: TableName): FormGroup { return this.tableDrafts[name]; }
  isEditingTable(name: TableName): boolean { return this.tableEditIndex[name] !== undefined; }
  tableSelectedOption(name: TableName, field: string, value: unknown): Record<string, any> | null { return this.tableSelectedOptions[name]?.[field]?.[String(value)] ?? null; }

  saveTableRow(name: TableName): void {
    const draft = this.tableDraft(name); draft.markAllAsTouched(); if (draft.invalid) return;
    const value = draft.getRawValue(); const index = this.tableEditIndex[name];
    if (index === undefined) this.formArray(name).push(this.row(this.columnsFor(name), value)); else this.formArray(name).at(index).patchValue(value);
    this.resetTableDraft(name, value); this.updateDealerValidator();
  }
  editRow(name: TableName, index: number): void { this.tableDraft(name).patchValue(this.formArray(name).at(index).getRawValue()); this.tableEditIndex[name] = index; }
  removeRow(name: TableName, index: number): void { this.formArray(name).removeAt(index); this.updateDealerValidator(); }
  cancelTableEdit(name: TableName): void { this.resetTableDraft(name); }
  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) { this.utility.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields.')); return; }
    const formData = new FormData();
    formData.append('data', JSON.stringify(this.cleanPayload(this.form.getRawValue())));
    this.uploadedFiles.forEach(file => { if (file?.originalFile instanceof File) { formData.append('files', file.originalFile, `${file.id}_${file.originalFile.name}`); formData.append('filesMeta', JSON.stringify({ ...file, uniqueId: file.id })); } });
    const request = this.vehicleId ? this.fleetService.updateVehicle(this.vehicleId, formData) : this.fleetService.addVehicle(formData);
    request.subscribe({ next: (res: any) => { this.router.navigateByUrl(this.returnUrl); this.utility.showSuccess(res?.message); }, error: (err: any) => this.utility.showError(err?.error?.message) });
  }
  cancel(): void { this.router.navigateByUrl(this.returnUrl); }
  onFilesChange(files: any[]): void { this.uploadedFiles = files.filter(file => file?.originalFile); }
  onTextInput(name: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = ['vehicleNumber', 'chassisNumber', 'engineNumber'].includes(name) ? input.value.toUpperCase() : input.value;
    if (value !== input.value) { input.value = value; this.form.get(name)?.setValue(value, { emitEvent: false }); }
    if (name === 'vehicleNumber' && !this.ledgerAutoFillLocked) this.control('ledgerAccountNumber').setValue(value, { emitEvent: false });
  }
  onFieldBlur(name: string): void {
    if (name === 'vehicleNumber') this.ledgerAutoFillLocked = true;
    if (name === 'initialKm') this.initialTyreKmPatched = true;
  }
  invalid(name: string): boolean { const c = this.form.get(name); return !!c && c.invalid && c.touched; }
  onStepChange(event: StepChangeEvent): void { this.currentStep = event.to; event.proceed(true); }
  get modelPayload(): Record<string, unknown> {
    const makeId = this.control('makeId')?.value;
    return { sortBy: 'modelName', sortOrder: 'asc', select: { id: true, modelName: true, capacityTon: true, tareWeightTon: true, totalTyres: true, noOfTyresWithoutStephne: true, noOfStephne: true, emissionStandardId: true, grossWeightTon: true }, ...(makeId ? { filters: { makeId: { equals: makeId } } } : {}) };
  }
  onLazySelect(field: FieldDefinition, option: Record<string, any> | null): void {
    this.selectedOptions[field.name] = option;
    if (!option) return;
    if (field.name === 'fleetTrafficId') {
      const supervisor = option['fleetSupervisor'];
      this.control('fleetSupervisor').setValue(typeof supervisor === 'object' ? supervisor?.['nameCode'] : option['fleetSupervisorName'] || supervisor || '', { emitEvent: false });
    }
    if (field.name === 'makeId') {
      this.control('modelId').setValue(null, { emitEvent: false });
      this.selectedOptions['modelId'] = null;
      this.patchModelFields({});
    }
    if (field.name === 'modelId') this.patchModelFields(option);
  }
  onTableSelect(table: TableName, field: FieldDefinition, option: Record<string, any> | null): void {
    if (!option) return;
    const value = option[field.optionValue || 'id'];
    if (value === undefined) return;
    this.tableSelectedOptions[table] ??= {};
    this.tableSelectedOptions[table]![field.name] ??= {};
    this.tableSelectedOptions[table]![field.name]![String(value)] = option;
  }

  displayTableValue(table: TableName, row: Record<string, any>, field: FieldDefinition): string {
    const value = row[field.name]; if (value === null || value === undefined || value === '') return '-';
    if (field.type !== 'select') return field.type === 'date' ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : String(value);
    const cached = this.tableSelectedOptions[table]?.[field.name]?.[String(value)];
    const relation = row[field.name.replace(/Id$/, '')] || row[field.name === 'insuranceVendorId' ? 'insuranceVendor' : field.name === 'insuranceCompanyId' ? 'insuranceCompany' : field.name === 'wheelPositionId' ? 'wheelPosition' : field.name === 'deviceTypeId' ? 'deviceType' : field.name === 'customerId' ? 'customer' : ''];
    return String(cached?.[field.optionLabel || 'nameCode'] ?? cached?.['codeValue'] ?? cached?.['id'] ?? relation?.[field.optionLabel || 'nameCode'] ?? relation?.['codeValue'] ?? relation?.['code'] ?? value);
  }
  reset(): void {
    this.form.reset({ hypothecated: false, isAC: false });
    ['currentTyres', 'ownershipHistories', 'gpsDevices', 'insurances', 'preferredCustomers'].forEach(name => this.formArray(name as 'currentTyres').clear());
    this.selectedOptions = {};
    this.uploadedFiles = []; this.displayDocumentArray = [];
    this.applyOwnershipRules(null);
  }

  private createForm(): FormGroup {
    const controls: Record<string, unknown> = {};
    [...this.basicFields, ...this.manufacturerFields].forEach(field => controls[field.name] = [field.type === 'checkbox' ? false : null, field.required ? Validators.required : []]);
    controls['vehicleNumber'] = ['', [Validators.required, Validators.pattern(/^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$/)]];
    controls['initialKm'] = [null, [Validators.required, Validators.min(0)]];
    ['dimensions', 'capacityRcTon', 'tareWeightTon', 'goodsWeightAllowedTon', 'grossWeightAllowedTon'].forEach(key => controls[key] = [null, key === 'dimensions' ? Validators.min(0) : [Validators.required, Validators.min(0)]]);
    controls['currentTyres'] = this.fb.array([]); controls['ownershipHistories'] = this.fb.array([]); controls['gpsDevices'] = this.fb.array([]); controls['insurances'] = this.fb.array([]); controls['preferredCustomers'] = this.fb.array([]);
    return this.fb.group(controls) as FormGroup;
  }
  private bindRules(): void {
    this.control('ownershipType').valueChanges.subscribe((value: string | null) => this.applyOwnershipRules(value));
    this.control('initialKm').valueChanges.subscribe((value: number | null) => {
      if (this.initialTyreKmPatched) return;
      this.tableDraft('currentTyres').controls['initialKm']?.setValue(value ?? null, { emitEvent: false });
    });
    this.control('initialKmDate').valueChanges.subscribe((value: Date | string | null) => {
      if (this.initialTyreDatePatched) return;
      this.tableDraft('currentTyres').controls['initialKmDate']?.setValue(value ?? null, { emitEvent: false });
    });
    this.control('goodsWeightAllowedTon').valueChanges.subscribe(() => this.updateGrossWeight()); this.control('tareWeightTon').valueChanges.subscribe(() => this.updateGrossWeight());
    this.control('vehicleNumber').valueChanges.subscribe((value: string | null) => {
      if (this.ledgerAutoFillLocked) return;
      this.control('ledgerAccountNumber').setValue(value ?? '', { emitEvent: false });
    });
  }
  private patchModelFields(model: Record<string, any>): void {
    const links: Record<string, string> = {
      noOfTyresWithoutStepney: 'noOfTyresWithoutStephne', noOfStepney: 'noOfStephne', totalTyres: 'totalTyres',
      capacityRcTon: 'capacityTon', tareWeightTon: 'tareWeightTon'
    };
    Object.entries(links).forEach(([control, key]) => this.control(control).setValue(model[key] ?? null, { emitEvent: false }));
    if (model['grossWeightTon'] !== undefined) this.control('grossWeightAllowedTon').setValue(model['grossWeightTon'], { emitEvent: false });
    else this.updateGrossWeight();
  }
  private applyOwnershipRules(value: string | null): void {
    const vendor = this.control('vendorId');
    const company = this.control('companyId');
    const dealer = this.control('dealerNameId');
    const purchaseDate = this.control('purchaseDate');

    const dealerField = this.manufacturerFields.find(f => f.name === 'dealerNameId');
    const purchaseDateField = this.manufacturerFields.find(f => f.name === 'purchaseDate');

    if (value === 'Dedicated' || value === 'Market' || value === 'Contracted') {
      vendor.setValidators(Validators.required);
      company.clearValidators();
      company.setValue(null, { emitEvent: false });
      dealer.clearValidators();
      purchaseDate.clearValidators();
      if (dealerField) dealerField.required = false;
      if (purchaseDateField) purchaseDateField.required = false;
    }
    else if (value === 'Own') {
      vendor.clearValidators();
      vendor.setValue(null, { emitEvent: false });
      company.setValidators(Validators.required);
      const companyId = this.session.companyId() || localStorage.getItem(SESSION_KEYS.COMPANY_ID);
      company.setValue(companyId, { emitEvent: false });
      if (companyId) this.selectedOptions['companyId'] = { id: companyId, nameCode: this.session.companyName() || localStorage.getItem(SESSION_KEYS.COMPANY_NAME) || companyId };

      dealer.setValidators(Validators.required);
      purchaseDate.setValidators(Validators.required);
      if (dealerField) dealerField.required = true;
      if (purchaseDateField) purchaseDateField.required = true;
    }
    else {
      vendor.clearValidators();
      company.clearValidators();
      dealer.clearValidators();
      purchaseDate.clearValidators();
      if (dealerField) dealerField.required = false;
      if (purchaseDateField) purchaseDateField.required = false;
    }
    vendor.updateValueAndValidity({ emitEvent: false });
    company.updateValueAndValidity({ emitEvent: false });
    dealer.updateValueAndValidity({ emitEvent: false });
    purchaseDate.updateValueAndValidity({ emitEvent: false });
  }

  private updateDealerValidator(): void {
    const dealer = this.control('dealerNameId');
    const purchaseDate = this.control('purchaseDate');
    const isOwn = this.control('ownershipType').value === 'Own';

    const dealerField = this.manufacturerFields.find(f => f.name === 'dealerNameId');
    const purchaseDateField = this.manufacturerFields.find(f => f.name === 'purchaseDate');

    if (isOwn) {
      dealer.setValidators(Validators.required);
      purchaseDate.setValidators(Validators.required);
      if (dealerField) dealerField.required = true;
      if (purchaseDateField) purchaseDateField.required = true;
    } else {
      dealer.clearValidators();
      purchaseDate.clearValidators();
      if (dealerField) dealerField.required = false;
      if (purchaseDateField) purchaseDateField.required = false;
    }
    dealer.updateValueAndValidity({ emitEvent: false });
    purchaseDate.updateValueAndValidity({ emitEvent: false });
  }

  private patchInitialTyreValues(row: FormGroup): void {
    if (!this.initialTyreKmPatched && this.control('initialKm').value !== null) {
      row.controls['initialKm']?.setValue(this.control('initialKm').value, { emitEvent: false });
    }

    if (!this.initialTyreDatePatched && this.control('initialKmDate').value) {
      row.controls['initialKmDate']?.setValue(this.control('initialKmDate').value, { emitEvent: false });
    }
  }

  private updateGrossWeight(): void {
    const goods = Number(this.control('goodsWeightAllowedTon').value) || 0;
    const tare = Number(this.control('tareWeightTon').value) || 0;
    this.control('grossWeightAllowedTon').setValue(goods + tare, { emitEvent: false });
  }

  private loadDetails(id: string): void {
    this.fleetService.detailVehicle(id, this.detailPayload()).subscribe({
      next: (res: any) => this.patchDetails(res?.data?.data || res?.data || {}),
      error: () => this.utility.showError(
        this.t('errorMessages.loadDetailsFailed', 'Unable to load vehicle details.')
      )
    });
  }

  private patchDetails(data: Record<string, any>): void {
    this.form.patchValue({
      ...data,
      registrationDate: this.date(data['registrationDate']),
      initialKmDate: this.date(data['initialKmDate']),
      purchaseDate: this.date(data['purchaseDate']),
      amcUpto: this.date(data['amcUpto'])
    }, { emitEvent: false });

    this.selectedOptions = {
      vehicleTypeId: this.option(data, 'vehicleType', 'vehicleTypeId'),
      vendorId: this.option(data, 'vendor', 'vendorId'),
      companyId: this.option(data, 'company', 'companyId'),
      controllingLocationId: this.option(data, 'controllingLocation', 'controllingLocationId'),
      segmentId: this.option(data, 'segment', 'segmentId'),
      fleetTrafficId: this.option(data, 'fleetTraffic', 'fleetTrafficId'),
      makeId: this.option(data, 'make', 'makeId'),
      modelId: this.option(data, 'model', 'modelId'),
      emissionStandardId: this.option(data, 'emissionStandard', 'emissionStandardId'),
      dealerTypeId: this.option(data, 'dealerType', 'dealerTypeId'),
      dealerNameId: this.option(data, 'dealerName', 'dealerNameId')
    };

    this.displayDocumentArray = data['documents'] || data['attachments'] || [];
    this.patchRows('currentTyres', data['currentTyres'], this.tyreColumns);
    this.patchRows('ownershipHistories', data['ownershipHistories'], this.ownershipColumns);
    this.patchRows('gpsDevices', data['gpsDevices'], this.gpsColumns);
    this.patchRows('insurances', data['insurances'], this.insuranceColumns);
    this.patchRows('preferredCustomers', data['preferredCustomers'], this.preferredCustomerColumns);

    this.initialTyreKmPatched = this.currentTyres.length > 0;
    this.initialTyreDatePatched = this.currentTyres.length > 0;
    this.applyOwnershipRules(data['ownershipType']);
    this.updateDealerValidator();
  }

  private patchRows(name: TableName, values: any[], columns: FieldDefinition[]): void {
    (values || []).forEach(value => {
      const row = this.row(columns);
      row.patchValue(this.convertDates(value, columns), { emitEvent: false });
      this.formArray(name).push(row);
      this.seedTableOptions(name, value, columns);
    });
  }

  private row(columns: FieldDefinition[], value: Record<string, any> = {}): FormGroup {
    return this.fb.group(
      Object.fromEntries(columns.map(c => [
        c.name,
        [value[c.name] ?? null, c.required ? Validators.required : []]
      ]))
    );
  }

  private columnsFor(name: TableName): FieldDefinition[] {
    return name === 'currentTyres'
      ? this.tyreColumns
      : name === 'ownershipHistories'
        ? this.ownershipColumns
        : name === 'gpsDevices'
          ? this.gpsColumns
          : name === 'insurances'
            ? this.insuranceColumns
            : this.preferredCustomerColumns;
  }

  private resetTableDraft(name: TableName, previousValue: Record<string, any> = {}): void {
    const retained = name === 'currentTyres' ? {
      tyreItemId: previousValue['tyreItemId'] ?? null,
      currentCost: previousValue['currentCost'] ?? null,
      initialKm: previousValue['initialKm'] ?? this.control('initialKm').value ?? null,
      initialKmDate: previousValue['initialKmDate'] ?? this.control('initialKmDate').value ?? null
    } : {};

    this.tableDrafts[name] = this.row(this.columnsFor(name), retained);
    if (name === 'currentTyres') this.patchInitialTyreValues(this.tableDrafts[name]);
    delete this.tableEditIndex[name];
  }

  private seedTableOptions(table: TableName, row: Record<string, any>, columns: FieldDefinition[]): void {
    columns.filter(column => column.type === 'select').forEach(column => {
      const relationName = column.name.replace(/Id$/, '');
      const option = row[relationName] || row[
        column.name === 'insuranceVendorId' ? 'insuranceVendor' :
          column.name === 'insuranceCompanyId' ? 'insuranceCompany' :
            column.name === 'wheelPositionId' ? 'wheelPosition' :
              column.name === 'deviceTypeId' ? 'deviceType' :
                column.name === 'customerId' ? 'customer' : ''
      ];

      if (option && row[column.name]) {
        this.onTableSelect(table, column, {
          ...option,
          [column.optionValue || 'id']: row[column.name]
        });
      }
    });
  }

  private columns(values: [string, string, string, InputType, boolean?][]): FieldDefinition[] {
    return values.map(([name, label, fallback, type, required]) => ({
      name, label, fallback, type, required
    }));
  }

  private select(
    name: string,
    label: string,
    fallback: string,
    endpoint: string,
    optionLabel: string,
    optionValue: string,
    payload: Record<string, unknown> = {},
    required = false,
    readonly = false
  ): FieldDefinition {
    return {
      name, label, fallback, type: 'select', endpoint,
      optionLabel, optionValue, payload, required, readonly
    };
  }

  private quickPayload(codeType: string): Record<string, unknown> {
    return { filters: { codeType }, sortBy: 'codeValue', sortOrder: 'asc' };
  }

  private option(data: Record<string, any>, relation: string, id: string): Record<string, any> | null {
    return data[relation] ? { ...data[relation], id: data[id] } : null;
  }

  private detailPayload(): Record<string, unknown> {
    return {
      include: {
        vehicleType: { select: { id: true, vehicleType: true } },
        company: { select: { id: true, nameCode: true } },
        vendor: { select: { id: true, nameCode: true } },
        controllingLocation: { select: { id: true, nameCode: true } },
        segment: { select: { id: true, codeValue: true } },
        fleetTraffic: {
          select: {
            id: true,
            fleetTrafficName: true,
            fleetSupervisor: { select: { nameCode: true } }
          }
        },
        make: { select: { id: true, nameCode: true } },
        model: {
          select: {
            id: true,
            modelName: true,
            capacityTon: true,
            tareWeightTon: true,
            totalTyres: true,
            noOfTyresWithoutStephne: true,
            noOfStephne: true,
            emissionStandardId: true,
            grossWeightTon: true
          }
        },
        emissionStandard: { select: { id: true, codeValue: true } },
        dealerType: { select: { id: true, codeValue: true } },
        dealerName: { select: { id: true, nameCode: true } },
        documents: true,
        currentTyres: {
          include: {
            tyreItem: { select: { id: true, nameCode: true } },
            wheelPosition: { select: { id: true, codeValue: true } }
          }
        },
        ownershipHistories: true,
        gpsDevices: {
          include: {
            deviceType: { select: { id: true, codeValue: true } },
            vendor: { select: { id: true, nameCode: true } }
          }
        },
        insurances: {
          include: {
            insuranceVendor: { select: { id: true, nameCode: true } },
            insuranceCompany: { select: { id: true, nameCode: true } },
            agent: { select: { id: true, nameCode: true } },
            claimStatus: { select: { id: true, codeValue: true } },
            insuranceType: { select: { id: true, codeValue: true } }
          }
        },
        preferredCustomers: {
          include: {
            customer: { select: { id: true, nameCode: true } }
          }
        }
      }
    };
  }

  private convertDates(value: Record<string, any>, columns: FieldDefinition[]): Record<string, any> {
    const copy = { ...value };
    columns.filter(c => c.type === 'date').forEach(c => copy[c.name] = this.date(copy[c.name]));
    return copy;
  }

  private date(value: unknown): Date | null {
    if (!value) return null;
    const date = new Date(value as string);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  private control(name: string): any {
    return this.form.get(name);
  }

  private cleanPayload(value: Record<string, any>): Record<string, any> {
    const payload = { ...value };
    this.normalizeNumberFields(payload, [...this.basicFields, ...this.manufacturerFields]);
    (Object.keys(this.tableDrafts) as TableName[]).forEach(name => {
      const columns = this.columnsFor(name);
      payload[name] = (payload[name] || []).map((row: Record<string, any>) => {
        const normalizedRow = { ...row };
        this.normalizeNumberFields(normalizedRow, columns);
        return normalizedRow;
      });
    });
    if (payload['ownershipType'] !== 'Own') delete payload['currentTyres'];
    return payload;
  }

  private normalizeNumberFields(value: Record<string, any>, fields: FieldDefinition[]): void {
    fields.filter(field => field.type === 'number').forEach(field => {
      const fieldValue = value[field.name];
      if (fieldValue === null || fieldValue === undefined || fieldValue === '') return;
      const parsed = Number(fieldValue);
      if (Number.isFinite(parsed)) value[field.name] = parsed;
    });
  }
}
