import { TranslationService } from '@/core/i18n/translation.service';


import { Component, OnInit, OnDestroy, HostListener, inject, Input, Output, EventEmitter, ChangeDetectorRef, signal, computed } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, FormControl } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { filter, from, repeat, Subject, takeUntil } from 'rxjs';
import { DecimalPipe } from '@angular/common';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ServiceJobsEmbeddedComponent } from '../../../shared/components/service-jobs-embedded/service-jobs-embedded.component';
import { FileUploadComponent, FileUploadConfig, UploadedFile } from '@/shared/components/file-upload';
import { environment } from 'src/environment/environment';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UtilityService } from '@/layout/service/utility.service';
import { DynamicFormComponent } from '@/shared/dynamic-form/dynamic-form.component';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { MasterApiService } from '@/shared/services/master-api.service';
import { UomService } from '@/shared/services/uom.service';
import { MaskValuePipe } from '@/shared/pipe/mask-value.pipe';
import { CanComponentDeactivate } from '@/shared/guards/can-deactivate.guard';
import * as ExcelJS from 'exceljs';

// PrimeNG Modules
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { Select, SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { MultiSelectModule } from 'primeng/multiselect';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { ProgressBarModule } from 'primeng/progressbar';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { primeNgModules } from '@/importPrimeNg';

// Services
import { BookingService, BookingRequest } from '../services/booking.service';
import { ConfigService } from '@/pages/master/config/config.service';
import { MasterDataService } from '../services/master-data.service';
import { BranchCommunicationService } from '@/shared/services/branch-communication.service';
import { BOOKING_FORM_TAB_VISIBILITY_CONFIG, BOOKING_FORM_VISIBILITY_CONFIG, FieldVisibilityConfig } from './booking-form-visibility.config';
import { CN_MANAGEMENT_FORM_VISIBILITY_CONFIG } from '../../operations/cn-management/cn-management-create/cn-management-form-visibility.config';
import { cnManagementService } from '../../operations/cn-management/services/cn-managementService';
import { SerialNoDialogComponent } from '@/shared/components/serial-no-dialog/serialNo-dialog.component';
import { OperationService } from '@/pages/masterData/operation/operation.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
interface StepItem {
  label: string;
  command: () => void;
  tabKey?: string;
}
interface ServiceOption {
  label: string;
  value: string;
  data?: any;
}

interface SubServiceOption {
  label: string;
  value: string;
  data?: any;
}

interface JobOption {
  label: string;
  value: string;
  data?: any;
}

interface RelatedBrCnItem {
  id: string;
  number: string;
  type: 'BR' | 'CN';
}

export interface ExcelRow {
  raw: any;
  errors: string[];        // basic/required errors — shown immediately
  serverErrors: string[];  // backend errors — shown only after Validate clicked
  isValid: boolean;        // false if basic errors exist
  serverValid: boolean;    // set true/false after API validation
  validated: boolean;      // true once this row went through API validation
  selected: boolean;
  editing: boolean;        // stays true while user is fixing; cleared only on successful validate
  mapped: any;
}


export interface ArticleExcelRow {
  raw: any;
  errors: string[];        // Basic format errors
  serverErrors: string[];  // API/Master data errors
  isValid: boolean;        // Local format is okay
  serverValid: boolean;    // API validated successfully
  validated: boolean;      // API call has been made
  selected: boolean;
  editing: boolean;        // Show text inputs for fixing names
  mapped: any;             // The data that will actually be imported
}



import { GhuLabelPrintService } from '@/shared/services/ghu-label-print.service';
import { PrintPreviewModalComponent } from '@/shared/print-preview-modal/print-preview-modal.component';
import { GhuLabelsDialogComponent } from '@/shared/components/ghu-labels-dialog/ghu-labels-dialog.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

@Component({
  selector: 'app-booking-request-create',
  templateUrl: './booking-request-create.component.html',
  styleUrls: ['./booking-request-create.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MaskValuePipe,
    ServiceJobsEmbeddedComponent,
    FileUploadComponent,
    CardModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    InputNumberModule,
    SelectModule,
    DatePickerModule,
    CheckboxModule,
    MultiSelectModule,
    ConfirmDialogModule,
    ToastModule,
    TooltipModule,
    DynamicFormComponent,
    ProgressBarModule,
    TableModule,
    DialogModule,
    GhuLabelsDialogComponent,
    SerialNoDialogComponent,
    PrintPreviewModalComponent,
    LazyDropdownComponent,
    SortableFilterTableComponent,
    primeNgModules],
  providers: [
    ConfirmationService,
    MessageService
  ]
})
export class BookingRequestCreateComponent implements OnInit, OnDestroy, CanComponentDeactivate {
  showPrintPreview = false;
  rawPrintHtml = '';

  private commonFunctionService = inject(CommonFunctionService);
  private utilityService = inject(UtilityService);
  private masterFieldConfigService = inject(MasterFieldConfigService);
  private ghuLabelPrintService = inject(GhuLabelPrintService);
  private masterApiService = inject(MasterApiService);
  private operationService = inject(OperationService);
  private uomService = inject(UomService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  endpoints = {
    item: 'item/search-item',
    customer: 'customer/search-customer',
    consignorConsignee: 'consignorConsignee/search-consignorConsignee',
    service: 'service/search-service',
    subService: 'subService/search-subService',
    material: 'material/search-material',
    vehicleType: 'vehicleType/search-vehicleType',
    quickCode: 'quick/search-generalCode',
    ghu: 'GHU/search-GHU',
    article: 'article/search-article',
    getShippoints: 'shipPoint/search-shipPoint',
    getRoleBasedDataSecurity: 'roleBaseDataSecurity/search-role-base-data-security',
    fetchRates: 'booking/contract-rate',
    fetchInstructions: 'instruction/search-instruction',
    fetchFormConfig: 'formConfig/search-formConfig',
    uom: 'uom/search-uom',
    billingParty: 'billingParty/search-billingParty'
  }
  selectedSubService: any = null;
  selectedAllServices: any[] = [];
  transportServiceNetwork: any = null;
  selectedServiceId: string | null = null;
  selectedSubServiceId: any[] = [];
  bookingJobs: any[] = [];
  loadUomOptions = signal<any[]>([]);
  volumeUomOptions = signal<Array<{ label: string; value: string }>>([]);
  isBookingSubmitted: boolean = false;
  isReadOnly: boolean = false;
  consignorId: string | null = null;
  consigneeId: string | null = null;
  bookingBranchCity: string = '';
  gcId: string | null = null;
  canViewData: any = {
    chargeRate: false,
    chargeValue: false
  };
  // serial number dialog properties
  showSerialDialog = false;
  serialDialogQty = 0;
  currentGhuSerials: string[] = [];
  showViewSerialsDialog = false;
  viewSerialsData: string[] = [];
  viewSerialsQty = 0;
  showViewGhuLabelsDialog = false;
  viewGhuLabelsData: string[] = [];
  viewGhuLabelsQty = 0;
  brStatus: string | null = null;
  gcStatus: string | null = null;
  showValidationErrorsDialog = false;
  showReviewDialog = false;
  reviewDialogAction: 'save' | 'submit' = 'submit';
  hoursToAdd: number | null = null;

  articleTableColumns: SortableFilterColumn[] = [];
  goodsInfoTableColumns: SortableFilterColumn[] = [];
  chargeTableColumns: SortableFilterColumn[] = [];
  instructionTableColumns: SortableFilterColumn[] = [];
  invoiceTableColumns: SortableFilterColumn[] = [];

  getChargeRowClass = (row: any): string => {
    return (row?.get ? row.get('isAutoPopulated')?.value : row?.isAutoPopulated) ? 'auto-populated' : '';
  };

  getInstructionRowClass = (row: any): string => {
    return (row?.get ? row.get('isAutoPopulated')?.value : row?.isAutoPopulated) ? 'auto-populated' : '';
  };

  hasArticleRowAction = (): boolean => !this.isReadOnly;
  hasGoodsRowAction = (): boolean => !this.isReadOnly;
  hasChargeRowAction = (charge: any): boolean => {
    if (this.isReadOnly) return false;
    const isAuto = charge?.get ? charge.get('isAutoPopulated')?.value : charge?.isAutoPopulated;
    return !isAuto;
  };
  hasInstructionRowAction = (instruction: any): boolean => {
    if (this.isReadOnly) return false;
    const isAuto = instruction?.get ? instruction.get('isAutoPopulated')?.value : instruction?.isAutoPopulated;
    return !isAuto;
  };
  hasInvoiceRowAction = (): boolean => !this.isReadOnly;

  hasAnyArticleActions(): boolean {
    if (this.editingArticleIndex !== null && this.editingArticleIndex !== undefined) return true;
    if (this.isReadOnly) return false;
    return this.ArticleArray.length > 0;
  }

  hasAnyGoodsActions(): boolean {
    if (this.editingShipmentIndex !== null && this.editingShipmentIndex !== undefined) return true;
    if (this.isReadOnly) return false;
    return this.displayShipmentDetailsArray.length > 0;
  }

  hasAnyChargeActions(): boolean {
    if (this.editingChargeIndex !== null && this.editingChargeIndex !== undefined) return true;
    if (this.isReadOnly) return false;
    return this.ChargeArray.controls.some(ctrl => !(ctrl.get('isAutoPopulated')?.value));
  }

  hasAnyInstructionActions(): boolean {
    if (this.editingInstructionIndex !== null && this.editingInstructionIndex !== undefined) return true;
    if (this.isReadOnly) return false;
    return this.instructionsArray.controls.some(ctrl => !(ctrl.get('isAutoPopulated')?.value));
  }

  hasAnyInvoiceActions(): boolean {
    if (this.editingInvoiceIndex !== null && this.editingInvoiceIndex !== undefined) return true;
    if (this.isReadOnly) return false;
    return this.invoiceArray.length > 0;
  }

  formControlOptionMap: Record<string, string> = {
    // --- Step 1: Basic Information & Services ---
    gcTypeId: "gcTypeOptions",
    customerId: "customerOptions",
    customerContractId: "customerContractOptions",
    billingPartyId: "billingPartyOptions",
    consignorId: "consignorOptions",
    consigneeId: "consigneeOptions",
    transportServiceTypeId: "transportServiceTypeOptions",
    transportSubService: "transportSubServiceIdOptions",
    riskCoverId: "riskCoverOptions",
    servingBranchId: "servingBranchOptions",
    deliveryBranchId: "deliveryBranchOptions",
    vehicleTypeId: "vehicleTypeOptions",
    loadWeightUom: "loadUomOptions",

    // --- Step 1: Additional Services Table ---
    serviceId: "BookingServiceOptions",

    // --- Step 2: Article Details ---
    articleCategoryId: "articleCategoryOptions",
    articleId: "articleTypeOptions",
    articleLocationId: "articleLocationOptions",

    // --- Step 3: Shipment Details ---
    ghuid: "ghuOptions",
    materialId: "containsOptions",
    isHazardous: "hazardousOptions",

    // --- Step 4: Charge Details ---
    chargeTypeId: "chargeTypeOptions",
    chargeable: "hazardousOptions",
    rateBasisCode: "rateBasisCodeIdOptions",

    // --- Step 5: Instructions ---
    instructionType: "instructionOptions",
    instructionName: "instructionNameOptions",

    // --- Step 6: Invoice Details ---
    // eWaybill: "eWaybillOptions"
  };

  formConfigs: any[] = [];

  docType: string | null = "BR";

  @Input() selectedData: any = null;
  @Input() fromPage: any = 'BR';
  @Input() isViewMode: boolean = false;
  @Input() embeddedMode: boolean = false;
  @Input() prefillBookingRequest: any = null;
  @Output() submitSuccess = new EventEmitter<any>();


  loadFormConfig(): void {
    const endpoint = environment.baseUrls.api + this.endpoints.fetchFormConfig;
    let formName: any = 'BookingForm';
    if (this.fromPage === 'CN') {
      formName = { in: ['CN_Form', 'BookingForm'] };
    }
    const payload = {
      filters: { formName: formName },
      page: 1,
      limit: 100
    };
    this.commonFunctionService.postApi(endpoint, payload).subscribe({
      next: (response: any) => {
        const configs = response?.data?.data || [];
        const brFormConfigs = configs.filter((config: any) => config.formName === 'BookingForm');
        const cnFormConfigs = configs.filter((config: any) => config.formName === 'CN_Form');
        this.formConfigs = brFormConfigs;
        if (this.fromPage === 'CN' && cnFormConfigs.length > 0) {
          this.formConfigs = cnFormConfigs;
        }
        this.updateVehicleTypeIdValidator();
      },
      error: () => { this.formConfigs = []; }
    });
  }


  getDisplayValue(fieldKey: string): any {
    const control = this.bookingForm?.get(fieldKey);
    if (!control) return '';

    const value = control.value;

    const optionKey = this.formControlOptionMap[fieldKey];
    if (!optionKey) return value;

    const options = (this as any)[optionKey] as Array<{ label: string; value: any }>;
    if (!Array.isArray(options)) return value;

    if (Array.isArray(value)) {
      const labels = value.map(val => options.find(opt => opt.value === val)?.label ?? val);
      return labels;
    }
    const match = options.find(opt => opt.value === value);
    return match?.label ?? value;
  }


  private evaluateApiCondition(condition: any): boolean {
    if (!condition) return true;

    // New nested structure: { operator, conditions: [...] }
    if (condition.operator && Array.isArray(condition.conditions)) {
      const results = condition.conditions.map((c: any) => this.evaluateApiCondition(c));
      return condition.operator === 'OR' ? results.some(Boolean) : results.every(Boolean);
    }

    // New nested structure: { operator, rules: [...] }
    if (condition.operator && Array.isArray(condition.rules)) {
      const results = condition.rules.map((c: any) => this.evaluateApiCondition(c));
      return condition.operator === 'OR' ? results.some(Boolean) : results.every(Boolean);
    }

    // Leaf rule: { field/key, value, operator }
    const fieldKey = condition.field || condition.key;
    if (!fieldKey) return true;

    let formValue = '';
    if (this.formControlOptionMap[fieldKey]) {
      formValue = this.getDisplayValue(fieldKey) || this.bookingForm?.get(fieldKey)?.value;
    } else {
      formValue = this.bookingForm?.get(fieldKey)?.value + '';
    }

    const op = (condition.operator || 'EQUALS').toUpperCase();

    switch (op) {
      case 'EQUALS':
        if (Array.isArray(formValue) && Array.isArray(condition.value)) {
          return formValue.some(v => condition.value.includes(v));
        }
        if (Array.isArray(formValue)) {
          return formValue.includes(condition.value);
        }
        if (Array.isArray(condition.value)) {
          return condition.value.includes(formValue);
        }
        return formValue == condition.value;
      case 'IN':
        if (Array.isArray(formValue) && Array.isArray(condition.value)) {
          return formValue.some(v => condition.value.includes(v));
        }
        if (Array.isArray(formValue)) {
          return formValue.includes(condition.value);
        }
        return Array.isArray(condition.value) && condition.value.includes(formValue);

      case 'NOT_EQUALS':
        if (Array.isArray(formValue) && Array.isArray(condition.value)) {
          return !formValue.some(v => condition.value.includes(v));
        }
        if (Array.isArray(formValue)) {
          return !formValue.includes(condition.value);
        }
        if (Array.isArray(condition.value)) {
          return !condition.value.includes(formValue);
        }
        return formValue != condition.value;

      case 'NOT_IN':
        if (Array.isArray(formValue) && Array.isArray(condition.value)) {
          return !formValue.some(v => condition.value.includes(v));
        }
        if (Array.isArray(formValue)) {
          return !formValue.includes(condition.value);
        }
        return Array.isArray(condition.value) && !condition.value.includes(formValue);

      default:
        return true;
    }
  }


  isTabVisible(tabKey: string): boolean {
    if (tabKey === 'tab_br_cn' && this.fromPage?.toUpperCase() === 'CN') return false;
    if (tabKey === 'tab_instructions') return false;
    if (tabKey === 'tab_invoice') return false;
    if (tabKey === 'tab_documents') return false;
    if (tabKey === 'tab_review') return false;

    const tabConfigs = this.formConfigs.filter(
      c => c.configType === 'tab' && (c.tabKey === tabKey || c.key === tabKey)
    );
    if (!tabConfigs.length) {
      const localConfig = BOOKING_FORM_TAB_VISIBILITY_CONFIG.find(config => config.key === tabKey);
      if (!localConfig) return true; // no config = always visible
      if (!localConfig.condition) return localConfig.visible !== false;
      return this.evaluateApiCondition(localConfig.condition) ? localConfig.visible !== false : (localConfig.visible ? false : true);
    }

    return tabConfigs.every(config => {
      if (!config.condition) return config.visible !== false;
      return this.evaluateApiCondition(config.condition) ? config.visible !== false : (config.visible ? false : true);
    });
  }

  get visibleStepsCount(): number {
    return this.steps.filter(s => this.isTabVisible(s.tabKey || '')).length;
  }

  // Controls visibility of shipment form  /**
  /**
   * Checks for duplicate entry in a FormArray based on one or more keys
   * @param array - FormArray to check
   * @param keys - string or array of strings to compare
   * @param newValue - object with values to check
   * @returns true if duplicate exists, false otherwise
   */
  isDuplicateEntry(array: FormArray, keys: string | string[], newValue: any, editingIndex: number | null): boolean {
    if (!array || !newValue) return false;

    const keyList = Array.isArray(keys) ? keys : [keys];

    return array.controls.some((control, idx) => {
      // If editing and the index is the same as the one being edited, skip the duplicate check
      if (editingIndex !== null && editingIndex !== -1 && idx === editingIndex) {
        return false;
      }

      let duplicateField: string | null = null;
      const isDuplicate = keyList.every(key => {
        let result;
        if (key === 'dimensions') {
          const valA = (control.get(key)?.value || '').replace(/\s+/g, '').replace(/\.0+$/g, '');
          const valB = (newValue[key] || '').replace(/\s+/g, '').replace(/\.0+$/g, '');
          result = valA === valB;
        } else {
          result = control.get(key)?.value === newValue[key];
        }

        if (!result && duplicateField === null) duplicateField = key;
        return result;
      });

      if (isDuplicate) {
        console.warn(`Duplicate found at index ${idx}. First mismatched field: ${duplicateField}`);
        keyList.forEach(key => {
          let valA = control.get(key)?.value;
          let valB = newValue[key];
          if (key === 'dimensions') {
            valA = (valA || '').replace(/\s+/g, '').replace(/\.0+$/g, '');
            valB = (valB || '').replace(/\s+/g, '').replace(/\.0+$/g, '');
          }
        });
      }

      return isDuplicate;
    });
  }

  previewedDocumentUrl: string | null = null;
  previewType: 'pdf' | 'image' | 'download' | null = null;
  documentsToDelete: string[] = [];
  private destroy$ = new Subject<void>();
  private chargeCalculationDestroy$ = new Subject<void>();

  fieldVisibilityConfig: FieldVisibilityConfig[] = null as any;

  // Form and step properties
  bookingForm!: FormGroup;
  currentStep = 1;
  totalSteps = 9;
  isEditMode = false;
  bookingId: string | null = null;
  minRdd: Date | null = null;
  showAddConsignorConsigneeDialog = false;
  relatedBrCnItems: RelatedBrCnItem[] = [];
  showRelatedBrCnDialog = false;
  showAddCnDialog = false;
  relatedDialogFromPage: 'BR' | 'CN' = 'BR';
  selectedRelatedBrCn: any = null;
  addCnPrefillBookingRequest: any = null;
  currentBookingNo = '';
  currentGcNumber = '';

  get displayBrNo(): string {
    return (
      this.currentBookingNo ||
      this.selectedData?.bookingNo ||
      this.selectedData?.booking?.bookingNo ||
      this.prefillBookingRequest?.bookingNo ||
      this.bookingForm?.get('bookingNo')?.value ||
      ''
    );
  }

  get displayCnNo(): string {
    return (
      this.currentGcNumber ||
      this.selectedData?.gcNumber ||
      (Array.isArray(this.selectedData?.gcs)
        ? this.selectedData.gcs.map((g: any) => g?.gcNumber).filter(Boolean).join(', ')
        : '') ||
      this.prefillBookingRequest?.gcNumber ||
      this.bookingForm?.get('gcNumber')?.value ||
      ''
    );
  }

  // CN (Add) only: select a Booking to prefill CN
  bookingRequestOptions: Array<{ label: string; value: string; data?: any }> = [];
  bookingRequestLoading = false;
  isCnAddPrefilledFromBooking = false;

  // add consignor/consignee button visibility
  consignorConsigneeFieldConfig: any[] = this.masterFieldConfigService.getFields('ship-point') || [];
  initialValue: any = {};
  submitLabel = 'Add';
  master: string = 'ship-point';
  action = 'Add'
  isAddMode: boolean = true;
  showSubmitButton: boolean = false;
  private isSubmitting = false;
  viewOnly: boolean = false;
  consignorConsigneeType: string = '';

  // Editing properties
  editingInvoiceIndex: number | null = null;
  editingChargeIndex: number | null = null;
  editingArticleIndex: number | null = null;
  editingShipmentIndex: number | null = null;
  editingInstructionIndex: number | null = null;
  editingDocumentIndex: number | null = null;

  // Temporary form groups for editing
  tempInvoiceForm!: FormGroup;
  tempChargeForm!: FormGroup;
  tempArticleForm!: FormGroup;
  tempShipmentForm!: FormGroup;
  tempInstructionForm!: FormGroup;
  tempDocumentForm!: FormGroup;

  // Steps configuration
  steps: StepItem[] = [];

  get showBookingExecutionPlanTab(): boolean {
    return this.fromPage?.toUpperCase() !== 'CN';
  }

  get showBrCnTab(): boolean {
    return this.fromPage?.toUpperCase() !== 'CN';
  }

  get bookingExecutionPlanStepNumber(): number {
    return 5;
  }

  get brCnStepNumber(): number {
    return this.showBookingExecutionPlanTab ? 6 : 5;
  }

  get reviewStepNumber(): number {
    return this.brCnStepNumber + 1;
  }

  openReviewForSave(): void {
    if (this.hasUnsavedRowEdit()) {
      this.confirmationService.confirm({
        message: this.t('dialogs.unsavedRowDataNavigateAway', 'Row data is not saved. Do you want to navigate away?'),
        header: this.t('dialogs.unsavedChanges', 'Unsaved Changes'),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.t('buttons.yes', 'Yes'),
        rejectLabel: this.t('buttons.no', 'No'),
        accept: () => {
          this.cancelAllActiveRowEdits();
          this.reviewDialogAction = 'save';
          this.showReviewDialog = true;
          this.cdr.detectChanges();
        }
      });
      return;
    }
    this.reviewDialogAction = 'save';
    this.showReviewDialog = true;
  }

  openReviewForSubmit(): void {
    if (this.hasUnsavedRowEdit()) {
      this.confirmationService.confirm({
        message: this.t('dialogs.unsavedRowDataNavigateAway', 'Row data is not saved. Do you want to navigate away?'),
        header: this.t('dialogs.unsavedChanges', 'Unsaved Changes'),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.t('buttons.yes', 'Yes'),
        rejectLabel: this.t('buttons.no', 'No'),
        accept: () => {
          this.cancelAllActiveRowEdits();
          this.reviewDialogAction = 'submit';
          this.showReviewDialog = true;
          this.cdr.detectChanges();
        }
      });
      return;
    }
    this.reviewDialogAction = 'submit';
    this.showReviewDialog = true;
  }

  confirmSaveFromReview(): void {
    this.showReviewDialog = false;
    this.saveAsDraft();
  }

  confirmSubmitFromReview(): void {
    this.showReviewDialog = false;
    this.onSubmit();
  }

  get relatedBrCnListTitle(): string {
    return this.fromPage === 'BR'
      ? this.t('label.attachedCn', 'Attached CN')
      : this.t('label.attachedBr', 'Attached BR');
  }

  get relatedBrCnEmptyMessage(): string {
    return this.fromPage === 'BR'
      ? this.t('label.noAttachedCn', 'No attached CN found')
      : this.t('label.noAttachedBr', 'No attached BR found');
  }

  get relatedDialogHeader(): string {
    const number = this.relatedDialogFromPage === 'CN'
      ? this.selectedRelatedBrCn?.gcNumber
      : this.selectedRelatedBrCn?.bookingNo;
    return `${this.relatedDialogFromPage} ${this.t('label.details', 'Details')} - ${number || ''}`;
  }

  get addCnDialogHeader(): string {
    const bookingNo = this.addCnPrefillBookingRequest?.bookingNo || this.currentBookingNo || '';
    return `${this.t('buttons.addCn', 'Add CN')} - ${bookingNo}`;
  }

  get isBrCnAddCnPopup(): boolean {
    return this.fromPage === 'CN' && this.embeddedMode && Boolean(this.prefillBookingRequest?.id);
  }

  private rebuildSteps(): void {
    const steps: StepItem[] = [
      { label: this.t('tabs.basicInformation', 'Basic Information'), command: () => this.goToStep(1), tabKey: 'tab_basic_info' },
      { label: this.t('tabs.articleList', 'Articles'), command: () => this.goToStep(2), tabKey: 'tab_article_list' },
      { label: this.t('tabs.goodsInformation', 'Goods Information'), command: () => this.goToStep(3), tabKey: 'tab_goods_info' },
      { label: this.t('tabs.charges', 'Charges'), command: () => this.goToStep(4), tabKey: 'tab_charges' }
    ];

    if (this.showBookingExecutionPlanTab) {
      steps.push({ label: this.t('tabs.bookingExecutionPlan', 'Booking Execution Plan'), command: () => this.goToStep(this.bookingExecutionPlanStepNumber), tabKey: 'tab_booking_execution' });
    }

    if (this.showBrCnTab) {
      steps.push({ label: this.t('tabs.brCn', 'BR/CN'), command: () => this.goToStep(this.brCnStepNumber), tabKey: 'tab_br_cn' });
    }

    this.steps = steps;
    this.totalSteps = steps.length;
    if (this.currentStep > this.totalSteps) {
      this.currentStep = this.totalSteps;
    }
  }

  // Dropdown options
  gcTypeOptions: any[] = [];
  transportServiceTypeOptions: any[] = [];
  bookingStatusOptions: any[] = [];
  riskCoverOptions: any[] = [];
  materialMasterOptions: any[] = [];
  servingBranchOptions: any[] = [];
  selectedBranch: string = '';

  packingTypeOptions: any[] = [];
  instructionOptions = signal<any[]>([]);
  instructionNameOptions: any[] = [];
  chargeTypeOptions = signal<any[]>([]);
  articleCategoryOptions: any[] = [];
  articleLocationOptions: any[] = [];
  articleTypeOptions: any[] = [];
  customerOptions: any[] = [];
  transportSubServiceIdOptions: any[] = [];
  selectedTransportServiceTypeId: string | null = null;
  BookingServiceOptions = signal<any[]>([]);
  ghuOptions = signal<any[]>([]);
  rateBasisCodeIdOptions = signal<any[]>([]);
  hazardousOptions = signal<any[]>([]);
  consignorOptions: any[] = [];
  consigneeOptions: any[] = [];
  customerContractOptions: any[] = [];
  billingPartyOptions: any[] = [];
  deliveryBranchOptions: any[] = [];
  vehicleTypeOptions: any[] = [];
  documentTypeOptions: any[] = [];
  documentTypeOptionsConfig: any = {
    apiUrl: environment.baseUrls.api + 'quick/search-generalCode',
    payload: { filters: { codeType: 'Category' }, sortBy: 'codeValue', sortOrder: 'asc' },
    labelField: 'codeValue',
    valueField: 'id'
  };
  containsOptions = signal<any[]>([]);
  selectedCategoryId: any = '';

  readonly servicePayload = {
    page: 1,
    limit: 50,
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: {
      id: true,
      serviceCode: true,
      nameCode: true,
      description: true,
      serviceName: {
        select: {
          nameCode: true,
          id: true
        }
      },
      SubService: {
        select: {
          id: true,
          name: true,
          description: true,

          JobMaster: {
            select: {
              instructions: true,
              descriptions: true,
              jobLocation: true,
              jobType: true,
              mandatory: true,
              sequence: true,
              id: true,
              TaskMaster: {
                select: {
                  id: true,
                  name: true,
                  sequence: true,
                  mandatory: true,
                  repeat: true,
                  multiUser: true,
                  taskActions: true,
                  taskInstructions: true
                },
                orderBy: { name: 'asc' }
              },
              jobName: {
                select: {
                  id: true,
                  jobCode: true,
                  sequence: true,
                  jobLocation: true,
                  nameCode: true
                }
              }
            }
          }
        },
        orderBy: { name: 'asc' }
      }
    }
  };

  // Computed label lookup maps (O(1) Map lookups for fast template display)
  chargeTypeLabelMap = computed(() => new Map<string, string>(this.chargeTypeOptions().map((o: any) => [String(o.value), o.label as string])));
  rateBasisLabelMap = computed(() => new Map<string, string>(this.rateBasisCodeIdOptions().map((o: any) => [String(o.value), o.label as string])));
  loadUomLabelMap = computed(() => new Map<string, string>(this.loadUomOptions().map((o: any) => [String(o.value), o.label as string])));
  volumeUomLabelMap = computed(() => new Map<string, string>(this.volumeUomOptions().map((o: any) => [String(o.value), o.label as string])));
  hazardousLabelMap = computed(() => {
    const m = new Map<any, string>();
    this.hazardousOptions().forEach((o: any) => { m.set(o.value, o.label); m.set(String(o.value), o.label); });
    return m;
  });
  containsLabelMap = computed(() => new Map<string, string>(this.containsOptions().map((o: any) => [String(o.value), o.label as string])));
  instructionLabelMap = computed(() => new Map<string, string>(this.instructionOptions().map((o: any) => [String(o.value), o.label as string])));
  ghuLabelMap = computed(() => new Map<string, string>(this.ghuOptions().map((o: any) => [String(o.value), o.label as string])));
  bookingServiceLabelMap = computed(() => new Map<string, string>(this.BookingServiceOptions().map((o: any) => [String(o.value), o.label as string])));
  contractRateChartList: any[] = [];
  ntContractRateChartList: any[] = [];
  consignorCity = '';
  consigneeCity = '';
  showConsignorConsigneeAddButton: boolean = false;
  getDefaultContract = true;

  // ── Lazy-dropdown: selectedOptionData seeds (for edit-mode pre-fill) ──
  selectedCustomerOption: any = null;
  selectedGcTypeOption: any = null;
  selectedConsignorOption: any = null;
  selectedConsigneeOption: any = null;
  selectedBillingPartyOption: any = null;
  selectedTransportServiceOption: any = null;
  selectedVehicleTypeOption: any = null;
  selectedRiskCoverOption: any = null;
  selectedGhuOption: any = null;
  selectedMaterialOption: any = null;
  selectedArticleCategoryOption: any = null;
  selectedArticleOption: any = null;
  selectedArticleLocationOption: any = null;
  selectedChargeTypeOption: any = null;
  selectedInstructionTypeOption: any = null;
  selectedInstructionNameOption: any = null;
  selectedInstructionNameOptions: any[] = [];

  // ── Lazy-dropdown: computed endpoint getters ──
  get customerLazyEndpoint(): any { return this.endpoints.customer; }
  get gcTypeLazyEndpoint(): any { return this.endpoints.quickCode; }
  get consignorConigneeLazyEndpoint(): any { return this.endpoints.getShippoints; }
  get billingPartyLazyEndpoint(): any { return this.endpoints.billingParty; }
  get transportServiceLazyEndpoint(): any { return this.endpoints.service; }
  get vehicleTypeLazyEndpoint(): any { return this.endpoints.vehicleType; }
  get riskCoverLazyEndpoint(): any { return this.endpoints.quickCode; }
  get ghuLazyEndpoint(): any { return this.endpoints.ghu; }
  get materialLazyEndpoint(): any { return this.endpoints.material; }
  get articleCategoryLazyEndpoint(): any { return this.endpoints.quickCode; }
  get articleLazyEndpoint(): any { return this.endpoints.article; }
  get articleLocationLazyEndpoint(): any { return this.endpoints.quickCode; }
  get chargeTypeLazyEndpoint(): any { return this.endpoints.item; }
  get instructionTypeLazyEndpoint(): any { return this.endpoints.quickCode; }
  get instructionNameLazyEndpoint(): any { return this.endpoints.fetchInstructions; }

  // ── Lazy-dropdown: static payload objects ──
  readonly gcTypeLazyPayload = { sortBy: 'codeValue', sortOrder: 'asc', filters: { codeType: 'CNType' } };
  readonly riskCoverLazyPayload = { sortBy: 'codeValue', sortOrder: 'asc', filters: { codeType: 'RiskCover' } };
  readonly instructionTypeLazyPayload = { sortBy: 'codeValue', sortOrder: 'asc', filters: { codeType: 'InstructionType' }, select: { id: true, codeValue: true, description: true } };
  readonly articleCategoryLazyPayload = { sortBy: 'codeValue', sortOrder: 'asc', filters: { codeType: 'ArticleCategory' } };
  readonly articleLocationLazyPayload = { sortBy: 'codeValue', sortOrder: 'asc', filters: { codeType: 'ArticleLocation' } };
  readonly customerLazyPayload = {
    page: 1, limit: 50, sortBy: 'nameCode', sortOrder: 'asc', select: {
      country: { select: { id: true, name: true, code: true } },
      "id": true,
      "orderBreakAllowed": true,
      "multiCNAllowed": true,
      "CNBreakAllowed": true,
      "isCNSAddAllowed": true,
      "prePrinted": true,
      "name": true,
      "code": true,
      "nameCode": true,
    }
  };
  readonly vehicleTypeLazyPayload = { page: 1, limit: 50, sortBy: 'vehicleType', sortOrder: 'asc' };
  readonly ghuLazyPayload = {
    page: 1, limit: 100, sortBy: 'nameCode', sortOrder: 'asc', select: {
      ghuCode: { select: { itemName: true, serialNumber: true } },
      id: true,
      code: true,
      description: true,
      externalUom: true,
      nameCode: true,
      uom: true
    }
  };
  readonly chargeTypeLazyPayload = {
    sortBy: 'nameCode', sortOrder: 'asc', filters: { goodsService: { codeValue: 'Services' }, itemType: { codeValue: 'Service' } }, select: {
      hsnSacCode: { select: { gstRate: true, hsnSacCode: true } },
      itemId: true,
      itemName: true,
      nameCode: true,
      id: true,
      uom: true,
    }
  };
  readonly articleLazyPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
  readonly transportServiceLazyPayload = { ...this.servicePayload };
  readonly materialLazyPayload = { page: 1, limit: 50, sortBy: 'nameCode', sortOrder: 'asc', select: { materialCode: true, materialGroup: { select: { codeValue: true } }, materialName: true, nameCode: true, id: true, hsnCode: true, remarks: true, Instruction: { select: { instruction: { select: { name: true, code: true, description: true, instructionType: { select: { codeValue: true } } } } } } } };

  // ── Lazy-dropdown: dynamic payload getters (depend on form values) ──
  get articleLazyDynamicPayload(): any {
    return {
      sortBy: 'articleName', sortOrder: 'asc',
      ...(this.selectedCategoryId ? { filters: { articleCategoryId: this.selectedCategoryId } } : {})
    };
  }

  get instructionNameLazyPayload(): any {
    const name = this.selectedInstructionTypeOption?.codeValue;
    return {
      sortBy: 'name',
      sortOrder: 'asc',
      filters: { instructionType: { codeValue: name ?? 'none' } },
      select: { id: true, name: true, description: true }
    };
  }
  get consignorLazyPayload(): any {
    const customerId = this.bookingForm?.get('customerId')?.value;
    return {
      sortBy: 'nameCode', sortOrder: 'asc',
      filters: { type: { codeValue: 'Consignor-Consignee' }, ...(customerId ? { customerId } : {}) },
      select: {
        state: { select: { name: true } },
        city: { select: { name: true, clientWiseCity: { select: { pickupBranch: { select: { nameCode: true, id: true } }, deliveryBranch: { select: { nameCode: true, id: true, branchCode: true } } } } } },
        postalCode: { select: { code: true } },
        type: { select: { codeValue: true } },
        "address1": true,
        "address2": true,
        "locationName": true,
        "id": true,
        "code": true,
        "name": true,
        "nameCode": true,
      }
    };
  }
  get consigneeLazyPayload(): any { return this.consignorLazyPayload; }

  get billingPartyLazyPayload(): any {
    const customerId = this.bookingForm?.get('customerId')?.value;
    return {
      page: 1, limit: 100, sortBy: 'nameCode', sortOrder: 'asc',
      ...(customerId ? { filters: { customerId } } : {}),
      select: { nameCode: true, id: true, name: true }
    };
  }


  // Additional Services Reorder
  selectedBookingService: any[] = [];
  draggedItemIndex: number | null = null;

  // Booking Location Display
  bookingLocationDisplay: string = '';

  // Service Jobs properties
  serviceJobsData: any[] = [];

  prePrinted: boolean = false;

  showGhuLabelsDialog = false;
  currentLabelSerials: string[] = [];
  currentShipmentQty: number = 0;
  currentPrintData: any = null;
  editingShipmentRowForScan: number | null = null;

  // Display arrays for tables (to prevent real-time updates during editing)
  displayShipmentDetailsArray: any[] = [];
  displayChargeArray: any[] = [];
  displayArticleArray: any[] = [];
  displayInstructionsArray: any[] = [];
  displayInvoiceArray: any[] = [];
  displayDocumentArray: any[] = [];

  // Document upload properties (removed - using custom WhatsApp-like file selection)

  // Current document details being worked on
  currentDocumentDetails: any = null;

  // File Upload Configuration
  fileUploadConfig: FileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.xlsx', '.xls'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: true
  };

  // File Upload Data
  uploadedFiles: UploadedFile[] = [];

  // Document preview properties
  documentPreviewVisible: boolean = false;
  previewedDocument: FormGroup | null = null;
  textFileContent: string = '';

  // Date restrictions
  today: Date = new Date();

  // Dimension properties (LxWxH)
  dimensions: { length: number; width: number; height: number } = {
    length: 1,
    width: 1,
    height: 1
  };

  private subServiceCache: Map<string, SubServiceOption[]> = new Map();
  private jobCache: Map<string, JobOption[]> = new Map();



  async openAddConsignorConsigneePopup(type: string): Promise<void> {
    this.loadShipPointType('', type);
  }

  submitConsignorConsignee(value: any) {
    if (this.isSubmitting) {
      return;
    }
    value.typeId = this.shipPointType?.value;
    this.isSubmitting = true;
    if (true) {
      this.masterApiService.addMaster(this.master, value).subscribe({
        next: (response: any) => {
          this.utilityService.showSuccess(response.message || 'Information added successfully');
          this.isSubmitting = false;
          this.showAddConsignorConsigneeDialog = false;
          if (!response || !response?.data || !response?.data?.id) {
            return;
          }
          response.data = { ...response?.data };
          const data = response?.data || {};
          let optionObj = {
            label: data?.nameCode || data?.contactPerson || 'Unknown',
            value: data?.id,
            data: data
          }
          if (this.consignorConsigneeType === 'consignor') {
            this.consignorOptions.push(optionObj);
            this.selectedConsignorOption = data;
            this.onConsignorChange({ value: optionObj?.value });
          } else if (this.consignorConsigneeType === 'consignee') {
            this.consigneeOptions.push(optionObj);
            this.selectedConsigneeOption = data;
            this.onConsigneeChange({ value: optionObj?.value });
          }
        },
        error: (err: any) => {
          this.utilityService.showError(err.error?.message || 'Error creating data');
          this.isSubmitting = false;
          this.showAddConsignorConsigneeDialog = false;
        }
      });
      this.showAddConsignorConsigneeDialog = false;
    }
  }

  closeDialog() {
    this.showAddConsignorConsigneeDialog = false;
  }

  openRelatedBrCnDialog(event: Event, item: RelatedBrCnItem): void {
    event.stopPropagation();
    this.relatedDialogFromPage = item.type;
    this.selectedRelatedBrCn = item.type === 'CN'
      ? { id: item.id, gcNumber: item.number }
      : { id: item.id, bookingNo: item.number };
    this.showRelatedBrCnDialog = true;
  }

  openAddCnDialog(event: Event): void {
    event.stopPropagation();
    if (!this.bookingId) return;

    this.addCnPrefillBookingRequest = {
      id: this.bookingId,
      bookingNo: this.currentBookingNo || this.selectedData?.bookingNo || '',
      customerId: this.bookingForm?.get('customerId')?.value,
      customerName: this.bookingForm?.get('customerName')?.value
    };
    this.showAddCnDialog = true;
  }

  closeAddCnDialog(): void {
    this.showAddCnDialog = false;
    this.addCnPrefillBookingRequest = null;
  }

  onAddCnSubmitted(response: any): void {
    this.closeAddCnDialog();
    if (this.bookingId) {
      this.loadBookingForEdit({ id: this.bookingId, forceService: 'booking', statusInclude: 'brStatus' });
    }
  }

  closeRelatedBrCnDialog(): void {
    this.showRelatedBrCnDialog = false;
    this.selectedRelatedBrCn = null;
  }

  private setRelatedBrCnItems(bookingData: any): void {
    if (this.fromPage === 'BR') {
      this.relatedBrCnItems = Array.isArray(bookingData?.gcs)
        ? bookingData.gcs
          .filter((gc: any) => gc?.id && gc?.gcNumber)
          .map((gc: any) => ({ id: gc.id, number: gc.gcNumber, type: 'CN' }))
        : [];
      return;
    }

    const booking = bookingData?.booking;
    this.relatedBrCnItems = booking?.id && booking?.bookingNo
      ? [{ id: booking.id, number: booking.bookingNo, type: 'BR' }]
      : [];
  }


  // Form arrays
  get ChargeArray(): FormArray {
    return this.bookingForm?.get('Charge') as FormArray || this.fb.array([]);
  }

  get ArticleArray(): FormArray {
    return this.bookingForm?.get('articles') as FormArray || this.fb.array([]);
  }

  get instructionsArray(): FormArray {
    return this.bookingForm?.get('instructions') as FormArray || this.fb.array([]);
  }

  get shipmentDetailsArray(): FormArray {
    return this.bookingForm?.get('shipmentDetails') as FormArray || this.fb.array([]);
  }

  get invoiceArray(): FormArray {
    return this.bookingForm?.get('invoice') as FormArray || this.fb.array([]);
  }

  get documentsArray(): FormArray {
    return this.bookingForm?.get('documents') as FormArray || this.fb.array([]);
  }

  get bookingServiceArray(): FormArray {
    return this.bookingForm.get('BookingService') as FormArray;
  }

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private confirmationService: ConfirmationService,
    private messageService: MessageService,
    private cnManagementService: cnManagementService,
    private sanitizer: DomSanitizer,
    private bookingService: BookingService,
    private cdr: ChangeDetectorRef,
    private configService: ConfigService,
    private masterDataService: MasterDataService,
    private branchCommunicationService: BranchCommunicationService
  ) {

  }


  articleExcelDialogVisible: boolean = false;
  articleExcelRows: ArticleExcelRow[] = [];
  articleValidated: boolean = false;
  articleValidating: boolean = false;
  rowValidating: { [index: number]: boolean } = {};

  // Getters for Dialog Counts
  get articleValidCount(): number { return this.articleExcelRows.filter(r => r.isValid).length; }
  get articleInvalidCount(): number { return this.articleExcelRows.filter(r => !r.isValid).length; }
  get articleSelectedCount(): number { return this.articleExcelRows.filter(r => r.isValid && r.selected).length; }
  get articleCanImport(): boolean {
    const selectedRows = this.articleExcelRows.filter(r => r.selected);
    if (selectedRows.length === 0) return false;

    return selectedRows.every(row =>
      row.mapped.articleId &&
      row.mapped.articleLocationId &&
      row.mapped.quantity > 0 &&
      row.serverValid &&             // Must be marked valid by API/Dedup
      row.serverErrors.length === 0  // Must have zero error messages
    );
  }


  private getArticleKey(articleId: any, locationId: any): string {
    if (!articleId || !locationId) return '';
    return `${articleId}||${locationId}`;
  }


  downloadArticleSample(): void {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Article List');

    const headers = ['Category*', 'Article*', 'Location*', 'Quantity*', 'Unit Price*', 'Packing Required (Y/N)'];
    sheet.addRow(headers);
    sheet.addRow([this.articleCategoryOptions[0]?.label, this.articleTypeOptions[0]?.label, this.articleLocationOptions[0]?.label, 1, 5000, 'Y']);

    // Style Header
    sheet.getRow(1).eachCell(cell => {
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDEBF7' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    sheet.columns.forEach(col => col.width = 25);

    // LOV Sheet for reference
    const lovSheet = workbook.addWorksheet('LOV');
    lovSheet.addRow(['Categories', 'Locations', 'Articles']);
    const maxLen = Math.max(this.articleCategoryOptions.length, this.articleLocationOptions.length, this.articleTypeOptions.length);
    for (let i = 0; i < maxLen; i++) {
      lovSheet.addRow([
        this.articleCategoryOptions[i]?.label || '',
        this.articleLocationOptions[i]?.label || '',
        this.articleTypeOptions[i]?.label || ''
      ]);
    }

    workbook.xlsx.writeBuffer().then(buffer => {
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'article_import_sample.xlsx';
      link.click();
    });
  }

  onArticleExcelUpload(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e: any) => {
      import('xlsx').then(XLSX => {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

        this.articleExcelRows = rows.map((row, idx) => this.validateArticleRowLocal(row, idx + 2));
        this.articleValidated = false;
        this.articleExcelDialogVisible = true;
      });
    };
    reader.readAsArrayBuffer(file);
    (event.target as HTMLInputElement).value = '';
  }

  private validateArticleRowLocal(row: any, rowNum: number): ArticleExcelRow {
    const n: any = {};
    // Normalize keys from Excel (remove * and spaces)
    Object.keys(row).forEach(k => { n[k.replace(/\*/g, '').trim()] = row[k]; });

    const qty = parseFloat(n['Quantity']) || 0;
    const price = parseFloat(n['Unit Price']) || 0;

    // Try matching Excel Location string to existing Dropdown Options immediately
    const locMatch = this.articleLocationOptions.find(opt =>
      opt.label?.toLowerCase().trim() === n['Location']?.toString().toLowerCase().trim()
    );

    return {
      raw: row, errors: [], serverErrors: [],
      isValid: true, serverValid: false, validated: false,
      selected: true, editing: true,
      mapped: {
        categoryName: n['Category'] || '',
        articleName: n['Article'] || '',
        locationName: locMatch ? locMatch.label : (n['Location'] || ''),
        articleLocationId: locMatch ? locMatch.value : null, // Prefilled if matched
        quantity: qty,
        unitPrice: price,
        packingRequired: n['Packing Required (Y/N)']?.toString().toUpperCase() === 'Y',
        totalPrice: qty * price
      }
    };
  }


  validateArticleExcel(): void {
    const selectedRows = this.articleExcelRows.filter(r => r.selected);
    if (!selectedRows.length) return;

    this.articleValidating = true;
    this.articleValidated = false;

    const uniqueArticleNames = [...new Set(selectedRows.map(r => r.mapped.articleName.trim()))];

    const payload = {
      filters: { articleName: { in: uniqueArticleNames } },
      include: { articleCategory: { select: { codeValue: true, id: true } } },
      limit: 1000
    };

    this.commonFunctionService.postApi(environment.baseUrls.api + this.endpoints.article, payload)
      .subscribe({
        next: (res: any) => {
          this.articleValidating = false;
          const apiArticles = res?.data?.data || [];

          // Keys of articles already saved in the main table
          const savedKeys = new Set(this.ArticleArray.value.map((a: any) => this.getArticleKey(a.articleId, a.articleLocationId)));

          // Tracking keys within the current upload to find internal duplicates
          const currentUploadKeys = new Set<string>();

          selectedRows.forEach(row => {
            row.serverErrors = [];
            const match = apiArticles.find((a: any) =>
              a.articleName?.toLowerCase().trim() === row.mapped.articleName?.toLowerCase().trim()
            );

            if (match) {
              const excelCat = row.mapped.categoryName?.toLowerCase().trim();
              const masterCat = match.articleCategory?.codeValue?.toLowerCase().trim();

              if (excelCat === masterCat) {
                row.mapped.articleId = match.id;
                row.mapped.articleCategoryId = match.articleCategoryId;

                // Prefill Location from Master if Excel match failed
                if (!row.mapped.articleLocationId && match.articleLocationId) {
                  row.mapped.articleLocationId = match.articleLocationId;
                  row.mapped.locationName = this.getLabelFromOptions(match.articleLocationId, this.articleLocationOptions);
                }

                // --- DEDUPLICATION LOGIC ---
                const key = this.getArticleKey(row.mapped.articleId, row.mapped.articleLocationId);

                if (!row.mapped.articleLocationId) {
                  row.serverErrors.push('Location is required.');
                  row.serverValid = false;
                } else if (savedKeys.has(key)) {
                  row.serverErrors.push('Duplicate: This article already exists in the table below.');
                  row.serverValid = false;
                  row.editing = true;
                } else if (currentUploadKeys.has(key)) {
                  row.serverErrors.push('Duplicate: This article appears multiple times in this Excel file.');
                  row.serverValid = false;
                  row.editing = true;
                } else {
                  // Not a duplicate - mark as valid and add to tracking set
                  currentUploadKeys.add(key);
                  row.serverValid = true;
                  row.editing = false;
                }
              } else {
                row.serverErrors.push(`Category mismatch. Master says: "${match.articleCategory?.codeValue}"`);
                row.serverValid = false;
              }
            } else {
              row.serverErrors.push(`Article "${row.mapped.articleName}" not found.`);
              row.serverValid = false;
            }
            row.validated = true;
          });
          this.articleValidated = true;
          this.cdr.markForCheck();
        },
        error: () => { this.articleValidating = false; }
      });
  }

  onExcelLocationChange(row: ArticleExcelRow, newId: any) {
    row.mapped.articleLocationId = newId;
    row.mapped.locationName = this.getLabelFromOptions(newId, this.articleLocationOptions);

    // If the row was previously invalid due to missing location, clear that specific error
    row.serverErrors = row.serverErrors.filter(e => !e.includes('Location'));
    this.cdr.markForCheck();
  }

  submitArticleExcel(): void {
    const validRows = this.articleExcelRows.filter(r => r.isValid && r.serverValid && r.selected);
    validRows.forEach(r => {
      this.ArticleArray.push(this.fb.group({
        articleId: [r.mapped.articleId],
        articleName: [r.mapped.articleName],
        articleCategoryId: [r.mapped.articleCategoryId],
        articleLocationId: [r.mapped.articleLocationId],
        categoryName: [r.mapped.categoryName],
        locationName: [r.mapped.locationName],
        packingRequired: [r.mapped.packingRequired],
        quantity: [r.mapped.quantity],
        unitPrice: [r.mapped.unitPrice],
        totalPrice: [r.mapped.totalPrice]
      }));
    });
    this.articleExcelDialogVisible = false;
    this.articleExcelRows = [];
  }

  // UI Helpers for Dialog
  toggleAllArticleRows(checked: boolean) { this.articleExcelRows.filter(r => r.isValid).forEach(r => r.selected = checked); }
  removeArticleExcelRow(index: number) { this.articleExcelRows.splice(index, 1); }

  onArticleRowFieldChange(row: ArticleExcelRow) {
    row.editing = true;
    row.serverValid = false;
    row.validated = false;
    row.mapped.totalPrice = row.mapped.quantity * row.mapped.unitPrice;
  }

  isServiceStartDateEditable(index: number = 0): boolean {
    return !this.isReadOnly && index === 0 && this.showStartDateEndDatepicker(index);
  }

  createServiceFormGroup(obj: any): FormGroup {
    return this.fb.group({
      serviceId: [obj.serviceId, Validators.required],
      subServiceId: [obj.subServiceId, Validators.required],
      bookingServiceJob: [obj.bookingServiceJob, Validators.required],
      isReadOnly: [obj.isReadOnly, Validators.required],
      startDate: [obj?.startDate ? new Date(obj.startDate) : null],
      endDate: [obj?.endDate ? new Date(obj.endDate) : null]
    });
  }

  addBookingService(obj?: any): void {
    const idx = this.bookingServiceArray ? this.bookingServiceArray.length : 0;
    const isEditable = this.isServiceStartDateEditable(idx);
    const pickupDate = this.bookingForm?.get('pickupDateTime')?.value;
    const hasStartDate = obj?.startDate !== undefined && obj?.startDate !== null && obj?.startDate !== '';
    const initialStartDate = hasStartDate
      ? new Date(obj.startDate)
      : (isEditable && pickupDate ? new Date(pickupDate) : null);
    let sObj = {
      serviceId: obj?.serviceId || null,
      subServiceId: obj?.subServiceId || null,
      bookingServiceJob: obj?.bookingServiceJob || [],
      isReadOnly: obj?.isReadOnly || false,
      startDate: initialStartDate,
      endDate: obj?.endDate ? new Date(obj.endDate) : null
    };
    this.bookingServiceArray.push(this.createServiceFormGroup(sObj));
  }

  removeBookingService(index: number): void {
    this.bookingServiceArray.removeAt(index);
    this.addChargetable();
    this.buildBookingJobs();
  }

  getSubServiceOptions(index: number): SubServiceOption[] {
    const serviceFormGroup = this.bookingServiceArray.at(index) as FormGroup;
    const selectedServiceId = serviceFormGroup.get('serviceId')?.value;

    if (!selectedServiceId) {
      return [];
    }

    if (this.subServiceCache.has(selectedServiceId)) {
      return this.subServiceCache.get(selectedServiceId)!;
    }

    const service = this.serviceJobsData.find(s => s.id === selectedServiceId);

    if (!service || !service.SubService || service.SubService.length === 0) {
      return [];
    }

    const subServiceOptions = service.SubService.map((subService: any) => ({
      label: subService.name || subService.description || subService.id,
      value: subService.id,
      data: subService
    }));

    this.subServiceCache.set(selectedServiceId, subServiceOptions);
    return subServiceOptions;
  }

  getJobOptions(index: number): JobOption[] {
    const serviceFormGroup = this.bookingServiceArray.at(index) as FormGroup;
    const selectedServiceId = serviceFormGroup.get('serviceId')?.value;
    const selectedSubServiceId = serviceFormGroup.get('subServiceId')?.value;

    if (!selectedServiceId || !selectedSubServiceId) {
      return [];
    }

    const cacheKey = `${selectedServiceId}-${selectedSubServiceId}`;

    if (this.jobCache.has(cacheKey)) {
      return this.jobCache.get(cacheKey)!;
    }

    this.serviceJobsData.forEach((service: any) => service?.SubService?.forEach((sub: any) => sub?.JobMaster?.sort((a: any, b: any) => a.sequence - b.sequence)));

    const service = this.serviceJobsData.find(s => s.id === selectedServiceId);

    if (!service || !service.SubService) {
      return [];
    }

    const subService = service.SubService.find((ss: any) => ss.id === selectedSubServiceId);

    if (!subService || !subService.JobMaster || subService.JobMaster.length === 0) {
      return [];
    }

    const jobOptions = subService.JobMaster.map((job: any) => ({
      label: job?.jobName?.nameCode || job?.jobName?.jobCode || job?.jobName?.descriptions,
      value: job?.id,
      data: job
    }));

    this.jobCache.set(cacheKey, jobOptions);
    return jobOptions;
  }

  onAdditionalServiceChange(index: number): void {
    const serviceFormGroup = this.bookingServiceArray.at(index) as FormGroup;
    const serviceid = serviceFormGroup.get('serviceId')?.value;
    if (this.isDuplicateService(serviceid, index)) {
      this.utilityService.showWarn(this.t('errorMessages.duplicateService', 'This Service is already added. Please select a different Service.'));
      serviceFormGroup.patchValue({
        subServiceId: null,
        serviceId: null,
      });
      return;
    }
    serviceFormGroup.patchValue({
      subService: null,
      bookingServiceJob: []
    });
    this.buildBookingJobs();
  }

  isDuplicateService(serviceid: string, currentIndex: number): boolean {
    return this.bookingServiceArray.value.some((s: any, idx: number) =>
      idx !== currentIndex &&
      s.serviceId === serviceid &&
      s.isReadOnly
    );
  }

  isDuplicateServiceSubService(serviceid: string, subserviceid: string, currentIndex: number): boolean {
    return this.bookingServiceArray.value.some((s: any, idx: number) =>
      idx !== currentIndex &&
      s.serviceId === serviceid &&
      s.subServiceId === subserviceid
    );
  }

  onAdditionalSubServiceChange(index: number, addCharge: boolean = true): void {
    const serviceFormGroup = this.bookingServiceArray.at(index) as FormGroup;
    const jobOptions = this.getJobOptions(index);
    const allJobValues = jobOptions.map(job => job.value);
    const serviceid = serviceFormGroup.get('serviceId')?.value;
    const subServiceid = serviceFormGroup.get('subServiceId')?.value;

    if (!subServiceid) {
      return;
    }

    if (this.isDuplicateServiceSubService(serviceid, subServiceid, index)) {
      this.utilityService.showWarn(this.t('errorMessages.duplicateServiceSubService', 'This Service and Sub-Service combination is already added. Please select a different Sub-Service.'));
      serviceFormGroup.patchValue({
        subServiceId: null
      }, { emitEvent: false });
      return;
    }

    serviceFormGroup.patchValue({
      bookingServiceJob: allJobValues
    }, { emitEvent: false });
    if (addCharge) {
      this.buildBookingJobs();
      this.addChargetable();
    }
  }

  onAdditionalJobsChange(): void {
    this.buildBookingJobs();
  }

  getBookingServiceData(): any[] {
    return this.bookingServiceArray.controls.map((control: any) => {
      const formGroup = control as FormGroup;
      const serviceId = formGroup.get('serviceId')?.value;
      const subServiceId = formGroup.get('subServiceId')?.value;
      const jobCodes = formGroup.get('bookingServiceJob')?.value || [];

      const service = this.serviceJobsData.find(s => s.id === serviceId);
      const subService = service?.SubService?.find((ss: any) => ss.id === subServiceId);
      const jobs = subService?.JobMaster?.filter((job: any) =>
        jobCodes.includes(job.jobCode)
      ) || [];

      return {
        service: service,
        subService: subService,
        jobs: jobs,
        serviceId: serviceId,
        subServiceId: subServiceId,
        jobCodes: jobCodes
      };
    });
  }

  validateBookingServices(): boolean {
    if (this.bookingServiceArray.length === 0) {
      return false;
    }

    this.bookingServiceArray.controls.forEach(control => {
      control.markAllAsTouched();
    });

    return this.bookingServiceArray.valid;
  }


  draggedTableRowIndex: number | null = null;

  onTableRowDragStart(event: DragEvent, index: number): void {
    this.draggedTableRowIndex = index;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', index.toString());
    }
    const target = event.currentTarget as HTMLElement;
    target.style.opacity = '0.5';
  }

  onTableRowDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
  }

  onTableRowDragEnter(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const target = event.currentTarget as HTMLElement;
    const targetIndex = Array.from(target.parentElement?.children || []).indexOf(target);
    if (this.draggedTableRowIndex !== null && this.draggedTableRowIndex !== targetIndex) {
      target.classList.add('table-row-drag-over');
    }
  }

  onTableRowDragLeave(event: DragEvent): void {
    event.stopPropagation();
    const target = event.currentTarget as HTMLElement;
    target.classList.remove('table-row-drag-over');
  }

  onTableRowDrop(event: DragEvent, dropIndex: number): void {
    event.preventDefault();
    event.stopPropagation();
    const allRows = document.querySelectorAll('.table-service-row');
    allRows.forEach(row => row.classList.remove('table-row-drag-over'));

    if (this.draggedTableRowIndex !== null && this.draggedTableRowIndex !== dropIndex) {
      const servicesArray = this.bookingServiceArray;
      const services = servicesArray.controls.map(control => control.value);
      const draggedService = services[this.draggedTableRowIndex];
      services.splice(this.draggedTableRowIndex, 1);
      const adjustedDropIndex = this.draggedTableRowIndex < dropIndex ? dropIndex - 1 : dropIndex;
      services.splice(adjustedDropIndex, 0, draggedService);
      while (servicesArray.length !== 0) {
        servicesArray.removeAt(0);
      }
      services.forEach(service => {
        this.addBookingService(service);
      });
    }
    this.draggedTableRowIndex = null;
    this.buildBookingJobs();
  }

  onTableRowDragEnd(event: DragEvent): void {
    const target = event.currentTarget as HTMLElement;
    target.style.opacity = '1';
    target.classList.remove('table-row-drag-over');
    const allRows = document.querySelectorAll('.table-service-row');
    allRows.forEach(row => row.classList.remove('table-row-drag-over'));
    this.draggedTableRowIndex = null;
    this.buildBookingJobs();
  }

  disableServiceRow(index: number): boolean {
    const isReadOnly = this.bookingServiceArray.at(index).get('isReadOnly')?.value;
    if (isReadOnly) {
      return true;
    } else {
      return false;
    }
  }

  showStartDateEndDatepicker(index: number): boolean {
    return index === 0;
  }


  // ── Lazy-dropdown: UOM getters and payloads ──
  get uomLazyEndpoint(): any { return this.endpoints.uom; }
  readonly uomSelectPayload = {
    id: true,
    typeId: true,
    description: true,
    type: { select: { codeType: true, id: true } },
    options: true,
    optionDetails: true
  };
  readonly uomWeightLazyPayload = { sortBy: 'options', sortOrder: 'asc', filters: { type: { codeValue: 'Weight' } }, select: this.uomSelectPayload };
  readonly uomVolumeLazyPayload = { sortBy: 'options', sortOrder: 'asc', filters: { type: { codeValue: 'Volume' } }, select: this.uomSelectPayload };
  readonly rateBasisLazyPayload = {
    sortBy: 'options',
    sortOrder: 'asc',
    filters: { type: { codeValue: 'Contract' } },
    select: this.uomSelectPayload
  };

  uomResponseTransform = (response: any): any[] => {
    return (response?.data?.data || []).flatMap((i: any) =>
      (i.optionDetails || []).map((o: any) => ({
        label: o.aliasName || o.value,
        value: o.value
      }))
    );
  };


  showLabelSelectionPopup: boolean = false;
  showPrintAllSelection = false;
  printAllSerialsList: { ghuName: string, serial: string, selected: boolean, printData: any }[] = [];
  selectAllPrintAll = true;
  showPrintAllPreview = false;
  rawPrintAllHtml = '';

  hasAnyGhuLabels(): boolean {
    const shipments = this.shipmentDetailsArray.value || [];
    const hasInValue = shipments.some((s: any) => s.labelSerials && s.labelSerials.length > 0);
    if (hasInValue) return true;
    const controls = this.shipmentDetailsArray.controls || [];
    const hasInControls = controls.some((c: any) => {
      const val = c?.get ? c.get('labelSerials')?.value : c?.labelSerials;
      return val && val.length > 0;
    });
    if (hasInControls) return true;
    const displayList = this.displayShipmentDetailsArray || [];
    return displayList.some((s: any) => {
      const val = s?.labelSerials || (s?.get ? s.get('labelSerials')?.value : null);
      return val && val.length > 0;
    });
  }

  openPrintAllLabelsDialog(singleShipment?: any) {
    this.printAllSerialsList = [];
    const shipments = singleShipment ? [singleShipment] : (this.shipmentDetailsArray.value || []);

    const servingBranchName = this.servingBranchOptions.find(opt => opt.value === this.bookingForm.get('servingBranchId')?.value)?.label || '';
    const deliveryBranchOpt = this.deliveryBranchOptions.find(opt => opt.value === this.bookingForm.get('deliveryBranchId')?.value);
    const deliveryBranchName = deliveryBranchOpt?.label || '';
    const deliveryBranchCode = deliveryBranchOpt?.branchCode || deliveryBranchOpt?.code || deliveryBranchOpt?.label || '';
    const articleNames = this.ArticleArray.value.map((a: any) => a.articleName || a.articleNameCode || a.name || '').filter(Boolean).join(', ');
    const customerName = this.bookingForm.get('customerName')?.value;
    const weightUom = this.bookingForm.get('loadWeightUom')?.value || 'KG';

    shipments.forEach((shipment: any) => {
      const serials = shipment.labelSerials || [];
      const ghuName = shipment.ghuName || shipment.ghuDescription || '';
      const weight = shipment.weight;

      const printData = {
        customerName,
        cnNo: this.displayCnNo,
        originBranch: servingBranchName,
        deliveryBranch: deliveryBranchName,
        deliveryBranchCode,
        articleNames,
        weight,
        weightUom,
        ghuName
      };

      serials.forEach((serial: string) => {
        this.printAllSerialsList.push({
          ghuName,
          serial,
          selected: true,
          printData
        });
      });
    });

    if (this.printAllSerialsList.length > 0) {
      this.selectAllPrintAll = true;
      if (this.showLabelSelectionPopup) {
        this.showPrintAllSelection = true;
      } else {
        this.confirmPrintAll();
      }
    } else {
      this.utilityService.showWarn('No labels found to print.');
    }
  }

  toggleAllPrintAll() {
    this.printAllSerialsList.forEach(item => item.selected = this.selectAllPrintAll);
  }

  checkAllPrintAllStatus() {
    this.selectAllPrintAll = this.printAllSerialsList.every(item => item.selected);
  }

  confirmPrintAll() {
    const selectedItems = this.printAllSerialsList.filter(item => item.selected).map(item => ({
      serial: item.serial,
      data: item.printData
    }));
    if (selectedItems.length > 0) {
      this.rawPrintAllHtml = this.ghuLabelPrintService.generateHtmlForMultiple(selectedItems);
      this.showPrintAllSelection = false;
      this.showPrintAllPreview = true;
    }
  }

  openGhuLabelsDialog() {
    const qty = this.tempShipmentForm.get('quantity')?.value || 0;
    if (qty <= 0) {
      this.utilityService.showWarn('Please enter a valid quantity first');
      return;
    }
    this.currentShipmentQty = qty;
    this.editingShipmentRowForScan = null;

    // When prePrinted is false, label serials are not auto-generated on frontend and manual add is disallowed.

    this.currentLabelSerials = this.tempShipmentForm.get('labelSerials')?.value || this.currentLabelSerials || [];

    const servingBranchName = this.servingBranchOptions.find(opt => opt.value === this.bookingForm.get('servingBranchId')?.value)?.label || '';
    const deliveryBranchOpt = this.deliveryBranchOptions.find(opt => opt.value === this.bookingForm.get('deliveryBranchId')?.value);
    const deliveryBranchName = deliveryBranchOpt?.label || '';
    const deliveryBranchCode = deliveryBranchOpt?.branchCode || deliveryBranchOpt?.code || deliveryBranchOpt?.label || '';
    const articleNames = this.ArticleArray.value.map((a: any) => a.articleName || a.articleNameCode || a.name || '').filter(Boolean).join(', ');
    const customerName = this.bookingForm.get('customerName')?.value;
    const weight = this.tempShipmentForm.get('weight')?.value;
    const weightUom = this.bookingForm.get('loadWeightUom')?.value || 'KG';
    const ghuName = this.tempShipmentForm.get('ghuName')?.value || this.tempShipmentForm.get('ghuDescription')?.value || '';

    this.currentPrintData = {
      customerName,
      cnNo: this.displayCnNo,
      originBranch: servingBranchName,
      deliveryBranch: deliveryBranchName,
      deliveryBranchCode,
      articleNames,
      weight,
      weightUom,
      ghuName
    };

    this.showGhuLabelsDialog = true;
  }

  saveGhuLabels(event: { serials: string[], prePrinted: boolean }) {
    if (!this.prePrinted) {
      this.showGhuLabelsDialog = false;
      return;
    }
    if (this.editingShipmentRowForScan !== null && this.editingShipmentRowForScan >= 0) {
      const ctrl = this.shipmentDetailsArray.at(this.editingShipmentRowForScan);
      if (ctrl) {
        ctrl.patchValue({ labelSerials: event.serials });
        this.displayShipmentDetailsArray = this.shipmentDetailsArray.value;
      }
      this.editingShipmentRowForScan = null;
    } else {
      this.tempShipmentForm.patchValue({
        labelSerials: event.serials
      });
    }
    this.currentLabelSerials = event.serials;
    this.showGhuLabelsDialog = false;
  }

  onGhuLabelsDialogClose(): void {
    this.showGhuLabelsDialog = false;
    this.editingShipmentRowForScan = null;
  }

  openScanForShipmentRow(index: number): void {
    const shipmentCtrl = this.shipmentDetailsArray.at(index);
    if (!shipmentCtrl) return;
    const values = shipmentCtrl.value;
    const qty = values.quantity || 0;
    if (qty <= 0) {
      this.utilityService.showWarn('Please enter a valid quantity first');
      return;
    }
    this.editingShipmentRowForScan = index;
    this.currentShipmentQty = qty;
    this.currentLabelSerials = Array.isArray(values.labelSerials || values.labels)
      ? (values.labelSerials || values.labels).map((s: any) => typeof s === 'object' ? (s.serialNo || s.labelNo) : s).filter(Boolean)
      : (typeof (values.labelSerials || values.labels) === 'string' ? (values.labelSerials || values.labels).split(',').map((s: string) => s.trim()).filter(Boolean) : []);

    const servingBranchName = this.servingBranchOptions.find(opt => opt.value === this.bookingForm.get('servingBranchId')?.value)?.label || '';
    const deliveryBranchOpt = this.deliveryBranchOptions.find(opt => opt.value === this.bookingForm.get('deliveryBranchId')?.value);
    const deliveryBranchName = deliveryBranchOpt?.label || '';
    const deliveryBranchCode = deliveryBranchOpt?.branchCode || deliveryBranchOpt?.code || deliveryBranchOpt?.label || '';
    const articleNames = this.ArticleArray.value.map((a: any) => a.articleName || a.articleNameCode || a.name || '').filter(Boolean).join(', ');
    const customerName = this.bookingForm.get('customerName')?.value;
    const weight = values.weight;
    const weightUom = this.bookingForm.get('loadWeightUom')?.value || 'KG';
    const ghuName = values.ghuName || values.ghuDescription || '';

    this.currentPrintData = {
      customerName,
      cnNo: this.displayCnNo,
      originBranch: servingBranchName,
      deliveryBranch: deliveryBranchName,
      deliveryBranchCode,
      articleNames,
      weight,
      weightUom,
      ghuName
    };

    this.showGhuLabelsDialog = true;
  }

  autoGenerateGhuLabelSerials(qty: number, currentIndex: number = -1): string[] {
    if (!qty || qty <= 0) return [];

    let maxIndex = 0;
    const shipmentControls = this.shipmentDetailsArray?.controls || [];
    shipmentControls.forEach((ctrl: any, idx: number) => {
      if (currentIndex !== -1 && idx === currentIndex) return;
      const ls = ctrl.get('labelSerials')?.value;
      if (Array.isArray(ls)) {
        ls.forEach((s: any) => {
          const str = typeof s === 'object' ? (s.serialNo || s.labelNo) : String(s || '');
          const match = str.match(/GHU(\d+)/i);
          if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxIndex) {
              maxIndex = num;
            }
          }
        });
      }
    });

    const serials: string[] = [];
    for (let i = 1; i <= qty; i++) {
      serials.push('GHU' + (maxIndex + i).toString().padStart(4, '0'));
    }
    return serials;
  }

  private getAllOtherRowLabelSerials(currentIndex: number = -1): Set<string> {
    const set = new Set<string>();
    const shipmentControls = this.shipmentDetailsArray?.controls || [];
    shipmentControls.forEach((ctrl: any, idx: number) => {
      if (currentIndex !== -1 && idx === currentIndex) return;
      const ls = ctrl.get('labelSerials')?.value;
      if (Array.isArray(ls)) {
        ls.forEach((s: any) => {
          const str = typeof s === 'object' ? (s.serialNo || s.labelNo) : String(s || '');
          if (str) set.add(str.toUpperCase());
        });
      }
    });
    return set;
  }

  updateAutoGeneratedLabelSerials(quantity: any): void {
    // When prePrinted is false, serials are generated from backend on submit. Frontend auto-generation is disabled.
    return;
  }

  createShipmentFormGroup(initialValues?: any): FormGroup {
    if (initialValues) {
      if (initialValues.labels && !initialValues.labelSerials) {
        initialValues.labelSerials = initialValues.labels;
      }
      if (initialValues.labelSerials) {
        const ls = Array.isArray(initialValues.labelSerials) ? initialValues.labelSerials : [initialValues.labelSerials];
        initialValues.labelSerials = ls.map((s: any) => typeof s === 'object' ? (s.serialNo || s.labelNo) : s).filter(Boolean);
      }
      if (initialValues.serialNo) {
        const sn = Array.isArray(initialValues.serialNo) ? initialValues.serialNo : [initialValues.serialNo];
        initialValues.serialNo = sn.map((s: any) => typeof s === 'object' ? s.serialNo : s).filter(Boolean);
      }
      if (initialValues.serials) {
        const sr = Array.isArray(initialValues.serials) ? initialValues.serials : [initialValues.serials];
        initialValues.serials = sr.map((s: any) => typeof s === 'object' ? s.serialNo : s).filter(Boolean);
      }
    }

    const group = this.fb.group({
      ghuid: ['', [Validators.required]],
      ghuDescription: ['', [Validators.required]],
      serialNo: [''],
      ghuName: [''],
      ghuCode: ['', [Validators.required]],
      quantity: [null, [Validators.required, Validators.min(1), Validators.pattern('^[0-9]*$')]],
      weightUom: ['KG', [Validators.required]],
      weight: [null, [Validators.min(1)]],
      totalWeight: [null, [Validators.min(1)]],
      volumeUom: ['CFT', [Validators.required]],
      dimensions: [''],
      totalVolume: [null, [Validators.min(1)]],
      materialId: ['', [Validators.required]],
      material: [null],
      goodsValue: [''],
      hsnCode: [''],
      materialGroup: [''],
      isHazardous: [null, [Validators.required]],
      labelSerials: new FormControl([])
    });

    if (initialValues) {
      group.patchValue(initialValues);
    }

    group.get('weight')?.valueChanges.subscribe(w => {
      const vControl = group.get('totalVolume');
      if (w) {
        vControl?.clearValidators();
      } else {
        vControl?.setValidators([Validators.required, Validators.min(1)]);
      }
      vControl?.updateValueAndValidity({ emitEvent: false });
    });

    group.get('totalVolume')?.valueChanges.subscribe(v => {
      const wControl = group.get('weight');
      const wTotalControl = group.get('totalWeight');
      if (v) {
        wControl?.clearValidators();
        wTotalControl?.clearValidators();
      } else {
        wControl?.setValidators([Validators.required, Validators.min(1)]);
        wTotalControl?.setValidators([Validators.required, Validators.min(1)]);
      }
      wControl?.updateValueAndValidity({ emitEvent: false });
      wTotalControl?.updateValueAndValidity({ emitEvent: false });
    });

    group.get('weight')?.updateValueAndValidity({ emitEvent: false });
    group.get('totalVolume')?.updateValueAndValidity({ emitEvent: false });

    return group;
  }

  private initializeTempForms(): void {
    this.tempInvoiceForm = this.fb.group({
      invoiceNumber: ['', [Validators.required]],
      invoiceDate: [null, [Validators.required]],
      value: [null, [Validators.required]],
      eWaybill: [null],
      expiryDate: [null]
    });

    this.tempChargeForm = this.fb.group({
      chargeTypeId: ['', [Validators.required]],
      isAutoPopulated: [false],
      chargeRate: [null, [Validators.required, Validators.min(1)]],
      chargeName: [''],
      chargeable: [null, [Validators.required, Validators.min(1)]],
      rateBasisCode: ['', [Validators.required]],
      rateBasisName: [''],
      includingCharge: [[]],
      includingChargeDetails: [[]],
      includingChargeLabel: [''],
      materialGroup: [''],
      chargeValue: [null, [Validators.required, Validators.min(1)]],
      taxRate: [null, [Validators.required]],
      taxValue: [null, [Validators.required, Validators.min(0)]],
      totalAmount: [null, [Validators.required, Validators.min(1)]]
    });

    this.tempArticleForm = this.fb.group({
      articleId: ['', [Validators.required]],
      articleCategoryId: ['', [Validators.required]],
      articleLocationId: ['', [Validators.required]],
      packingRequired: [false],
      articleName: [''],
      categoryName: [''],
      locationName: [''],
      quantity: [null, [Validators.required, Validators.min(1), Validators.pattern('^[0-9]*$')]],
      unitPrice: [''],
      totalPrice: ['']
    });

    this.tempShipmentForm = this.createShipmentFormGroup();

    this.tempInstructionForm = this.fb.group({
      instructionType: ['',],
      instructionName: ['',],
      description: [''],
      isAutoPopulated: [false]
    });

    this.tempDocumentForm = this.fb.group({
      documentName: ['',],
      documentType: ['',],
      fileUpload: [null,],
      description: [''],
    });

    (() => {
      this.route.queryParams.subscribe(params => {
        if (this.hasInputContext()) return;
        if (params['fromPage']) {
          this.fromPage = params['fromPage'];
        }
        if (params['mode'] === 'edit' && params['id']) {
          this.isEditMode = true;
          this.isViewMode = false;
          this.bookingId = params['id'];
        }
        if (params['mode'] === 'view' && params['id']) {
          this.isViewMode = true;
          this.isEditMode = true;
          this.bookingId = params['id'];
        }
      });
    })();
  }

  private hasInputContext(): boolean {
    return this.embeddedMode || Boolean(this.selectedData?.id || this.prefillBookingRequest?.id);
  }

  isFieldVisible(fieldKey: string): boolean {

    // Check API-driven field configs
    const apiFieldConfigs = this.formConfigs.filter(
      c => (c.configType === 'field' || !c.configType) && c.key === fieldKey
    );
    for (const apiConfig of apiFieldConfigs) {
      if (apiConfig.condition && !this.evaluateApiCondition(apiConfig.condition)) {
        return apiConfig.visible !== false ? false : true;
      }
      if (apiConfig.visible === false) return false;
    }

    const config = this.fieldVisibilityConfig.find(f => f.key === fieldKey);
    if (!config) return true;
    if (config.visible === false) return false;
    if (!config.condition || Object.keys(config.condition).length === 0) {
      return config.visible === undefined || config.visible === true;
    }

    // Helper: get label from value for a given field
    const getLabel = (field: string, value: any): string => {
      if (value === null || value === undefined) return '';
      switch (field) {
        case 'transportServiceTypeId':
          return this.getLabelFromOptions(value, this.transportServiceTypeOptions);
        case 'transportSubService':
          return this.getLabelFromOptions(value, this.transportSubServiceIdOptions);
        case 'customerId':
          return this.getLabelFromOptions(value, this.customerOptions);
        case 'consignorId':
          return this.getLabelFromOptions(value, this.consignorOptions);
        case 'consigneeId':
          return this.getLabelFromOptions(value, this.consigneeOptions);
        case 'loadWeightUom':
          return this.getLabelFromOptions(value, this.loadUomOptions());
        case 'riskCoverId':
          return this.getLabelFromOptions(value, this.riskCoverOptions);
        case 'brStatusId':
          return this.getLabelFromOptions(value, this.bookingStatusOptions);
        case 'gcTypeId':
          return this.getLabelFromOptions(value, this.gcTypeOptions);
        case 'customerContractId':
          return this.getLabelFromOptions(value, this.customerContractOptions);
        case 'billingPartyId':
          return this.getLabelFromOptions(value, this.billingPartyOptions);
        case 'bookingBranchId':
          return this.getLabelFromOptions(value, this.servingBranchOptions);
        case 'servingBranchId':
          return this.getLabelFromOptions(value, this.servingBranchOptions);
        case 'deliveryBranchId':
          return this.getLabelFromOptions(value, this.deliveryBranchOptions);
        case 'vehicleTypeId':
          return this.getLabelFromOptions(value, this.vehicleTypeOptions);
        case 'ghuid':
          return this.getLabelFromOptions(value, this.ghuOptions());
        case 'materialId':
          return this.getLabelFromOptions(value, this.materialMasterOptions);
        case 'rateBasisCode':
          return this.getLabelFromOptions(value, this.rateBasisCodeIdOptions());
        case 'chargeTypeId':
          return this.getLabelFromOptions(value, this.chargeTypeOptions());
        case 'instructionType':
          return this.getLabelFromOptions(value, this.instructionOptions());
        case 'instructionName':
          return this.getLabelFromOptions(value, this.instructionNameOptions);
        case 'isHazardous':
          return this.getLabelFromOptions(value, this.hazardousOptions());
        case 'documentType':
          return this.getLabelFromOptions(value, this.documentTypeOptions);
        case 'contains':
          return this.getLabelFromOptions(value, this.containsOptions());
        default:
          return value;
      }
    };

    // Helper: get value from any form (main or temp)
    const getFormValue = (key: string): any => {
      if (this.bookingForm && this.bookingForm.get(key)) return this.bookingForm.get(key)?.value;
      if (this.tempShipmentForm && this.tempShipmentForm.get(key)) return this.tempShipmentForm.get(key)?.value;
      if (this.tempChargeForm && this.tempChargeForm.get(key)) return this.tempChargeForm.get(key)?.value;
      if (this.tempInvoiceForm && this.tempInvoiceForm.get(key)) return this.tempInvoiceForm.get(key)?.value;
      if (this.tempInstructionForm && this.tempInstructionForm.get(key)) return this.tempInstructionForm.get(key)?.value;
      if (this.tempDocumentForm && this.tempDocumentForm.get(key)) return this.tempDocumentForm.get(key)?.value;
      return undefined;
    };

    // Helper: Evaluate nested AND/OR condition group (new structure)
    const evaluateConditionGroup = (group: any): boolean => {
      if (!group || !group.operator || !Array.isArray(group.rules)) return true;
      if (group.operator === 'AND') {
        return group.rules.every((rule: any) => {
          if (rule.operator === 'AND' || rule.operator === 'OR') {
            return evaluateConditionGroup(rule);
          } else {
            // Leaf rule: { field, operator, value }
            return evaluateSingleRule(rule);
          }
        });
      } else if (group.operator === 'OR') {
        return group.rules.some((rule: any) => {
          if (rule.operator === 'AND' || rule.operator === 'OR') {
            return evaluateConditionGroup(rule);
          } else {
            return evaluateSingleRule(rule);
          }
        });
      }
      return true;
    };

    // Helper: Evaluate a single rule (leaf)
    const evaluateSingleRule = (rule: any): boolean => {
      const formValue = getFormValue(rule.field);
      const labelValue = getLabel(rule.field, formValue);
      const op = (rule.operator || '').toUpperCase();
      switch (op) {
        case 'EQUALS':
          return labelValue === rule.value || formValue === rule.value;
        case 'IN':
          return Array.isArray(rule.value) && (rule.value.includes(labelValue) || rule.value.includes(formValue));
        case 'NOT_EQUALS':
          return labelValue !== rule.value && formValue !== rule.value;
        case 'NOT_IN':
          return Array.isArray(rule.value) && (!rule.value.includes(labelValue) && !rule.value.includes(formValue));
        default:
          return false;
      }
    };

    // If new structure (nested group)
    if (config.condition && (config.condition as any).operator && Array.isArray((config.condition as any).rules)) {
      return evaluateConditionGroup(config.condition);
    }

    // Old structure: { [questionKey]: allowedValues[] }, operator: 'AND' | 'OR'
    const keys = Object.keys(config.condition);
    const evals = keys.map(key => {
      const allowedValues = (config.condition as any)[key];
      const formValue = getFormValue(key);
      const labelValue = getLabel(key, formValue);
      return allowedValues.includes(labelValue) || allowedValues.includes(formValue);
    });
    const op = config.operator || 'AND';
    if (op === 'OR') {
      return evals.some(Boolean);
    } else {
      return evals.every(Boolean);
    }
  }

  formatTableDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return String(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('en-US', { month: 'short' });
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  }

  initSortableTableColumns(): void {
    // 1. Article Columns
    this.articleTableColumns = [
      { key: 'slNo', header: 'Sl. No.', minWidth: '60px', width: '60px', align: 'center', sortable: false, filterable: false },
      {
        key: 'categoryName',
        header: this.t('label.category', 'Category') + ' *',
        minWidth: '160px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('categoryName')?.value : row?.categoryName) || ''
      },
      {
        key: 'articleName',
        header: this.t('label.name', 'Name') + ' *',
        minWidth: '160px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('articleName')?.value : row?.articleName) || ''
      },
      {
        key: 'locationName',
        header: this.t('label.location', 'Location') + ' *',
        minWidth: '160px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('locationName')?.value : row?.locationName) || ''
      },
      {
        key: 'packingRequired',
        header: this.t('label.packing', 'Packing'),
        width: '110px',
        minWidth: '110px',
        align: 'center',
        sortable: true,
        filterable: true,
        getValue: (row: any) => ((row?.get ? row.get('packingRequired')?.value : row?.packingRequired) ? 'Yes' : 'No')
      },
      {
        key: 'quantity',
        header: this.t('label.totalQty', 'Total Qty') + ' *',
        width: '90px',
        minWidth: '90px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => String((row?.get ? row.get('quantity')?.value : row?.quantity) ?? '')
      },
      {
        key: 'unitPrice',
        header: this.t('label.unitPrice', 'Unit Price'),
        minWidth: '110px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          const v = row?.get ? row.get('unitPrice')?.value : row?.unitPrice;
          return v != null && v !== '' ? Number(v).toFixed(2) : '';
        }
      },
      {
        key: 'totalPrice',
        header: this.t('label.totalPrice', 'Total Price'),
        minWidth: '110px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          const v = row?.get ? row.get('totalPrice')?.value : row?.totalPrice;
          return v != null && v !== '' ? Number(v).toFixed(2) : '';
        }
      }
    ];

    // 2. Goods Info (Shipment Details) Columns
    this.goodsInfoTableColumns = [
      {
        key: 'ghuName',
        header: this.t('label.ghuTitle', 'Ghu') + ' *',
        minWidth: '150px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.ghuName || ''
      },
      {
        key: 'materialId',
        header: this.t('label.contains', 'Contains') + ' *',
        minWidth: '150px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.material?.nameCode || this.containsLabelMap().get(row?.materialId) || row?.materialId || ''
      },
      {
        key: 'quantity',
        header: this.t('label.qty', 'Qty') + ' *',
        width: '70px',
        minWidth: '70px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => String(row?.quantity ?? '')
      },
      {
        key: 'weightUom',
        header: this.t('label.weightUomTitle', 'Wt. Uom') + ' *',
        width: '95px',
        minWidth: '95px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => this.loadUomLabelMap().get(row?.weightUom) ?? row?.weightUom ?? ''
      },
      {
        key: 'weight',
        header: this.t('label.weight', 'Weight'),
        minWidth: '100px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.weight != null && row?.weight !== '' ? Number(row.weight).toFixed(2) : '')
      },
      {
        key: 'volumeUom',
        header: this.t('label.volumeUomTitle', 'Vol. Uom') + ' *',
        width: '95px',
        minWidth: '95px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => this.volumeUomLabelMap().get(row?.volumeUom) ?? row?.volumeUom ?? ''
      },
      {
        key: 'dimensions',
        header: this.t('label.qxlwxhTitle', 'Q x L x W x H'),
        minWidth: '150px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.dimensions || ''
      },
      {
        key: 'goodsValue',
        header: this.t('label.goodsValue', 'Goods Value'),
        minWidth: '100px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.goodsValue != null && row?.goodsValue !== '' ? Number(row.goodsValue).toFixed(2) : '')
      },
      {
        key: 'labelSerial',
        header: this.t('label.labelSerial', 'Label Serial'),
        width: '130px',
        minWidth: '120px',
        sortable: false,
        filterable: false
      },
      {
        key: 'serial',
        header: this.t('label.serial', 'Serial'),
        width: '105px',
        minWidth: '100px',
        sortable: false,
        filterable: false
      },
      {
        key: 'totalWeight',
        header: this.t('label.totalWt', 'Total Wt.'),
        width: '80px',
        minWidth: '80px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.totalWeight != null && row?.totalWeight !== '' ? Number(row.totalWeight).toFixed(2) : '')
      },
      {
        key: 'totalVolume',
        header: this.t('label.totalVol', 'Total Vol.'),
        width: '80px',
        minWidth: '80px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.totalVolume != null && row?.totalVolume !== '' ? Number(row.totalVolume).toFixed(2) : '')
      },
      {
        key: 'ghuDescription',
        header: this.t('label.ghuDescTitle', 'Ghu Description') + ' *',
        minWidth: '150px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.ghuDescription || ''
      },
      {
        key: 'materialGroup',
        header: this.t('label.materialGroup', 'Material Group'),
        minWidth: '120px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.materialGroup || ''
      },
      {
        key: 'hsnCode',
        header: this.t('label.hsnCodeTitle', 'Hsn Code'),
        minWidth: '100px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.hsnCode || ''
      },
      {
        key: 'isHazardous',
        header: this.t('label.hazardous', 'Hazardous') + ' *',
        minWidth: '100px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => this.hazardousLabelMap().get(row?.isHazardous) ?? '-'
      }
    ];

    // 3. Charges Columns
    this.chargeTableColumns = [
      {
        key: 'chargeName',
        header: this.t('label.chargeType', 'Charge Type') + ' *',
        minWidth: '150px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('chargeName')?.value : row?.chargeName) || ''
      },
      {
        key: 'materialGroup',
        header: this.t('label.materialGroup', 'Material Group'),
        minWidth: '120px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('materialGroup')?.value : row?.materialGroup) || ''
      },
      {
        key: 'chargeRate',
        header: this.t('label.chargeRate', 'Charge Rate') + ' *',
        minWidth: '110px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          if (!this.canViewData.chargeRate) return '***';
          const v = row?.get ? row.get('chargeRate')?.value : row?.chargeRate;
          return v != null && v !== '' ? Number(v).toFixed(2) : '';
        }
      },
      {
        key: 'chargeable',
        header: this.t('label.chargeable', 'Chargeable') + ' *',
        minWidth: '100px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => ((row?.get ? row.get('chargeable')?.value : row?.chargeable) ? 'Yes' : 'No')
      },
      {
        key: 'rateBasisCode',
        header: this.t('label.rateBasis', 'Rate Basis') + ' *',
        minWidth: '130px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          const code = row?.get ? row.get('rateBasisCode')?.value : row?.rateBasisCode;
          return this.rateBasisLabelMap().get(code) ?? code ?? '';
        }
      },
      {
        key: 'includingCharge',
        header: this.t('label.includingChargeType', 'Services Included'),
        minWidth: '160px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('includingChargeLabel')?.value : row?.includingChargeLabel) || this.getIncludingChargeTypeLabel(row?.get ? row.get('includingCharge')?.value : row?.includingCharge) || ''
      },
      {
        key: 'chargeValue',
        header: this.t('label.chargeValue', 'Charge Value') + ' *',
        minWidth: '110px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          if (!this.canViewData.chargeValue) return '***';
          const v = row?.get ? row.get('chargeValue')?.value : row?.chargeValue;
          return v != null && v !== '' ? Number(v).toFixed(2) : '';
        }
      },
      {
        key: 'taxRate',
        header: this.t('label.taxRate', 'Tax Rate') + ' *',
        minWidth: '100px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          const v = row?.get ? row.get('taxRate')?.value : row?.taxRate;
          return v != null && v !== '' ? `${Number(v).toFixed(2)}%` : '';
        }
      },
      {
        key: 'taxValue',
        header: this.t('label.taxValue', 'Tax Value') + ' *',
        minWidth: '100px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          const v = row?.get ? row.get('taxValue')?.value : row?.taxValue;
          return v != null && v !== '' ? Number(v).toFixed(2) : '';
        }
      },
      {
        key: 'totalAmount',
        header: this.t('label.totalAmount', 'Total Amount') + ' *',
        minWidth: '110px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          const v = row?.get ? row.get('totalAmount')?.value : row?.totalAmount;
          return v != null && v !== '' ? Number(v).toFixed(3) : '';
        }
      }
    ];

    // 4. Instructions Columns
    this.instructionTableColumns = [
      {
        key: 'instructionType',
        header: this.t('label.instructionType', 'Instruction Type') + ' *',
        minWidth: '180px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => this.getInstructionTypeLabel(row?.get ? row.get('instructionType')?.value : row?.instructionType) || ''
      },
      {
        key: 'instructionName',
        header: this.t('label.name', 'Name') + ' *',
        minWidth: '200px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('instructionName')?.value : row?.instructionName) || ''
      },
      {
        key: 'description',
        header: this.t('label.description', 'Description'),
        minWidth: '250px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('description')?.value : row?.description) || ''
      }
    ];

    // 5. Invoice Columns
    this.invoiceTableColumns = [
      {
        key: 'invoiceNumber',
        header: this.t('label.invoiceNumber', 'Invoice Number') + ' *',
        minWidth: '180px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('invoiceNumber')?.value : row?.invoiceNumber) || ''
      },
      {
        key: 'invoiceDate',
        header: this.t('label.invoiceDate', 'Invoice Date') + ' *',
        minWidth: '160px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          const d = row?.get ? row.get('invoiceDate')?.value : row?.invoiceDate;
          return d ? this.formatTableDate(d) : '';
        }
      },
      {
        key: 'value',
        header: this.t('label.value', 'Value') + ' *',
        minWidth: '150px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          const v = row?.get ? row.get('value')?.value : row?.value;
          return v != null && v !== '' ? Number(v).toFixed(2) : '';
        }
      },
      {
        key: 'eWaybill',
        header: this.t('label.eWaybill', 'e-Waybill'),
        minWidth: '160px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => (row?.get ? row.get('eWaybill')?.value : row?.eWaybill) || ''
      },
      {
        key: 'expiryDate',
        header: this.t('label.expiryDate', 'Expiry Date'),
        minWidth: '160px',
        sortable: true,
        filterable: true,
        getValue: (row: any) => {
          const d = row?.get ? row.get('expiryDate')?.value : row?.expiryDate;
          return d ? this.formatTableDate(d) : '';
        }
      }
    ];
  }

  ngOnInit(): void {
    this.initSortableTableColumns();
    // Check for edit mode from query parameters
    this.loadRoleBasedSecuTypeOptions();
    // this.loadInstructionTypeOptions();
    this.route.queryParams.subscribe(params => {
      if (!this.hasInputContext()) {
        if (params['fromPage']) {
          this.fromPage = params['fromPage'];
        }
        if (params['mode'] === 'edit' && params['id']) {
          this.isEditMode = true;
          this.isViewMode = false;
          this.bookingId = params['id'];
        }
        if (params['mode'] === 'view' && params['id']) {
          this.isViewMode = true;
          this.isEditMode = true;
          this.bookingId = params['id'];
        }
        if (params['step']) {
          this.currentStep = parseInt(params['step'], 10) || 1;
        }
      }
      this.rebuildSteps();
      if (this.bookingForm) {
        this.updateBookingRequestValidators();
      }
    });

    if (this.selectedData?.id) {
      this.isEditMode = true;
      this.bookingId = this.selectedData.id;
    }

    if (this.prefillBookingRequest?.id) {
      this.isEditMode = false;
      this.isViewMode = false;
      this.fromPage = 'CN';
      this.bookingId = null;
    }

    this.fieldVisibilityConfig = this.fromPage === 'CN' ? CN_MANAGEMENT_FORM_VISIBILITY_CONFIG : BOOKING_FORM_VISIBILITY_CONFIG;
    this.rebuildSteps();

    this.consignorConsigneeFieldConfig?.length && this.consignorConsigneeFieldConfig?.forEach(field => {
      if (field.group === 'Basic Information') {
        field.fields.length && field.fields.forEach((subField: any) => {
          if (subField.name === 'typeId') {
            subField.config.editable = false;
          }
        });
      }
    });

    // Initialize form first
    this.initializeForm();
    this.loadFormConfig();
    this.updateBookingRequestValidators();
    // Listen for changes to transportServiceTypeId to trigger sub service loading
    this.bookingForm.get('transportServiceTypeId')?.valueChanges.subscribe((val) => {
      this.onTransportServiceTypeChange(val);
    });
    // Now set booking location from local storage (so form exists for patching)
    this.setBookingLocationFromStorage();

    // Initialize temp forms immediately
    this.initializeTempForms();

    // Subscribe to branch changes from topbar
    this.branchCommunicationService.branchChange$
      .pipe(takeUntil(this.destroy$))
      .subscribe(({ branchCode, branchId }) => {
        this.updateBookingLocation(branchCode, branchId);
      });

    this.bookingForm.get('edd')?.valueChanges.subscribe(edd => {
      this.getRDDMinDate(edd);
      if (edd) {
        this.bookingForm.get('rdd')?.setValue(edd, { emitEvent: false });
      }
    });

    // Wait for next tick to ensure form is properly initialized
    setTimeout(() => {
      this.initializeOptions();
      // Load booking data if in edit mode
      if (this.isEditMode && this.bookingId) {
        this.loadBookingForEdit();
      }
      if (this.fromPage === 'CN' && !this.isEditMode && !this.isViewMode && this.prefillBookingRequest?.id) {
        this.prefillCnAddFromInput();
      }
      // CN add-only: preload booking list for selector
      // Ensure form is properly initialized
      if (this.bookingForm) {
        // Subscribe to form value changes to trigger visibility updates and conditional validators
        this.bookingForm.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
          this.updateVehicleTypeIdValidator();
        });
        this.updateVehicleTypeIdValidator();
      }
    }, 10);
  }

  getBranchById = (arr: any[], id: string) => arr.flatMap(item => item.userBranch || []).find(b => b.branchId === id)?.branch || null;

  private setBookingLocationFromStorage(): void {
    try {
      const selectedBranch = localStorage.getItem('selectedBranch'); // This is the code
      const selectedBranchId = localStorage.getItem('selectBranchId'); // This is the id
      const userCompany = JSON.parse(localStorage['loginInfo'] || '[]')?.userData?.userCompany || [];
      const selectedBranchObject = this.getBranchById(userCompany, selectedBranchId || '') || {};
      if (selectedBranch && selectedBranchId) {
        this.bookingLocationDisplay = selectedBranch;
        // Always set code for display
        if (this.bookingForm) {
          this.bookingForm.patchValue({ bookingBranchId: selectedBranchId });
          this.bookingBranchCity = selectedBranchObject?.city?.name || '';
        }
      } else {
        this.bookingLocationDisplay = 'Location not set';
      }
    } catch (error) {
      console.error('Error reading booking location from localStorage:', error);
      this.bookingLocationDisplay = 'Error loading location';
    }
  }

  private updateBookingLocation(branchCode: string, branchId: string): void {
    try {
      this.bookingLocationDisplay = branchCode;
      // Update the form control value
      if (this.bookingForm) {
        this.bookingForm.patchValue({
          bookingBranchId: branchId  // Set the booking branch ID with the branch id
        });
      }
    } catch (error) {
      console.error('Error updating booking location:', error);
      this.bookingLocationDisplay = 'Error updating location';
    }
  }

  private loadBookingForEdit(options?: { id?: string; forceService?: 'booking' | 'cn'; statusInclude?: 'brStatus' | 'gcStatus'; buildJobLegs?: boolean }): void {
    const idToLoad = options?.id ?? this.bookingId;
    if (!idToLoad) return;
    let payload: any = {
      include: {
        Charge: { include: { includingCharge: { include: { chargeType: { select: { nameCode: true, id: true } } } } } },
        instructions: true,
        shipmentDetails: {
          select: {
            "id": true,
            "ghuid": true,
            "ghuName": true,
            "ghuCode": true,
            "ghuDescription": true,
            "quantity": true,
            "weight": true,
            "totalWeight": true,
            "totalVolume": true,
            "totalDistance": true,
            "totalPackages": true,
            "weightUom": true,
            "volumeUom": true,
            "goodsValue": true,
            "hsnCode": true,
            "materialGroup": true,
            "dimensions": true,
            "isHazardous": true,
            "material": { select: { id: true, materialName: true, nameCode: true } },
            "materialId": true,
            "bookingRequestId": true,
            "gcId": true,
            "articleMasterId": true,
            "serials": true,
            "labelSerials": true
          }
        },
        vehicleType: { select: { vehicleType: true, id: true } },
        invoice: true,
        bookingBranch: { select: { nameCode: true, id: true, city: { select: { name: true } } } },
        servingBranch: { select: { nameCode: true, id: true } },
        deliveryBranch: { select: { name: true, nameCode: true, id: true, branchCode: true } },
        customer: {
          select: {
            nameCode: true,
            id: true,
            name: true,
            code: true,
            prePrinted: true,
            country: {
              "select": {
                "id": true,
                "name": true,
                "code": true
              }
            },
          }
        },
        riskCover: { select: { clientWiseGeneralCode: true, codeValue: true, id: true } },
        customerContract: { include: { rateCharts: true, ntRateCharts: true } },
        transportServiceType: {
          select: {
            id: true,
            serviceCode: true,
            description: true,
            nameCode: true,
            serviceName: {
              select: {
                id: true,
                nameCode: true,
              },
            }
          }
        },
        billingParty: { select: { id: true, name: true, nameCode: true, customerCode: true } },
        consignor: {
          include: {
            city: {
              "select": {
                "name": true,
                "clientWiseCity": {
                  "select": {
                    "pickupBranch": {
                      "select": { "nameCode": true, id: true }
                    },
                    "deliveryBranch": {
                      "select": { "nameCode": true, id: true, "branchCode": true }
                    }
                  }
                }
              }
            }
          }
        },
        consignee: {
          include: {
            city: {
              "select": {
                "name": true,
                "clientWiseCity": {
                  "select": {
                    "pickupBranch": {
                      "select": { "nameCode": true, id: true }
                    },
                    "deliveryBranch": {
                      "select": { "nameCode": true, id: true, "branchCode": true }
                    }
                  }
                }
              }
            }
          }
        },
        attachments: true,
        articles: { include: { articleCategory: { select: { codeValue: true } }, articleLocation: { select: { codeValue: true } } } },
        BookingService: { select: { serviceId: true, subServiceId: true, bookingServiceJob: true, isReadOnly: true, startDate: true, endDate: true } },
        transportSubService: { select: { subService: { select: { name: true, id: true } } } },
        bookingJobs: { include: { bookingTask: { include: { taskActions: true, taskInstructions: true } }, } },
      },
    }
    const statusInclude = options?.statusInclude ?? (this.fromPage === 'CN' ? 'gcStatus' : 'brStatus');
    if (statusInclude === 'gcStatus') {
      payload.include.gcStatus = { select: { codeValue: true } };
      payload.include.gcType = { select: { codeValue: true, id: true } };
    } else {
      payload.include.brStatus = { select: { codeValue: true } };
    }

    if (this.fromPage === 'CN' && !options?.buildJobLegs) {
      payload.include.booking = { "select": { "id": true, "bookingNo": true } };
    } else if (this.fromPage === 'BR' && !options?.buildJobLegs) {
      payload.include.gcs = { "select": { "id": true, "gcNumber": true } };
    }

    const forceService = options?.forceService;
    const bookingObservable = forceService === 'cn'
      ? this.cnManagementService.getBookingById(idToLoad, payload)
      : forceService === 'booking'
        ? this.bookingService.getBookingById(idToLoad, payload)
        : this.fromPage === 'CN'
          ? this.cnManagementService.getBookingById(idToLoad, payload)
          : this.bookingService.getBookingById(idToLoad, payload);

    bookingObservable.subscribe({
      next: (response: any) => {
        const mockBookingData = response?.data?.data;
        if (!mockBookingData) return;
        this.currentBookingNo = mockBookingData?.bookingNo || mockBookingData?.booking?.bookingNo || this.currentBookingNo;
        this.currentGcNumber = mockBookingData?.gcNumber || (Array.isArray(mockBookingData?.gcs) ? mockBookingData.gcs.map((gc: any) => gc?.gcNumber).filter(Boolean).join(', ') : '') || this.currentGcNumber;
        this.setRelatedBrCnItems(mockBookingData);

        // Patch customer, consignor, consignee first
        const { gcTypeId, customerId, consignorId, consigneeId, bookingJobs, transportServiceTypeId, customerContract, vehicleTypeId } = mockBookingData;
        this.bookingJobs = bookingJobs || [];
        if (this.fromPage === 'CN' && mockBookingData?.brStatus) {
          delete mockBookingData?.brStatus;
          delete mockBookingData?.brStatusId;
          delete mockBookingData?.gcStatus;
          delete mockBookingData?.gcStatusId;
          delete mockBookingData?.submit;
          mockBookingData.gcDate = structuredClone(mockBookingData.brDateTime);
          delete mockBookingData?.brDateTime;
        }
        this.contractRateChartList = customerContract?.rateCharts || [];
        this.ntContractRateChartList = customerContract?.ntRateCharts || [];
        this.selectedServiceId = transportServiceTypeId;
        mockBookingData.gcStatusId = mockBookingData.gcStatus?.codeValue || null;
        mockBookingData.brStatusId = mockBookingData.brStatus?.codeValue || null;
        this.selectedSubServiceId = mockBookingData.transportSubService = structuredClone(mockBookingData.transportSubService.map((ts: any) => ts?.subService?.id) || []);
        this.consignorCity = mockBookingData?.consignor?.name || mockBookingData?.consignor?.city?.name || '';
        this.consigneeCity = mockBookingData?.consignee?.name || mockBookingData?.consignee?.city?.name || '';
        this.bookingBranchCity = mockBookingData?.bookingBranch?.city?.name || '';
        this.isBookingSubmitted = mockBookingData?.submit ? true : false;
        this.transportServiceNetwork = this.transportServiceNetwork || {};
        this.transportServiceNetwork.id = mockBookingData?.serviceNetworkId || null;
        this.consignorId = consignorId || null;
        this.consigneeId = consigneeId || null;
        this.prePrinted = mockBookingData?.customer?.prePrinted ?? mockBookingData?.prePrinted ?? false;

        // mockBookingData?.bookingJobs?.sort((a: any, b: any) => (a?.sequence || 0) - (b?.sequence || 0));

        if (this.fromPage === 'BR' && mockBookingData?.brStatus?.codeValue === 'Confirmed') {
          this.isReadOnly = true;
        }
        this.brStatus = mockBookingData?.brStatus?.codeValue || this.brStatus;

        if (this.fromPage === 'CN' && mockBookingData?.gcStatus?.codeValue === 'Confirmed') {
          this.isReadOnly = true;
        }
        this.gcStatus = mockBookingData?.gcStatus?.codeValue || this.gcStatus;

        if (this.fromPage === 'CN' && mockBookingData?.gcId && options?.buildJobLegs) {
          this.gcId = mockBookingData.gcId;
          delete mockBookingData.Charge;
          delete mockBookingData.articles;
          delete mockBookingData.instructions;
          delete mockBookingData.shipmentDetails;
          delete mockBookingData.invoice;
          delete mockBookingData.attachments;
          delete mockBookingData.BookingService;
          delete mockBookingData.transportSubService;
          delete mockBookingData.bookingJobs;
          delete mockBookingData.transportServiceTypeId;
        }

        if (mockBookingData.customer.id) {
          this.customerOptions = [{ label: mockBookingData.customer.nameCode, value: mockBookingData.customer.id, data: mockBookingData.customer }];
        }
        // Set lazy-dropdown selectedOptionData for edit-mode pre-fill
        this.selectedCustomerOption = mockBookingData.customer || null;
        this.selectedConsignorOption = mockBookingData.consignor || null;
        this.selectedConsigneeOption = mockBookingData.consignee || null;
        this.selectedBillingPartyOption = mockBookingData.billingParty || null;
        this.selectedVehicleTypeOption = mockBookingData.vehicleType || null;
        if (this.fromPage === 'CN' && mockBookingData.gcType) {
          this.selectedGcTypeOption = mockBookingData.gcType;
        }
        // Try to find riskCover/transportService from pre-loaded options (best-effort)
        if (mockBookingData.riskCoverId) {
          this.riskCoverOptions = [{ label: mockBookingData.riskCover?.codeValue, value: mockBookingData.riskCover?.id, data: mockBookingData.riskCover }];
          const rcOpt = this.riskCoverOptions.find((o: any) => o.value === mockBookingData.riskCoverId);
          if (rcOpt) this.selectedRiskCoverOption = { id: rcOpt.value, codeValue: rcOpt.label };
        }
        if (mockBookingData.transportServiceTypeId) {
          this.transportServiceTypeOptions = [{ label: mockBookingData?.transportServiceType?.nameCode, value: mockBookingData.transportServiceType.id, data: mockBookingData.transportServiceType }];
          this.selectedTransportServiceOption = {
            nameCode: mockBookingData?.transportServiceType?.nameCode,
            id: mockBookingData.transportServiceType.id,
          };
        }

        if (this.isViewMode) {
          this.isReadOnly = true;
        }
        if (!this.bookingJobs.length || options?.buildJobLegs) {
          this.fetchJobLegs();
        } else {
          // this.fetchJobLegs(true);
        }

        if (gcTypeId) {
          const gcTypeOpt = this.gcTypeOptions.find(opt => opt.value === gcTypeId);
          if (gcTypeOpt) {
            this.bookingForm.patchValue({ gcTypeId: gcTypeOpt.value });
          }
        }

        if (customerId) {
          const customerOpt = this.customerOptions.find(opt => opt.value === customerId);
          if (customerOpt) {
            this.bookingForm.patchValue({
              customerId: customerOpt.value,
              customerCode: customerOpt.data?.code,
              customerName: customerOpt.data?.name
            });
          }
        }
        if (consignorId && mockBookingData.consignor) {
          this.consignorOptions = [{
            label: mockBookingData.consignor.nameCode,
            value: mockBookingData.consignor.id,
            data: mockBookingData.consignor
          }];
          this.bookingForm.patchValue({
            consignorId: mockBookingData.consignor.id,
            consignorName: mockBookingData.consignor.nameCode || mockBookingData.consignor.contactPerson,
            consignorCode: mockBookingData.consignor.code,
            consignorAddress: this.getFormattedAddress(mockBookingData.consignor),
            consignorEmail: mockBookingData.consignor.contactEmail,
            consignorMobile: mockBookingData.consignor.contactPhone
          });
        }

        if (consigneeId && mockBookingData.consignee) {
          this.consigneeOptions = [{
            label: mockBookingData.consignee.nameCode,
            value: mockBookingData.consignee.id,
            data: mockBookingData.consignee
          }];
          this.bookingForm.patchValue({
            consigneeId: mockBookingData.consignee.id,
            consigneeName: mockBookingData.consignee.nameCode,
            consigneeCode: mockBookingData.consignee.code,
            consigneeAddress: this.getFormattedAddress(mockBookingData.consignee),
            consigneeEmail: mockBookingData.consignee.contactEmail,
            consigneeMobile: mockBookingData.consignee.contactPhone
          });
        }
        if (mockBookingData.Charge && Array.isArray(mockBookingData.Charge) && mockBookingData.Charge.length > 0) {
          mockBookingData.Charge.forEach((charge: any) => {
            charge.rateBasisName = charge.rateBasisCode?.codeValue;
          });
        }

        if (mockBookingData.articles && Array.isArray(mockBookingData.articles) && mockBookingData.articles.length > 0) {
          mockBookingData.articles.forEach((article: any) => {
            article.categoryName = article.articleCategory?.codeValue;
            article.locationName = article.articleLocation?.codeValue;
          });
        }

        if (customerId) {
          if (mockBookingData?.customerContract?.id) {
            this.customerContractOptions = [{ label: mockBookingData.customerContract.nameCode, value: mockBookingData.customerContract.id, data: mockBookingData.customerContract }];
            this.bookingForm.patchValue({ customerContractId: mockBookingData.customerContract.id });
          }
          if (mockBookingData?.billingPartyId && mockBookingData?.billingParty) {
            this.billingPartyOptions = [{ label: mockBookingData.billingParty.nameCode || mockBookingData.billingParty.name, value: mockBookingData.billingParty.id, data: mockBookingData.billingParty }];
          }
          // this.loadBillingPartyOptions(customerId);
        }

        if (consignorId) {
          this.servingBranchOptions = [{ label: mockBookingData.servingBranch.nameCode, value: mockBookingData.servingBranch.id }];
          this.loadServingBranchOptions();
        }

        if (consigneeId && mockBookingData.deliveryBranch) {
          this.deliveryBranchOptions = [{
            label: mockBookingData.deliveryBranch.nameCode || mockBookingData.deliveryBranch.branchName,
            value: mockBookingData.deliveryBranch.id,
            branchCode: mockBookingData.deliveryBranch.branchCode || mockBookingData.deliveryBranch.nameCode || ''
          }];
          this.loadDeliveryBranchOptions();
        }

        // Now load dependent branch options
        const {
          Charge = [],
          articles = [],
          instructions = [],
          shipmentDetails = [],
          invoice = [],
          BookingService = [],
          // if present
          ...simpleFields
        } = mockBookingData || {};
        // Patch dropdowns with full object from options if id is present
        const dropdownFields = [
          { key: 'transportServiceTypeId', options: this.transportServiceTypeOptions },
          { key: 'transportSubService', options: this.transportSubServiceIdOptions },
          { key: 'BookingService', options: this.BookingServiceOptions() },
          { key: 'gcTypeId', options: this.gcTypeOptions },
          { key: 'riskCoverId', options: this.loadUomOptions() },
          { key: 'loadWeightUom', options: this.containsOptions() },
          { key: 'brStatusId', options: this.bookingStatusOptions },
          { key: 'customerContractId', options: this.customerContractOptions },
          { key: 'customerId', options: this.customerOptions },
        ];
        const patchedFields: any = { ...simpleFields };
        dropdownFields.forEach(field => {
          let value = (simpleFields as any)[field.key];
          // For BookingService, use the value from destructure, not simpleFields
          if (field.key === 'BookingService') {
            value = BookingService;
          }
          if (value && Array.isArray(field.options)) {
            if (field.key === 'BookingService') {
              // BookingService is an array of objects with serviceId and order from API
              let bookingServiceIds: any[] = [];
              let bookingServiceOrder: any[] = [];
              if (Array.isArray(value)) {
                bookingServiceIds = value.map((item: any) => item.serviceId);
                bookingServiceOrder = value.map((item: any) => item.order);
              }
              const matchedOptions = field.options.filter((opt: any) => bookingServiceIds.includes(opt.value));
              // Sort matchedOptions by order from API
              matchedOptions?.sort((a: any, b: any) => {
                const aIdx = bookingServiceIds.indexOf(a.value);
                const bIdx = bookingServiceIds.indexOf(b.value);
                return bookingServiceOrder[aIdx] - bookingServiceOrder[bIdx];
              });
              patchedFields[field.key] = matchedOptions.map((opt: any) => opt.value);
              this.selectedBookingService = matchedOptions;
            } else {
              let match: any = field.options.find((opt: any) => (opt.id || opt.value) === value);
              if (!match && typeof value === 'object' && value.id) {
                match = field.options.find((opt: any) => (opt.id || opt.value) === value.id);
              }
              if (match) {
                patchedFields[field.key] = match.value;
                if (field.key === 'transportServiceTypeId') {
                  patchedFields['transportServiceTypeLabel'] = match.label;
                }
                if (field.key === 'transportSubService') {
                  patchedFields['transportSubServiceLabel'] = match.label;
                }
              } else {
                patchedFields[field.key] = value;
              }
            }
          }
        });
        // Patch all other fields first
        this.bookingForm.patchValue(patchedFields);
        // Ensure selectedBookingService is set after patching form
        if (patchedFields['BookingService'] && Array.isArray(patchedFields['BookingService'])) {
          // this.selectedBookingService = this.BookingServiceOptions.filter(opt => patchedFields['BookingService'].includes(opt.value));
        }
        // Now patch date fields explicitly (after other fields)
        const dateFields = ['brDateTime', 'gcDate', 'edd', 'pickupDateTime', 'rdd'];
        const datePatch: any = {};
        dateFields.forEach(field => {
          let dateVal = mockBookingData[field];
          if (dateVal) {
            // Accept both string and Date
            if (typeof dateVal === 'string' || typeof dateVal === 'number') {
              const parsed = new Date(dateVal);
              datePatch[field] = isNaN(parsed.getTime()) ? null : parsed;
            } else if (dateVal instanceof Date) {
              datePatch[field] = dateVal;
            } else {
              datePatch[field] = null;
            }
          }
        });
        if (Object.keys(datePatch).length > 0) {
          this.bookingForm.patchValue(datePatch);
          // Force update value and validity for date fields
          Object.keys(datePatch).forEach(field => {
            const ctrl = this.bookingForm.get(field);
            if (ctrl) {
              ctrl.setValue(datePatch[field]);
              ctrl.updateValueAndValidity();
            }
          });
        }



        // Patch Charge array
        const chargeArray = this.bookingForm.get('Charge') as FormArray;
        chargeArray.clear();
        (Charge || []).forEach((item: any) => {
          const includingChargeIds = Array.isArray(item?.includingCharge)
            ? item.includingCharge
              .map((c: any) => (typeof c === 'string' ? c : (c?.chargeTypeId ?? c?.chargeType?.id)))
              .filter((id: any) => typeof id === 'string' && id.trim().length > 0)
            : [];

          chargeArray.push(this.fb.group({
            chargeTypeId: [item.chargeTypeId],
            isAutoPopulated: [item.isAutoPopulated || false],
            chargeRate: [item.chargeRate],
            chargeName: [item.chargeName],
            chargeable: [item.chargeable],
            rateBasisCode: [item.rateBasisCode],
            rateBasisName: [item.rateBasisCode],
            includingCharge: [includingChargeIds],
            includingChargeList: [item?.includingCharge || []],
            materialGroup: [item.materialGroup],
            includingChargeLabel: [
              item?.includingCharge?.length
                ? item.includingCharge
                  .map((c: any) => c?.chargeType?.nameCode || c?.chargeType?.codeValue || c?.chargeTypeId)
                  .filter(Boolean)
                  .join(', ') || null
                : null
            ],
            chargeValue: [item.chargeValue],
            taxRate: [item.taxRate],
            taxValue: [item.taxValue],
            totalAmount: [item.totalAmount]
          }));
        });

        // Patch Article array
        const articleArray = this.bookingForm.get('articles') as FormArray;
        articleArray.clear();
        (articles || []).forEach((item: any) => {
          articleArray.push(this.fb.group({
            articleId: [item.articleId],
            articleName: [item.articleName],
            articleCategoryId: [item.articleCategoryId],
            articleLocationId: [item.articleLocationId],
            categoryName: [item.categoryName],
            locationName: [item.locationName],
            packingRequired: [item.packingRequired],
            quantity: [item.quantity],
            unitPrice: [item.unitPrice],
            totalPrice: [item.totalPrice]
          }));
        });

        // Patch instructions array
        const instructionsArray = this.bookingForm.get('instructions') as FormArray;
        instructionsArray.clear();
        (instructions || []).forEach((item: any) => {
          instructionsArray.push(this.fb.group({
            instructionType: [item.instructionType],
            instructionName: [item.instructionName],
            description: [item.description],
            isAutoPopulated: [item.isAutoPopulated || false]
          }));
        });

        // Patch shipmentDetails array
        const shipmentArray = this.bookingForm.get('shipmentDetails') as FormArray;
        shipmentArray.clear();
        (shipmentDetails || []).forEach((item: any) => {
          shipmentArray.push(this.fb.group({
            ghuid: [item.ghuid],
            ghuDescription: [item.ghuDescription],
            serialNo: [Array.isArray(item.serials) ? item.serials.map((s: any) => s.serialNo) : (item.serialNo || [])],
            ghuName: [item.ghuName],
            ghuCode: [item.ghuCode],
            quantity: [item.quantity],
            weightUom: [item.weightUom],
            weight: [item.weight],
            totalWeight: [item.totalWeight],
            volumeUom: [item.volumeUom],
            dimensions: [item.dimensions],
            totalVolume: [item.totalVolume],
            materialId: [item.materialId],
            material: [item.material],
            goodsValue: [item.goodsValue],
            hsnCode: [item.hsnCode],
            materialGroup: [item.materialGroup],
            isHazardous: [item.isHazardous],
            serials: [item.serials || []],
            labelSerials: [Array.isArray(item.labelSerials) ? item.labelSerials.map((s: any) => s.serialNo) : (item.labelSerials || [])],
          }));
        });

        const bookingServiceList = mockBookingData['BookingService'] || [];
        this.bookingServiceArray.clear();
        bookingServiceList.forEach((item: any) => {
          const hasStartDate = item.startDate !== undefined && item.startDate !== null && item.startDate !== '';
          const obj = {
            ...item,
            startDate: hasStartDate ? new Date(item.startDate) : null,
            endDate: item.endDate ? new Date(item.endDate) : null,
            bookingServiceJob: item.bookingServiceJob.map((job: any) => job.jobId) || [],
            isReadOnly: item.isReadOnly || false
          };
          this.addBookingService(obj);
        });

        // Update displayShipmentDetailsArray for table binding
        this.displayShipmentDetailsArray = this.shipmentDetailsArray.value;

        // Patch invoice array
        const invoiceArray = this.bookingForm.get('invoice') as FormArray;
        invoiceArray.clear();
        (invoice || []).forEach((item: any) => {
          // Robustly parse 'YYYY-MM-DD HH:mm:ss' as IST
          function parseISTDate(str: any): Date | null {
            if (!str) return null;
            if (str instanceof Date) return str;
            if (typeof str === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(str)) {
              // Parse as IST
              const [datePart, timePart] = str.split(' ');
              const [year, month, day] = datePart.split('-').map(Number);
              const [hour, minute, second] = timePart.split(':').map(Number);
              // Date.UTC uses month 0-based, Date() uses local, so construct as UTC then add IST offset
              const utc = Date.UTC(year, month - 1, day, hour, minute, second);
              // IST is UTC+5:30 = 19800 seconds
              return new Date(utc - (new Date().getTimezoneOffset() * 60000) + (5.5 * 60 * 60 * 1000));
            }
            // Fallback: try native Date
            const parsed = new Date(str);
            return isNaN(parsed.getTime()) ? null : parsed;
          }

          let invoiceDate = parseISTDate(item.invoiceDate);
          let expiryDate = parseISTDate(item.expiryDate);
          invoiceArray.push(this.fb.group({
            invoiceNumber: [item.invoiceNumber],
            invoiceDate: [invoiceDate],
            value: [item.value],
            eWaybill: [item.eWaybill],
            expiryDate: [expiryDate]
          }));
        });

        // Patch documents array for edit mode
        const documentsArray = this.bookingForm.get('documents') as FormArray;
        documentsArray.clear();
        (mockBookingData.attachments || []).forEach((doc: any) => {
          documentsArray.push(this.fb.group({
            documentName: [doc.documentNumber],
            documentNumber: [doc.documentNumber],
            documentType: [doc.documentType],
            createdAt: [doc.createdAt],
            fileUpload: [null], // No file object, but we can use signedUrl for preview
            description: [doc.description],
            signedUrl: [doc.signedUrl || doc.attachmentUrl],
            attachmentUrl: [doc.attachmentUrl],
            id: [doc.id]
          }));
        });

        // Update displayDocumentArray for preview and table binding
        this.displayDocumentArray = (mockBookingData.attachments || []).map((doc: any) => ({
          documentName: doc.documentNumber,
          documentType: doc.documentType,
          description: doc.description,
          signedUrl: doc.signedUrl || doc.attachmentUrl,
          attachmentUrl: doc.attachmentUrl,
          id: doc.id
        }));


        this.tempDocumentForm = this.fb.group({
          documentName: ['',],
          documentType: ['',],
          fileUpload: [null,],
          description: [''],
        });
        this.bookingForm.updateValueAndValidity();
        if (this.isReadOnly) {
          this.bookingForm.disable({ emitEvent: false });
        } else {
          this.bookingForm.enable({ emitEvent: false });
        }
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update booking request. Please try again.'
        });
      }
    });

  }


  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.chargeCalculationDestroy$.next();
    this.chargeCalculationDestroy$.complete();
  }

  // Document upload methods (removed - using custom WhatsApp-like file selection)

  // Document utility methods for file upload component

  // File upload document actions (different from existing document methods)
  previewFileDocument(doc: any) {
    if (doc.signedUrl) {
      const url = doc.signedUrl;
      const type = (doc.documentType || '').toLowerCase();
      if (type === 'invoice' || url.endsWith('.pdf')) {
        this.previewedDocumentUrl = url;
        this.previewType = 'pdf';
      } else if (/\.(jpg|jpeg|png|gif)$/i.test(url)) {
        this.previewedDocumentUrl = url;
        this.previewType = 'image';
      } else {
        this.previewedDocumentUrl = url;
        this.previewType = 'download';
      }
      this.documentPreviewVisible = true;
    } else if (doc.objectURL) {
      this.previewedDocumentUrl = doc.objectURL;
      this.previewType = 'download';
      this.documentPreviewVisible = true;
    }
  }

  downloadFileDocument(doc: any) {
    if (doc.signedUrl) {
      window.open(doc.signedUrl, '_blank');
    } else if (doc.objectURL) {
      const link = document.createElement('a');
      link.href = doc.objectURL;
      link.download = doc.fileName;
      link.click();
    }
  }


  // Save document with files

  // Save document details first
  saveDocumentDetails() {
    if (this.tempDocumentForm.valid) {
      this.currentDocumentDetails = { ...this.tempDocumentForm.value };
    }
  }

  // Edit document details
  editDocumentDetails() {
    if (this.currentDocumentDetails) {
      this.tempDocumentForm.patchValue(this.currentDocumentDetails);
      this.currentDocumentDetails = null;
    }
  }

  // Save complete document (details + files)
  saveCompleteDocument() {
    if (this.currentDocumentDetails && this.displayDocumentArray.length > 0) {
      const documentData = {
        ...this.currentDocumentDetails,
        files: this.displayDocumentArray,
      };

      // Add to documents array
      this.documentsArray.push(this.fb.group({
        documentType: [documentData.documentType],
        documentName: [documentData.documentName],
        description: [documentData.description],
        files: [documentData.files],
      }));

      // Clear everything
      this.clearDocumentForm();
      this.currentDocumentDetails = null;
    }
  }

  // Clear document form and files
  clearDocumentForm() {
    this.tempDocumentForm.reset();
    this.displayDocumentArray = [];
    this.bookingForm.patchValue({ documents: [] });
  }

  // Get document type label
  getDocumentTypeLabel(documentType: string): string {
    const option = this.documentTypeOptions.find(opt => opt.value === documentType);
    return option ? option.label : documentType;
  }


  // File Upload Event Handlers
  onFilesChange(files: UploadedFile[]) {
    const newFiles = (files || []).filter(f => f && f.originalFile);
    this.uploadedFiles = newFiles;
    this.updateDocumentsArray();
  }

  onFilePreview(file: UploadedFile) {
    // Handle file preview if needed
  }

  onFileDownload(file: UploadedFile) {
    // Handle file download if needed
  }

  onFileDelete(fileId: string) {
    if (this.isEditMode) {
      const doc = this.displayDocumentArray.find(d => d.id === fileId);
      if (doc && doc.id) {
        if (!this.documentsToDelete.includes(doc.id)) {
          this.documentsToDelete.push(doc.id);
        }
      }
      this.displayDocumentArray = this.displayDocumentArray.filter(d => d.id !== fileId);
    }
    this.uploadedFiles = this.uploadedFiles.filter(f => f.id !== fileId);
    this.updateDocumentsArray();
  }

  private updateDocumentsArray() {
    // Convert uploaded files to document form array format
    const documentsArray = this.bookingForm.get('documents') as FormArray;
    documentsArray.clear();

    this.uploadedFiles.forEach(file => {
      // If file itself is a File, use it; otherwise, fallback to the original value
      let fileObj = file instanceof File ? file : file;
      const documentGroup = this.fb.group({
        documentNumber: [file.documentNumber || file.name],
        documentType: [file.documentType || ''],
        description: [file.description || ''],
        fileUpload: [fileObj],
      });
      documentsArray.push(documentGroup);
    });
  }

  private initializeForm(): void {
    try {
      this.bookingForm = this.fb.group({
        // Basic Information - in exact sequence as specified

        bookingRequestId: [''], // CN add-only: selected booking to prefill from
        gcTypeId: [null, this.fromPage === 'CN' ? Validators.required : []], // CN Type for CN page
        gcDate: [new Date(), this.fromPage === 'CN' ? Validators.required : []],// for CN page
        customerPRRef: [''], // Should be Unique for same customer
        brDateTime: [new Date(), this.fromPage === 'BR' ? Validators.required : []], // Default System Date
        loadWeightUom: ['KG'],
        loadWeight: [0],
        riskCoverAmount: ['',], // Risk Cover Amount,
        remarks: ['',], // Remarks
        pickupDateTime: [new Date(), Validators.required], // Default System Date
        customerCode: ['',], // Customer Code/Name
        customerName: [''], // Customer Code/Name
        customerId: ['', Validators.required], // Customer Code/Name
        transportServiceTypeId: ['', Validators.required], // Transportation Service Type
        transportSubService: ['', Validators.required], // Transportation Sub Service Type
        consignorId: ['', Validators.required], // Consignor ID (for API)
        consignorCode: ['',], // Consignor Code (for API)
        consignorName: ['',], // Consignor Name (display)
        consignorAddress: ['',], // Consignor Address
        consigneeId: ['', Validators.required], // Consignee ID (for API)
        consigneeName: ['',], // Consignee Name (display)
        consigneeAddress: ['',], // Consignee Address
        consigneeCode: ['',], // Consignee Code
        consigneeEmail: ['',], // Consignee Email
        consigneeMobile: ['',], // Consignee Mobile
        customerContractId: ['', Validators.required], // Customer Contract (Display)
        billingPartyId: ['', this.fromPage === 'CN' ? Validators.required : []], // Billing Party
        edd: [null, Validators.required], // EDD (Display only-System Calculated)
        dropByConsignor: [false], // Is Pickup Request (boolean checkbox)
        pickupByConsignee: [false], // Pickup by Consignee (boolean checkbox)
        servingBranchId: ['', Validators.required],
        // pickupBranchId: [''],
        deliveryBranchId: ['', Validators.required], //
        vehicleTypeId: [''],
        bookingBranchId: ['', Validators.required], // Will be updated by updateBookingLocation 
        rdd: ['', Validators.required], // RDD (User Enterable, Can't be earlier than EDD)
        riskCoverId: ['', Validators.required], // Risk Cover (Carrier or Customer)
        brStatusId: [''], // Booking Request Status
        gcStatusId: [''], // CN Status for CN page
        // Arrays
        BookingService: this.fb.array([]), // Additional Services 
        Charge: this.fb.array([]),
        articles: this.fb.array([]),
        instructions: this.fb.array([]),
        shipmentDetails: this.fb.array([]),
        invoice: this.fb.array([]),
        documents: this.fb.array([]),
      });

      this.updateBillingPartyValidator();
      this.bookingForm.get('dropByConsignor')?.valueChanges.subscribe(() => {
        this.updateBillingPartyValidator();
      });
      this.bookingForm.get('pickupDateTime')?.valueChanges.subscribe((pDate) => {
        if (pDate) {
          this.syncBookingServiceStartDateWithPickupDate(pDate);
        }
      });


      // Arrays start empty - no automatic initialization
    } catch (error) {
      console.error('Error initializing form:', error);
    }
  }

  private updateBookingRequestValidators(): void {
    const ctrl = this.bookingForm?.get('bookingRequestId');
    if (!ctrl) return;

    const isCnAddMode = this.fromPage === 'CN' && !this.isEditMode && !this.isViewMode;
    if (isCnAddMode) {
      // bookingRequestId is optional; when provided in CN add mode it will prefill data.
      ctrl.clearValidators();
    } else {
      ctrl.clearValidators();
      ctrl.setValue('', { emitEvent: false });
      this.isCnAddPrefilledFromBooking = false;
    }
    ctrl.updateValueAndValidity({ emitEvent: false });
  }

  onBookingRequestFilter(event: any): void {
    const searchTerm = (event?.filter ?? '').toString().trim();
    this.loadBookingRequestOptions(searchTerm);
  }

  onBookingRequestChange(event: any): void {
    const bookingRequestId = event?.value as string | null;
    if (!bookingRequestId) {
      this.isCnAddPrefilledFromBooking = false;
      return;
    }

    // Ensure the selected value is persisted (prefill logic may patch the form)
    this.bookingForm.patchValue({ bookingRequestId }, { emitEvent: false });
    this.prefillCnFromBookingRequest(bookingRequestId);
  }

  private loadBookingRequestOptions(searchTerm: string = ''): void {
    this.bookingRequestLoading = true;

    //get customer id from form to filter booking requests for that customer only
    const customerId = this.bookingForm.get('customerId')?.value;

    //selected customer get
    const selectedCustomer = this.customerOptions.find(opt => opt.value === customerId);

    if (!customerId) {
      this.bookingRequestOptions = [];
      this.bookingRequestLoading = false;
      return;
    }

    let payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: {
        customerId: { equals: customerId },
        brStatus: { codeValue: 'Confirmed' },
        gcId: { equals: null }
      },
    };

    if (selectedCustomer?.data?.multiCNAllowed) {
      delete payload.filters.gcId; // Remove gcId filter to allow fetching bookings with or without GC for multi-CN allowed customers
    }

    // Backend search by bookingNo (as requested)
    if (searchTerm) {
      payload.filters = { ...payload.filters, bookingNo: { contains: searchTerm } };
    }

    this.bookingService.getAllBookings(payload).subscribe({
      next: (response: any) => {
        const rows = response?.data?.data || [];
        this.bookingRequestOptions = rows
          .map((row: any) => {
            const label = row?.bookingNo || row?.brNo || row?.nameCode || row?.id || 'Unknown';
            return { label, value: row?.id, data: row };
          })
          .filter((opt: any) => !!opt.value);
        this.bookingRequestLoading = false;
      },
      error: () => {
        this.bookingRequestOptions = [];
        this.bookingRequestLoading = false;
      }
    });
  }

  private prefillCnFromBookingRequest(bookingRequestId: string): void {
    // Prefill uses existing booking dates which may be in the past; relax minDate constraints in CN-add mode.
    this.isCnAddPrefilledFromBooking = true;

    // Reuse existing prefill logic by loading Booking details via BookingService
    this.loadBookingForEdit({
      id: bookingRequestId,
      forceService: 'booking',
      statusInclude: 'brStatus',
      buildJobLegs: true
    });
  }

  private prefillCnAddFromInput(): void {
    const bookingRequestId = this.prefillBookingRequest?.id;
    if (!bookingRequestId) return;

    const bookingOption = {
      label: this.prefillBookingRequest?.bookingNo || bookingRequestId,
      value: bookingRequestId,
      data: this.prefillBookingRequest
    };
    this.bookingRequestOptions = [bookingOption];
    if (this.prefillBookingRequest?.customerId) {
      this.customerOptions = [{
        label: this.prefillBookingRequest?.customerName || this.prefillBookingRequest?.customerId,
        value: this.prefillBookingRequest.customerId,
        data: this.prefillBookingRequest
      }];
      this.bookingForm.patchValue({ customerId: this.prefillBookingRequest.customerId }, { emitEvent: false });
    }
    this.bookingForm.patchValue({ bookingRequestId }, { emitEvent: false });
    this.prefillCnFromBookingRequest(bookingRequestId);
  }

  onInstructionTypeahead(event: any): void {
    this.loadInstructionTypeOptions(event?.filter ?? '');
  }
  loadInstructionTypeOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'InstructionType' },
      select: { id: true, codeValue: true }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.instructionOptions.set((response?.data?.data || []).map((item: any) => ({
          label: item.codeValue || 'Unknown',
          value: item.id
        })));
      }, (error: any) => {
        this.instructionOptions.set([]);
      });
  }

  onInstructionTypeChange(event: any) {
    this.instructionNameOptions = [];
    this.selectedInstructionNameOption = null;
    // Clear the instruction name form value so the dropdown shows blank
    this.tempInstructionForm.patchValue({ instructionName: '', description: '' }, { emitEvent: false });
    // instructionName lazy-dropdown reloads automatically via instructionNameLazyPayload change
  }

  onInstructionNameOptionSelect(item: any): void {
    if (!item) return;
    this.tempInstructionForm.patchValue({ description: item?.description || '' }, { emitEvent: false });
  }

  onInstructionNameResponse(event: any): void {
    this.selectedInstructionNameOptions = event || [];
  }

  onInstructionnameTypeahead(event: any): void {
    // No-op: lazy-dropdown handles typeahead internally
  }


  loadRoleBasedSecuTypeOptions(): void {
    const endpoint = environment.baseUrls.api + this.endpoints.getRoleBasedDataSecurity; // Set this in your endpoints
    const payload: any = {
      sortBy: 'process.componentName',
      sortOrder: 'asc',
      include: {
        roleIds: { select: { roleId: true, role: { select: { id: true, nameCode: true, roleName: true } } } },
        process: true,
        subProcess: true,
      },
      filters: { process: { componentName: { equals: "Order Management" } }, subProcess: { componentName: { equals: "Booking Request" } } }
    };
    this.commonFunctionService.postApi(endpoint, payload)
      .subscribe((response: any) => {
        const fieldsList = response?.data?.data[0]?.field || [];
        const roleIds = response?.data?.data[0]?.roleIds?.map((item: any) => item.roleId) || [];
        const selectedRole = JSON.parse(localStorage.getItem('selectedRole')!!);
        if (roleIds.includes(selectedRole.roleId)) {
          fieldsList.forEach((field: any) => {
            if (this.canViewData.hasOwnProperty(field)) {
              this.canViewData[field] = true;
            }
          });
        }
      }, (error: any) => {

      });
  }

  onGcTypeTypeahead(event: any): void {
    this.loadGcTypeOptions(event?.filter ?? '');
  }
  loadGcTypeOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'CNType' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.gcTypeOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.codeValue || 'Unknown',
          value: item.id
        }));
      }, (error: any) => {
        this.gcTypeOptions = [];
      });
  }

  shipPointType: any = null;
  loadShipPointType(searchTerm: string = '', type: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'ShipPointType', codeValue: 'Consignor-Consignee' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.shipPointType = (response?.data?.data || []).map((item: any) => ({
          label: item.codeValue || 'Unknown',
          value: item.id
        }))[0];
        this.openAddConsignorConsigneeDialog(type);
      }, (error: any) => {
        this.shipPointType = null;
      });


  }

  private openAddConsignorConsigneeDialog(type: string): void {
    const typeId = this.shipPointType?.value;
    const typeLabel = this.shipPointType?.label;
    if (!typeId) {
      this.utilityService.showWarn(this.t('errorMessages.createShipPointType', 'Please Create a ShipPointType Consignor-Consignee first'));
      return;
    }
    this.initialValue = { typeId: typeId, type: { "codeValue": typeLabel, id: typeId }, customerId: this.bookingForm?.get('customerId')?.value };
    this.showAddConsignorConsigneeDialog = true;
    this.consignorConsigneeType = type;
  }

  private initializeOptions(): void {
    this.loadChargeTypeOptions();
    // Lazy-dropdown fields (customer, gcType, billingParty, consignor, consignee,
    // transportService, riskCover, vehicleType, articleCategory, article,
    // articleLocation, ghu, material, chargeType) no longer need page-load API calls
    // — they fetch on demand when the dropdown is opened.

    // this.loadShipPointType(); // needed for add-consignor/consignee popup
    this.loadServiceTypeOptions(); // booking service table (not lazy dropdown)
    // this.loadServiveTypeOptions(); // booking service table (not lazy dropdown)
    // Initialize contract options with "Select Customer First" message
    this.customerContractOptions = [
      { label: 'Select Customer First', value: '', disabled: true }
    ];
    this.consigneeOptions = [
      { label: 'Select Customer First', value: '', disabled: true }
    ];
    this.consignorOptions = [
      { label: 'Select Customer First', value: '', disabled: true }
    ];
    this.deliveryBranchOptions = [
      { label: 'Select Consignor First', value: '', disabled: true }
    ];
    this.servingBranchOptions = [
      { label: 'Select Consignee First', value: '', disabled: true }
    ];

    // Hazardous options
    this.hazardousOptions.set([
      { label: 'Yes', value: true },
      { label: 'No', value: false }
    ]);

    // Document Type Options (now loaded dynamically via API config)
    // this.documentTypeOptions and this.documentTypeOptionsConfig are set in the property initializer above

    // Packing type options (keeping for backward compatibility)
    this.packingTypeOptions = [
      { label: 'Box', value: 'Box' },
      { label: 'Pallet', value: 'Pallet' },
      { label: 'Carton', value: 'Carton' },
      { label: 'Bag', value: 'Bag' },
      { label: 'Basket', value: 'Basket' }
    ];

    // Instruction options
    // this.instructionOptions = [
    //   { label: 'Handle with Care', value: 'Handle with Care' },
    //   { label: 'Keep Dry', value: 'Keep Dry' },
    //   { label: 'This Side Up', value: 'This Side Up' },
    //   { label: 'Fragile', value: 'Fragile' },
    //   { label: 'Do Not Stack', value: 'Do Not Stack' }
    // ];

    // Load consignor and consignee options

  }

  // Common array management functions - These are now replaced by generic versions above
  // Keeping removeArrayItem as it's still used
  private removeArrayItem(array: FormArray, index: number, minItems: number = 1): void {
    if (array.length > minItems) {
      array.removeAt(index);
    }
  }

  private getFormGroupValues(control: any): any {
    const values: any = {};
    if (control instanceof FormGroup) {
      Object.keys(control.controls).forEach(key => {
        values[key] = control.get(key)?.value;
      });
    }
    return values;
  }

  private createFormGroup(values: any, validators: { [key: string]: any[] }): FormGroup {
    const group: { [key: string]: any } = {};
    Object.keys(values).forEach(key => {
      group[key] = new FormControl(values[key], validators[key] || []);
    });
    return this.fb.group(group);
  }

  private showSuccessMessage(message: string): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Success',
      detail: message
    });
  }

  private showErrorMessage(message: string): void {
    this.messageService.add({
      severity: 'error',
      summary: 'Validation Error',
      detail: message
    });
  }


  onChargeTypeChange(event: any): void {
    const selectedChargeTypeId = event.value;
    const selectedChargeType = this.chargeTypeOptions().find((opt: any) => opt.value === selectedChargeTypeId);

    if (selectedChargeType && selectedChargeType.data) {
      const gstRate = selectedChargeType.data?.hsnSacCode?.gstRate || 0;

      // Auto-fill tax rate
      this.tempChargeForm.patchValue({
        taxRate: gstRate
      });

      // Trigger tax calculation
      this.calculateTaxValue();
    }

    const includingChargeTypes = this.tempChargeForm.get('includingCharge')?.value;
    if (selectedChargeTypeId && Array.isArray(includingChargeTypes) && includingChargeTypes.includes(selectedChargeTypeId)) {
      this.showErrorMessage(this.t('info.chargeAlreadySelected', 'The same option cannot be selected in both Charge Type and Services Included.'));
      this.tempChargeForm.patchValue({ chargeTypeId: '' });
      this.selectedChargeTypeOption = null;
    }
  }
  // Charge management - Refactored to use common functions
  addCharge(): void {
    // When opening add charge, reset form and mark controls as untouched
    this.editingChargeIndex = -1;
    this.tempChargeForm.reset();
    Object.keys(this.tempChargeForm.controls).forEach(key => {
      this.tempChargeForm.get(key)?.markAsUntouched();
      this.tempChargeForm.get(key)?.setErrors(null);
    });
    this.selectedChargeTypeOption = null;
    this.addChargeCalculationListeners();
  }

  editCharge(index: number): void {
    this.editArrayItemGeneric(this.ChargeArray, this.tempChargeForm, index, 'Charge');
    this.editingChargeIndex = index;
    const charge = this.ChargeArray.at(index);
    this.selectedChargeTypeOption = charge.get('chargeTypeId')?.value
      ? { id: charge.get('chargeTypeId')?.value, nameCode: charge.get('chargeName')?.value }
      : null;
    this.addChargeCalculationListeners();
  }

  saveCharge(): void {
    // Mark all controls as touched to trigger validation
    Object.keys(this.tempChargeForm.controls).forEach(key => {
      this.tempChargeForm.get(key)?.markAsTouched();
    });

    // Ensure taxValue is auto-calculated before validation
    this.calculateTaxValue();

    // Only rely on Validators.min(1) for all except taxRate
    // taxRate can be 0 or more, but must not be null/undefined
    if (this.tempChargeForm.get('taxRate')?.value === null || this.tempChargeForm.get('taxRate')?.value === undefined) {
      this.showErrorMessage('Tax Rate is required.');
      return;
    }
    // If taxValue is auto-calculated and present, do not show required error
    if (this.tempChargeForm.get('taxValue')?.value === null || this.tempChargeForm.get('taxValue')?.value === undefined) {
      this.showErrorMessage('Tax Value is required.');
      return;
    }
    if (this.tempChargeForm.invalid) {
      this.showErrorMessage('Please fill all required charge fields before saving.');
      return;
    }
    const chargeTypeIdVal = this.tempChargeForm.get('chargeTypeId')?.value;
    const includingChargeVal = this.tempChargeForm.get('includingCharge')?.value;
    if (chargeTypeIdVal && Array.isArray(includingChargeVal) && includingChargeVal.includes(chargeTypeIdVal)) {
      this.showErrorMessage(this.t('info.chargeAlreadySelected', 'The same option cannot be selected in both Charge Type and Services Included.'));
      return;
    }
    // Check for duplicate by all required fields
    const requiredFields = ['chargeTypeId'];
    if (this.isDuplicateEntry(this.ChargeArray, requiredFields, this.tempChargeForm.value, this.editingChargeIndex)) {
      this.showErrorMessage('Duplicate charge entry not allowed.');
      return;
    }

    const selectedValue = this.tempChargeForm.get('chargeTypeId')?.value;
    const selectedOption = this.chargeTypeOptions().find((option: any) => option.value === selectedValue);

    const rateBasisSelected = this.tempChargeForm.get('rateBasisCode')?.value;
    const rateBasisOption = this.rateBasisCodeIdOptions().find((option: any) => option.value === rateBasisSelected);

    if (rateBasisOption && rateBasisOption.label) {
      this.tempChargeForm.patchValue({
        rateBasisName: rateBasisOption.label
      });
    }

    if (selectedOption && selectedOption.label) {
      this.tempChargeForm.patchValue({
        chargeName: selectedOption.label
      });
    }

    // Save the charge
    const validators = {
      chargeTypeId: [], chargeName: [], chargeRate: [, Validators.min(1)], isAutoPopulated: [],
      chargeable: [, Validators.min(1)], rateBasisCode: [], rateBasisName: [],
      chargeValue: [, Validators.min(1)], taxRate: [Validators.required],
      taxValue: [, Validators.min(0)], totalAmount: [, Validators.min(1)]
    };
    this.saveArrayItemGeneric(this.ChargeArray, this.tempChargeForm, this.editingChargeIndex, validators, 'Charge', 'editingChargeIndex');
  }

  cancelChargeEdit(): void {
    this.cancelArrayEditGeneric(this.tempChargeForm, 'editingChargeIndex', 'Charge');
  }

  removeCharge(index: number): void {
    this.removeArrayItem(this.ChargeArray, index, 1);
    this.displayChargeArray = this.ChargeArray.value;
  }

  calculateTotal(): void {
    const quantity = this.tempArticleForm.get('quantity')?.value || 0;
    const unitPrice = this.tempArticleForm.get('unitPrice')?.value || 0;
    const totalPrice = quantity * unitPrice;
    this.tempArticleForm.patchValue({ totalPrice }, { emitEvent: false });
  }

  addArticle(): void {
    this.editingArticleIndex = -1;
    this.tempArticleForm.reset();
    Object.keys(this.tempArticleForm.controls).forEach(key => {
      this.tempArticleForm.get(key)?.markAsUntouched();
      this.tempArticleForm.get(key)?.setErrors(null);
    });
    this.selectedArticleCategoryOption = null;
    this.selectedArticleOption = null;
    this.selectedArticleLocationOption = null;
    this.selectedCategoryId = '';
  }

  editArticle(index: number): void {
    let selectedArticle = this.ArticleArray.at(index);
    this.articleTypeOptions = [{ label: selectedArticle.get('articleName')?.value, value: selectedArticle.get('articleId')?.value }];
    this.articleCategoryOptions = [{ label: selectedArticle.get('categoryName')?.value, value: selectedArticle.get('articleCategoryId')?.value }];
    this.articleLocationOptions = [{ label: selectedArticle.get('locationName')?.value, value: selectedArticle.get('articleLocationId')?.value }];
    this.editArrayItemGeneric(this.ArticleArray, this.tempArticleForm, index, 'Article');
    this.editingArticleIndex = index;
    this.selectedCategoryId = selectedArticle.get('articleCategoryId')?.value || '';
    this.selectedArticleCategoryOption = selectedArticle.get('articleCategoryId')?.value
      ? { id: selectedArticle.get('articleCategoryId')?.value, codeValue: selectedArticle.get('categoryName')?.value }
      : null;
    this.selectedArticleOption = selectedArticle.get('articleId')?.value
      ? { id: selectedArticle.get('articleId')?.value, articleName: selectedArticle.get('articleName')?.value }
      : null;
    this.selectedArticleLocationOption = selectedArticle.get('articleLocationId')?.value
      ? { id: selectedArticle.get('articleLocationId')?.value, codeValue: selectedArticle.get('locationName')?.value }
      : null;
  }

  saveArticle(): void {
    // Mark all controls as touched to trigger validation
    Object.keys(this.tempArticleForm.controls).forEach(key => {
      this.tempArticleForm.get(key)?.markAsTouched();
    });

    const articleSelected = this.tempArticleForm.get('articleId')?.value;
    const articleOption = this.articleTypeOptions.find(option => option.value === articleSelected);

    const categorySelected = this.tempArticleForm.get('articleCategoryId')?.value;
    const categoryOption = this.articleCategoryOptions.find(option => option.value === categorySelected);

    const locationSelected = this.tempArticleForm.get('articleLocationId')?.value;
    const locationOption = this.articleLocationOptions.find(option => option.value === locationSelected);

    if (true) {
      this.tempArticleForm.patchValue({
        articleName: articleOption ? articleOption.label : '',
        categoryName: categoryOption ? categoryOption.label : '',
        locationName: locationOption ? locationOption.label : '',
      });
    }

    // Only rely on Validators.min(1) for all except taxRate
    // taxRate can be 0 or more, but must not be null/undefined
    if (this.tempArticleForm.get('articleId')?.value === null || this.tempArticleForm.get('articleId')?.value === undefined) {
      this.showErrorMessage('Article is required.');
      return;
    }
    // If taxValue is auto-calculated and present, do not show required error
    if (this.tempArticleForm.get('quantity')?.value === null || this.tempArticleForm.get('quantity')?.value === undefined) {
      this.showErrorMessage('Article Quantity is required.');
      return;
    }
    if (this.tempArticleForm.invalid) {
      this.showErrorMessage('Please fill all required charge fields before saving.');
      return;
    }
    // Check for duplicate by all required fields
    const requiredFields = ['articleId'];
    if (this.isDuplicateEntry(this.ArticleArray, requiredFields, this.tempArticleForm.value, this.editingArticleIndex)) {
      this.showErrorMessage('Duplicate charge entry not allowed.');
      return;
    }
    // Save the charge
    const validators = {
      articleId: [], quantity: [, Validators.min(1), Validators.pattern('^[0-9]*$')],
      unitPrice: [, Validators.min(1)], totalPrice: [, Validators.min(1)]
    };
    this.saveArrayItemGeneric(this.ArticleArray, this.tempArticleForm, this.editingArticleIndex, validators, 'Article', 'editingArticleIndex');
  }

  cancelArticleEdit(): void {
    this.cancelArrayEditGeneric(this.tempArticleForm, 'editingArticleIndex', 'Article');
  }

  removeArticle(index: number): void {
    this.removeArrayItem(this.ArticleArray, index, 1);
    this.displayArticleArray = this.ArticleArray.value;
  }

  // Instruction management - Refactored to use common functions
  addInstruction(): void {
    const defaultValues = { instructionType: '', instructionName: '', description: '', isAutoPopulated: false };
    this.editingInstructionIndex = -1;
    this.tempInstructionForm.reset(defaultValues);
    Object.keys(this.tempInstructionForm.controls).forEach(key => {
      this.tempInstructionForm.get(key)?.markAsUntouched();
      this.tempInstructionForm.get(key)?.setErrors(null);
    });
    this.selectedInstructionTypeOption = null;
    this.selectedInstructionNameOption = null;
    // Dynamically set required validators for manual instructions
    this.setInstructionValidators();
  }

  editInstruction(index: number): void {
    const instruction = this.instructionsArray.at(index);
    if (instruction.get('isAutoPopulated')?.value === true) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Cannot Edit',
        detail: 'Auto-populated instructions cannot be edited. You can add additional manual instructions.'
      });
      return;
    }
    this.editArrayItemGeneric(this.instructionsArray, this.tempInstructionForm, index, 'Instruction');
    this.editingInstructionIndex = index;
    // Seed lazy-dropdown display from stored label (no API needed)
    const instrType = instruction.get('instructionType')?.value;
    this.selectedInstructionTypeOption = instrType ? { codeValue: instrType } : null;
    // Seed instruction name lazy-dropdown display from stored label (no API needed)
    const instrName = instruction.get('instructionName')?.value;
    this.selectedInstructionNameOption = instrName ? { name: instrName } : null;
    // Dynamically set required validators for manual instructions
    this.setInstructionValidators();
  }

  saveInstruction(): void {
    // Object.keys(this.tempInstructionForm.controls).forEach(key => {
    //   this.tempInstructionForm.get(key)?.markAsTouched();
    // });
    // Dynamically set required validators for manual instructions
    if (this.tempInstructionForm.invalid) {
      return;
    }
    // Check for duplicate by all required fields
    const requiredFields = ['instructionType', 'instructionName'];
    if (this.isDuplicateEntry(this.instructionsArray, requiredFields, this.tempInstructionForm.value, this.editingInstructionIndex)) {
      this.showErrorMessage('Duplicate instruction entry not allowed.');
      return;
    }
    const validators = {
      instructionType: [], instructionName: [], description: [],
      isAutoPopulated: []
    };
    this.setInstructionValidators();
    this.saveArrayItemGeneric(this.instructionsArray, this.tempInstructionForm, this.editingInstructionIndex, validators, 'Instruction', 'editingInstructionIndex');
  }

  private setInstructionValidators(): void {
    const isManual = !this.tempInstructionForm.get('isAutoPopulated')?.value;
    if (isManual) {
      this.tempInstructionForm.get('instructionType')?.setValidators([Validators.required]);
      this.tempInstructionForm.get('instructionName')?.setValidators([Validators.required]);
    } else {
      this.tempInstructionForm.get('instructionType')?.clearValidators();
      this.tempInstructionForm.get('instructionName')?.clearValidators();
    }
    this.tempInstructionForm.get('instructionType')?.updateValueAndValidity();
    this.tempInstructionForm.get('instructionName')?.updateValueAndValidity();
  }

  cancelInstructionEdit(): void {
    this.cancelArrayEditGeneric(this.tempInstructionForm, 'editingInstructionIndex', 'Instruction');
  }

  removeInstruction(index: number): void {
    // Check if this is an auto-populated instruction
    const instruction = this.instructionsArray.at(index);
    if (instruction.get('isAutoPopulated')?.value === true) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Cannot Delete',
        detail: 'Auto-populated instructions cannot be deleted. They will be removed when you change the material selection.'
      });
      return;
    }

    this.removeArrayItem(this.instructionsArray, index, 1);
  }

  // Helper method to safely get form controls from shipment array
  getShipmentControl(shipment: any, controlName: string): FormControl {
    return shipment.get(controlName) as FormControl;
  }

  // Shipment detail management - Refactored to use common functions
  addShipmentDetail(): void {
    // When opening add goods, add a default entry and reset form
    const kgOpt = this.loadUomOptions().find((opt: any) =>
      String(opt.value).toUpperCase() === 'KG' || String(opt.label).toUpperCase() === 'KG'
    );
    const defaultKg = kgOpt ? kgOpt.value : 'KG';

    const cftOpt = this.volumeUomOptions().find((opt: any) =>
      String(opt.value).toUpperCase() === 'CFT' || String(opt.label).toUpperCase() === 'CFT'
    );
    const defaultCft = cftOpt ? cftOpt.value : 'CFT';

    const autoLabelSerials: string[] = [];

    const defaultValues = {
      ghuid: '', ghuDescription: '', ghuCode: '', ghuName: '', serialNo: '', quantity: 1, weight: null, totalWeight: 1,
      weightUom: defaultKg, volumeUom: defaultCft, dimensions: '', totalVolume: 1, materialId: '', goodsValue: null,
      hsnCode: '', materialGroup: '', isHazardous: false, labelSerials: autoLabelSerials
    };
    this.addArrayItemGeneric(this.tempShipmentForm, this.editingShipmentIndex, defaultValues, 'Shipment');
    this.editingShipmentIndex = -1;
    this.currentGhuSerials = [];
    this.currentLabelSerials = [];
    this.serialDialogQty = 1;
    this.editingShipmentRowForScan = null;
    this.tempShipmentForm.reset(defaultValues);
    Object.keys(this.tempShipmentForm.controls).forEach(key => {
      this.tempShipmentForm.get(key)?.markAsUntouched();
      this.tempShipmentForm.get(key)?.setErrors(null);
    });
    this.selectedGhuOption = null;
    this.selectedMaterialOption = null;
    // Reset local dimensions object
    this.dimensions = { length: 1, width: 1, height: 1 };
    // Ensure default 1x1x1 is captured even if user doesn't type into L/W/H inputs
    this.syncShipmentDimensionsToForm();
    // Show the add goods form (UI logic)
    this.displayShipmentDetailsArray = this.shipmentDetailsArray.value;
  }

  editShipmentDetail(index: number): void {
    // Patch all fields including isHazardous explicitly to ensure correct prefilling
    const shipment = this.shipmentDetailsArray.at(index);
    if (shipment) {
      const values = shipment.value;
      this.tempShipmentForm.patchValue({
        ghuid: values.ghuid ?? '',
        ghuDescription: values.ghuDescription ?? '',
        serialNo: values.serialNo ?? '',
        ghuName: values.ghuName ?? '',
        ghuCode: values.ghuCode ?? '',
        quantity: values.quantity ?? 1,
        weightUom: values.weightUom ?? '',
        weight: values.weight ?? null,
        totalWeight: values.totalWeight ?? null,
        volumeUom: values.volumeUom ?? '',
        dimensions: values.dimensions ?? '',
        totalVolume: values.totalVolume ?? null,
        materialId: values.materialId ?? '',
        material: values.material ?? null,
        goodsValue: values.goodsValue ?? null,
        hsnCode: values.hsnCode ?? '',
        materialGroup: values.materialGroup ?? '',
        isHazardous: values.isHazardous ?? false,
        serials: [[]],
        labelSerials: values.labelSerials ?? [],
      });
      this.editingShipmentIndex = index;
      // Set lazy-dropdown seeds for GHU and material edit-mode display
      this.selectedGhuOption = values.ghuid ? { id: values.ghuid, nameCode: values.ghuName } : null;
      const mat = values?.material;
      if (mat?.id) {
        this.selectedMaterialOption = mat;
        const optObj = { label: mat.nameCode, value: mat.id, data: mat };
        this.containsOptions.update(opts => {
          const idx = opts.findIndex((o: any) => o.value === mat.id);
          if (idx === -1) return [...opts, optObj];
          const updated = [...opts]; updated[idx] = optObj; return updated;
        });
      } else {
        this.selectedMaterialOption = null;
      }
      this.currentGhuSerials = Array.isArray(values.serialNo)
        ? values.serialNo.map((s: any) => typeof s === 'object' ? s.serialNo : s).filter(Boolean)
        : (typeof values.serialNo === 'string' ? values.serialNo.split(',').map((s: string) => s.trim()).filter(Boolean) : []);
      this.currentLabelSerials = Array.isArray(values.labelSerials || values.labels)
        ? (values.labelSerials || values.labels).map((s: any) => typeof s === 'object' ? (s.serialNo || s.labelNo) : s).filter(Boolean)
        : (typeof (values.labelSerials || values.labels) === 'string' ? (values.labelSerials || values.labels).split(',').map((s: string) => s.trim()).filter(Boolean) : []);
      this.serialDialogQty = values.quantity || 0;
      this.editingShipmentRowForScan = null;

      const dimensionsString = values.dimensions;
      if (dimensionsString) {
        this.parseDimensionsString(dimensionsString);
      } else {
        this.dimensions = { length: 1, width: 1, height: 1 };
      }

      // Keep derived fields consistent with parsed/default dimensions.
      this.syncShipmentDimensionsToForm();
    }
  }
  saveShipmentDetail(): void {
    Object.keys(this.tempShipmentForm.controls).forEach(key => {
      this.tempShipmentForm.get(key)?.markAsTouched();
    });
    if (this.tempShipmentForm.invalid) {
      this.showErrorMessage('Please fill all required goods fields before saving.');
      return;
    }
    const qty = this.tempShipmentForm.get('quantity')?.value || 0;
    const selectedGhu = this.ghuOptions().find((opt: any) => opt.value === this.tempShipmentForm.get('ghuid')?.value);
    const requiresSerial = selectedGhu?.data?.ghuCode?.serialNumber;

    if (requiresSerial && this.currentGhuSerials.length > 0 && this.currentGhuSerials.length !== qty) {
      this.showErrorMessage(
        `Serial numbers count (${this.currentGhuSerials.length}) must match quantity (${qty}). Please update serial numbers.`
      );
      return;
    }

    const selectedValue = this.tempShipmentForm.get('ghuid')?.value;
    const selectedOption = this.ghuOptions().find((option: any) => option.value === selectedValue);
    if (selectedOption?.label) {
      this.tempShipmentForm.patchValue({ ghuName: selectedOption.label });
    }

    const validators = { ghuid: [] };
    this.saveArrayItemGeneric(
      this.shipmentDetailsArray, this.tempShipmentForm,
      this.editingShipmentIndex, validators, 'Shipment', 'editingShipmentIndex'
    );
    this.displayShipmentDetailsArray = this.shipmentDetailsArray.value;
    this.currentGhuSerials = [];
    this.currentLabelSerials = [];
    this.serialDialogQty = 0;
    this.editingShipmentRowForScan = null;
    this.addChargetable();
  }

  cancelShipmentEdit(): void {
    this.cancelArrayEditGeneric(this.tempShipmentForm, 'editingShipmentIndex', 'Shipment');
    this.currentLabelSerials = [];
    this.editingShipmentRowForScan = null;
    this.displayShipmentDetailsArray = this.shipmentDetailsArray.value;
  }

  removeShipmentDetail(index: number): void {
    this.removeArrayItem(this.shipmentDetailsArray, index, 1);
    this.displayShipmentDetailsArray = this.shipmentDetailsArray.value;
    this.addChargetable();
  }

  // Invoice management - Refactored to use common functions
  addInvoice(): void {
    const defaultValues = { invoiceNumber: '', invoiceDate: null, value: null, eWaybill: null, expiryDate: null };
    this.editingInvoiceIndex = -1;
    this.tempInvoiceForm.reset(defaultValues);
    Object.keys(this.tempInvoiceForm.controls).forEach(key => {
      this.tempInvoiceForm.get(key)?.markAsUntouched();
      this.tempInvoiceForm.get(key)?.setErrors(null);
    });

  }

  editInvoice(index: number): void {
    // Patch: Ensure invoiceDate and expiryDate are set as Date objects
    const invoiceGroup = this.invoiceArray.at(index);
    const invoiceValue = invoiceGroup.value;
    let patchValue = { ...invoiceValue };
    if (invoiceValue.invoiceDate) {
      patchValue.invoiceDate = typeof invoiceValue.invoiceDate === 'string' || typeof invoiceValue.invoiceDate === 'number'
        ? new Date(invoiceValue.invoiceDate)
        : invoiceValue.invoiceDate;
    }
    if (invoiceValue.expiryDate) {
      patchValue.expiryDate = typeof invoiceValue.expiryDate === 'string' || typeof invoiceValue.expiryDate === 'number'
        ? new Date(invoiceValue.expiryDate)
        : invoiceValue.expiryDate;
    }
    this.tempInvoiceForm.patchValue(patchValue);
    this.editingInvoiceIndex = index;
  }

  saveInvoice(): void {
    // Mark all controls as touched to trigger validation
    Object.keys(this.tempInvoiceForm.controls).forEach(key => {
      this.tempInvoiceForm.get(key)?.markAsTouched();
    });
    // Validate required fields
    if (this.tempInvoiceForm.invalid) {
      this.showErrorMessage('Please fill all required invoice fields before saving.');
      return;
    }
    // Check for duplicate by all required fields (excluding current index)
    const requiredFields = ['invoiceNumber'];
    if (this.isDuplicateEntry(this.invoiceArray, requiredFields, this.tempInvoiceForm.value, this.editingInvoiceIndex)) {
      this.showErrorMessage('Duplicate invoice entry not allowed.');
      return;
    }

    const validators = {
      invoiceNumber: [Validators.required], invoiceDate: [Validators.required],
      value: [Validators.required], eWaybill: [], expiryDate: []
    };
    this.saveArrayItemGeneric(this.invoiceArray, this.tempInvoiceForm, this.editingInvoiceIndex, validators, 'Invoice', 'editingInvoiceIndex');
  }

  cancelInvoiceEdit(): void {
    this.cancelArrayEditGeneric(this.tempInvoiceForm, 'editingInvoiceIndex', 'Invoice');
  }

  removeInvoice(index: number): void {
    this.removeArrayItem(this.invoiceArray, index, 1);
    this.displayInvoiceArray = this.invoiceArray.value;
  }

  // Document management
  addDocument(): void {
    this.editingDocumentIndex = -1;
    this.tempDocumentForm.reset();

  }

  editDocument(index: number): void {
    this.editingDocumentIndex = index;
    const document = this.documentsArray.at(index);
    this.tempDocumentForm.patchValue({
      documentName: document.get('documentName')?.value,
      documentType: document.get('documentType')?.value,
      description: document.get('description')?.value,
    });
  }

  saveDocument(): void {
    if (this.tempDocumentForm.valid) {
      const formData = this.tempDocumentForm.value;

      if (this.editingDocumentIndex === -1) {
        // Add new document
        this.documentsArray.push(this.fb.group({
          documentName: [formData.documentName,],
          documentType: [formData.documentType,],
          fileUpload: [formData.fileUpload],
          description: [formData.description],
        }));
      } else if (this.editingDocumentIndex !== null) {
        // Edit existing document
        const documentControl = this.documentsArray.at(this.editingDocumentIndex);
        documentControl.patchValue({
          documentName: formData.documentName,
          documentType: formData.documentType,
          description: formData.description
        });
      }

      this.cancelDocumentEdit();
    }
  }

  cancelDocumentEdit(): void {
    this.editingDocumentIndex = null;
    this.tempDocumentForm.reset();
  }


  onFileUpload(event: any, controlName: string): void {
    const file = event.target.files[0];
    if (file) {
      this.tempDocumentForm.patchValue({
        [controlName]: file
      });
    }
  }

  // File utility methods
  getFileSize(file: File): string {
    if (!file) return '';

    const bytes = file.size;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';

    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  }

  downloadDocument(document: any): void {
    // Implementation for document download
    // You can implement actual download logic here
  }

  // Document preview methods
  previewDocument(document: FormGroup): void {
    this.previewedDocument = document;
    this.documentPreviewVisible = true;

    // Load text file content if it's a text file
    const file = document.get('fileUpload')?.value;
    if (file && this.isTextFile(file)) {
      this.loadTextFileContent(file);
    }
  }

  closeDocumentPreview(): void {
    this.documentPreviewVisible = false;
    this.previewedDocument = null;
    this.textFileContent = '';
  }

  isPDFFile(file: File): boolean {
    return file && file.type === 'application/pdf';
  }

  isTextFile(file: File): boolean {
    return file && (
      file.type === 'text/plain' ||
      file.type === 'text/html' ||
      file.type === 'text/css' ||
      file.type === 'text/javascript' ||
      file.name.endsWith('.txt') ||
      file.name.endsWith('.html') ||
      file.name.endsWith('.css') ||
      file.name.endsWith('.js')
    );
  }


  getDocumentPreviewUrl(file: File): string {
    if (!file) return '';
    return URL.createObjectURL(file);
  }

  loadTextFileContent(file: File): void {
    const reader = new FileReader();
    reader.onload = (e) => {
      this.textFileContent = e.target?.result as string || '';
    };
    reader.readAsText(file);
  }



  getMaterialMasterLabel(value: string): string {
    return this.containsLabelMap().get(String(value)) ?? this.getLabelFromOptions(value, this.containsOptions());
  }


  getContainsLabel(value: string): string {

    const materialOption = this.containsLabelMap().get(String(value));
    if (materialOption) return materialOption;

    return value;
  }

  getGHULabel(value: string): string {
    return this.ghuLabelMap().get(String(value)) ?? this.getLabelFromOptions(value, this.ghuOptions());
  }

  getPackingTypeLabel(value: string): string {
    return this.getLabelFromOptions(value, this.packingTypeOptions);
  }

  getLabel(value: string, options: any[]): string {
    return this.getLabelFromOptions(value, options);
  }

  getUOMIdLabel(value: string): string {
    return this.rateBasisLabelMap().get(String(value)) ?? this.getLabelFromOptions(value, this.rateBasisCodeIdOptions());
  }

  getHazardousLabel(value: any): string {
    return this.hazardousLabelMap().get(value) ?? this.hazardousLabelMap().get(String(value)) ?? this.getLabelFromOptions(value, this.hazardousOptions());
  }

  getInstructionTypeLabel(value: any): string {
    if (value && typeof value === 'object' && value.codeValue) {
      return this.instructionLabelMap().get(String(value.codeValue)) ?? this.getLabelFromOptions(value.codeValue, this.instructionOptions());
    }
    return this.instructionLabelMap().get(String(value)) ?? this.getLabelFromOptions(value, this.instructionOptions());
  }

  getTransportServiceTypeLabel(value: string): string {
    return this.bookingServiceLabelMap().get(String(value)) ?? this.getLabelFromOptions(value, this.BookingServiceOptions());
  }

  getChargeTypeLabel(chargeTypeId: string): string {
    return this.chargeTypeLabelMap().get(String(chargeTypeId)) ?? this.getLabelFromOptions(chargeTypeId, this.chargeTypeOptions());
  }

  getArticleTypeLabel(articleId: string): string {
    return this.getLabelFromOptions(articleId, this.articleTypeOptions);
  }

  // Step navigation
  nextStep(): void {
    let next = this.currentStep + 1;
    while (next <= this.totalSteps) {
      const step = this.steps[next - 1];
      if (!step || this.isTabVisible(step.tabKey || '')) break;
      next++;
    }
    if (next <= this.totalSteps) {
      this.goToStep(next);
    }
  }

  previousStep(): void {
    if (this.currentStep > 1) {
      let targetStep = this.currentStep - 1;
      while (targetStep > 0) {
        const step = this.steps[targetStep - 1];
        if (!step || this.isTabVisible(step.tabKey || '')) break;
        targetStep--;
      }
      if (targetStep < 1) targetStep = 1;
      this.goToStep(targetStep);
    }
  }

  onStepChange(event: any): void {
    const targetStep = event.index + 1;
    this.goToStep(targetStep);
  }

  hasUnsavedRowEdit(): boolean {
    return this.editingShipmentIndex !== null ||
           this.editingArticleIndex !== null ||
           this.editingChargeIndex !== null ||
           this.editingInstructionIndex !== null ||
           this.editingInvoiceIndex !== null ||
           this.editingDocumentIndex !== null;
  }

  cancelAllActiveRowEdits(): void {
    if (this.editingShipmentIndex !== null) this.cancelShipmentEdit();
    if (this.editingArticleIndex !== null) this.cancelArticleEdit();
    if (this.editingChargeIndex !== null) this.cancelChargeEdit();
    if (this.editingInstructionIndex !== null) this.cancelInstructionEdit();
    if (this.editingInvoiceIndex !== null) this.cancelInvoiceEdit();
    if (this.editingDocumentIndex !== null) this.cancelDocumentEdit();
  }

  private hasUnsavedChanges(): boolean {
    // Check if main form is dirty
    if (this.bookingForm.dirty) {
      return true;
    }
    // Check if any FormArray is dirty (items added, edited, or deleted)
    const formArrays = [
      this.ChargeArray,
      this.ArticleArray,
      this.instructionsArray,
      this.shipmentDetailsArray,
      this.invoiceArray,
      this.documentsArray,
      this.bookingServiceArray
    ];

    return formArrays.some(array => array && array.dirty);
  }

  goToStep(step: number): void {
    if (step < 1 || step > this.totalSteps || step === this.currentStep) {
      return;
    }

    if (this.hasUnsavedRowEdit()) {
      this.confirmationService.confirm({
        message: this.t('dialogs.unsavedRowDataNavigateAway', 'Row data is not saved. Do you want to navigate away?'),
        header: this.t('dialogs.unsavedChanges', 'Unsaved Changes'),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.t('buttons.yes', 'Yes'),
        rejectLabel: this.t('buttons.no', 'No'),
        accept: () => {
          this.cancelAllActiveRowEdits();
          this.currentStep = step;
          this.scrollToTop();
        },
        reject: () => {
          // Keep user on the current step with editable row
        }
      });
      this.cdr.detectChanges();
      return;
    }

    this.currentStep = step;
    this.scrollToTop();
  }

  allowNavigation = false;
  private isShowingUnsavedDialog = false;
  private pendingNavigationResolver: ((allow: boolean) => void) | null = null;

  private showUnsavedChangesConfirmation(): Promise<boolean> {
    if (this.allowNavigation || this.isBookingSubmitted || this.isViewMode) {
      return Promise.resolve(true);
    }

    if (!this.hasUnsavedRowEdit() && !this.hasUnsavedChanges()) {
      return Promise.resolve(true);
    }

    if (this.isShowingUnsavedDialog) {
      return new Promise<boolean>((resolve) => {
        const prev = this.pendingNavigationResolver;
        this.pendingNavigationResolver = (allow: boolean) => {
          if (prev) prev(allow);
          resolve(allow);
        };
      });
    }

    this.isShowingUnsavedDialog = true;

    return new Promise<boolean>((resolve) => {
      this.pendingNavigationResolver = resolve;

      const message = this.hasUnsavedRowEdit()
        ? this.t('dialogs.unsavedRowDataNavigateAway', 'Row data is not saved. Do you want to navigate away?')
        : this.t('dialogs.unsavedChangesNavigateAway', 'You have unsaved changes. Do you want to navigate away?');

      this.confirmationService.confirm({
        message,
        header: this.t('dialogs.unsavedChanges', 'Unsaved Changes'),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.t('buttons.yes', 'Yes'),
        rejectLabel: this.t('buttons.no', 'No'),
        accept: () => {
          this.isShowingUnsavedDialog = false;
          this.allowNavigation = true;
          this.cancelAllActiveRowEdits();
          const resolver = this.pendingNavigationResolver;
          this.pendingNavigationResolver = null;
          if (resolver) resolver(true);
        },
        reject: () => {
          this.isShowingUnsavedDialog = false;
          this.allowNavigation = false;
          const resolver = this.pendingNavigationResolver;
          this.pendingNavigationResolver = null;
          if (resolver) resolver(false);
        }
      });

      this.cdr.detectChanges();
    });
  }

  canDeactivate(): Promise<boolean> | boolean {
    if (this.allowNavigation || this.isBookingSubmitted || this.isViewMode) {
      return true;
    }

    if (!this.hasUnsavedRowEdit() && !this.hasUnsavedChanges()) {
      return true;
    }

    return this.showUnsavedChangesConfirmation();
  }

  @HostListener('window:popstate', ['$event'])
  onPopState(event: PopStateEvent): void {
    if (this.allowNavigation || this.isBookingSubmitted || this.isViewMode) {
      return;
    }

    if (this.hasUnsavedRowEdit() || this.hasUnsavedChanges()) {
      // Restore URL immediately so browser doesn't leave before confirmation
      window.history.pushState(null, '', window.location.href);

      this.showUnsavedChangesConfirmation().then((allowed) => {
        if (allowed) {
          window.history.back();
        }
      });
    }
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.allowNavigation && !this.isBookingSubmitted && !this.isViewMode && (this.hasUnsavedRowEdit() || this.hasUnsavedChanges())) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  private validateCurrentStep(): boolean {
    const currentStepFields = this.getStepFields(this.currentStep);
    let isValid = true;

    currentStepFields.forEach(fieldName => {
      const control = this.bookingForm.get(fieldName);
      if (control && control.invalid) {
        control.markAsTouched();
        isValid = false;
      }
    });

    if (!isValid) {
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please fill all required fields in the current step'
      });
    }

    return isValid;
  }

  private validateStepsUpTo(targetStep: number): boolean {
    for (let step = 1; step < targetStep; step++) {
      const stepFields = this.getStepFields(step);
      let stepValid = true;

      stepFields.forEach(fieldName => {
        const control = this.bookingForm.get(fieldName);
        if (control && control.invalid) {
          stepValid = false;
        }
      });

      if (!stepValid) {
        this.messageService.add({
          severity: 'error',
          summary: 'Validation Error',
          detail: `Please complete step ${step} before proceeding`
        });
        return false;
      }
    }
    return true;
  }

  private getStepFields(step: number): string[] {
    const stepFields: { [key: number]: string[] } = {
      1: ['bookingRequestId', 'customerPRRef', 'gcDate', 'gcTypeId', 'brDateTime', 'customerName', 'customerCode', 'customerId', 'transportServiceTypeId', 'transportSubService', 'vehicleTypeId', 'BookingService', 'consignorId', 'consignorCode', 'consignorName', 'consignorAddress', 'consigneeId', 'consigneeName', 'consigneeCode', 'consigneeEmail', 'consigneeMobile', 'consigneeAddress', 'customerContractId', 'edd', 'dropByConsignor', 'pickupByConsignee', 'rdd', 'riskCoverId', 'pickupDateTime', 'isHazardous', 'isContracted', 'isWalkinCustomer', 'riskCoverAmount', 'loadWeight', 'loadWeightUom', 'remarks', 'BookingService', 'servingBranchId', 'deliveryBranchId', 'bookingBranchId'],
      2: [], // Article List
      3: ['shipmentDetails', 'instructions'], // Goods info and instructions
      4: ['Charge', 'invoice', 'documents'], // Charges, invoice, documents
      5: [], // Booking Execution Plan
      6: [] // BR/CN
    };
    return stepFields[step] || [];
  }

  // Form submission
  onSubmit(): void {
    // const dropByConsignor = this.bookingForm.get('dropByConsignor')?.value;
    // if (dropByConsignor && (!this.ArticleArray.length || !this.shipmentDetailsArray.length)) {
    //   this.utilityService.showWarn(this.t('validation.dropByConsignorRequiresItems', 'At least one article and goods info item is required when Drop By Consignor is selected.'));
    //   return;
    // }

    if (this.bookingForm.valid) {
      // Form is complete and valid, submit directly
      this.submitBookingRequest();
    } else {
      // Form is incomplete and user hasn't confirmed
      this.confirmationService.confirm({
        message: 'Form is incomplete. Do you want to submit anyway?',
        header: 'Submit Incomplete Form',
        icon: 'pi pi-exclamation-triangle',
        accept: () => {
          this.submitBookingRequest();
        }
      });
    }
  }
  // Utility to recursively clean null/empty/undefined from objects/arrays
  cleanDeep(obj: any, isFieldVisible: (key: string) => boolean): any {
    if (Array.isArray(obj)) {
      return obj
        .map(item => this.cleanDeep(item, isFieldVisible))
        .filter(item =>
          item !== null &&
          item !== undefined &&
          !(typeof item === 'string' && item.trim() === '') &&
          (typeof item !== 'object' || Array.isArray(item) || Object.keys(item).length > 0)
        );
    } else if (obj && typeof obj === 'object') {
      return Object.keys(obj).reduce((acc, key) => {
        const value = this.cleanDeep(obj[key], isFieldVisible);
        if (
          value !== null &&
          value !== undefined &&
          !(typeof value === 'string' && value.trim() === '') &&
          (typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length > 0) &&
          isFieldVisible(key)
        ) {
          acc[key] = value;
        }
        return acc;
      }, {} as any);
    }
    return obj;
  }
  private submitBookingRequest(isDraft: boolean = false, step?: number): void {
    // Validate service network is resolved before saving or submitting (BR and CN)
    if (!this.transportServiceNetwork?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.serviceNetworkRequired', 'Service Network is required. Please select a valid service and sub-service combination.')
      );
      return;
    }

    // const jobTablePayload = this.serviceJobsEmbeddedComponentRef.getJobTablePayload();

    const formValue = this.bookingForm.getRawValue();
    // Recursively convert all Date objects in formValue to ISO strings before cleaning
    function convertDates(obj: any): any {
      // If it's a File or Blob, return as-is (do not copy/clone)
      if (obj instanceof File || obj instanceof Blob) {
        return obj;
      }
      if (Array.isArray(obj)) {
        return obj.map(convertDates);
      } else if (obj && typeof obj === 'object') {
        const newObj: any = {};
        for (const key of Object.keys(obj)) {
          const val = obj[key];
          if (val instanceof Date) {
            newObj[key] = val.toISOString();
          } else {
            newObj[key] = convertDates(val);
          }
        }
        return newObj;
      }
      return obj;
    }
    const formValueWithDates = convertDates(formValue);

    // Prepare documents metadata array for JSON payload
    const filesToSend: { file: File | Blob, name: string, meta: any }[] = [];
    const documentsMeta: any[] = [];


    (formValueWithDates.documents || []).forEach((doc: any, idx: number) => {
      const docVal = doc.value ? doc.value : doc;
      const { fileUpload, ...meta } = docVal;
      documentsMeta.push(meta); // Always include metadata
      let realFile = null;

      if (fileUpload) {
        if (fileUpload instanceof File || fileUpload instanceof Blob) {
          realFile = fileUpload;
        } else if (fileUpload.originalFile) {
          if (fileUpload?.id) {
            meta.id = fileUpload?.id; // Preserve existing document ID if present
          }
          // Accept any object with name and size as a File (robust check)
          const f = fileUpload.originalFile;
          if ((typeof f === 'object') && f.name && f.size) {
            realFile = f;
          }
        }
      }
      if (realFile) {
        filesToSend.push({ file: realFile, name: docVal.documentName || `document_${idx}`, meta });
      }
    });

    // Remove documents from payload since files/filesMeta already carry the info
    const { documents, ...payloadRest } = formValueWithDates;

    // Remove prePrinted from shipmentDetails as per requirements
    if (payloadRest.shipmentDetails && Array.isArray(payloadRest.shipmentDetails)) {
      payloadRest.shipmentDetails.forEach((detail: any) => {
        if (detail.hasOwnProperty('prePrinted')) {
          delete detail.prePrinted;
        }
      });
    }

    // Remove keys with empty string, null, undefined, or empty array, and only include visible fields
    const payload = this.cleanDeep(payloadRest, this.isFieldVisible.bind(this));

    const rawForm = this.bookingForm.getRawValue();
    const fieldsToEnsure = [
      'customerContractId',
      'edd',
      'bookingBranchId',
      'servingBranchId',
      'deliveryBranchId',
      'brStatusId',
      'gcStatusId'
    ];
    fieldsToEnsure.forEach(field => {
      const val = formValueWithDates[field] ?? rawForm[field];
      if (val !== null && val !== undefined && val !== '') {
        if (field === 'brStatusId' && this.fromPage === 'CN') return;
        if (field === 'gcStatusId' && this.fromPage === 'BR') return;
        payload[field] = val;
      }
    });

    // Shipment rows are saved as-is (no per-row unit conversion).
    // Conversion to MT/CFT is done only for root-level totals and bookingJobs.
    const hasShipments = Array.isArray(payload.shipmentDetails) && payload.shipmentDetails.length > 0;
    const loadWeightVal = Number(payload.loadWeight ?? formValueWithDates.loadWeight ?? this.bookingForm.get('loadWeight')?.value ?? 0);
    const loadWeightUomVal = payload.loadWeightUom ?? formValueWithDates.loadWeightUom ?? this.bookingForm.get('loadWeightUom')?.value;

    let convertedTotalWeight = hasShipments
      ? this.roundToDecimals(
        payload.shipmentDetails.reduce((sum: number, s: any) =>
          sum + this.convertWeightToMt(Number(s.totalWeight) || 0, s.weightUom), 0), 3)
      : 0;

    if ((!convertedTotalWeight || !hasShipments) && loadWeightVal && loadWeightUomVal) {
      convertedTotalWeight = this.roundToDecimals(this.convertWeightToMt(loadWeightVal, loadWeightUomVal), 3);
    }
    const convertedTotalVolume = Array.isArray(payload.shipmentDetails)
      ? this.roundToDecimals(
        payload.shipmentDetails.reduce((sum: number, s: any) =>
          sum + this.convertVolumeToCft(Number(s.totalVolume) || 0, s.volumeUom), 0), 3)
      : 0;

    payload.bookingJobs = this.bookingJobs.length ? this.bookingJobs : [];

    // if (this.fromPage === 'CN') {
    //   payload.bookingJobs = payload.bookingJobs.filter((job: any) => job.jobType === 'TRANSPORT');
    //   payload.bookingJobs.length && payload.bookingJobs.forEach((job: any, index: number) => job.sequence = index + 1);
    //   payload.bookingJobs.length && (payload.bookingJobs[0].status = 'Due');
    // }

    if (this.fromPage === 'CN' && !this.gcId && this.isCnAddPrefilledFromBooking) {
      delete payload.BookingService;
      delete payload.bookingJobs;
    }


    if (this.transportServiceNetwork?.id) {
      payload.serviceNetworkId = this.transportServiceNetwork?.id;
    }

    payload.BookingService = this.bookingServiceArray.value || [];
    if (!isDraft) {
      payload.submit = true;
    }

    if (this.fromPage === 'CN') {
      delete payload.brStatusId;
      delete payload.customerPRRef;
      delete payload.brDateTime;
      if (!this.isEditMode) {
        delete payload.gcStatusId;
      }
    } else {
      delete payload.gcStatusId;
      delete payload.gcType;
      delete payload.gcDate;
      if (!this.isEditMode) {
        delete payload.brStatusId;
      }
    }

    let startDate: any = null;
    let endDate: any = null;
    payload.BookingService?.length && payload.BookingService.forEach((service: any) => {
      if (service.startDate) {
        startDate = service.startDate;
      }
      if (service.endDate) {
        endDate = service.endDate;
      }
    });

    payload.bookingJobs && payload.bookingJobs.length && payload.bookingJobs.forEach((job: any) => {
      job.totalPackages = this.getTotalGoodsQuantity() || 0;
      job.totalWeight = convertedTotalWeight;
      job.totalVolume = convertedTotalVolume;
      job.startDate = startDate;
      job.endDate = endDate;
      job.totalDistance = this.getTotalDistance() || 0;
    });

    payload.totalWeight = convertedTotalWeight;
    payload.totalVolume = convertedTotalVolume;
    payload.totalPackages = this.getTotalGoodsQuantity();
    payload.totalDistance = this.getTotalDistance();

    if (!payload.bookingJobs.length) {
      this.utilityService.showError('Please add at least one job.');
      return;
    }

    // Prepare FormData: main form as JSON, documents as binary, and metadata for each file
    const formData = new FormData();
    formData.append('data', JSON.stringify(payload));
    filesToSend.forEach((item, idx) => {
      // Use documentNumber as unique ID if available, otherwise generate a UUID
      const uniqueId = item.meta.id || item.meta.documentNumber;
      // Use the real file name for backend
      const fileName = item.file instanceof File ? item.file.name : 'unnamed_blob';
      formData.append('files', item.file, `${uniqueId}_${fileName}`);
      formData.append(`filesMeta`, JSON.stringify({ ...item.meta, uniqueId }));
    });
    // Add filesInfo key with deleted and retained document info
    // Only include retained documents on edit, not on create


    if (this.isEditMode && this.bookingId) {
      const bookingObservable = this.fromPage === 'CN'
        ? this.cnManagementService.updateCNManagement(this.bookingId, formData)
        : this.bookingService.updateBooking(this.bookingId, formData);

      bookingObservable.subscribe({
        next: (response: any) => {
          if (response) {
            this.isBookingSubmitted = true;
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: `${this.fromPage} request updated successfully!`
            });
            if (this.embeddedMode) {
              this.submitSuccess.emit(response);
              return;
            }
            setTimeout(() => {
              if (this.fromPage === 'CN') {
                if (step) {
                  this.router.navigate(['operations/booking_request/create'], {
                    info: {
                      master: 'CN',
                      initialValue: response?.data,
                      returnUrl: this.router.url
                    },
                    queryParams: {
                      mode: 'edit',
                      id: response?.data?.id,
                      fromPage: 'CN',
                      step: step
                    }
                  });
                } else {
                  this.router.navigate(['/operations/consignment']);
                }
              } else {
                if (step) {
                  this.router.navigate(['operations/booking_request/create'], {
                    info: {
                      master: 'BR',
                      initialValue: response?.data,
                      returnUrl: this.router.url
                    },
                    queryParams: {
                      mode: 'edit',
                      id: response?.data?.id,
                      fromPage: 'BR',
                      step: step
                    }
                  });
                } else {
                  this.router.navigate(['/operations/booking_request']);
                }
              }
            }, 10);
          } else {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: `Failed to update ${this.fromPage} request`
            });
          }
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: `Failed to update ${this.fromPage} request. Please try again.`
          });
        }
      });
    } else {
      // Create new booking (FormData)

      const bookingObservable = this.fromPage === 'CN'
        ? this.cnManagementService.createCNManagement(formData)
        : this.bookingService.createBooking(formData);

      bookingObservable.subscribe({
        next: (response: any) => {
          if (response) {
            this.isBookingSubmitted = true;
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: `${this.fromPage} request submitted successfully!`
            });
            if (this.embeddedMode) {
              this.submitSuccess.emit(response);
              return;
            }
            setTimeout(() => {
              if (this.fromPage === 'CN') {
                if (step) {
                  this.router.navigate(['operations/booking_request/create'], {
                    info: {
                      master: 'CN',
                      initialValue: response?.data,
                      returnUrl: this.router.url
                    },
                    queryParams: {
                      mode: 'edit',
                      id: response?.data?.id,
                      fromPage: 'CN',
                      step: step
                    }
                  });
                } else {
                  this.router.navigate(['/operations/consignment']);
                }
              } else {
                if (step) {
                  this.router.navigate(['operations/booking_request/create'], {
                    info: {
                      master: 'BR',
                      initialValue: response?.data,
                      returnUrl: this.router.url
                    },
                    queryParams: {
                      mode: 'edit',
                      id: response?.data?.id,
                      fromPage: 'BR',
                      step: step
                    }
                  });
                } else {
                  this.router.navigate(['/operations/booking_request']);
                }
              }
            }, 10);
          } else {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: response || `Failed to submit ${this.fromPage} request`
            });
          }
        },
        error: (error) => {
          console.error(`Error submitting ${this.fromPage} request:`, error);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: `Failed to submit ${this.fromPage} request. Please try again.`
          });
        }
      });
    }
  }


  onQtyWeightchange(): void {
    const quantity = this.tempShipmentForm.get('quantity')?.value;
    const weight = this.tempShipmentForm.get('weight')?.value;

    if (quantity != null && weight != null) {
      const totalWeight = parseFloat((quantity * weight).toFixed(3));
      this.tempShipmentForm.get('totalWeight')?.setValue(totalWeight, { emitEvent: false });
    } else {
      this.tempShipmentForm.get('totalWeight')?.setValue(null, { emitEvent: false });
    }
    this.serialDialogQty = quantity || 0;

    this.syncShipmentDimensionsToForm();
  }

  // Helper methods for summary display

  getTotalDistance(): number {
    let totalDistance = 0;
    if (this.bookingJobs && this.bookingJobs.length > 0) {
      this.bookingJobs?.forEach((job: any) => {
        totalDistance += job.distance || 0;
      });
    }
    return totalDistance;
  }

  getTotalWeight(): number {
    let totalWeight = 0;
    if (this.shipmentDetailsArray && this.shipmentDetailsArray.length > 0) {
      this.shipmentDetailsArray.controls.forEach((control: any) => {
        totalWeight += control.get('totalWeight')?.value || 0;
      });
    }
    return totalWeight;
  }

  getTotalVolume(): number {
    const shipmentRows = (this.shipmentDetailsArray?.value || []) as Array<any>;
    const totalVolumeCft = shipmentRows.reduce((sum, row) => {
      const rowTotalVolume = Number(row?.totalVolume ?? 0);
      return sum + this.convertVolumeToCft(rowTotalVolume, row?.volumeUom);
    }, 0);
    return this.roundToDecimals(totalVolumeCft, 3);
  }

  getTotalGoodsValue(): number {
    let totalValue = 0;
    if (this.shipmentDetailsArray && this.shipmentDetailsArray.length > 0) {
      this.shipmentDetailsArray.controls.forEach((control: any) => {
        totalValue += control.get('goodsValue')?.value || 0;
      });
    }
    return totalValue;
  }

  getTotalWeightTonSummary(): number {
    const shipmentRows = (this.shipmentDetailsArray?.value || []) as Array<any>;
    let totalWeightMt = shipmentRows.reduce((sum, row) => {
      const rowTotalWeight = Number(row?.totalWeight ?? 0);
      return sum + this.convertWeightToMt(rowTotalWeight, row?.weightUom);
    }, 0);
    if (!totalWeightMt || shipmentRows.length === 0) {
      const loadWeight = Number(this.bookingForm?.get('loadWeight')?.value ?? 0);
      const loadWeightUom = this.bookingForm?.get('loadWeightUom')?.value;
      if (loadWeight && loadWeightUom) {
        totalWeightMt = this.convertWeightToMt(loadWeight, loadWeightUom);
      }
    }
    return this.roundToDecimals(totalWeightMt, 3);
  }

  getTotalVolumeCftSummary(): number {
    const shipmentRows = (this.shipmentDetailsArray?.value || []) as Array<any>;
    const totalVolumeCft = shipmentRows.reduce((sum, row) => {
      const rowTotalVolume = Number(row?.totalVolume ?? 0);
      return sum + this.convertVolumeToCft(rowTotalVolume, row?.volumeUom);
    }, 0);
    return this.roundToDecimals(totalVolumeCft, 3);
  }

  getTotalDistanceKmSummary(): number {
    return this.roundToDecimals(Number(this.getTotalDistance() || 0), 3);
  }

  getTotalGoodsQuantity(): number {
    let totalQuantity = 0;
    if (this.shipmentDetailsArray && this.shipmentDetailsArray.length > 0) {
      this.shipmentDetailsArray.controls.forEach((control: any) => {
        totalQuantity += control.get('quantity')?.value || 0;
      });
    }
    return totalQuantity;
  }

  getTotalInvoiceValue(): number {
    let totalValue = 0;
    if (this.invoiceArray && this.invoiceArray.length > 0) {
      this.invoiceArray.controls.forEach((control: any) => {
        totalValue += control.get('value')?.value || 0;
      });
    }
    return totalValue;
  }

  saveAsDraft(): void {
    this.submitBookingRequest(true);
  }

  // Helper methods for review step
  getFormCompletionStatus(): { completed: number; total: number; percentage: number } {
    const controls = this.bookingForm?.controls;
    const totalFields = Object.keys(controls)?.length;
    let completedFields = 0;

    Object.keys(controls).forEach(key => {
      const control = controls[key];
      if (control instanceof FormArray) {
        // For array fields, consider them complete if they have items or are optional
        if (key === 'Charge' || key === 'instructions' || key === 'shipmentDetails' || key === 'invoice') {
          // These arrays are optional, so consider them complete
          completedFields++;
        } else if (control?.length > 0) {
          // Other arrays are complete if they have items
          completedFields++;
        }
      } else if (control.value !== null && control.value !== '' && control.value !== false) {
        // For regular fields, check if they have values
        completedFields++;
      }
    });

    return {
      completed: completedFields,
      total: totalFields,
      percentage: Math.round((completedFields / totalFields) * 100)
    };
  }

  // Helper method to check if a field is required - Refactored to use common function
  isFieldRequired(fieldName: string): boolean {
    return this.isFieldRequiredGeneric(this.bookingForm, fieldName);
  }

  // Helper method to check if a temp form field is required - Refactored to use common function
  isTempFieldRequired(formGroup: FormGroup, fieldName: string): boolean {
    return this.isFieldRequiredGeneric(formGroup, fieldName);
  }

  /** Sets or clears Required validator on vehicleTypeId based on its current UI visibility */
  updateVehicleTypeIdValidator(): void {
    const control = this.bookingForm?.get('vehicleTypeId');
    if (!control) return;
    if (this.isFieldVisible('vehicleTypeId')) {
      if (!control.hasValidator(Validators.required)) {
        control.setValidators([Validators.required]);
        control.updateValueAndValidity({ emitEvent: false });
      }
    } else {
      if (control.hasValidator(Validators.required)) {
        control.clearValidators();
        control.updateValueAndValidity({ emitEvent: false });
      }
    }
  }

  /** Sets or clears Required validator on billingPartyId based on fromPage and dropByConsignor flag */
  updateBillingPartyValidator(): void {
    const control = this.bookingForm?.get('billingPartyId');
    if (!control) return;

    const dropByConsignor = !!this.bookingForm?.get('dropByConsignor')?.value;
    const isRequired = this.fromPage === 'CN' || dropByConsignor;

    if (isRequired) {
      if (!control.hasValidator(Validators.required)) {
        control.setValidators([Validators.required]);
        control.updateValueAndValidity({ emitEvent: false });
      }
    } else {
      if (control.hasValidator(Validators.required)) {
        control.clearValidators();
        control.updateValueAndValidity({ emitEvent: false });
      }
    }
  }

  /** Returns list of visible invalid required fields for the validation error popup */
  getValidationErrors(): { field: string; errorType: string; message: string }[] {
    const errors: { field: string; errorType: string; message: string }[] = [];
    const fieldLabels: Record<string, string> = {
      customerPRRef: this.t('label.customerRef', 'Customer Ref#'),
      brDateTime: this.t('label.bookingRequestDate', 'Booking Request Date'),
      gcDate: this.t('label.cnDate', 'CN Date'),
      gcTypeId: this.t('label.cnType', 'CN Type'),
      customerId: this.t('label.customer', 'Customer'),
      transportServiceTypeId: this.t('label.transportServiceType', 'Transport Service Type'),
      transportSubService: this.t('label.transportSubService', 'Transport Sub Service'),
      consignorId: this.t('label.consignor', 'Consignor'),
      consigneeId: this.t('label.consignee', 'Consignee'),
      customerContractId: this.t('label.customerContract', 'Customer Contract'),
      billingPartyId: this.t('label.billingParty', 'Billing Party'),
      edd: this.t('label.edd', 'EDD'),
      rdd: this.t('label.rdd', 'RDD'),
      riskCoverId: this.t('label.riskCover', 'Risk Cover'),
      servingBranchId: this.t('label.servingBranch', 'Serving Branch'),
      deliveryBranchId: this.t('label.deliveryBranch', 'Delivery Branch'),
      bookingBranchId: this.t('label.bookingBranch', 'Booking Branch'),
      vehicleTypeId: this.t('label.vehicleType', 'Vehicle Type'),
      pickupDateTime: this.t('label.pickupDateTime', 'Pickup Date Time'),
      loadWeight: this.t('label.loadWeight', 'Load Weight'),
      loadWeightUom: this.t('label.loadWeightUom', 'Load Weight UOM'),
    };

    const controls = this.bookingForm.controls;
    for (const key of Object.keys(controls)) {
      const control = controls[key];
      if (!control.invalid || !control.errors) continue;
      if (!this.isFieldVisible(key)) continue;
      const label = fieldLabels[key] ?? key;
      const errs = control.errors;

      if (errs['required']) {
        errors.push({ field: label, errorType: 'Required', message: `${label} is required` });
      }
      if (errs['maxlength']) {
        errors.push({ field: label, errorType: 'Max Length', message: `${label} must be at most ${errs['maxlength'].requiredLength} characters` });
      }
      if (errs['minlength']) {
        errors.push({ field: label, errorType: 'Min Length', message: `${label} must be at least ${errs['minlength'].requiredLength} characters` });
      }
      if (errs['min']) {
        errors.push({ field: label, errorType: 'Min Value', message: `${label} must be at least ${errs['min'].min}` });
      }
      if (errs['max']) {
        errors.push({ field: label, errorType: 'Max Value', message: `${label} must be at most ${errs['max'].max}` });
      }
      if (errs['pattern']) {
        errors.push({ field: label, errorType: 'Pattern', message: `${label} has an invalid format` });
      }
      if (errs['email']) {
        errors.push({ field: label, errorType: 'Email', message: `${label} must be a valid email address` });
      }
    }

    // Check service network separately (not a form control)
    if (!this.transportServiceNetwork?.id) {
      errors.push({
        field: this.t('label.serviceNetwork', 'Service Network'),
        errorType: 'Required',
        message: this.t('errorMessages.serviceNetworkRequired', 'Service Network is required. Please select a valid service and sub-service combination.')
      });
    }

    return errors;
  }

  private scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Upload BR via XLS
  uploadBRViaXLS(): void {
    // TODO: Implement file upload functionality
    this.messageService.add({
      severity: 'info',
      summary: 'Upload Feature',
      detail: 'XLS upload functionality will be implemented soon.'
    });
  }

  onCustomerDropdownTypeahead(event: any): void {
    this.loadCustomerOptions(event?.filter ?? '');
  }

  // Centralized function for loading customer options (typeahead or initial)
  private loadCustomerOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.customer; // Adjust if needed
    // Only use 'filters' for typeahead, do not send 'filter'
    const payload: any = {
      page: 1,
      limit: 50,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      include: { country: { select: { id: true, name: true, code: true } } },
    };
    if (searchTerm) {
      payload.filters = { name: { contains: searchTerm } };
    }
    // Remove 'filter' if present (defensive, in case of previous code)
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'name', payload)
      .subscribe((response: any) => {
        this.customerOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        console.error('Error loading customers:', error);
        this.customerOptions = [];
      });
  }

  onVehicleTypeDropdownTypeahead(event: any): void {
    this.loadVehicleTypeOptions(event?.filter ?? '');
  }

  private loadVehicleTypeOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.vehicleType;
    const payload: any = {
      page: 1,
      limit: 50,
      sortBy: 'vehicleType',
      sortOrder: 'asc',
    };

    if (searchTerm) {
      payload.filters = { vehicleType: { contains: searchTerm } };
    }

    if (payload.filter) {
      delete payload.filter;
    }

    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'vehicleType', payload)
      .subscribe((response: any) => {
        this.vehicleTypeOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.vehicleType,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        console.error('Error loading vehicle types:', error);
        this.vehicleTypeOptions = [];
      });
  }

  private ensureVehicleTypeOptionLoaded(vehicleTypeId: string): void {
    if (!vehicleTypeId) return;
    if (this.vehicleTypeOptions?.some(opt => opt.value === vehicleTypeId)) return;

    const endpoint = environment.baseUrls.api + this.endpoints.vehicleType;
    const payload: any = {
      page: 1,
      limit: 1,
      sortBy: 'vehicleType',
      sortOrder: 'asc',
      filters: { id: { equals: vehicleTypeId } }
    };

    this.commonFunctionService.typeaheadDropdown(endpoint, '', 'vehicleType', payload)
      .subscribe((response: any) => {
        const item = (response?.data?.data || [])[0];
        if (!item) return;

        this.vehicleTypeOptions = [
          { label: item.vehicleType, value: item.id, data: item },
          ...(this.vehicleTypeOptions || [])
        ];
      });
  }
  // Typeahead handler and loader for Transport Sub Service
  onTransportSubServiceIdTypeahead(event: any): void {
    const transportServiceTypeId = this.bookingForm?.get('transportServiceTypeId')?.value;
    if (transportServiceTypeId) {
      this.loadTransportSubServiceIdOptions(transportServiceTypeId, event?.filter ?? '');
    } else {
      this.transportSubServiceIdOptions = [];
    }
  }
  loadTransportSubServiceIdOptions(transportServiceTypeId: string, searchTerm: string = ''): void {
    if (!transportServiceTypeId) {
      this.transportSubServiceIdOptions = [];
      return;
    }
    const endpoint = environment.baseUrls.api + this.endpoints.subService;
    const payload: any = {
      sortBy: 'name',
      sortOrder: 'asc',
      filters: {
        serviceMasterId: { equals: transportServiceTypeId }
      },
      include: { JobMaster: true, serviceMaster: true }
    };
    if (searchTerm) {
      payload.filters.name = { contains: searchTerm };
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'name', payload)
      .subscribe((response: any) => {
        this.transportSubServiceIdOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.name || item.label || item.codeValue,
          value: item.id || item.value,
          data: item
        }));
        this.transportSubServiceIdOptions?.forEach(item => item?.JobMaster?.sort((a: any, b: any) => a.sequence - b.sequence));
      }, (error: any) => {
        this.transportSubServiceIdOptions = [];
      });
  }
  onTransportServiceTypeChange(event: any): void {
    const selectedId = event?.value || event;
    this.selectedTransportServiceTypeId = selectedId;
    if (this.bookingForm) {
      this.bookingForm.get('transportSubService')?.setValue(null);
    }
    this.transportSubServiceIdOptions = [];
    if (selectedId) {
      this.loadTransportSubServiceIdOptions(selectedId);
    }
  }

  onConsignorDropdownTypeahead(event: any, type: string): void {
    this.loadConsignorConsigneeOptions(event?.filter ?? '', type);
  }

  // Centralized function for loading consignor options (typeahead or initial)
  private loadConsignorConsigneeOptions(searchTerm: string = '', type: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.getShippoints;
    const customerId = this.bookingForm.get('customerId')?.value;

    const payload: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: {
        type: { codeValue: 'Consignor-Consignee' }
      }
    };

    // Add customer filter if customer is selected
    if (customerId) {
      payload.filters.customerId = customerId;
    }

    if (searchTerm) {
      payload.filters = { ...payload.filters, nameCode: { contains: searchTerm } };
    }

    payload.include = {
      state: { select: { name: true } },
      city: {
        "select": {
          "name": true,
          "clientWiseCity": {
            "select": {
              "pickupBranch": {
                "select": { "nameCode": true, id: true }
              },
              "deliveryBranch": {
                "select": { "nameCode": true, id: true }
              }
            }
          }
        }
      },
      postalCode: { select: { code: true } },
      type: { select: { codeValue: true } }
    }

    if (payload.filter) {
      delete payload.filter;
    }

    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'name', payload)
      .subscribe((response: any) => {
        if (type === 'consignor') {
          this.consignorOptions = (response?.data?.data || []).map((item: any) => ({
            label: item?.nameCode || item?.contactPerson || 'Unknown',
            value: item?.id,
            data: item
          }));
        } else if (type === 'consignee') {
          this.consigneeOptions = (response?.data?.data || []).map((item: any) => ({
            label: item?.nameCode || item?.contactPerson || 'Unknown',
            value: item?.id,
            data: item
          }));
        } else {
          this.consigneeOptions = this.consignorOptions = (response?.data?.data || []).map((item: any) => ({
            label: item?.nameCode || item?.contactPerson || 'Unknown',
            value: item?.id,
            data: item
          }));
        }
      }, (error: any) => {
        if (type === 'consignor') {
          this.consignorOptions = [];
        } else if (type === 'consignee') {
          this.consigneeOptions = [];
        } else {
          this.consigneeOptions = this.consignorOptions = [];
        }
      });
  }
  // Typeahead handler for the consignee dropdown
  onConsigneeDropdownTypeahead(event: any, type: string): void {
    this.loadConsignorConsigneeOptions(event?.filter ?? '', type);
  }


  // Handle consignor selection and auto-fill address
  onConsignorChange(event: any): void {
    const selectedOption = this.consignorOptions.find(opt => opt.value === event.value);
    if (!selectedOption) {
      this.consignorId = null;
      this.buildBookingJobs();
      return;
    }

    if (selectedOption.value === this.consigneeId) {
      this.showErrorMessage('Consignor and Consignee cannot be the same.');
      this.bookingForm.controls['consignorId'].setValue(null);
      this.consignorId = null;
      return;
    }
    if (selectedOption && selectedOption.data) {
      this.bookingForm.patchValue({
        consignorName: selectedOption.label,
        consignorId: selectedOption.value,
        consignorCode: selectedOption.data.code,
        consignorAddress: this.getFormattedAddress(selectedOption.data),
        consignorEmail: selectedOption.data.contactEmail,
        consignorMobile: selectedOption.data.contactPhone,
      });
      this.consignorCity = selectedOption?.data?.name || selectedOption?.data?.city?.name || '';
      this.consignorId = selectedOption?.value || null;
      // Reverse: Reload serving branch options (origin) when consignor changes
      this.loadServingBranchOptions();
      this.addChargetable();
      this.fetchJobLegs();
    }
  }

  assignLegsToJobs(jobs: any[], legs: any[]): any[] {
    if (!jobs.length || !legs.length) return jobs;

    // Sort jobs by sequence (do not mutate original)
    const sortedJobs = [...jobs].sort((a, b) => a.sequence - b.sequence);

    // First and last legs
    const firstLeg = legs[0];
    const lastLeg = legs.at(-1);

    // Middle legs
    const middleLegs = legs.slice(1, -1);

    // Assign legs
    sortedJobs[0].legs = [firstLeg];                // lowest sequence
    sortedJobs[sortedJobs.length - 1].legs = [lastLeg]; // highest sequence

    // If middle job exists, assign remaining legs
    if (sortedJobs.length > 2) {
      sortedJobs[1].legs = middleLegs;              // sequence 2
    }
    return sortedJobs;
  }


  resetLegMaster(data: any) {
    data.forEach((service: any) => {
      service.SubService?.forEach((subService: any) => {
        if (subService.legMaster?.length) {
          subService.legMaster = [];
        }
      });
    });
  }

  onPickupDateSelect(event: any): void {
    this.patchEDDFromPickupDateTime();
    this.syncBookingServiceStartDateWithPickupDate(event);
  }

  syncBookingServiceStartDateWithPickupDate(pickupDate?: any): void {
    if (this.isReadOnly) return;
    const pDate = pickupDate || this.bookingForm?.get('pickupDateTime')?.value;
    if (!pDate || !this.bookingServiceArray) return;
    this.bookingServiceArray.controls.forEach((ctrl, idx) => {
      const isEditable = this.isServiceStartDateEditable(idx);
      if (isEditable) {
        const currentStart = ctrl.get('startDate')?.value;
        if (!currentStart) {
          ctrl.get('startDate')?.setValue(new Date(pDate), { emitEvent: false });
        }
      }
    });
  }

  patchEDDFromPickupDateTime(): void {
    const pickupDateTime = this.bookingForm.get('pickupDateTime')?.value;
    if (pickupDateTime && this.hoursToAdd) {
      const eddDate = new Date(pickupDateTime);
      eddDate.setHours(eddDate.getHours() + this.hoursToAdd);
      this.bookingForm.get('edd')?.setValue(eddDate);
      this.bookingForm.get('rdd')?.setValue(eddDate);
    }
  }


  prepareAllServicesSelection(dontRebuild?: boolean): void {
    const network = this.transportServiceNetwork?.network;
    const jobs: any[] = this.transportServiceNetwork?.subServiceType?.JobMaster || [];

    this.hoursToAdd = network?.length && (network.length * 24 + (network?.reduce((sum: number, leg: any) => sum + (leg?.transitTime || 0), 0) || 0));

    if (!dontRebuild) {
      this.resetLegMaster(this.serviceJobsData);
      if (this.bookingJobs && Array.isArray(this.bookingJobs) && this.bookingJobs.length) {
        this.bookingJobs.splice(0, this.bookingJobs.length, ...this.bookingJobs.filter(x => x?.jobType !== 'TRANSPORT'));
      }
      this.patchEDDFromPickupDateTime();
    }

    if (!this.transportServiceNetwork?.id || !network?.length) return;

    const pickupAndDelivery = !!this.transportServiceNetwork?.pickupAndDelivery;

    const getJob = (path: string) =>
      jobs.find(j =>
        path
          .split('.')
          .reduce((obj, key) => obj?.[key], j)
      );

    const linehaulJob = getJob('jobName.linehaul');
    const padJob = getJob('jobName.pickupAndDelivery');
    const pickupJobMaster = getJob('jobName.pickup');
    const deliveryJobMaster = getJob('jobName.delivery');

    const serviceName =
      this.transportServiceNetwork.serviceType?.serviceName?.codeValue ||
      this.transportServiceNetwork.serviceType?.serviceName?.nameCode ||
      '';

    const subServiceName = this.transportServiceNetwork.subServiceType?.name || '';

    const dropByConsignor = this.bookingForm.get('dropByConsignor')?.value;
    const pickupByConsignee = this.bookingForm.get('pickupByConsignee')?.value;

    // ================= LINEHAUL =================
    if (!pickupAndDelivery && linehaulJob?.id) {
      network.forEach((job: any) => {
        Object.assign(job, {
          jobType: 'TRANSPORT',
          jobName: 'Linehaul',
          legBehavior: 'Linehaul',
          serviceName,
          subServiceName,
          mandatory: true,
          ...(linehaulJob || {})
        });
        job.jobName.sequence = structuredClone(linehaulJob?.jobName?.sequence);
        job.jobName = job?.jobName?.nameCode || job?.jobName;
      });
    }

    // base clones (avoid repeated structuredClone calls)
    const baseJob = network[0];
    let pickupAndDeliveryJob = structuredClone(baseJob);
    let pickupJob = structuredClone(baseJob);
    let deliveryJob = structuredClone(network[network.length - 1]);

    // ================= PICKUP & DELIVERY =================
    if (pickupAndDelivery && padJob?.id) {
      Object.assign(pickupAndDeliveryJob, {
        jobType: 'TRANSPORT',
        jobName: 'Pickup and Delivery',
        legBehavior: 'Pickup and Delivery',
        serviceName,
        subServiceName,
        from: pickupAndDeliveryJob.from || structuredClone(pickupJob.from),
        to: pickupAndDeliveryJob.to || this.consigneeCity,
        jobLocation:
          this.servingBranchOptions.find(opt =>
            opt.value === this.bookingForm.get('servingBranchId')?.value
          )?.label || '',
        transitTime: 0,
        mandatory: true,
        ...(padJob || {}),
      });
      pickupAndDeliveryJob.jobName.sequence = structuredClone(pickupAndDeliveryJob?.jobName?.sequence);
      pickupAndDeliveryJob.jobName =
        pickupAndDeliveryJob?.jobName?.nameCode || pickupAndDeliveryJob?.jobName;
    }

    // ================= PICKUP =================
    if (!dropByConsignor && this.consignorCity && !pickupAndDelivery && pickupJobMaster?.id) {
      Object.assign(pickupJob, {
        jobName: 'Pickup',
        legBehavior: 'Pickup',
        from: this.consignorCity,
        transitTime: 0,
        ...(pickupJobMaster || {}),
        to: structuredClone(baseJob.from),
        googleKm: 0,
      });

      pickupJob.jobName.sequence = structuredClone(pickupJob?.jobName?.sequence);
      pickupJob.jobName = pickupJob?.jobName?.nameCode || pickupJob?.jobName;
    }

    // ================= DELIVERY =================
    if (!pickupByConsignee && this.consigneeCity && !pickupAndDelivery && deliveryJobMaster?.id) {
      Object.assign(deliveryJob, {
        jobName: 'Delivery',
        legBehavior: 'Delivery',
        from: structuredClone(deliveryJob.to),
        to: this.consigneeCity,
        transitTime: 0,
        ...(deliveryJobMaster || {}),
        googleKm: 0
      });
      deliveryJob.jobName.sequence = structuredClone(deliveryJob?.jobName?.sequence);
      deliveryJob.jobName = deliveryJob?.jobName?.nameCode || deliveryJob?.jobName;
    }

    // ================= APPLY TO SERVICE STRUCTURE =================
    this.serviceJobsData.forEach(service => {
      service?.SubService?.forEach((sub: any) => {
        const match =
          this.selectedSubServiceId.includes(sub.id) &&
          this.transportServiceNetwork.subServiceId === sub.id &&
          service.id === this.selectedServiceId;

        if (!match) return;

        let legMaster = [...(network || [])];

        if (!dropByConsignor && this.consignorCity && !pickupAndDelivery) {
          legMaster = [pickupJob, ...legMaster];
        }

        if (!pickupByConsignee && this.consigneeCity && !pickupAndDelivery) {
          legMaster.push(deliveryJob);
        }

        if (pickupAndDelivery) {
          legMaster = [pickupAndDeliveryJob];
        }

        sub.legMaster = legMaster;
      });
    });

    if (!dontRebuild) {
      this.buildBookingJobs();
    }
  }

  buildBookingJobs(): void {
    const rows: any[] = [];
    let rowId = 0;
    const servingBranchName = this.servingBranchOptions.find(opt => opt.value === this.bookingForm.get('servingBranchId')?.value)?.label || '';
    const deliveryBranchName = this.deliveryBranchOptions.find(opt => opt.value === this.bookingForm.get('deliveryBranchId')?.value)?.label || '';
    this.bookingServiceArray.value.forEach((selected: any) => {
      const service = this.serviceJobsData.find(s => s.id === selected.serviceId);
      if (!service) return;
      const serviceName = service.serviceName?.nameCode || service.serviceName || '';
      const subService = service.SubService?.find((sub: any) => sub.id === selected.subServiceId);
      if (!subService) return;
      const subServiceName = subService.name || '';
      // const allJobs = Array.isArray(subService.legMaster) && subService.legMaster.length > 0 ? subService.legMaster : (Array.isArray(subService.JobMaster) ? subService.JobMaster : []);

      const allJobs = [
        ...(Array.isArray(subService.legMaster) ? subService.legMaster : []),
        ...(Array.isArray(subService.JobMaster)
          ? subService.JobMaster.filter(
            (job: any) =>
              !subService.legMaster?.some(
                (leg: any) => leg.id === job.id
              )
          )
          : [])
      ];

      const selectedJobs = allJobs.filter((job: any) => selected.bookingServiceJob.includes(job.id));
      selectedJobs?.sort((a: any, b: any) => (a?.sequence ?? 0) - (b?.sequence ?? 0))
        ?.forEach((job: any) => {
          if (job?.TaskMaster && Array.isArray(job.TaskMaster)) {
            job.TaskMaster.sort((a: any, b: any) => (a?.sequence ?? 0) - (b?.sequence ?? 0));
          }
        });

      selectedJobs?.forEach((job: any, jobIdx: number) => {
        const legBehavior = job.legBehavior;
        const jobType = job.jobType;
        if (!(jobType === 'TRANSPORT' && !legBehavior)) {
          rows.push({
            id: rowId++,
            serviceName,
            subServiceName,
            from: job.from || '',
            to: job.to || '',
            mode: job.mode || '',
            jobId: job.id || '',
            distance: job.totalDistance || job.googleKm || 0,
            transitTime: job.transitTime || 0,
            descriptions: job.descriptions || '',
            jobName: job.jobName?.nameCode || job.jobName || '',
            legBehavior: job.legBehavior || '',
            jobType: job.jobType || '',
            jobLocation: job.jobName?.jobLocation || job?.jobLocation || '',
            sequence: jobIdx + 1,
            mandatory: job.mandatory ?? false,
            bookingTask: Array.isArray(job.TaskMaster) ? job.TaskMaster : [],
            tasksCount: Array.isArray(job.TaskMaster) ? job.TaskMaster.length : 0
          });
        }
      });
    });
    let sequence = 1;
    rows.forEach(b => {
      b.sequence = sequence++;
      b.status = 'Not_Due';
      if (b.sequence === 1) {
        b.status = 'Due';
      }
    });
    this.bookingJobs = rows;
  }

  onCheckboxNeedPickupChange(): void {
    this.updateBillingPartyValidator();
    this.fetchJobLegs();
  }

  onCheckboxPickupByConsigneeChange(): void {
    this.fetchJobLegs();
  }

  private getNetworkLegLookupFilters(): { serviceId: string; subServiceId: { in: string[] }; consignorId: string; consigneeId: string } | null {
    const formServiceId = this.bookingForm.get('transportServiceTypeId')?.value;
    const formSubServiceIds = this.bookingForm.get('transportSubService')?.value;

    const serviceId = this.selectedServiceId || formServiceId;
    const subServiceValues = Array.isArray(this.selectedSubServiceId) && this.selectedSubServiceId.length
      ? this.selectedSubServiceId
      : (Array.isArray(formSubServiceIds) ? formSubServiceIds : []);
    const subServiceIds = subServiceValues.filter((id: any) => typeof id === 'string' && !!id);

    const consignorId = this.consignorId || this.bookingForm.get('consignorId')?.value;
    const consigneeId = this.consigneeId || this.bookingForm.get('consigneeId')?.value;

    if (!serviceId || !subServiceIds.length || !consignorId || !consigneeId) {
      return null;
    }

    return {
      serviceId,
      subServiceId: { in: subServiceIds },
      consignorId,
      consigneeId
    };
  }

  fetchJobLegs(dontRefresh?: boolean): void {
    this.transportServiceNetwork = {};
    const lookupFilters = this.getNetworkLegLookupFilters();
    if (!lookupFilters) {
      return;
    }

    this.selectedServiceId = lookupFilters.serviceId;
    this.selectedSubServiceId = lookupFilters.subServiceId.in;
    this.consignorId = lookupFilters.consignorId;
    this.consigneeId = lookupFilters.consigneeId;

    let payload: any = {
      filters: {
        serviceId: lookupFilters.serviceId,
        subServiceId: lookupFilters.subServiceId,
        consignorId: lookupFilters.consignorId,
        consigneeId: lookupFilters.consigneeId,
        network: { some: {} }
      },
      include: {
        "serviceType": {
          include: {
            "serviceName": true
          }
        },
        "subServiceType": {
          include: {
            "JobMaster": {
              include: {
                TaskMaster: true,
                jobName: true,
              }
            }
          }
        },
        "network": true
      }
    }

    this.operationService.getServiceNetwork(payload).subscribe((response: any) => {
      if (response && response?.data?.data?.length > 0) {
        this.transportServiceNetwork = response?.data?.data[0] || {};
        if (!this.transportServiceNetwork.network || this.transportServiceNetwork.network.length == 0) {
          this.utilityService.showWarn('No network leg found for the selected service and sub-service.');
        }
        this.prepareAllServicesSelection(dontRefresh);
      }
    }, (error: any) => {
      console.error('Error fetching service network:', error);
    });

  }

  onServiceChange(event: any): void {
    this.selectedServiceId = event.value;
    this.fetchJobLegs();
    this.removeAllReadOnly();
    this.buildBookingJobs();
    this.addChargetable();
  }

  removeAllReadOnly(): void {
    for (let i = this.bookingServiceArray.length - 1; i >= 0; i--) {
      if (this.bookingServiceArray.at(i).value.isReadOnly) {
        this.bookingServiceArray.removeAt(i);
      }
    }
  }

  onSubServiceChange(event: any): void {
    const selectedSubServiceIds = event.value; // This is now an array

    this.selectedSubServiceId = selectedSubServiceIds; // Store the array
    this.fetchJobLegs();

    // Remove all existing readonly items first (optional - depends on your requirements)
    for (let i = this.bookingServiceArray.length - 1; i >= 0; i--) {
      if (this.bookingServiceArray.at(i).value.isReadOnly) {
        this.bookingServiceArray.removeAt(i);
      }
    }

    // Add or update for each selected sub-service
    selectedSubServiceIds.forEach((subServiceId: any) => {
      const index = this.bookingServiceArray.value.findIndex((item: any) => {
        return item.isReadOnly === true && item.subServiceId === subServiceId;
      });

      if (index !== -1) {
        // Update existing entry
        this.bookingServiceArray.at(index).patchValue({
          serviceId: this.selectedServiceId,
          subServiceId: subServiceId,
          bookingServiceJob: [],
          isReadOnly: true
        }, { emitEvent: false });
        this.onAdditionalSubServiceChange(index, false);
      } else {
        // Add new entry
        this.addBookingService({
          serviceId: this.selectedServiceId,
          subServiceId: subServiceId,
          bookingServiceJob: [],
          isReadOnly: true
        });
        const idx = this.bookingServiceArray.value.length - 1;
        this.onAdditionalSubServiceChange(idx, false);
      }
    });
    this.buildBookingJobs();
    this.addChargetable();
  }

  onBookingJobsUpdated(newList: any[]) {
    this.bookingJobs = [...newList];
  }

  onRefreshJobDetails() {
    this.loadBookingForEdit();
  }

  get isBookingConfirmed(): boolean {
    if (this.fromPage === 'CN') {
      return this.gcStatus === 'Confirmed' || this.brStatus === 'Confirmed';
    }
    return this.brStatus === 'Confirmed';
  }

  switchToEditMode(): void {
    if (this.isBookingConfirmed) {
      return;
    }
    this.isViewMode = false;
    this.isEditMode = true;
    this.isReadOnly = false;

    if (this.bookingForm) {
      this.bookingForm.enable({ emitEvent: false });
      this.updateBookingRequestValidators();
      this.bookingForm.updateValueAndValidity();
    }

    if (this.tempArticleForm) {
      this.tempArticleForm.enable({ emitEvent: false });
    }
    if (this.tempShipmentForm) {
      this.tempShipmentForm.enable({ emitEvent: false });
      this.tempShipmentForm.get('totalVolume')?.disable({ emitEvent: false });
      this.tempShipmentForm.get('materialGroup')?.disable({ emitEvent: false });
    }
    if (this.tempChargeForm) {
      this.tempChargeForm.enable({ emitEvent: false });
    }
    if (this.tempInstructionForm) {
      this.tempInstructionForm.enable({ emitEvent: false });
    }
    if (this.tempInvoiceForm) {
      this.tempInvoiceForm.enable({ emitEvent: false });
    }
    if (this.tempDocumentForm) {
      this.tempDocumentForm.enable({ emitEvent: false });
    }

    if (!this.embeddedMode) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { mode: 'edit' },
        queryParamsHandling: 'merge'
      });
    }

    this.rebuildSteps();
    this.loadBookingForEdit();
    this.cdr.detectChanges();
  }

  get currentTargetBookingId(): string | null {
    if (this.fromPage === 'BR') {
      return (this.bookingId || this.selectedData?.id) || null;
    }
    return (this.bookingForm?.get('bookingRequestId')?.value || this.prefillBookingRequest?.id || this.bookingId) || null;
  }

  canShowUpdateJobsButton(): boolean {
    const isExecutionTab = this.currentStep === this.bookingExecutionPlanStepNumber ||
      this.steps[this.currentStep - 1]?.tabKey === 'tab_booking_execution';
    if (!isExecutionTab) return false;

    if (this.fromPage === 'CN') {
      return this.gcStatus === 'Confirmed' || this.brStatus === 'Confirmed';
    }
    return this.brStatus === 'Confirmed';
  }

  onUpdateJobs(): void {
    const targetId = this.fromPage === 'BR'
      ? (this.bookingId || this.selectedData?.id)
      : (this.bookingForm?.get('bookingRequestId')?.value || this.prefillBookingRequest?.id || this.bookingId);

    if (!targetId) {
      this.messageService.add({
        severity: 'error',
        summary: this.t('dialogs.error', 'Error'),
        detail: this.t('errorMessages.bookingIdRequired', 'Booking ID is required to update jobs')
      });
      return;
    }

    const payload: any = { sequences: this.bookingJobs || [] };
    this.bookingService.updateBookingJobs(targetId, payload).subscribe({
      next: (res: any) => {
        this.messageService.add({
          severity: 'success',
          summary: this.t('dialogs.success', 'Success'),
          detail: res?.message || this.t('info.jobsUpdatedSuccess', 'Booking jobs updated successfully')
        });
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: this.t('dialogs.error', 'Error'),
          detail: err?.error?.message || err?.message || this.t('errorMessages.failedToUpdateJobs', 'Failed to update booking jobs')
        });
      }
    });
  }

  deleteAutoPopulatedCharges(): void {
    for (let i = this.ChargeArray.length - 1; i >= 0; i--) {
      const charge = this.ChargeArray.at(i).value;
      if (charge.isAutoPopulated === true) {
        this.ChargeArray.removeAt(i);
      }
    }
  }

  private normalizeUom(uom: string | null | undefined): string {
    return (uom ?? '').toString().trim().toUpperCase();
  }

  private convertWeightToMt(value: number, fromUom: string | null | undefined): number {
    return this.uomService.getWeightInTon(value, fromUom);
  }

  private convertVolumeToCft(value: number, fromUom: string | null | undefined): number {
    return this.uomService.getVolumeInCft(value, fromUom);
  }

  onLoadWeightUomChange(event: any): void {
    if (!this.shipmentDetailsArray?.length) this.addChargetable();
  }

  async addChargetable() {
    const serviceId = this.selectedServiceId;
    const serviceSubServiceIds = this.bookingServiceArray.value.map((item: any) => ({
      serviceId: item.serviceId,
      subServiceId: item.subServiceId
    })) || [];
    const fromCity = this.consignorCity;
    const toCity = this.consigneeCity;
    const customer = this.bookingForm.get('customerId')?.value;
    const bookingDate = this.fromPage === 'BR' ? this.bookingForm.get('brDateTime')?.value : this.bookingForm.get('gcDate')?.value;

    // If goods are cleared, remove auto-populated charges and stop.
    if ((this.shipmentDetailsArray?.length ?? 0) === 0) {
      this.deleteAutoPopulatedCharges();
    }

    if (!serviceId || !serviceSubServiceIds.length || !customer || !fromCity || !toCity || !bookingDate) {
      return;
    }
    this.deleteAutoPopulatedCharges();
    const endpoint = environment.baseUrls.api + this.endpoints.fetchRates; // Set this in your endpoints

    // Rate payload expects a single/common UOM; convert shipment totals to MT/CFT for payload only.
    const shipmentRows = (this.shipmentDetailsArray?.value || []) as Array<any>;
    const weightUom = 'TON';
    const volumeUom = 'CFT';
    const distanceUom = 'KM';
    const materialGroupsMap = shipmentRows.reduce((acc: any, row: any) => {
      const groupName = row?.materialGroup;
      if (!groupName) return acc;

      const weight = this.convertWeightToMt(Number(row?.totalWeight ?? 0), row?.weightUom);
      const volume = this.convertVolumeToCft(Number(row?.totalVolume ?? 0), row?.volumeUom);

      if (acc[groupName]) {
        acc[groupName].weight += weight;
        acc[groupName].volume += volume;
      } else {
        acc[groupName] = { name: groupName, weight: weight, volume: volume };
      }
      return acc;
    }, {});
    const materialGroups = Object.values(materialGroupsMap).map((group: any) => ({
      ...group,
      weight: Number(this.roundToDecimals(group.weight, 3)),
      volume: Number(this.roundToDecimals(group.volume, 3))
    }));
    const vehicleTypeId = this.bookingForm.get('vehicleTypeId')?.value;

    let totalWeightMt = shipmentRows.reduce((sum, row) => {
      const rowTotalWeight = Number(row?.totalWeight ?? 0);
      return sum + this.convertWeightToMt(rowTotalWeight, row?.weightUom);
    }, 0);
    const loadWeight = this.bookingForm.get('loadWeight')?.value;
    const LoadweightUom = this.bookingForm.get('loadWeightUom')?.value;

    if (!totalWeightMt && loadWeight && LoadweightUom && this.shipmentDetailsArray?.length === 0) {
      totalWeightMt = this.convertWeightToMt(loadWeight, LoadweightUom);
    }

    if (!totalWeightMt && !loadWeight) {
      // this.showErrorMessage('Total weight or Volume is required to fetch rates.');
      return;
    }

    const totalVolumeCft = shipmentRows.reduce((sum, row) => {
      const rowTotalVolume = Number(row?.totalVolume ?? 0);
      return sum + this.convertVolumeToCft(rowTotalVolume, row?.volumeUom);
    }, 0);

    const payload: any = {
      customerId: customer,
      serviceSubServiceIds: serviceSubServiceIds,
      fromGeoName: fromCity,
      toGeoName: toCity,
      date: bookingDate.toISOString().split('T')[0],
      weight: Number(this.roundToDecimals(totalWeightMt, 3)),
      weightUom,
      volume: Number(this.roundToDecimals(totalVolumeCft, 3)),
      volumeUom,
      distance: this.getTotalDistance() || 0,
      distanceUom
    };

    if (materialGroups?.length) {
      payload.materialGroups = materialGroups;
    }
    if (vehicleTypeId) {
      payload.vehicleTypeId = vehicleTypeId;
    }
    await this.commonFunctionService.postApi(endpoint, payload)
      .subscribe((response: any) => {
        this.processCharges(response?.data || []);
      }, (error: any) => {

      });
  }


  processCharges(response: any) {
    const tpCharges = response?.contractRates || [];
    const ntCharges = response?.contractNTRates || [];
    const charges = [...tpCharges, ...ntCharges];

    charges?.forEach((charge: any) => {
      if (charge?.id) {
        const chargeTypeId = charge.chargeTypeId || '';
        const chargeRate = Number(charge.chargeRate ?? charge.freightRate ?? charge.rate ?? 0);
        const chargeValue = Number(charge.chargeValue ?? charge.amount ?? 0);
        const taxRate = Number(charge.taxRate ?? 0);
        const taxValue = Number(charge.taxValue ?? ((chargeValue * taxRate) / 100));
        const totalAmount = Number(charge.totalAmount ?? (chargeValue + taxValue));
        const materialGroup = charge.materialGroup || '';

        const includingCharge = Array.isArray(charge.includingCharge)
          ? charge.includingCharge.filter((id: any) => typeof id === 'string' && id.trim().length > 0)
          : [];
        const includingChargeDetails = Array.isArray(charge.includingChargeDetails) ? charge.includingChargeDetails : [];
        this.editingChargeIndex = -1;

        const chargeName = charge.chargeName || charge.chargeType?.codeValue || '';
        this.selectedChargeTypeOption = { id: chargeTypeId, nameCode: chargeName };

        this.tempChargeForm.patchValue({
          chargeTypeId,
          chargeRate,
          chargeName,
          chargeable: typeof charge.chargeable === 'boolean' ? charge.chargeable : !!chargeRate,
          rateBasisCode: charge.rateBasisCode || '',
          rateBasisName: charge.rateBasisUom || charge.rateBasisCode || '',
          includingCharge,
          includingChargeDetails,
          includingChargeLabel: [
            charge?.includingChargeDetails?.length
              ? charge.includingChargeDetails
                .map((c: any) => c?.chargeTypeName || c?.chargeType?.codeValue || c?.chargeTypeId)
                .filter(Boolean)
                .join(', ') || null
              : null
          ],
          chargeValue,
          isAutoPopulated: true,
          taxRate,
          taxValue: Number.isFinite(taxValue) ? taxValue : 0,
          totalAmount: Number.isFinite(totalAmount) ? totalAmount : 0,
          materialGroup,
          subServiceId: charge.subServiceId
        });
        this.autoSaveCharge();
      }
    });
  }


  autoSaveCharge(): void {

    // Ensure taxValue is auto-calculated before validation
    this.calculateTaxValue();

    // Only rely on Validators.min(1) for all except taxRate
    // taxRate can be 0 or more, but must not be null/undefined
    if (this.tempChargeForm.get('taxRate')?.value === null || this.tempChargeForm.get('taxRate')?.value === undefined) {
      this.showErrorMessage('Tax Rate is required.');
      return;
    }
    // If taxValue is auto-calculated and present, do not show required error
    if (this.tempChargeForm.get('taxValue')?.value === null || this.tempChargeForm.get('taxValue')?.value === undefined) {
      this.showErrorMessage('Tax Value is required.');
      return;
    }
    if (this.tempChargeForm.invalid) {
      return;
    }
    const chargeTypeIdVal = this.tempChargeForm.get('chargeTypeId')?.value;
    const includingChargeVal = this.tempChargeForm.get('includingCharge')?.value;
    if (chargeTypeIdVal && Array.isArray(includingChargeVal) && includingChargeVal.includes(chargeTypeIdVal)) {
      this.showErrorMessage(this.t('info.chargeAlreadySelected', 'The same option cannot be selected in both Charge Type and Services Included.'));
      this.tempChargeForm.patchValue({ chargeTypeId: '' });
      this.selectedChargeTypeOption = null;
      return;
    }
    // Check for duplicate by all required fields
    const requiredFields = ['chargeTypeId', 'materialGroup'];
    if (this.isDuplicateEntry(this.ChargeArray, requiredFields, this.tempChargeForm.value, this.editingChargeIndex)) {
      this.tempChargeForm.reset();
      this.editingChargeIndex = null;
      return;
    }

    const selectedValue = this.tempChargeForm.get('chargeTypeId')?.value;
    const selectedOption = this.chargeTypeOptions().find((option: any) => option.value === selectedValue);

    const rateBasisSelected = this.tempChargeForm.get('rateBasisCode')?.value;
    const rateBasisOption = this.rateBasisCodeIdOptions().find((option: any) => option.value === rateBasisSelected);

    if (rateBasisOption && rateBasisOption.label) {
      this.tempChargeForm.patchValue({
        rateBasisName: rateBasisOption.label
      });
    }

    if (selectedOption && selectedOption.label) {
      this.tempChargeForm.patchValue({
        chargeName: selectedOption.label
      });
    }

    // Save the charge
    const validators = {
      chargeTypeId: [], chargeName: [], chargeRate: [, Validators.min(1)], isAutoPopulated: [],
      chargeable: [, Validators.min(1)], rateBasisCode: [], rateBasisName: [],
      chargeValue: [, Validators.min(1)], taxRate: [Validators.required],
      taxValue: [, Validators.min(0)], totalAmount: [, Validators.min(1)]
    };
    this.saveArrayItemGeneric(this.ChargeArray, this.tempChargeForm, this.editingChargeIndex, validators, 'Charge', 'editingChargeIndex');
  }

  getFormattedAddress(addressObj: any): string {
    const parts = [
      addressObj.address?.trim(),
      addressObj.address1?.trim(),
      addressObj.address2?.trim(),
      addressObj.city?.name?.trim(),
      addressObj.state?.name?.trim()
    ];

    let result = parts.filter(Boolean).join(", ");

    const postal = addressObj.postalCode?.code?.trim();
    if (postal) {
      result += ` - ${postal}`;
    }

    return result;
  }


  // Handle consignee selection and auto-fill address
  onConsigneeChange(event: any): void {
    const selectedOption = this.consigneeOptions.find(opt => opt.value === event.value);
    if (!selectedOption) {
      this.consigneeId = null;
      this.buildBookingJobs();
      return;
    }

    if (selectedOption?.value === this.consignorId) {
      this.showErrorMessage('Consignor and Consignee cannot be the same.');
      this.bookingForm.controls['consigneeId'].setValue(null);
      this.consigneeId = null;
      return;
    }

    if (selectedOption && selectedOption?.data) {
      this.bookingForm.patchValue({
        consigneeName: selectedOption.label,
        consigneeId: selectedOption.value,
        consigneeCode: selectedOption.data.code,
        consigneeAddress: this.getFormattedAddress(selectedOption.data),
        consigneeEmail: selectedOption.data.contactEmail,
        consigneeMobile: selectedOption.data.contactPhone,
      });
      this.consigneeCity = selectedOption?.data?.name || selectedOption?.data?.city?.name || '';
      this.consigneeId = selectedOption?.value || null;
      // Reverse: Reload delivery branch options (delivery) when consignee changes
      this.loadDeliveryBranchOptions();
      this.addChargetable();
      this.fetchJobLegs();
    }
  }
  // Typeahead handler and loader for Risk Cover
  onRiskCoverTypeahead(event: any): void {
    this.loadRiskCoverOptions(event?.filter ?? '');
  }
  loadRiskCoverOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'RiskCover' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.riskCoverOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.codeValue,
          // ...existing code...
          value: item.id
        }));
      }, (error: any) => {
        this.riskCoverOptions = [];
      });
  }
  onBookingStatusTypeahead(event: any): void {
    this.loadBookingStatusOptions(event?.filter ?? '');
  }
  loadBookingStatusOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'BookingStatus' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.bookingStatusOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.codeValue,
          value: item.id
        }));
      }, (error: any) => {
        this.bookingStatusOptions = [];
      });
  }
  onGHUTypeahead(event: any): void {
    this.loadGHUOptions(event?.filter ?? '');
  }

  // Centralized function for loading GHU options (typeahead or initial)
  loadGHUOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.ghu; // Make sure this is defined in your endpoints
    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
    if (searchTerm) {
      payload.filters = { "ghuCode.itemName": { contains: searchTerm } };
    }
    payload.include = {
      ghuCode: { select: { itemName: true, serialNumber: true } }
    };
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, '', payload)
      .subscribe((response: any) => {
        this.ghuOptions.set((response?.data?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item
        })));
      }, (error: any) => {
        this.ghuOptions.set([]);
      });
  }


  onArticleSelect(event: any): void {
    const selectedOption = this.articleTypeOptions.find(opt => opt.value === event.value);
    if (selectedOption?.articleLocationId) {
      this.tempArticleForm.patchValue({
        articleLocationId: selectedOption.articleLocationId
      });
    }
  }


  onArticleCategorySelect(event: any): void {
    const selectedOption = this.articleCategoryOptions.find(opt => opt.value === event.value);
    if (selectedOption) {
      this.selectedCategoryId = selectedOption.value;
      this.loadArticleTypeOptions();
    }
  }

  onArticleCategoryChange(event: any): void {
    this.loadArticleCategoryOptions(event?.filter ?? '');
  }


  loadArticleCategoryOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'ArticleCategory' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.articleCategoryOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.codeValue || item.name || 'Unknown',
          value: item.id
        }));
      }, (error: any) => {
        this.articleCategoryOptions = [];
      });
  }


  onArticleLocationChange(event: any): void {
    this.loadArticleLocationOptions(event?.filter ?? '');
  }


  loadArticleLocationOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'ArticleLocation' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.articleLocationOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.codeValue || item.name || 'Unknown',
          value: item.id,
        }));
      }, (error: any) => {
        this.articleLocationOptions = [];
      });
  }


  onArticleChange(event: any): void {
    this.loadArticleTypeOptions(event?.filter ?? '');
  }
  loadArticleTypeOptions(searchTerm: string = ''): void {
    if (searchTerm && searchTerm.length < 2) {
      return;
    }
    const endpoint = environment.baseUrls.api + this.endpoints.article; // Set this in your endpoints
    const payload: any = {
      search: { name: searchTerm || '' },
      sortBy: "articleName", sortOrder: "asc"
    };
    if (this.selectedCategoryId) {
      payload.filters = { articleCategoryId: this.selectedCategoryId };
    }
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        this.articleTypeOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.articleName || item.name || 'Unknown',
          value: item.id,
          articleLocationId: item.articleLocationId
        }));
      }, (error: any) => {
        this.articleTypeOptions = [];
      });
  }




  // Typeahead handler and loader for Charge Type
  onChargeTypeTypeahead(event: any): void {
    this.loadChargeTypeOptions(event?.filter ?? '');
  }
  loadChargeTypeOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.item;
    const payload: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: { 'goodsService': { 'codeValue': 'Services' }, itemType: { codeValue: 'Service' } },
      select: {
        hsnSacCode: { select: { gstRate: true, hsnSacCode: true } },
        "itemId": true,
        "itemCode": true,
        "itemName": true,
        "nameCode": true,
        "description": true,
        id: true,
      }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, nameCode: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'nameCode', payload)
      .subscribe((response: any) => {
        this.chargeTypeOptions.set((response?.data?.data || []).map((item: any) => ({
          label: item.nameCode || item.name || 'Unknown',
          value: item.id,
          data: item
        })));
      }, (error: any) => {
        this.chargeTypeOptions.set([]);
      });
  }


  onServiceTypeDropdownTypeahead(event: any): void {
    this.loadServiceTypeOptions(event?.filter ?? '');
  }

  onTransportServiceResponse(response: any): void {
    const newServiceJobs = response || [];

    // Create lookup from response (normalize id to string)
    const responseMap = new Map<string, any>();

    newServiceJobs.forEach((item: any) => {
      responseMap.set(String(this.getFieldValue(item, 'id')), item);
    });

    // Replace existing objects completely
    this.serviceJobsData = this.serviceJobsData.map((item: any) => {
      const id = String(this.getFieldValue(item, 'id'));
      return responseMap.has(id) ? responseMap.get(id) : item;
    });

    // Add new items that were not present
    const existingIds = new Set(
      this.serviceJobsData.map((x: any) => String(this.getFieldValue(x, 'id')))
    );

    newServiceJobs.forEach((item: any) => {
      const id = String(this.getFieldValue(item, 'id'));
      if (!existingIds.has(id)) {
        this.serviceJobsData.push(item);
      }
    });

    // Build latest BookingServiceOptions from updated serviceJobsData
    const updatedOptions = this.serviceJobsData.map((item: any) => ({
      label: `${this.getFieldValue(item, 'serviceName.nameCode')} - ${this.getFieldValue(item, 'serviceCode')}`,
      value: this.getFieldValue(item, 'id'),
      data: item
    }));

    // Replace BookingServiceOptions completely
    this.BookingServiceOptions.set(updatedOptions);

    // Clear and rebuild jobCache
    this.jobCache.clear();
    this.serviceJobsData.forEach((service: any) => {
      const serviceId = service.id;
      if (serviceId && Array.isArray(service.SubService)) {
        service.SubService.forEach((subService: any) => {
          const subServiceId = subService.id;
          if (subServiceId && Array.isArray(subService.JobMaster)) {
            subService.JobMaster.sort((a: any, b: any) => a.sequence - b.sequence);
            const jobOptions = subService.JobMaster.map((job: any) => ({
              label: job?.jobName?.nameCode || job?.jobName?.jobCode || job?.jobName?.descriptions || '—',
              value: job?.id,
              data: job
            }));
            const cacheKey = `${serviceId}-${subServiceId}`;
            this.jobCache.set(cacheKey, jobOptions);
          }
        });
      }
    });
  }

  // Centralized function for loading service type options (typeahead or initial)
  private loadServiceTypeOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.service;
    const payload: any = { ...this.servicePayload };
    // Only add 'filters' if searchTerm is present
    // payload.filters={transport:false};
    if (searchTerm) {
      payload.filters = { serviceName: { codeValue: { contains: searchTerm } } };
    }
    // Defensive: remove 'filter' if present
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'serviceName.nameCode', payload)
      .subscribe((response: any) => {
        this.serviceJobsData = response?.data?.data || [];
        this.BookingServiceOptions.set((response?.data?.data || []).map((item: any) => ({
          label: `${this.getFieldValue(item, 'serviceName.nameCode')} - ${this.getFieldValue(item, 'serviceCode')}`,
          value: this.getFieldValue(item, 'id'),
          data: item
        })));
      }, (error: any) => {
        // Do nothing for transportServiceTypeOptions here
      });
  }

  loadDeliveryBranchOptions(): void {
    const selectedConsigneeId = this.bookingForm.get('consigneeId')?.value;
    const selectedConsignee = this.consigneeOptions.find(option => option.value === selectedConsigneeId);
    const delivBranch = selectedConsignee?.data?.city?.clientWiseCity[0]?.deliveryBranch;
    this.deliveryBranchOptions = delivBranch?.id ? [{
      label: delivBranch?.nameCode || delivBranch?.branchName || 'Select Consignee First',
      value: delivBranch?.id || '',
      branchCode: delivBranch?.branchCode || delivBranch?.nameCode || ''
    }] : [];
    this.bookingForm.patchValue({ deliveryBranchId: delivBranch?.id || '' });
  }

  loadServingBranchOptions(): void {
    const selectedConsignorId = this.bookingForm.get('consignorId')?.value;
    const selectedConsignor = this.consignorOptions.find(option => option.value === selectedConsignorId);
    this.servingBranchOptions = selectedConsignor?.data?.city?.clientWiseCity[0]?.pickupBranch?.id ? [{ label: selectedConsignor?.data?.city?.clientWiseCity[0]?.pickupBranch?.nameCode || 'Select Consignor First', value: selectedConsignor?.data?.city?.clientWiseCity[0]?.pickupBranch?.id || '' }] : [];
    this.bookingForm.patchValue({ servingBranchId: selectedConsignor?.data?.city?.clientWiseCity[0]?.pickupBranch?.id || '' });
  }
  // Typeahead handler for the material master dropdown
  onMaterialMasterDropdownTypeahead(event: any): void {
    this.loadMaterialMasterOptions(event?.filter ?? '');
  }

  loadMaterialMasterOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.material; // Adjust endpoint if needed
    const payload: any = {
      page: 1,
      limit: 50,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        materialCode: true,
        materialName: true,
        nameCode: true,
        id: true,
        hsnCode: true,
        remarks: true,
        Instruction: {
          select: {
            instruction: {
              select: {
                name: true,
                code: true,
                description: true,
                instructionType: {
                  select: {
                    codeValue: true
                  }
                }
              }
            }
          }
        }
      }
    };
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'materialName', payload)
      .subscribe((response: any) => {
        this.containsOptions.set((response?.data?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item
        })));
      }, (error: any) => {
        this.containsOptions.set([]);
      });
  }

  loadServiveTypeOptions(): void {
    const payload = { ...this.servicePayload };
    this.masterDataService.getServiceType(payload).subscribe((response: any) => {
      // Store full service data for service jobs component
      this.serviceJobsData = response?.data?.data || [];
      this.serviceJobsData.forEach((service: any) => service?.SubService?.forEach((sub: any) => sub?.JobMaster?.sort((a: any, b: any) => a.sequence - b.sequence)));
      // Map for additional services dropdown - using the correct field structure
      this.BookingServiceOptions.set(this.serviceJobsData?.map((item: any) => ({
        label: `${this.getFieldValue(item, 'serviceName.nameCode')} - ${this.getFieldValue(item, 'serviceCode')}`,
        value: this.getFieldValue(item, 'id'),
        data: item
      })));
    });
  }

  onGHUChange(event: any): void {
    const selectedOption = this.ghuOptions().find((opt: any) => opt.value === event.value);
    if (selectedOption && selectedOption?.label) {
      this.currentGhuSerials = [];
      this.tempShipmentForm.patchValue({
        ghuDescription: selectedOption?.data?.description || '',
        ghuCode: selectedOption?.data?.code,
        ghuName: selectedOption?.data?.name,
        ghuid: selectedOption?.value,
        serialNo: []
      });
      if (selectedOption?.data?.ghuCode?.serialNumber) {
        this.tempShipmentForm.get('serialNo')?.setValidators([Validators.required]);
        this.tempShipmentForm.get('serialNo')?.updateValueAndValidity();
      } else {
        this.tempShipmentForm.get('serialNo')?.clearValidators();
        this.tempShipmentForm.get('serialNo')?.updateValueAndValidity();
      }
    }
  }

  openSerialDialog(): void {
    const qty = this.tempShipmentForm.get('quantity')?.value;
    if (!qty || qty <= 0) {
      this.utilityService.showWarn('Please enter a valid quantity first.');
      return;
    }
    this.serialDialogQty = qty;
    this.showSerialDialog = true;
  }

  onSerialDialogClose(): void {
    this.showSerialDialog = false;
  }

  onSerialDialogSave(serials: string[]): void {
    this.currentGhuSerials = serials;
    this.tempShipmentForm.patchValue({ serialNo: serials });
    this.showSerialDialog = false;
  }
  openViewSerialsDialog(shipment: any): void {
    // Prefer serialNo (always kept in sync) over raw serials object array
    const serialNo = shipment?.serialNo;
    const serials = shipment?.serials;

    if (Array.isArray(serialNo) && serialNo.length > 0) {
      this.viewSerialsData = serialNo.map((s: any) =>
        typeof s === 'object' ? s.serialNo : s
      ).filter(Boolean);
    } else if (Array.isArray(serials) && serials.length > 0) {
      this.viewSerialsData = serials.map((s: any) =>
        typeof s === 'object' ? s.serialNo : s
      ).filter(Boolean);
    } else {
      this.viewSerialsData = [];
    }

    this.viewSerialsQty = this.viewSerialsData.length;
    this.showViewSerialsDialog = true;
  }

  closeViewSerialsDialog(): void {
    this.showViewSerialsDialog = false;
    this.viewSerialsData = [];
  }

  openViewGhuLabelsDialog(shipment: any): void {
    let labelSerials = shipment?.labelSerials || shipment?.labels;
    if (labelSerials) {
      if (typeof labelSerials === 'string') {
        labelSerials = labelSerials.split(',').map(s => s.trim()).filter(Boolean);
      } else if (!Array.isArray(labelSerials)) {
        labelSerials = [labelSerials];
      }
      this.viewGhuLabelsData = labelSerials.map((s: any) =>
        typeof s === 'object' ? (s.serialNo || s.labelNo) : s
      ).filter(Boolean);
    } else {
      this.viewGhuLabelsData = [];
    }
    this.viewGhuLabelsQty = this.viewGhuLabelsData.length;

    const servingBranchName = this.servingBranchOptions.find(opt => opt.value === this.bookingForm.get('servingBranchId')?.value)?.label || '';
    const deliveryBranchOpt = this.deliveryBranchOptions.find(opt => opt.value === this.bookingForm.get('deliveryBranchId')?.value);
    const deliveryBranchName = deliveryBranchOpt?.label || '';
    const deliveryBranchCode = deliveryBranchOpt?.branchCode || deliveryBranchOpt?.code || deliveryBranchOpt?.label || '';
    const articleNames = this.ArticleArray.value.map((a: any) => a.articleName || a.articleNameCode || a.name || '').filter(Boolean).join(', ');
    const customerName = this.bookingForm.get('customerName')?.value;
    const weightUom = this.bookingForm.get('loadWeightUom')?.value || 'KG';
    const ghuName = shipment?.ghuName || shipment?.ghuDescription || '';

    this.currentPrintData = {
      customerName,
      cnNo: this.displayCnNo,
      originBranch: servingBranchName,
      deliveryBranch: deliveryBranchName,
      deliveryBranchCode,
      articleNames,
      weight: shipment?.weight,
      weightUom,
      ghuName
    };

    this.showViewGhuLabelsDialog = true;
  }

  closeViewGhuLabelsDialog(): void {
    this.showViewGhuLabelsDialog = false;
    this.viewGhuLabelsData = [];
  }


  // Handle contains selection and auto-populate instructions
  onContainsChange(event: any): void {
    // Check if containsOptions is loaded
    if (!this.containsOptions || this.containsOptions().length === 0) {
      return;
    }
    const selectedOption = this.containsOptions().find((opt: any) => opt.value === event.value);
    if (selectedOption && selectedOption.data) {

      this.tempShipmentForm.patchValue({
        hsnCode: selectedOption.data?.hsnCode?.hsnSacCode || '',
        materialGroup: selectedOption.data?.materialGroup?.codeValue || '',
      });
      // Clear existing auto-populated instructions first
      this.clearAutoPopulatedInstructions();
      if (selectedOption.data.Instruction && selectedOption.data.Instruction.length > 0) {
        // Add instructions from the selected material
        selectedOption.data.Instruction.forEach((instructionData: any) => {
          if (instructionData.instruction) {
            const instructionGroup = this.fb.group({
              instructionType: [instructionData.instruction.instructionType?.codeValue || ''],
              instructionName: [instructionData.instruction.name || ''],
              description: [instructionData.instruction.description || ''],
              isAutoPopulated: [true] // Mark as auto-populated
            });
            this.instructionsArray.push(instructionGroup);
          }
        });
        // Update display array
        this.updateInstructionsDisplayArray();
      } else {
        // Update display array even if no instructions
        this.updateInstructionsDisplayArray();
      }
    }
  }

  // Clear auto-populated instructions
  private clearAutoPopulatedInstructions(): void {
    const instructionsToRemove: number[] = [];

    this.instructionsArray.controls.forEach((control, index) => {
      if (control.get('isAutoPopulated')?.value === true) {
        instructionsToRemove.push(index);
      }
    });

    // Remove in reverse order to maintain correct indices
    instructionsToRemove.reverse().forEach(index => {
      this.instructionsArray.removeAt(index);
    });
  }

  // Update instructions display array
  private updateInstructionsDisplayArray(): void {
    this.displayInstructionsArray = [];
    this.instructionsArray.controls.forEach((control: any) => {
      this.displayInstructionsArray.push({ ...control.value });
    });
  }




  onCustomerChange(event: any): void {
    const selected = event.value;
    this.showConsignorConsigneeAddButton = false;
    const selectedOption = this.customerOptions.find(opt => opt.value === selected);
    if (selectedOption && selectedOption.data) {
      if (this.fromPage === 'CN' && !this.isEditMode && !this.isViewMode) {
        this.loadBookingRequestOptions('');
      }
      this.bookingForm.patchValue({
        customerId: selectedOption.value,
        customerCode: selectedOption.data.code,
        customerName: selectedOption.data.name
      });
      // Filter contract options based on selected customer
      this.contractRateChartList = [];
      this.ntContractRateChartList = [];
      if (selectedOption?.data?.isCNSAddAllowed) {
        this.showConsignorConsigneeAddButton = true;
      }
      this.bookingForm.get('customerContractId')?.reset();
      this.getDefaultContract = true;
      this.loadContractOptionsByCustomer(selectedOption.value);
      this.bookingForm.get('billingPartyId')?.reset();
      // this.loadBillingPartyOptions(selectedOption.value);
      // this.loadConsignorConsigneeOptions('', 'consignor');
      // this.loadConsignorConsigneeOptions('', 'consignee');

      this.addChargetable();
    }
  }

  // ── Lazy-dropdown optionSelect handlers ──
  // These receive the raw API item object (not the PrimeNG {value} wrapper).

  onCustomerOptionSelect(item: any): void {
    if (!item) return;
    this.bookingForm.controls['consignorId'].reset();
    this.bookingForm.controls['consignorAddress'].reset();
    this.bookingForm.controls['consigneeId'].reset();
    this.bookingForm.controls['consigneeAddress'].reset();
    this.selectedConsigneeOption = null;
    this.selectedConsignorOption = null;
    this.onConsignorChange({ value: null });
    this.onConsigneeChange({ value: null });
    this.selectedCustomerOption = item;
    this.prePrinted = item?.prePrinted || false;
    if (this.editingShipmentIndex !== null) {
      this.currentLabelSerials = [];
      this.tempShipmentForm?.patchValue({ labelSerials: [] }, { emitEvent: false });
    }
    // Update local option cache so existing logic that does customerOptions.find() still works
    const optObj = { label: item.nameCode, value: item.id, data: item };
    const idx = this.customerOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.customerOptions.push(optObj);
    else this.customerOptions[idx] = optObj;
    // Run full customer-change side-effects
    this.onCustomerChange({ value: item.id });
  }

  onGcTypeOptionSelect(item: any): void {
    if (!item) return;
    this.selectedGcTypeOption = item;
    const optObj = { label: item.codeValue, value: item.id };
    const idx = this.gcTypeOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.gcTypeOptions.push(optObj); else this.gcTypeOptions[idx] = optObj;
  }

  onConsignorOptionSelect(item: any): void {
    if (!item) {
      this.onConsignorChange({ value: null });
      return;
    }
    this.selectedConsignorOption = item;
    const optObj = { label: item.nameCode || item.contactPerson || '', value: item.id, data: item };
    const idx = this.consignorOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.consignorOptions.push(optObj); else this.consignorOptions[idx] = optObj;
    this.onConsignorChange({ value: item.id });
  }

  onConsigneeOptionSelect(item: any): void {
    if (!item) {
      this.onConsigneeChange({ value: null });
      return;
    }
    this.selectedConsigneeOption = item;
    const optObj = { label: item.nameCode || item.contactPerson || '', value: item.id, data: item };
    const idx = this.consigneeOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.consigneeOptions.push(optObj); else this.consigneeOptions[idx] = optObj;
    this.onConsigneeChange({ value: item.id });
  }

  onBillingPartyOptionSelect(item: any): void {
    if (!item) return;
    this.selectedBillingPartyOption = item;
    const optObj = { label: item.nameCode || item.name || '', value: item.id, data: item };
    const idx = this.billingPartyOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.billingPartyOptions.push(optObj); else this.billingPartyOptions[idx] = optObj;
  }

  onTransportServiceOptionSelect(item: any): void {
    if (!item) return;
    this.selectedTransportServiceOption = item;
    const optObj = { label: item.nameCode, value: item.id, data: item };
    const idx = this.transportServiceTypeOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.transportServiceTypeOptions.push(optObj); else this.transportServiceTypeOptions[idx] = optObj;
    this.onServiceChange({ value: item.id });
  }

  onVehicleTypeOptionSelect(item: any): void {
    if (!item) return;
    this.selectedVehicleTypeOption = item;
    const optObj = { label: item.vehicleType, value: item.id, data: item };
    const idx = this.vehicleTypeOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.vehicleTypeOptions.push(optObj); else this.vehicleTypeOptions[idx] = optObj;
    this.addChargetable();
  }


  onVehicleTypeChange(event: any): void {
    this.addChargetable();
  }

  onRiskCoverOptionSelect(item: any): void {
    if (!item) return;
    this.selectedRiskCoverOption = item;
    const optObj = { label: item.codeValue, value: item.id };
    const idx = this.riskCoverOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.riskCoverOptions.push(optObj); else this.riskCoverOptions[idx] = optObj;
  }

  onGhuOptionSelect(item: any): void {
    if (!item) return;
    this.selectedGhuOption = item;
    const optObj = { label: item.nameCode, value: item.id, data: item };
    this.ghuOptions.update(opts => {
      const idx = opts.findIndex((o: any) => o.value === item.id);
      if (idx === -1) return [...opts, optObj];
      const updated = [...opts]; updated[idx] = optObj; return updated;
    });
    this.onGHUChange({ value: item.id });
  }

  onMaterialOptionSelect(item: any): void {
    if (!item) return;
    this.selectedMaterialOption = item;
    this.tempShipmentForm.patchValue({ material: item });
    const optObj = { label: item.nameCode, value: item.id, data: item };
    this.containsOptions.update(opts => {
      const idx = opts.findIndex((o: any) => o.value === item.id);
      if (idx === -1) return [...opts, optObj];
      const updated = [...opts]; updated[idx] = optObj; return updated;
    });
    this.onContainsChange({ value: item.id });
  }

  onArticleCategoryOptionSelect(item: any): void {
    if (!item) return;
    this.selectedArticleCategoryOption = item;
    const optObj = { label: item.codeValue || item.name || '', value: item.id };
    const idx = this.articleCategoryOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.articleCategoryOptions.push(optObj); else this.articleCategoryOptions[idx] = optObj;
    this.articleTypeOptions = [];
    this.selectedArticleCategoryOption = {};
    this.tempArticleForm.controls['articleId'].reset();
    this.onArticleCategorySelect({ value: item.id });
  }

  onArticleOptionSelect(item: any): void {
    if (!item) return;
    this.selectedArticleOption = item;
    const optObj = { label: item.articleName || item.name || '', value: item.id, articleLocationId: item.articleLocationId };
    const idx = this.articleTypeOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.articleTypeOptions.push(optObj); else this.articleTypeOptions[idx] = optObj;
    this.onArticleSelect({ value: item.id });
  }

  onArticleLocationOptionSelect(item: any): void {
    if (!item) return;
    this.selectedArticleLocationOption = item;
    const optObj = { label: item.codeValue || item.name || '', value: item.id };
    const idx = this.articleLocationOptions.findIndex(o => o.value === item.id);
    if (idx === -1) this.articleLocationOptions.push(optObj); else this.articleLocationOptions[idx] = optObj;
  }

  onChargeTypeOptionSelect(item: any): void {
    if (!item) return;
    this.selectedChargeTypeOption = item;
    const optObj = { label: item.nameCode || item.name || '', value: item.id, data: item };
    this.chargeTypeOptions.update(opts => {
      const idx = opts.findIndex((o: any) => o.value === item.id);
      if (idx === -1) return [...opts, optObj];
      const updated = [...opts]; updated[idx] = optObj; return updated;
    });
    this.onChargeTypeChange({ value: item.id });
  }

  onInstructionTypeOptionSelect(item: any): void {
    if (!item) return;
    this.selectedInstructionTypeOption = item;
    const optObj = { label: item.codeValue || '', value: item.id };
    this.instructionOptions.update(opts => {
      const idx = opts.findIndex((o: any) => o.value === item.id);
      if (idx === -1) return [...opts, optObj];
      const updated = [...opts]; updated[idx] = optObj; return updated;
    });
    this.onInstructionTypeChange({ value: item.id });
  }


  onBookingServiceChange(event: any): void {
    if (event.value && event.value.length > 0) {
      this.selectedBookingService = event?.value.map((id: string) => {
        const option = this.BookingServiceOptions().find((opt: any) => opt.value === id);
        return option || { value: id, label: id };
      });
    } else {
      this.selectedBookingService = [];
      this.selectedAllServices = [];
      this.bookingJobs = [];
    }
    this.onBookingServiceUpdate();
  }

  onBookingServiceUpdate() {
    if (!this.selectedBookingService.some(obj => obj.value === this.selectedServiceId)) {
      this.selectedServiceId = null;
      this.selectedSubServiceId = [];
      this.bookingForm.get('transportServiceTypeId')?.reset();
      this.bookingForm.get('transportSubServiceTypeId')?.reset();
    }
    this.prepareAllServicesSelection();
  }


  onDrop(event: DragEvent, dropIndex: number): void {
    event.preventDefault();
    event.stopPropagation();

    // Remove drag-over class from all items
    const allItems = document.querySelectorAll('.service-item');
    allItems.forEach(item => item.classList.remove('drag-over'));

    if (this.draggedItemIndex !== null && this.draggedItemIndex !== dropIndex) {
      // Reorder the array
      const services = [...this.selectedBookingService];
      const draggedService = services[this.draggedItemIndex];

      // Remove the dragged item
      services.splice(this.draggedItemIndex, 1);

      // Adjust drop index if dragging down (since we removed an item above)
      const adjustedDropIndex = this.draggedItemIndex < dropIndex ? dropIndex - 1 : dropIndex;

      // Insert at new position
      services.splice(adjustedDropIndex, 0, draggedService);

      this.selectedBookingService = services;

      // Update the form control with the new order
      const newValues = services.map(service => service.value);
      this.bookingForm.patchValue({
        BookingService: newValues
      });
      this.fetchJobLegs();
    }

    this.draggedItemIndex = null;
  }

  onDragStart(event: DragEvent, index: number): void {
    this.draggedItemIndex = index;

    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', index.toString());
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
  }

  onDragEnter(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    const target = event.currentTarget as HTMLElement;
    const targetIndex = Array.from(target.parentElement?.children || []).indexOf(target);

    // Only add drag-over class if it's not the same item being dragged
    if (this.draggedItemIndex !== null && this.draggedItemIndex !== targetIndex) {
      target.classList.add('drag-over');
    }
  }

  onDragLeave(event: DragEvent): void {
    event.stopPropagation();
    const target = event.currentTarget as HTMLElement;
    target.classList.remove('drag-over');
  }

  onDragEnd(event: DragEvent): void {
    // Clean up visual feedback
    const target = event.currentTarget as HTMLElement;
    target.classList.remove('drag-over');

    // Remove drag-over class from all items
    const allItems = document.querySelectorAll('.service-item');
    allItems.forEach(item => item.classList.remove('drag-over'));

    this.draggedItemIndex = null;
  }

  removeService(index: number): void {
    this.selectedBookingService.splice(index, 1);
    const newValues = this.selectedBookingService.map(service => service.value);
    this.bookingForm.patchValue({
      BookingService: newValues
    });
    this.onBookingServiceUpdate();
    this.addChargetable();
    this.fetchJobLegs();
  }

  loadContractOptionsByCustomer(customerId: string = ''): void {
    let payload = {
      "page": 1,
      "limit": 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: {},
      select: {
        "id": true,
        "type": true,
        "standardContract": true,
        "contractName": true,
        contractCode: true,
        "nameCode": true,
      }
    };

    if (customerId) {
      payload.filters = { "customerId": customerId, status: { codeValue: 'Approved' } };
    } else {
      payload.filters = { "standardContract": true, type: 'SELL', status: { codeValue: 'Approved' } };
    }


    this.loadDropdownOptions(
      () => this.masterDataService.getContract(payload),
      (response) => {
        const options = response?.data?.data?.map((item: any) => ({
          label: `${this.getFieldValue(item, 'contractName')} - ${this.getFieldValue(item, 'contractCode')}`,
          value: this.getFieldValue(item, 'id'),
          data: item
        })) || [];

        // Always prefill the first value if available
        if (options.length > 0) {
          this.bookingForm.patchValue({ customerContractId: options[0].value });
          this.contractRateChartList = options[0]?.data?.rateCharts || [];
          this.ntContractRateChartList = options[0]?.data?.ntRateCharts || [];
          this.addChargetable();
        } else {
          this.bookingForm.get('customerContractId')?.reset();
          if (this.getDefaultContract) {
            this.getDefaultContract = false;
            this.loadContractOptionsByCustomer('');
          }

        }

        return options;
      },
      this.customerContractOptions,
      'Error loading contracts'
    );
  }
  // Typeahead handler for TransportServiceType
  onTransportServiceTypeTypeahead(event: any): void {
    this.loadTransportServiceTypeOptions(event?.filter ?? '');
  }

  onBillingPartyTypeahead(event: any): void {
    const customerId = this.bookingForm.get('customerId')?.value;
    if (customerId) {
      this.loadBillingPartyOptions(customerId, event?.filter ?? '');
    }
  }

  loadBillingPartyOptions(customerId: string = '', searchTerm: string = ''): void {
    if (!customerId) {
      this.billingPartyOptions = [];
      return;
    }
    const endpoint = environment.baseUrls.api + this.endpoints.billingParty;
    const filters: any = { customerId };
    if (searchTerm) {
      filters.nameCode = { contains: searchTerm };
    }
    const payload = {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters,
      select: { nameCode: true, id: true, name: true }
    };
    this.commonFunctionService.postApi(endpoint, payload).subscribe({
      next: (response: any) => {
        this.billingPartyOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.nameCode || item.name || '',
          value: item.id,
          data: item
        }));
      },
      error: () => {
        this.billingPartyOptions = [];
      }
    });
  }


  getRDDMinDate(edd: Date | null): void {
    if (edd) {
      this.minRdd = new Date(edd); // Update minRdd with EDD value
    } else {
      this.minRdd = this.today; // If EDD is empty, default to today
    }
  }

  // Centralized loader for TransportServiceType with typeahead and common service
  private loadTransportServiceTypeOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.service; // Adjust if needed
    const payload: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
    };
    // payload.filters={transport:true};
    if (searchTerm) {
      payload.filters = payload.filters || {};
      payload.filters.nameCode = { contains: searchTerm };
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'nameCode', payload)
      .subscribe((response: any) => {
        this.transportServiceTypeOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.transportServiceTypeOptions = [];
      });
  }
  // Charge calculation methods
  private addChargeCalculationListeners(): void {

    // Clear existing charge calculation subscriptions first to avoid duplicates
    this.chargeCalculationDestroy$.next();
    this.chargeCalculationDestroy$.complete();
    this.chargeCalculationDestroy$ = new Subject<void>();

    // Add new listeners
    this.tempChargeForm.get('chargeable')?.valueChanges.pipe(takeUntil(this.chargeCalculationDestroy$)).subscribe(value => {
      this.calculatechargeValue();
    });

    this.tempChargeForm.get('chargeRate')?.valueChanges.pipe(takeUntil(this.chargeCalculationDestroy$)).subscribe(value => {
      this.calculatechargeValue();
    });

    this.tempChargeForm.get('chargeValue')?.valueChanges.pipe(takeUntil(this.chargeCalculationDestroy$)).subscribe(value => {
      this.calculateTaxValue();
    });

    this.tempChargeForm.get('taxRate')?.valueChanges.pipe(takeUntil(this.chargeCalculationDestroy$)).subscribe(value => {
      this.calculateTaxValue();
    });

    this.tempChargeForm.get('taxValue')?.valueChanges.pipe(takeUntil(this.chargeCalculationDestroy$)).subscribe(value => {
      this.calculateTotalAmount();
    });

    this.tempChargeForm.get('includingCharge')?.valueChanges.pipe(takeUntil(this.chargeCalculationDestroy$)).subscribe(includingChargeTypes => {
      const chargeTypeId = this.tempChargeForm.get('chargeTypeId')?.value;
      if (chargeTypeId && Array.isArray(includingChargeTypes) && includingChargeTypes.includes(chargeTypeId)) {
        this.messageService.add({
          severity: 'error',
          summary: this.t('common.error', 'Validation Error'),
          detail: this.t('info.chargeAlreadySelected', 'The same option cannot be selected in both Charge Type and Services Included.'),
        });
        const filtered = includingChargeTypes.filter((id: any) => id !== chargeTypeId);
        this.tempChargeForm.patchValue({ includingCharge: [...filtered] });
        this.cdr.detectChanges();
      }
    });

    this.tempChargeForm.get('chargeTypeId')?.valueChanges.pipe(takeUntil(this.chargeCalculationDestroy$)).subscribe(chargeTypeId => {
      const includingCharge = this.tempChargeForm.get('includingCharge')?.value;
      if (chargeTypeId && Array.isArray(includingCharge) && includingCharge.includes(chargeTypeId)) {
        this.messageService.add({
          severity: 'error',
          summary: this.t('common.error', 'Validation Error'),
          detail: this.t('info.chargeAlreadySelected', 'The same option cannot be selected in both Charge Type and Services Included.'),
        });
        this.tempChargeForm.patchValue({ chargeTypeId: '' });
        this.selectedChargeTypeOption = null;
        this.cdr.detectChanges();
      }
    });
  }

  getIncludingChargeTypeLabel(ids: any): string {
    if (!Array.isArray(ids) || ids.length === 0) return '-';
    const map = this.chargeTypeLabelMap();
    const normalizedIds = ids
      .map((v: any) => (typeof v === 'string' ? v : (v?.chargeTypeId ?? v?.chargeType?.id)))
      .filter((id: any) => typeof id === 'string' && id.trim().length > 0);
    const labels = normalizedIds
      .map((id: string) => map.get(id) ?? this.getLabelFromOptions(id, this.chargeTypeOptions()))
      .filter((v: any) => !!v);
    return labels.length ? labels.join(', ') : '-';
  }

  private calculatechargeValue(): void {
    const chargeable = this.tempChargeForm.get('chargeable')?.value || 0;
    const chargeRate = this.tempChargeForm.get('chargeRate')?.value || 0;
    const chargeValue = (chargeable * chargeRate) / 100;

    this.tempChargeForm.patchValue({
      chargeValue: chargeValue
    }, { emitEvent: false });
  }

  onTaxRateChange(event: any): void {
    // Explicitly trigger tax calculation when tax rate changes
    this.calculateTaxValue();
  }

  private calculateTaxValue(): void {
    const chargeValue = this.tempChargeForm.get('chargeValue')?.value || 0;
    const taxRate = this.tempChargeForm.get('taxRate')?.value || 0;
    const taxValue = this.roundToDecimals((chargeValue * taxRate) / 100, 3);


    this.tempChargeForm.patchValue({
      taxValue: taxValue
    }, { emitEvent: false });

    this.calculateTotalAmount();
  }

  private calculateTotalAmount(): void {
    const chargeValue = this.tempChargeForm.get('chargeValue')?.value || 0;
    const taxValue = this.tempChargeForm.get('taxValue')?.value || 0;
    const totalAmount = this.roundToDecimals(chargeValue + taxValue, 3);

    this.tempChargeForm.patchValue({
      totalAmount: totalAmount
    }, { emitEvent: false });
  }

  // Charge summary calculation methods
  getTotalchargeValue(): number {
    let total = 0;
    if (this.ChargeArray && this.ChargeArray.length > 0) {
      this.ChargeArray.controls.forEach((control: any) => {
        total += control.get('chargeValue')?.value || 0;
      });
    }
    return total;
  }

  getTotalTaxValue(): number {
    let total = 0;
    if (this.ChargeArray && this.ChargeArray.length > 0) {
      this.ChargeArray.controls.forEach((control: any) => {
        total += control.get('taxValue')?.value || 0;
      });
    }
    return total;
  }

  getTotalChargeAmount(): number {
    let total = 0;
    if (this.ChargeArray && this.ChargeArray.length > 0) {
      this.ChargeArray.controls.forEach((control: any) => {
        total += control.get('totalAmount')?.value || 0;
      });
    }
    return this.roundToDecimals(total, 3);
  }
  getSelectedServicesData(): any[] {
    // Debug: Log selectedBookingService and serviceJobsData
    // Use the reordered services from drag and drop
    const mapped = this.selectedBookingService.map(selectedService => {
      // Find the full service data from serviceJobsData
      return this.serviceJobsData.find(service => service.id === selectedService.value) || selectedService.data;
    }).filter(service => service); // Remove any undefined entries
    return mapped;
  }

  // Common utility function for rounding to specified decimal places
  roundToDecimals(value: number, decimalPlaces: number = 3): number {
    const multiplier = Math.pow(10, decimalPlaces);
    return Math.round(value * multiplier) / multiplier;
  }

  // Common function to limit decimal places in input
  limitDecimalPlaces(event: any, decimalPlaces: number = 3): void {
    const value = event.target.value;
    const regex = new RegExp(`^\\d*\\.?\\d{0,${decimalPlaces}}$`);

    if (!regex.test(value)) {
      // If input doesn't match pattern, revert to previous valid value
      event.target.value = event.target.getAttribute('data-prev-value') || '';
    } else {
      // Store current valid value
      event.target.setAttribute('data-prev-value', value);
    }
  }

  preventDecimal(event: KeyboardEvent): void {
    if (event.key === '.' || event.key === 'e' || event.key === '-' || event.key === '+') {
      event.preventDefault();
    }
  }

  // ==================== COMMON API LOADING FUNCTIONS ====================

  /**
   * Generic function to load dropdown options from API
   * @param apiCall - The API call function
   * @param mappingFunction - Function to map response data to dropdown format
   * @param targetArray - The array to store the options
   * @param errorMessage - Error message for console logging
   */
  private loadDropdownOptions(
    apiCall: () => any,
    mappingFunction: (data: any) => any[],
    targetArray: any[],
    errorMessage: string
  ): void {
    apiCall().subscribe({
      next: (response: any) => {
        targetArray.length = 0; // Clear existing options
        const mappedOptions = mappingFunction(response);
        targetArray.push(...mappedOptions);
      },
      error: (error: any) => {
        console.error(errorMessage, error);
        targetArray.length = 0; // Clear on error
      }
    });
  }


  /**
   * Load paginated options (Article, Material Master, GHU, etc.)
   * @param apiCall - The API call function
   * @param targetArray - The array to store the options
   * @param labelFields - Array of fields to use for label
   * @param valueField - Field to use for value
   * @param errorMessage - Error message for console logging
   */
  private loadPaginatedOptions(
    apiCall: () => any,
    targetArray: any[],
    labelFields: string[],
    valueField: string = 'id',
    errorMessage: string
  ): void {
    this.loadDropdownOptions(
      apiCall,
      (response) => {
        const mappedOptions = response?.data?.data?.map((item: any) => ({
          label: labelFields.map(field => this.getFieldValue(item, field)).join(' - '),
          value: this.getFieldValue(item, valueField),
          data: item // Store full data for later use
        })) || [];
        return mappedOptions;
      },
      targetArray,
      errorMessage
    );
  }

  /**
   * Helper function to safely get field values from API responses
   * Handles nested objects and different field name patterns
   * @param item - The API response item
   * @param fieldPath - The field path (e.g., 'name', 'serviceName.codeValue', 'data.value')
   * @returns The field value or empty string if not found
   */
  private getFieldValue(item: any, fieldPath: string): string {
    if (!item || !fieldPath) return '';

    // Handle nested field paths (e.g., 'serviceName.codeValue')
    const fields = fieldPath.split('.');
    let value = item;

    for (const field of fields) {
      if (value && typeof value === 'object' && field in value) {
        value = value[field];
      } else {
        return '';
      }
    }

    return value ? String(value) : '';
  }

  /**
   * Load branch options based on postal code
   * @param postalCodeId - The postal code ID
   * @param targetArray - The array to store the options
   * @param placeholderMessage - Message to show when no postal code selected
   * @param autoSelectCallback - Callback function to auto-select the first value
   */
  private loadBranchOptions(
    filter: any | null,
    targetArray: any[],
    placeholderMessage: string,
    autoSelectCallback?: (options: any[]) => void
  ): void {

    if (!filter) {
      targetArray.length = 0;
      targetArray.push({ label: placeholderMessage, value: '', disabled: true });
      return;
    }

    const payload = {
      sortBy: 'branchCode',
      sortOrder: 'asc', filters: { ...filter }
    };

    // Make the API call directly to handle the callback properly
    this.masterDataService.getLocationBranch(payload).subscribe({
      next: (response: any) => {
        const options = response.data?.data?.map((item: any) => ({
          label: `${this.getFieldValue(item, 'branchName')} - ${this.getFieldValue(item, 'branchCode')}`,
          value: this.getFieldValue(item, 'id')
        })) || [];

        // Clear and update the target array
        targetArray.length = 0;
        targetArray.push(...options);

        // Call callback after options are loaded
        if (options.length > 0 && autoSelectCallback) {
          autoSelectCallback(options);
        }
      },
      error: (error: any) => {
        console.error('Error loading branch options:', error);
        targetArray.length = 0;
      }
    });
  }

  // ==================== COMMON FORM ARRAY MANAGEMENT ====================

  /**
   * Generic method to add items to form arrays
   * @param formGroup - The temporary form group
   * @param editingIndex - Current editing index
   * @param defaultValues - Default values for the form
   * @param itemName - Name of the item for logging
   */
  private addArrayItemGeneric(
    formGroup: FormGroup,
    editingIndex: number | null,
    defaultValues: any,
    itemName: string
  ): void {
    editingIndex = -1; // -1 indicates adding new
    formGroup.patchValue(defaultValues);
  }

  /**
   * Generic method to edit items in form arrays
   * @param array - The form array
   * @param formGroup - The temporary form group
   * @param editingIndex - Index of item being edited
   * @param itemName - Name of the item for logging
   */
  private editArrayItemGeneric(
    array: FormArray,
    formGroup: FormGroup,
    editingIndex: number,
    itemName: string
  ): void {
    const control = array.at(editingIndex);
    const currentValues = this.getFormGroupValues(control);

    // Create a deep copy of the values to avoid direct binding
    const copiedValues = JSON.parse(JSON.stringify(currentValues));

    formGroup.patchValue(copiedValues);
  }

  /**
   * Update display array when form array changes
   */
  private updateDisplayArray(array: FormArray, index: number, values: any): void {
    if (array === this.shipmentDetailsArray) {
      if (index < this.displayShipmentDetailsArray.length) {
        this.displayShipmentDetailsArray[index] = { ...values };
      } else {
        this.displayShipmentDetailsArray.push({ ...values });
      }
    } else if (array === this.ChargeArray) {
      if (index < this.displayChargeArray.length) {
        this.displayChargeArray[index] = { ...values };
      } else {
        this.displayChargeArray.push({ ...values });
      }
    } else if (array === this.ArticleArray) {
      if (index < this.displayArticleArray.length) {
        this.displayArticleArray[index] = { ...values };
      } else {
        this.displayArticleArray.push({ ...values });
      }
    } else if (array === this.instructionsArray) {
      if (index < this.displayInstructionsArray.length) {
        this.displayInstructionsArray[index] = { ...values };
      } else {
        this.displayInstructionsArray.push({ ...values });
      }
    } else if (array === this.invoiceArray) {
      if (index < this.displayInvoiceArray.length) {
        this.displayInvoiceArray[index] = { ...values };
      } else {
        this.displayInvoiceArray.push({ ...values });
      }
    }
  }

  private insertDisplayArrayAtTop(array: FormArray, values: any): void {
    if (array === this.shipmentDetailsArray) {
      this.displayShipmentDetailsArray = [{ ...values }, ...this.displayShipmentDetailsArray];
    } else if (array === this.ChargeArray) {
      this.displayChargeArray = [{ ...values }, ...this.displayChargeArray];
    } else if (array === this.ArticleArray) {
      this.displayArticleArray = [{ ...values }, ...this.displayArticleArray];
    } else if (array === this.instructionsArray) {
      this.displayInstructionsArray = [{ ...values }, ...this.displayInstructionsArray];
    } else if (array === this.invoiceArray) {
      this.displayInvoiceArray = [{ ...values }, ...this.displayInvoiceArray];
    }
  }

  /**
   * Generic method to save items to form arrays
   * @param array - The form array
   * @param formGroup - The temporary form group
   * @param editingIndex - Current editing index
   * @param validators - Validators for the form group
   * @param itemName - Name of the item for logging
   * @param editingIndexProperty - Property name to reset editing index
   */
  private saveArrayItemGeneric(
    array: FormArray,
    formGroup: FormGroup,
    editingIndex: number | null,
    validators: { [key: string]: any[] },
    itemName: string,
    editingIndexProperty: string
  ): void {
    if (formGroup?.valid) {
      if (editingIndex !== null && editingIndex >= 0) {
        // Update existing item
        const control = array.at(editingIndex);
        control.patchValue(formGroup.value);

        // Update display array
        this.updateDisplayArray(array, editingIndex, formGroup.value);
      } else {
        // Add new item on top
        const newGroup = this.createFormGroup(formGroup?.value, validators);
        array.insert(0, newGroup);

        // Update display array on top
        this.insertDisplayArrayAtTop(array, formGroup?.value);

        // Update instructions display array if this is an instruction
        if (array === this.instructionsArray) {
          this.updateInstructionsDisplayArray();
        }
      }

      // Reset the form
      formGroup?.reset();

      // Reset the appropriate editing index
      (this as any)[editingIndexProperty] = null;
    } else {
      this.showErrorMessage('Please fill all required fields');
    }
  }

  /**
   * Generic method to cancel editing
   * @param formGroup - The temporary form group
   * @param editingIndexProperty - Property name to reset editing index
   * @param itemName - Name of the item for logging
   */
  private cancelArrayEditGeneric(
    formGroup: FormGroup,
    editingIndexProperty: string,
    itemName: string
  ): void {
    formGroup.reset();
    (this as any)[editingIndexProperty] = null;
  }

  // ==================== COMMON VALIDATION FUNCTIONS ====================

  /**
   * Generic method to check if a field is required
   * @param formGroup - The form group to check
   * @param fieldName - The field name to check
   * @returns boolean indicating if field is required
   */
  private isFieldRequiredGeneric(formGroup: FormGroup, fieldName: string): boolean {
    const control = formGroup.get(fieldName);
    if (!control) return false;

    const validators = control.validator;
    if (validators) {
      return control.hasValidator(Validators.required);
    }

    return false;
  }

  /**
   * Generic method to get label from options array
   * @param value - The value to find
   * @param optionsArray - The options array to search
   * @param labelField - The field to use for label (default: 'label')
   * @returns The label or the original value if not found
   */
  getLabelFromOptions(value: string, optionsArray: any[], labelField: string = 'label'): string {
    const option = optionsArray.find(opt => (opt.value || opt.id) === value);
    return option ? option[labelField] : value;
  }

  parseDimensionsString(dimensionsString: string): void {
    // Supports "L × W × H" or "Q × L × W × H"
    if (!dimensionsString) return;

    const separator = '\u00d7';
    if (!dimensionsString.includes(separator)) return;

    const parts = dimensionsString
      .split(separator)
      .map(part => part.trim())
      .filter(part => part.length > 0);

    const lastThree = parts.length >= 3 ? parts.slice(-3) : [];
    if (lastThree.length !== 3) return;

    this.dimensions.length = Number.parseFloat(lastThree[0]) || 0;
    this.dimensions.width = Number.parseFloat(lastThree[1]) || 0;
    this.dimensions.height = Number.parseFloat(lastThree[2]) || 0;
  }

  // Dimension calculation methods
  onDimensionChange(dimension: 'length' | 'width' | 'height', event: any, lengthInput: HTMLInputElement, widthInput: HTMLInputElement, heightInput: HTMLInputElement): void {
    const value = parseFloat(event.target.value) || 0;
    this.dimensions[dimension] = value;
    // Update only the temp form; persist to array on Save.
    this.syncShipmentDimensionsToForm();
  }

  getCalculatedVolume(): number {
    // Always return rounded to 3 decimals for consistency
    const qty = this.tempShipmentForm.get('quantity')?.value || 0;
    const volume = qty * this.dimensions.length * this.dimensions.width * this.dimensions.height;
    return this.roundToDecimals(volume, 3);
  }

  getDimensionsString(): string {
    const qty = this.tempShipmentForm.get('quantity')?.value ?? 0;
    const hasAnyDimension = this.dimensions.length > 0 || this.dimensions.width > 0 || this.dimensions.height > 0;
    if (!hasAnyDimension) return '';

    const separator = '\u00d7';
    return `${qty} ${separator} ${this.dimensions.length} ${separator} ${this.dimensions.width} ${separator} ${this.dimensions.height}`;
  }

  private syncShipmentDimensionsToForm(): void {
    const volume = this.getCalculatedVolume();
    this.tempShipmentForm.patchValue(
      {
        dimensions: this.getDimensionsString(),
        totalVolume: volume > 0 ? volume : 0
      },
      { emitEvent: false }
    );
  }

  printGHUSerialsFromView(serialNoData: any): void {
    if (!serialNoData) return;
    let serials: string[] = [];
    if (Array.isArray(serialNoData)) {
      serials = serialNoData.map((s: any) => typeof s === 'object' ? s.serialNo : s).filter(Boolean).map(String);
    } else if (typeof serialNoData === 'string') {
      serials = serialNoData.split(',').map(s => s.trim()).filter(Boolean);
    }

    if (serials.length > 0) {
      this.rawPrintHtml = this.ghuLabelPrintService.generateHtml(serials);
      this.showPrintPreview = true;
    }
  }
}





