
import { Component, OnInit, OnDestroy, effect, inject } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, FormControl } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Subject, takeUntil } from 'rxjs';
import { DecimalPipe } from '@angular/common';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FileUploadComponent, FileUploadConfig, UploadedFile } from '@/shared/components/file-upload';
import { environment } from 'src/environment/environment';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UtilityService } from '@/layout/service/utility.service';
import { DynamicFormComponent } from '@/shared/dynamic-form/dynamic-form.component';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { MasterApiService } from '@/shared/services/master-api.service';

// PrimeNG Modules
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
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
import { ConfigService } from '@/pages/master/config/config.service';
import { MasterDataService } from '@/pages/booking-request/services/master-data.service';
import { BranchCommunicationService } from '@/shared/services/branch-communication.service';
import { cnManagementService } from '../services/cn-managementService'; // <-- Update the path as needed
import { CN_MANAGEMENT_FORM_VISIBILITY_CONFIG } from './cn-management-form-visibility.config';


interface StepItem {
  label: string;
  command: () => void;
}

@Component({
  selector: 'app-cn-management-create',
  templateUrl: './cn-management-create.component.html',
  styleUrls: ['./cn-management-create.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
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
    primeNgModules
  ],
  providers: [
    ConfirmationService,
    MessageService
  ]
})
export class CnManagementCreateComponent implements OnInit, OnDestroy {
  private commonFunctionService = inject(CommonFunctionService);
  private utilityService = inject(UtilityService);
  private masterFieldConfigService = inject(MasterFieldConfigService);
  private masterApiService = inject(MasterApiService);

  endpoints = {
    customer: 'customer/search-customer',
    consignorConsignee: 'consignorConsignee/search-consignorConsignee',
    service: 'service/search-service',
    subService: 'subService/search-subService',
    material: 'material/search-material',
    quickCode: 'quick/search-generalCode',
    ghu: 'GHU/search-GHU',
    article: 'article/search-article'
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
  fieldVisibilityConfig = CN_MANAGEMENT_FORM_VISIBILITY_CONFIG;

  private destroy$ = new Subject<void>();
  private chargeCalculationDestroy$ = new Subject<void>();

  // Form and step properties
  cnForm!: FormGroup;
  currentStep = 1;
  totalSteps = 7;
  isEditMode = false;
  bookingId: string | null = null;
  minRdd: Date | null = null;
  showAddConsignorConsigneeDialog = false;

  // add consignor/consignee button visibility
  consignorConsigneeFieldConfig: any[] = this.masterFieldConfigService.getFields('consignor-consignee') || [];
  initialValue: any = {};
  submitLabel = 'Add';
  master: string = 'consignor-consignee';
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
  steps: StepItem[] = [
    { label: 'Basic Info', command: () => this.goToStep(1) },
    { label: 'Goods Info', command: () => this.goToStep(2) },
    { label: 'Charges', command: () => this.goToStep(3) },
    { label: 'Article List', command: () => this.goToStep(4) },
    { label: 'Instructions', command: () => this.goToStep(5) },
    { label: 'Invoice', command: () => this.goToStep(6) },
    { label: 'Documents', command: () => this.goToStep(7) },
  ];

  // Dropdown options
  gcTypeOptions: any[] = [];
  customerTypeOptions: any[] = [];
  cnStatusOptions: any[] = [];
  transportServiceTypeOptions: any[] = [];
  riskCoverOptions: any[] = [];
  materialMasterOptions: any[] = [];
  eWaybillOptions: any[] = [];
  servingBranchOptions: any[] = [];
  deliveryBranchOptions: any[] = [];
  selectedBranch: string = '';

  packingTypeOptions: any[] = [];
  instructionOptions: any[] = [];
  chargeTypeOptions: any[] = [];
  articleCategoryOptions: any[] = [];
  articleLocationOptions: any[] = [];
  articleTypeOptions: any[] = [];
  customerOptions: any[] = [];
  transportSubServiceIdOptions: any[] = [];
  selectedTransportServiceTypeId: string | null = null;
  BookingServiceOptions: any[] = [];
  ghuOptions: any[] = [];
  rateBasisCodeIdOptions: any[] = [];
  hazardousOptions: any[] = [];
  consignorOptions: any[] = [];
  consigneeOptions: any[] = [];
  customerContractOptions: any[] = [];
  taxRateOptions: any[] = [];
  documentTypeOptions: any[] = [];
  documentTypeOptionsConfig: any = {
    apiUrl: environment.baseUrls.api + 'quick/search-generalCode',
    payload: { filters: { codeType: 'Category' }, sortBy: 'codeValue', sortOrder: 'asc' },
    labelField: 'codeValue',
    valueField: 'id'
  };
  containsOptions: any[] = [];
  selectedCategoryId: any = '';
  contractRateChartList: any[] = [];
  consignorCity = '';
  consigneeCity = '';
  showConsignorConsigneeAddButton: boolean = false;
  getDefaultContract = true;


  // Additional Services Reorder
  selectedBookingService: any[] = [];
  draggedItemIndex: number | null = null;

  // Booking Location Display
  bookingLocationDisplay: string = '';

  // Service Jobs properties
  serviceJobsData: any[] = [];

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

  // Dimension properties
  dimensions = {
    length: 1,
    width: 1,
    height: 1
  };


  async openAddConsignorConsigneePopup(type: string): Promise<void> {
    const customerId = this.cnForm.get('customerId')?.value;
    const customerLabel = this.getLabelFromOptions(customerId, this.customerOptions);
    if (!customerId) {
      this.utilityService.showWarn('Please select a customer first');
      return;
    }
    this.initialValue = { customerId: customerLabel, Customer: { "nameCode": customerLabel, id: customerId } };
    this.showAddConsignorConsigneeDialog = true;
    this.consignorConsigneeType = type;
  }

  submitConsignorConsignee(value: any) {
    if (this.isSubmitting) {
      return;
    }
    value.customerId = this.initialValue?.Customer?.id;
    this.isSubmitting = true;
    if (true) {
      this.masterApiService.addMaster(this.master, value).subscribe({
        next: (response: any) => {
          this.utilityService.showSuccess('Data Created Successfully');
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
            this.onConsignorChange({ value: optionObj?.value });
          } else if (this.consignorConsigneeType === 'consignee') {
            this.consigneeOptions.push(optionObj);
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


  // Form arrays
  get ChargeArray(): FormArray {
    return this.cnForm?.get('Charge') as FormArray || this.fb.array([]);
  }

  get ArticleArray(): FormArray {
    return this.cnForm?.get('articles') as FormArray || this.fb.array([]);
  }

  get instructionsArray(): FormArray {
    return this.cnForm?.get('instructions') as FormArray || this.fb.array([]);
  }

  get shipmentDetailsArray(): FormArray {
    return this.cnForm?.get('shipmentDetails') as FormArray || this.fb.array([]);
  }

  get invoiceArray(): FormArray {
    return this.cnForm?.get('invoice') as FormArray || this.fb.array([]);
  }

  get documentsArray(): FormArray {
    return this.cnForm?.get('documents') as FormArray || this.fb.array([]);
  }

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private confirmationService: ConfirmationService,
    private messageService: MessageService,
    private sanitizer: DomSanitizer,
    private cnManagementService: cnManagementService,
    private configService: ConfigService,
    private masterDataService: MasterDataService,
    private branchCommunicationService: BranchCommunicationService
  ) {

  }

  // Proper placement: temp form initializers after constructor, before ngOnInit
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
      rateBasisCodeId: ['', [Validators.required]],
      rateBasisName: [''],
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
      quantity: [null, [Validators.required, Validators.min(1)]],
      unitPrice: [''],
      totalPrice: ['']
    });

    this.tempShipmentForm = this.fb.group({
      ghuid: ['', [Validators.required]],
      ghuDescription: ['', [Validators.required]],
      ghuSrNo: [''],
      ghuName: [''],
      ghuCode: ['', [Validators.required]],
      quantity: [null, [Validators.required, Validators.min(1)]],
      weight: [null, [Validators.required, Validators.min(1)]],
      dimensions: [''],
      volume: [null, [Validators.required, Validators.min(1)]],
      materialId: ['', [Validators.required]],
      goodsValue: [''],
      hsnCode: [''],
      isHazardous: [null, [Validators.required]]
    });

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
  }

  isFieldVisible(fieldKey: string): boolean {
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
        case 'riskCoverId':
          return this.getLabelFromOptions(value, this.riskCoverOptions);
        case 'gcTypeId':
          return this.getLabelFromOptions(value, this.gcTypeOptions);
        case 'gcStatusId':
          return this.getLabelFromOptions(value, this.cnStatusOptions);
        case 'customerContractId':
          return this.getLabelFromOptions(value, this.customerContractOptions);
        case 'bookingBranchId':
          return this.getLabelFromOptions(value, this.servingBranchOptions);
        case 'servingBranchId':
          return this.getLabelFromOptions(value, this.servingBranchOptions);
        case 'deliveryBranchId':
          return this.getLabelFromOptions(value, this.deliveryBranchOptions);
        case 'ghuid':
          return this.getLabelFromOptions(value, this.ghuOptions);
        case 'materialId':
          return this.getLabelFromOptions(value, this.materialMasterOptions);
        case 'rateBasisCodeId':
          return this.getLabelFromOptions(value, this.rateBasisCodeIdOptions);
        case 'chargeTypeId':
          return this.getLabelFromOptions(value, this.chargeTypeOptions);
        case 'taxRate':
          return this.getLabelFromOptions(value, this.taxRateOptions);
        case 'instructionType':
          return this.getLabelFromOptions(value, this.instructionOptions);
        case 'isHazardous':
          return this.getLabelFromOptions(value, this.hazardousOptions);
        case 'documentType':
          return this.getLabelFromOptions(value, this.documentTypeOptions);
        case 'contains':
          return this.getLabelFromOptions(value, this.containsOptions);
        default:
          return value;
      }
    };

    // Helper: get value from any form (main or temp)
    const getFormValue = (key: string): any => {
      if (this.cnForm && this.cnForm.get(key)) return this.cnForm.get(key)?.value;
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

  ngOnInit(): void {
    // Check for edit mode from query parameters
    this.route.queryParams.subscribe(params => {
      if (params['mode'] === 'edit' && params['id']) {
        this.isEditMode = true;
        this.bookingId = params['id'];
      }
    });

    this.consignorConsigneeFieldConfig?.length && this.consignorConsigneeFieldConfig?.forEach(field => {
      if (field.group === 'Basic Information') {
        field.fields.length && field.fields.forEach((subField: any) => {
          if (subField.name === 'customerId') {
            subField.config.type = 'text'
            subField.config.editable = false;
          }
        });
      }
    });

    // Initialize form first
    this.initializeForm();
    // Listen for changes to transportServiceTypeId to trigger sub service loading
    this.cnForm.get('transportServiceTypeId')?.valueChanges.subscribe((val) => {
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

    this.cnForm.get('edd')?.valueChanges.subscribe(edd => {
      this.getRDDMinDate(edd);
    });

    // Wait for next tick to ensure form is properly initialized
    setTimeout(() => {
      this.initializeOptions();
      // Load booking data if in edit mode
      if (this.isEditMode && this.bookingId) {
        this.loadBookingForEdit();
      }
      // Ensure form is properly initialized
      if (this.cnForm) {
        // Subscribe to form value changes to trigger visibility updates
        this.cnForm.valueChanges.subscribe(() => {
          // No-op: triggers change detection for *ngIf
        });
      }
    }, 0);
  }

  private setBookingLocationFromStorage(): void {
    try {
      const selectedBranch = localStorage.getItem('selectedBranch'); // This is the code
      const selectedBranchId = localStorage.getItem('selectBranchId'); // This is the id
      if (selectedBranch && selectedBranchId) {
        this.bookingLocationDisplay = selectedBranch;
        // Always set code for display
        if (this.cnForm) {
          this.cnForm.patchValue({ bookingBranchId: selectedBranchId });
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
      if (this.cnForm) {
        this.cnForm.patchValue({
          bookingBranchId: branchId  // Set the booking branch ID with the branch id
        });
      }
    } catch (error) {
      console.error('Error updating booking location:', error);
      this.bookingLocationDisplay = 'Error updating location';
    }
  }

  private loadBookingForEdit(): void {
    if (!this.bookingId) return;
    const payload = {
      include: {
        Charge: { include: { rateBasisCode: { select: { codeValue: true } } } },
        instructions: true,
        shipmentDetails: true,
        invoice: true,
        attachments: true,
        articles: { include: { articleCategory: { select: { codeValue: true } }, articleLocation: { select: { codeValue: true } } } },
        BookingService: { include: { service: true } }
      },
    }

    this.cnManagementService.getBookingById(this.bookingId, payload).subscribe({
      next: (response) => {
        const mockBookingData = response?.data?.data;
        if (!mockBookingData) return;

        // Patch customer, consignor, consignee first
        const { gcTypeId, customerId, consignorId, consigneeId } = mockBookingData;

        if (gcTypeId) {
          const gcTypeOpt = this.gcTypeOptions.find(opt => opt.value === gcTypeId);
          if (gcTypeOpt) {
            this.cnForm.patchValue({ gcTypeId: gcTypeOpt.value });
          }
        }

        if (customerId) {
          const customerOpt = this.customerOptions.find(opt => opt.value === customerId);
          if (customerOpt) {
            this.cnForm.patchValue({
              customerId: customerOpt.value,
              customerCode: customerOpt.data?.code,
              customerName: customerOpt.data?.name
            });
          }
        }

        if (consignorId) {
          const consignorOpt = this.consignorOptions.find(opt => opt.value === consignorId);
          if (consignorOpt) {
            this.cnForm.patchValue({
              consignorId: consignorOpt.value,
              consignorName: consignorOpt.label,
              consignorCode: consignorOpt.data?.consignorCode,
              consignorAddress: consignorOpt.data?.address,
              consignorEmail: consignorOpt.data?.email,
              consignorMobile: consignorOpt.data?.phone
            });
          }
        }
        if (consigneeId) {
          const consigneeOpt = this.consigneeOptions.find(opt => opt.value === consigneeId);
          if (consigneeOpt) {
            this.cnForm.patchValue({
              consigneeId: consigneeOpt.value,
              consigneeName: consigneeOpt.label,
              consigneeCode: consigneeOpt.data?.consigneeCode,
              consigneeAddress: consigneeOpt.data?.address,
              consigneeEmail: consigneeOpt.data?.email,
              consigneeMobile: consigneeOpt.data?.phone
            });
          }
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


        // Now load dependent branch options
        setTimeout(() => {
          if (consignorId) this.loadServingBranchOptions();
          if (consigneeId) this.loadDeliveryBranchOptions();
          // Load contract options if customerContractId is present
          if (mockBookingData.customerContractId && customerId) {
            this.loadContractOptionsByCustomer(customerId);
            // Wait for contract options to load, then patch the contract value
            setTimeout(() => {
              const contractOpt = this.customerContractOptions.find(opt => opt.value === mockBookingData.customerContractId);
              if (contractOpt) {
                this.cnForm.patchValue({ customerContractId: contractOpt.value });
              }
            }, 300);
          }
          // Wait for branch options to load, then patch branch fields
          setTimeout(() => {
            if (mockBookingData.deliveryBranchId) {
              const deliveryOpt = this.deliveryBranchOptions.find(opt => opt.value === mockBookingData.deliveryBranchId);
              if (deliveryOpt) {
                this.cnForm.patchValue({ deliveryBranchId: deliveryOpt.value });
              }
            }
            if (mockBookingData.servingBranchId) {
              const servingOpt = this.servingBranchOptions.find(opt => opt.value === mockBookingData.servingBranchId);
              if (servingOpt) {
                this.cnForm.patchValue({ servingBranchId: servingOpt.value });
              }
            }
            // Now patch the rest of the form (other fields, arrays, etc.)
            // Patch simple fields (exclude arrays)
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
              { key: 'BookingService', options: this.BookingServiceOptions },
              { key: 'riskCoverId', options: this.riskCoverOptions },
              { key: 'gcTypeId', options: this.gcTypeOptions },
              { key: 'gcStatusId', options: this.cnStatusOptions },
              { key: 'customerContractId', options: this.customerContractOptions }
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
                  matchedOptions.sort((a: any, b: any) => {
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
            this.cnForm.patchValue(patchedFields);
            // Ensure selectedBookingService is set after patching form
            if (patchedFields['BookingService'] && Array.isArray(patchedFields['BookingService'])) {
              this.selectedBookingService = this.BookingServiceOptions.filter(opt => patchedFields['BookingService'].includes(opt.value));
            }
            // Now patch date fields explicitly (after other fields)
            const dateFields = ['gcDate', 'edd', 'pickupDateTime', 'rdd'];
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
              this.cnForm.patchValue(datePatch);
              // Force update value and validity for date fields
              Object.keys(datePatch).forEach(field => {
                const ctrl = this.cnForm.get(field);
                if (ctrl) {
                  ctrl.setValue(datePatch[field]);
                  ctrl.updateValueAndValidity();
                }
              });
            }



            // Patch Charge array
            const chargeArray = this.cnForm.get('Charge') as FormArray;
            chargeArray.clear();
            (Charge || []).forEach((item: any) => {
              chargeArray.push(this.fb.group({
                chargeTypeId: [item.chargeTypeId],
                isAutoPopulated: [false],
                chargeRate: [item.chargeRate],
                chargeName: [item.chargeName],
                chargeable: [item.chargeable],
                rateBasisCodeId: [item.rateBasisCodeId],
                rateBasisName: [item.rateBasisName],
                chargeValue: [item.chargeValue],
                taxRate: [item.taxRate],
                taxValue: [item.taxValue],
                totalAmount: [item.totalAmount]
              }));
            });

            // Patch Article array
            const articleArray = this.cnForm.get('articles') as FormArray;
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
            const instructionsArray = this.cnForm.get('instructions') as FormArray;
            instructionsArray.clear();
            (instructions || []).forEach((item: any) => {
              instructionsArray.push(this.fb.group({
                instructionType: [item.instructionType],
                instructionName: [item.instructionName],
                description: [item.description],
                isAutoPopulated: [false]
              }));
            });

            // Patch shipmentDetails array
            const shipmentArray = this.cnForm.get('shipmentDetails') as FormArray;
            shipmentArray.clear();
            (shipmentDetails || []).forEach((item: any) => {
              shipmentArray.push(this.fb.group({
                ghuid: [item.ghuid],
                ghuDescription: [item.ghuDescription],
                ghuSrNo: [item.ghuSrNo],
                ghuName: [item.ghuName],
                ghuCode: [item.ghuCode],
                quantity: [item.quantity],
                weight: [item.weight],
                dimensions: [''], // You may want to format this
                volume: [item.volume],
                materialId: [item.materialId],
                goodsValue: [item.goodsValue],
                hsnCode: [item.hsnCode],
                isHazardous: [item.isHazardous]
              }));
            });
            // Update displayShipmentDetailsArray for table binding
            this.displayShipmentDetailsArray = this.shipmentDetailsArray.value;

            // Patch invoice array
            const invoiceArray = this.cnForm.get('invoice') as FormArray;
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
            const documentsArray = this.cnForm.get('documents') as FormArray;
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
          }, 300);
        }, 300);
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
      this.messageService.add({
        severity: 'success',
        summary: 'Success',
        detail: 'Document details saved. Now upload files.'
      });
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

      this.messageService.add({
        severity: 'success',
        summary: 'Success',
        detail: 'Complete document saved successfully'
      });
    }
  }

  // Clear document form and files
  clearDocumentForm() {
    this.tempDocumentForm.reset();
    this.displayDocumentArray = [];
    this.cnForm.patchValue({ documents: [] });
  }

  // Get document type label
  getDocumentTypeLabel(documentType: string): string {
    const option = this.documentTypeOptions.find(opt => opt.value === documentType);
    return option ? option.label : documentType;
  }


  // File Upload Event Handlers
  onFilesChange(files: UploadedFile[]) {
    this.uploadedFiles = files;
    this.updateDocumentsArray();
  }

  onFilePreview(file: UploadedFile) {
    // Handle file preview if needed
  }

  onFileDownload(file: UploadedFile) {
    // Handle file download if needed
  }

  onFileDelete(fileId: string) {

    // Find the file in displayDocumentArray or uploadedFiles
    const doc = this.displayDocumentArray.find(d => d.id === fileId) || this.uploadedFiles.find(f => f.id === fileId);
    if (this.isEditMode && doc && doc.id) {
      if (!this.documentsToDelete.includes(doc.id)) {
        this.documentsToDelete.push(doc.id);
      }
    }
    // Remove from displayDocumentArray if present
    this.displayDocumentArray = this.displayDocumentArray.filter(d => d.id !== fileId);
    // Remove from uploadedFiles if present
    this.uploadedFiles = this.uploadedFiles.filter(f => f.id !== fileId);
    // Update form array
    this.cnForm.patchValue({ documents: [...this.displayDocumentArray] });
    // Only use this handler for deletion
    // Remove legacy/unused deletion logic
  }

  private updateDocumentsArray() {
    // Convert uploaded files to document form array format
    const documentsArray = this.cnForm.get('documents') as FormArray;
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
      this.cnForm = this.fb.group({
        // Basic Information - in exact sequence as specified
        customerPRRef: ['',], // Should be Unique for same customer
        riskCoverAmount: ['',], // Risk Cover Amount,
        remarks: ['',], // Remarks
        gcTypeId: [''], // CN Type
        gcDate: [new Date(),], // Default System Date
        pickupDateTime: [new Date(),], // Default System Date
        customerCode: [''], // Customer Code/Name
        customerName: [''], // Customer Code/Name
        customerId: ['',], // Customer Code/Name
        transportServiceTypeId: ['',], // Transportation Service Type
        transportSubService: ['',], // Transportation Sub Service Type
        BookingService: [[],], // Additional Services - Multiple Selection
        consignorId: ['',], // Consignor ID (for API)
        consignorCode: ['',], // Consignor Code (for API)
        consignorName: ['',], // Consignor Name (display)
        consignorAddress: ['',], // Consignor Address
        consigneeId: ['',], // Consignee ID (for API)
        consigneeName: ['',], // Consignee Name (display)
        consigneeAddress: ['',], // Consignee Address
        consigneeCode: ['',], // Consignee Code
        consigneeEmail: ['',], // Consignee Email
        consigneeMobile: ['',], // Consignee Mobile
        customerContractId: [[],], // Customer Contract (Display)
        edd: [null], // EDD (Display only-System Calculated)
        servingBranchId: [''],
        // pickupBranchId: [''],
        materialId: [''], // Main Product/Material (for API)
        gcStatusId: [this.isEditMode ? null : 'b98fcb2f-ef20-4232-9bce-fdbfd99d6ac0', Validators.required],
        deliveryBranchId: [''], //
        bookingBranchId: [''], // Will be updated by updateBookingLocation 
        rdd: ['',], // RDD (User Enterable, Can't be earlier than EDD)
        riskCoverId: ['',], // Risk Cover (Carrier or Customer)
        // Arrays 
        Charge: this.fb.array([]),
        articles: this.fb.array([]),
        instructions: this.fb.array([]),
        shipmentDetails: this.fb.array([]),
        invoice: this.fb.array([]),
        documents: this.fb.array([]),

      });


      // Arrays start empty - no automatic initialization
    } catch (error) {
      console.error('Error initializing form:', error);
    }
  }

  private initializeOptions(): void {
    // Transport service type options


    // Sub service type options


    // Customer options will be loaded from API
    this.loadCustomerOptions();
    this.loadServiceTypeOptions();
    this.loadTransportServiceTypeOptions();
    this.loadTaxRateOptions();
    this.loadChargeTypeOptions();
    this.loadArticleTypeOptions();
    this.loadArticleCategoryOptions();
    this.loadGcTypeOptions();
    this.loadArticleLocationOptions();
    this.loadUOMIdOptions();
    this.loadRiskCoverOptions();
    this.loadCnStatusOptions();
    // this.loadConsignorConsigneeOptions();
    this.loadGHUOptions();
    this.loadServiveTypeOptions();
    this.loadMaterialMasterOptions();
    this.loadConsignorConsigneeOptions();
    // Initialize contract options with "Select Customer First" message
    this.customerContractOptions = [
      { label: 'Select Customer First', value: '', disabled: true }
    ];
    this.deliveryBranchOptions = [
      { label: 'Select Consignor First', value: '', disabled: true }
    ];
    this.servingBranchOptions = [
      { label: 'Select Consignee First', value: '', disabled: true }
    ];

    this.cnStatusOptions = [
      { label: 'Draft', value: 'b98fcb2f-ef20-4232-9bce-fdbfd99d6ac0' }
    ];

    // Hazardous options
    this.hazardousOptions = [
      { label: 'Yes', value: true },
      { label: 'No', value: false }
    ];

    this.eWaybillOptions = [
      { label: 'EWB123456', value: 'EWB123456' },
      { label: 'EWB123457', value: 'EWB123457' }
    ];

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
    this.instructionOptions = [
      { label: 'Handle with Care', value: 'Handle with Care' },
      { label: 'Keep Dry', value: 'Keep Dry' },
      { label: 'This Side Up', value: 'This Side Up' },
      { label: 'Fragile', value: 'Fragile' },
      { label: 'Do Not Stack', value: 'Do Not Stack' }
    ];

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
        values[key] = control.get(key)?.value || null;
      });
    }
    return values;
  }

  private createFormGroup(values: any, validators: { [key: string]: any[] }): FormGroup {
    const group: { [key: string]: any } = {};
    Object.keys(values).forEach(key => {
      group[key] = [values[key], validators[key] || []];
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

  // Charge management - Refactored to use common functions
  addCharge(): void {
    // When opening add charge, reset form and mark controls as untouched
    this.editingChargeIndex = -1;
    this.tempChargeForm.reset();
    Object.keys(this.tempChargeForm.controls).forEach(key => {
      this.tempChargeForm.get(key)?.markAsUntouched();
      this.tempChargeForm.get(key)?.setErrors(null);
    });
    // Show the add charge form (UI logic)
    // Do not validate here; validation will be checked on save
    // If you use a dialog, open it here
  }

  editCharge(index: number): void {
    // let selectedArticle=this.ChargeArray.at(index);
    // this.articleTypeOptions=[{label:selectedArticle.get('articleName')?.value,value:selectedArticle.get('articleId')?.value}]
    this.editArrayItemGeneric(this.ChargeArray, this.tempChargeForm, index, 'Charge');
    this.editingChargeIndex = index;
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
    // Check for duplicate by all required fields
    const requiredFields = ['chargeTypeId'];
    if (this.isDuplicateEntry(this.ChargeArray, requiredFields, this.tempChargeForm.value, this.editingChargeIndex)) {
      this.showErrorMessage('Duplicate charge entry not allowed.');
      return;
    }

    const selectedValue = this.tempChargeForm.get('chargeTypeId')?.value;
    const selectedOption = this.chargeTypeOptions.find(option => option.value === selectedValue);

    const rateBasisSelected = this.tempChargeForm.get('rateBasisCodeId')?.value;
    const rateBasisOption = this.rateBasisCodeIdOptions.find(option => option.value === rateBasisSelected);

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
      chargeable: [, Validators.min(1)], rateBasisCodeId: [], rateBasisName: [],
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
    // Show the add charge form (UI logic)
    // Do not validate here; validation will be checked on save
    // If you use a dialog, open it here
  }

  editArticle(index: number): void {
    let selectedArticle = this.ArticleArray.at(index);
    this.articleTypeOptions = [{ label: selectedArticle.get('articleName')?.value, value: selectedArticle.get('articleId')?.value }];
    this.articleCategoryOptions = [{ label: selectedArticle.get('categoryName')?.value, value: selectedArticle.get('articleCategoryId')?.value }];
    this.articleLocationOptions = [{ label: selectedArticle.get('locationName')?.value, value: selectedArticle.get('articleLocationId')?.value }];
    this.editArrayItemGeneric(this.ArticleArray, this.tempArticleForm, index, 'Article');
    this.editingArticleIndex = index;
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
      articleId: [], quantity: [, Validators.min(1)],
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
    // Dynamically set required validators for manual instructions
    this.setInstructionValidators();
  }

  saveInstruction(): void {
    Object.keys(this.tempInstructionForm.controls).forEach(key => {
      this.tempInstructionForm.get(key)?.markAsTouched();
    });
    // Dynamically set required validators for manual instructions
    this.setInstructionValidators();
    if (this.tempInstructionForm.invalid) {
      // Do not show a combined error, let the template show field errors
      return;
    }
    // Check for duplicate by all required fields
    const requiredFields = ['instructionType'];
    if (this.isDuplicateEntry(this.instructionsArray, requiredFields, this.tempInstructionForm.value, this.editingInstructionIndex)) {
      this.showErrorMessage('Duplicate instruction entry not allowed.');
      return;
    }
    const validators = {
      instructionType: [], instructionName: [], description: [],
      isAutoPopulated: []
    };
    this.saveArrayItemGeneric(this.instructionsArray, this.tempInstructionForm, this.editingInstructionIndex, validators, 'Instruction', 'editingInstructionIndex');
  }

  /**
   * Dynamically sets required validators for instructionType and instructionName
   * Only required for manual instructions (isAutoPopulated: false)
   */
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
    const defaultValues = {
      ghuid: '', ghuDescription: '', ghuCode: '', ghuName: '', ghuSrNo: '', quantity: 1, weight: null,
      dimensions: '', volume: null, materialId: '', goodsValue: null,
      hsnCode: '', isHazardous: false
    };
    this.addArrayItemGeneric(this.tempShipmentForm, this.editingShipmentIndex, defaultValues, 'Shipment');
    this.editingShipmentIndex = -1;
    this.tempShipmentForm.reset(defaultValues);
    Object.keys(this.tempShipmentForm.controls).forEach(key => {
      this.tempShipmentForm.get(key)?.markAsUntouched();
      this.tempShipmentForm.get(key)?.setErrors(null);
    });
    // Reset local dimensions object
    this.dimensions = { length: 1, width: 1, height: 1 };
    // Auto-calculate volume from dimensions
    const volume = this.dimensions.length * this.dimensions.width * this.dimensions.height;
    this.tempShipmentForm.patchValue({ dimensions: '', volume });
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
        ghuSrNo: values.ghuSrNo ?? '',
        ghuName: values.ghuName ?? '',
        ghuCode: values.ghuCode ?? '',
        quantity: values.quantity ?? 1,
        weight: values.weight ?? null,
        dimensions: values.dimensions ?? '',
        volume: values.volume ?? null,
        materialId: values.materialId ?? '',
        goodsValue: values.goodsValue ?? null,
        hsnCode: values.hsnCode ?? '',
        isHazardous: values.isHazardous ?? false
      });
      this.editingShipmentIndex = index;
      // Parse dimensions string and populate individual dimension fields
      const dimensionsString = values.dimensions;
      if (dimensionsString) {
        this.parseDimensionsString(dimensionsString);
      } else {
        this.dimensions = { length: 1, width: 1, height: 1 };
      }
    }
  }
  saveShipmentDetail(): void {

    // Mark all controls as touched to trigger validation
    Object.keys(this.tempShipmentForm.controls).forEach(key => {
      this.tempShipmentForm.get(key)?.markAsTouched();
    });
    // Only rely on required validators
    if (this.tempShipmentForm.invalid) {
      this.showErrorMessage('Please fill all required goods fields before saving.');
      return;
    }

    const selectedValue = this.tempShipmentForm.get('ghuid')?.value;
    const selectedOption = this.ghuOptions.find(option => option.value === selectedValue);

    if (selectedOption && selectedOption.label) {
      this.tempShipmentForm.patchValue({
        ghuName: selectedOption.label
      });
    }
    // Check for duplicate by unique fields only (ghuid, ghuSrNo, dimensions)
    const requiredFields = ['ghuid'];
    if (this.isDuplicateEntry(this.shipmentDetailsArray, requiredFields, this.tempShipmentForm.value, this.editingShipmentIndex)) {
      this.showErrorMessage('Duplicate goods entry not allowed.');
      return;
    }
    // Save the goods
    const validators = {
      ghuid: [],
    };
    this.saveArrayItemGeneric(this.shipmentDetailsArray, this.tempShipmentForm, this.editingShipmentIndex, validators, 'Shipment', 'editingShipmentIndex');
    this.displayShipmentDetailsArray = this.shipmentDetailsArray.value;
  }

  cancelShipmentEdit(): void {
    this.cancelArrayEditGeneric(this.tempShipmentForm, 'editingShipmentIndex', 'Shipment');
  }

  removeShipmentDetail(index: number): void {
    this.removeArrayItem(this.shipmentDetailsArray, index, 1);
    this.displayShipmentDetailsArray = this.shipmentDetailsArray.value;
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

  // Drag and drop methods for additional services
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
      this.cnForm.patchValue({
        BookingService: newValues
      });
    }

    this.draggedItemIndex = null;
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
    return this.getLabelFromOptions(value, this.containsOptions);
  }


  getContainsLabel(value: string): string {

    const materialOption = this.containsOptions?.find(opt => opt.value === value);
    if (materialOption) return materialOption?.label;

    return value;
  }

  getGHULabel(value: string): string {
    return this.getLabelFromOptions(value, this.ghuOptions);
  }

  getPackingTypeLabel(value: string): string {
    return this.getLabelFromOptions(value, this.packingTypeOptions);
  }

  getUOMIdLabel(value: string): string {
    return this.getLabelFromOptions(value, this.rateBasisCodeIdOptions);
  }

  getHazardousLabel(value: string): string {
    return this.getLabelFromOptions(value, this.hazardousOptions);
  }

  getInstructionTypeLabel(value: any): string {
    // If value is an object (old data), try to extract codeValue
    if (value && typeof value === 'object' && value.codeValue) {
      return this.getLabelFromOptions(value.codeValue, this.instructionOptions);
    }
    // Otherwise, treat as string
    return this.getLabelFromOptions(value, this.instructionOptions);
  }

  getTransportServiceTypeLabel(value: string): string {
    return this.getLabelFromOptions(value, this.transportServiceTypeOptions);
  }

  getChargeTypeLabel(chargeTypeId: string): string {
    return this.getLabelFromOptions(chargeTypeId, this.chargeTypeOptions);
  }

  getArticleTypeLabel(articleId: string): string {
    return this.getLabelFromOptions(articleId, this.articleTypeOptions);
  }

  // Step navigation
  nextStep(): void {
    if (this.currentStep < this.totalSteps) {
      this.currentStep++;
      this.scrollToTop();
    }
  }

  previousStep(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
      this.scrollToTop();
    }
  }

  onStepChange(event: any): void {
    const targetStep = event.index + 1;
    this.currentStep = targetStep;
    this.scrollToTop();
  }

  goToStep(step: number): void {
    if (step >= 1 && step <= this.totalSteps) {
      this.currentStep = step;
      this.scrollToTop();
    }
  }

  private validateCurrentStep(): boolean {
    const currentStepFields = this.getStepFields(this.currentStep);
    let isValid = true;

    currentStepFields.forEach(fieldName => {
      const control = this.cnForm.get(fieldName);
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
        const control = this.cnForm.get(fieldName);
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
      1: ['customerPRRef', 'gcDate', 'customerName', 'customerCode', 'customerId', 'transportServiceTypeId', 'transportSubService', 'BookingService', 'consignorId', 'consignorCode', 'consignorName', 'consignorAddress', 'consigneeId', 'consigneeName', 'consigneeCode', 'consigneeEmail', 'consigneeMobile', 'consigneeAddress', 'customerContractId', 'edd', 'rdd', 'riskCoverId', 'gcStatusId', 'pickupDateTime', 'isHazardous', 'isContracted', 'isWalkinCustomer', 'riskCoverAmount', 'BookingService', 'servingBranchId', 'deliveryBranchId', 'remarks', 'bookingBranchId'],
      2: ['shipmentDetails'], // Goods info - handled through array
      3: ['Charge'], // Charges - handled through array
      4: ['instructions'], // Instructions - handled through array
      5: ['invoice'], // Invoice - handled through array
      6: ['documents'], // Documents - handled through array
      7: [], // Service Jobs - no form validation needed
      8: [] // Review step
    };
    return stepFields[step] || [];
  }

  // Form submission
  onSubmit(): void {
    if (this.cnForm.valid) {
      // Form is complete and valid, submit directly
      this.submitcn();
    } else {
      // Form is incomplete and user hasn't confirmed
      this.confirmationService.confirm({
        message: 'Form is incomplete. Do you want to submit anyway?',
        header: 'Submit Incomplete Form',
        icon: 'pi pi-exclamation-triangle',
        accept: () => {
          this.submitcn();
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
          !(Array.isArray(item) && item.length === 0) &&
          (typeof item !== 'object' || Object.keys(item).length > 0)
        );
    } else if (obj && typeof obj === 'object') {
      return Object.keys(obj).reduce((acc, key) => {
        const value = this.cleanDeep(obj[key], isFieldVisible);
        if (
          value !== null &&
          value !== undefined &&
          !(typeof value === 'string' && value.trim() === '') &&
          !(Array.isArray(value) && value.length === 0) &&
          (typeof value !== 'object' || Object.keys(value).length > 0) &&
          isFieldVisible(key)
        ) {
          acc[key] = value;
        }
        return acc;
      }, {} as any);
    }
    return obj;
  }
  private submitcn(): void {

    const formValue = this.cnForm.value;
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
    // Remove keys with empty string, null, undefined, or empty array, and only include visible fields
    const payload = this.cleanDeep(payloadRest, this.isFieldVisible.bind(this));


    // Prepare FormData: main form as JSON, documents as binary, and metadata for each file
    const formData = new FormData();
    formData.append('data', JSON.stringify(payload));
    filesToSend.forEach((item, idx) => {
      // Use documentNumber as unique ID if available, otherwise generate a UUID
      const uniqueId = item.meta.documentNumber;
      // Use the real file name for backend
      const fileName = item.file instanceof File ? item.file.name : 'unnamed_blob';
      formData.append('files', item.file, `${uniqueId}_${fileName}`);
      formData.append(`filesMeta`, JSON.stringify({ ...item.meta, uniqueId }));
    });
    // Add filesInfo key with deleted and retained document info
    // Only include retained documents on edit, not on create
    let retainedDocuments: any[] = [];
    if (this.isEditMode && this.bookingId) {
      // Only include documents that existed before edit and are still present
      const originalIds = new Set((this.displayDocumentArray || []).map((d: any) => d.id));
      retainedDocuments = (formValue.documents || [])
        .map((doc: any) => {
          const id = doc.id || (doc.fileUpload && doc.fileUpload.id);
          return id && originalIds.has(id) && !this.documentsToDelete.includes(id)
            ? { id, ...doc }
            : null;
        })
        .filter(Boolean);
    }
    const filesInfo = {
      deleted: this.documentsToDelete,
      retained: retainedDocuments
    };
    formData.append('filesInfo', JSON.stringify(filesInfo));



    if (this.isEditMode && this.bookingId) {

      this.cnManagementService.updateCNManagement(this.bookingId, formData).subscribe({
        next: (response) => {
          if (response) {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Booking request updated successfully!'
            });
            setTimeout(() => {
              this.router.navigate(['/operations/cn-management/list']);
            }, 2000);
          } else {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to update booking request'
            });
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
    } else {
      // Create new booking (FormData)
      this.cnManagementService.createCNManagement(formData).subscribe({
        next: (response) => {
          if (response) {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Booking request submitted successfully!'
            });
            setTimeout(() => {
              this.router.navigate(['/operations/cn-management/list']);
            }, 2000);
          } else {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: response || 'Failed to submit booking request'
            });
          }
        },
        error: (error) => {
          console.error('Error submitting booking:', error);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to submit booking request. Please try again.'
          });
        }
      });
    }
  }

  // Helper methods for summary display
  getTotalWeight(): number {
    let totalWeight = 0;
    if (this.shipmentDetailsArray && this.shipmentDetailsArray.length > 0) {
      this.shipmentDetailsArray.controls.forEach((control: any) => {
        totalWeight += control.get('weight')?.value || 0;
      });
    }
    return totalWeight;
  }

  getTotalVolume(): number {
    let totalVolume = 0;
    if (this.shipmentDetailsArray && this.shipmentDetailsArray.length > 0) {
      this.shipmentDetailsArray.controls.forEach((control: any) => {
        totalVolume += control.get('volume')?.value || 0;
      });
    }
    return totalVolume;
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
    const formData = this.cnForm.value;

    // Send form data directly without cleaning
    this.cnManagementService.saveAsDraft(formData).subscribe({
      next: (response) => {
        if (response.success) {
          this.messageService.add({
            severity: 'info',
            summary: 'Draft Saved',
            detail: 'Booking request saved as draft successfully!'
          });
        } else {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: response.message || 'Failed to save draft'
          });
        }
      },
      error: (error) => {
        console.error('Error saving draft:', error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to save draft. Please try again.'
        });
      }
    });
  }

  // Helper methods for review step
  getFormCompletionStatus(): { completed: number; total: number; percentage: number } {
    const controls = this.cnForm?.controls;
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
    return this.isFieldRequiredGeneric(this.cnForm, fieldName);
  }

  // Helper method to check if a temp form field is required - Refactored to use common function
  isTempFieldRequired(formGroup: FormGroup, fieldName: string): boolean {
    return this.isFieldRequiredGeneric(formGroup, fieldName);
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
  // Typeahead handler and loader for Transport Sub Service
  onTransportSubServiceIdTypeahead(event: any): void {
    const transportServiceTypeId = this.cnForm?.get('transportServiceTypeId')?.value;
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
      }
    };
    if (searchTerm) {
      payload.filters.name = { contains: searchTerm };
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'name', payload)
      .subscribe((response: any) => {
        this.transportSubServiceIdOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.name || item.label || item.codeValue,
          value: item.id || item.value
        }));
      }, (error: any) => {
        this.transportSubServiceIdOptions = [];
      });
  }
  onTransportServiceTypeChange(event: any): void {
    const selectedId = event?.value || event;
    this.selectedTransportServiceTypeId = selectedId;
    if (this.cnForm) {
      this.cnForm.get('transportSubService')?.setValue(null);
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
    const endpoint = environment.baseUrls.api + this.endpoints.consignorConsignee; // Adjust endpoint if needed
    const payload: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      // filters: { type: 'CONSIGNOR' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, name: { contains: searchTerm } };
    }
    payload.include = {
      state: { select: { name: true } },
      city: { select: { name: true } },
      postalCode: { select: { code: true } }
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
    if (selectedOption && selectedOption.data) {
      this.cnForm.patchValue({
        consignorName: selectedOption.label,
        consignorId: selectedOption.value,
        consignorCode: selectedOption.data.consignorCode,
        consignorAddress: this.getFormattedAddress(selectedOption.data),
        consignorEmail: selectedOption.data.email,
        consignorMobile: selectedOption.data.phone,
      });
      this.consignorCity = selectedOption?.data?.city?.name || '';
      // Reverse: Reload serving branch options (origin) when consignor changes
      this.loadServingBranchOptions();
      this.addChargetable();
    }
  }

  addChargetable(): void {
    const serviceId = this.cnForm.get('transportServiceTypeId')?.value;
    const subServiceId = this.cnForm.get('transportSubService')?.value;
    const fromCity = this.consignorCity;
    const toCity = this.consigneeCity;

    this.ChargeArray.controls.forEach((control: any, index: number) => {
      if (control.get('isAutoPopulated')?.value === true) {
        this.ChargeArray.removeAt(index);
      }
    });

    if (serviceId && subServiceId && fromCity && toCity) {
      const charge = this.contractRateChartList.filter((item: any) =>
        item.serviceId === serviceId &&
        item.subServiceId === subServiceId &&
        item.fromGeoName.toLowerCase() === fromCity.toLowerCase() &&
        item.toGeoName.toLowerCase() === toCity.toLowerCase()
      )?.[0];

      this.editingChargeIndex = -1;

      if (charge?.id) {
        const taxRate = 12;
        const chargeValue = charge.freightRate || 0;
        const taxValue = (chargeValue * taxRate) / 100;
        const totalAmount = chargeValue + taxValue;

        this.tempChargeForm.patchValue({
          chargeTypeId: charge.chargeTypeId || '',
          chargeRate: charge.freightRate || 0,
          chargeName: charge.chargeType?.codeValue || '',
          chargeable: charge.freightRate ? true : false,
          rateBasisCodeId: charge.rateBasisCodeId || '',
          rateBasisName: charge?.rateBasisCode?.codeValue || '',
          chargeValue: chargeValue || 0,
          isAutoPopulated: true,
          taxRate: charge.taxRate || taxRate,
          taxValue: taxValue || 0,
          totalAmount: totalAmount || 0
        });
        this.autoSaveCharge();
      }
    }

  }


  autoSaveCharge(): void {
    // Mark all controls as touched to trigger validation
    // Object.keys(this.tempChargeForm.controls).forEach(key => {
    //   this.tempChargeForm.get(key)?.markAsTouched();
    // });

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
    // Check for duplicate by all required fields
    const requiredFields = ['chargeTypeId'];
    if (this.isDuplicateEntry(this.ChargeArray, requiredFields, this.tempChargeForm.value, this.editingChargeIndex)) {
      return;
    }

    const selectedValue = this.tempChargeForm.get('chargeTypeId')?.value;
    const selectedOption = this.chargeTypeOptions.find(option => option.value === selectedValue);

    const rateBasisSelected = this.tempChargeForm.get('rateBasisCodeId')?.value;
    const rateBasisOption = this.rateBasisCodeIdOptions.find(option => option.value === rateBasisSelected);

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
      chargeable: [, Validators.min(1)], rateBasisCodeId: [], rateBasisName: [],
      chargeValue: [, Validators.min(1)], taxRate: [Validators.required],
      taxValue: [, Validators.min(0)], totalAmount: [, Validators.min(1)]
    };
    this.saveArrayItemGeneric(this.ChargeArray, this.tempChargeForm, this.editingChargeIndex, validators, 'Charge', 'editingChargeIndex');
  }

  getFormattedAddress(addressObj: any): string {
    const parts = [
      addressObj.address?.trim(),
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

    if (selectedOption && selectedOption.data) {
      this.cnForm.patchValue({
        consigneeName: selectedOption.label,
        consigneeId: selectedOption.value,
        consigneeCode: selectedOption.data.consigneeCode,
        consigneeAddress: this.getFormattedAddress(selectedOption.data),
        consigneeEmail: selectedOption.data.email,
        consigneeMobile: selectedOption.data.phone,
      });
      this.consigneeCity = selectedOption?.data?.city?.name || '';
      // Reverse: Reload delivery branch options (delivery) when consignee changes
      this.loadDeliveryBranchOptions();
      this.addChargetable();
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
  onCnStatusTypeahead(event: any): void {
    this.loadCnStatusOptions(event?.filter ?? '');
  }
  loadCnStatusOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'CNStatus' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.cnStatusOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.codeValue,
          value: item.id
        }));
      }, (error: any) => {
        this.cnStatusOptions = [];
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
        this.ghuOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.ghuOptions = [];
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
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'ChargeType' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.chargeTypeOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.codeValue || item.name || 'Unknown',
          value: item.id
        }));
      }, (error: any) => {
        this.chargeTypeOptions = [];
      });
  }
  // Typeahead handler and loader for UOM
  onRateBasisCodeIdTypeahead(event: any): void {
    this.loadUOMIdOptions(event?.filter ?? '');
  }
  loadUOMIdOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'RateBasisCode' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.rateBasisCodeIdOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.codeValue || item.name || 'Unknown',
          value: item.id
        }));
      }, (error: any) => {
        this.rateBasisCodeIdOptions = [];
      });
  }

  // Typeahead handler and loader for Tax Rate
  onTaxRateTypeahead(event: any): void {
    this.loadTaxRateOptions(event?.filter ?? '');
  }
  loadTaxRateOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'TaxRate' }
    };
    if (searchTerm) {
      payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'codeValue', payload)
      .subscribe((response: any) => {
        this.taxRateOptions = (response?.data?.data || []).map((item: any) => ({
          label: `${item.codeValue || 'Unknown'}%`,
          value: parseFloat(item.codeValue || '0')
        }));
      }, (error: any) => {
        this.taxRateOptions = [];
      });
  }
  onServiceTypeDropdownTypeahead(event: any): void {
    this.loadServiceTypeOptions(event?.filter ?? '');
  }

  // Centralized function for loading service type options (typeahead or initial)
  private loadServiceTypeOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.service;
    const payload: any = {
      page: 1,
      limit: 50,
      sortBy: 'serviceName.codeValue',
      sortOrder: 'asc',
      select: {
        id: true,
        serviceCode: true,
        description: true,
        serviceName: { select: { codeValue: true } },
        SubService: {
          select: {
            id: true,
            name: true,
            description: true,
            JobMaster: {
              select: {
                jobCode: true,
                jobName: { select: { codeValue: true } },
                instructions: true,
                descriptions: true,
                TaskMaster: {
                  select: {
                    id: true,
                    name: true,
                    descriptions: true,
                    title: true,
                    sequence: true,
                    mandatory: true
                  }
                }
              }
            }
          }
        }
      }
    };
    // Only add 'filters' if searchTerm is present
    if (searchTerm) {
      payload.filters = { serviceName: { codeValue: { contains: searchTerm } } };
    }
    // Defensive: remove 'filter' if present
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'serviceName.codeValue', payload)
      .subscribe((response: any) => {
        this.serviceJobsData = response?.data?.data || [];
        // Do NOT assign to transportServiceTypeOptions here anymore
        this.BookingServiceOptions = (response?.data?.data || []).map((item: any) => ({
          label: `${this.getFieldValue(item, 'serviceName.codeValue')} - ${this.getFieldValue(item, 'serviceCode')}`,
          value: this.getFieldValue(item, 'id'),
          data: item
        }));
      }, (error: any) => {
        // Do nothing for transportServiceTypeOptions here
      });
  }

  loadDeliveryBranchOptions(): void {
    const selectedConsigneeId = this.cnForm.get('consigneeId')?.value;

    const selectedConsignee = this.consigneeOptions.find(option => option.value === selectedConsigneeId);

    const postalCodeId = selectedConsignee?.data?.postalCodeId || null;

    this.loadBranchOptions(
      postalCodeId,
      this.deliveryBranchOptions,
      'Select Consignee First',
      () => {
        // Always prefill the first value if available
        if (this.deliveryBranchOptions.length > 0 && !this.deliveryBranchOptions[0].disabled) {
          this.cnForm.patchValue({ deliveryBranchId: this.deliveryBranchOptions[0].value });
        }
      }
    );
  }

  loadServingBranchOptions(): void {
    const selectedConsignorId = this.cnForm.get('consignorId')?.value;

    const selectedConsignor = this.consignorOptions.find(option => option.value === selectedConsignorId);

    const postalCodeId = selectedConsignor?.data?.postalCodeId || null;

    this.loadBranchOptions(
      postalCodeId,
      this.servingBranchOptions,
      'Select Consignor First',
      () => {
        // Always prefill the first value if available
        if (this.servingBranchOptions.length > 0 && !this.servingBranchOptions[0].disabled) {
          this.cnForm.patchValue({ servingBranchId: this.servingBranchOptions[0].value });
        }
      }
    );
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
        this.containsOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.containsOptions = [];
      });
  }

  loadServiveTypeOptions(): void {
    const payload = {
      "page": 1,
      "limit": 50,
      sortBy: 'serviceName.codeValue',
      sortOrder: 'asc',
      "select": {
        "id": true,
        "serviceCode": true,
        "description": true,
        "serviceName": {
          "select": {
            "codeValue": true
          }
        },
        "SubService": {
          "select": {
            "id": true,
            "name": true,
            "description": true,
            "JobMaster": {
              "select": {
                "jobCode": true,
                "jobName": {
                  "select": {
                    "codeValue": true
                  }
                },
                "instructions": true,
                "descriptions": true,
                "TaskMaster": {
                  "select": {
                    "id": true,
                    "name": true,
                    "descriptions": true,
                    "title": true,
                    "sequence": true,
                    "mandatory": true
                  }
                }
              }
            }
          }
        }
      }
    }
    this.masterDataService.getServiceType(payload).subscribe((response: any) => {
      // Store full service data for service jobs component
      this.serviceJobsData = response?.data?.data || [];

      // Map for additional services dropdown - using the correct field structure
      this.BookingServiceOptions = response?.data?.data?.map((item: any) => ({
        label: `${this.getFieldValue(item, 'serviceName.codeValue')} - ${this.getFieldValue(item, 'serviceCode')}`,
        value: this.getFieldValue(item, 'id'),
        data: item // Store full item data
      }));
    });
  }

  onGHUChange(event: any): void {
    const selectedOption = this.ghuOptions.find(opt => opt.value === event.value);
    if (selectedOption && selectedOption?.label) {
      this.tempShipmentForm.patchValue({
        ghuDescription: selectedOption?.data?.description || '',
        ghuCode: selectedOption?.data?.code,
        ghuName: selectedOption?.data?.name,
        ghuid: selectedOption?.value,
      });
      if (selectedOption?.data?.ghuCode?.serialNumber) {
        this.tempShipmentForm.get('ghuSrNo')?.setValidators([Validators.required]);
        this.tempShipmentForm.get('ghuSrNo')?.updateValueAndValidity();
      } else {
        this.tempShipmentForm.get('ghuSrNo')?.clearValidators();
        this.tempShipmentForm.get('ghuSrNo')?.updateValueAndValidity();
      }
    }
  }

  // Handle contains selection and auto-populate instructions
  onContainsChange(event: any): void {
    // Check if containsOptions is loaded
    if (!this.containsOptions || this.containsOptions.length === 0) {
      return;
    }
    const selectedOption = this.containsOptions.find(opt => opt.value === event.value);
    if (selectedOption && selectedOption.data) {

      this.tempShipmentForm.patchValue({
        hsnCode: selectedOption.data?.hsnCode?.hsnSacCode || '',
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
      this.cnForm.patchValue({
        customerId: selectedOption.value,
        customerCode: selectedOption.data.code,
        customerName: selectedOption.data.name
      });
      // Filter contract options based on selected customer
      this.contractRateChartList = [];
      if (selectedOption?.data?.isCNSAddAllowed) {
        this.showConsignorConsigneeAddButton = true;
      }
      this.cnForm.get('customerContractId')?.reset();
      this.getDefaultContract = true;
      this.loadContractOptionsByCustomer(selectedOption.value);
    }
  }

  // Additional Services Reorder Methods
  onBookingServiceChange(event: any): void {
    if (event.value && event.value.length > 0) {
      this.selectedBookingService = event?.value.map((id: string) => {
        const option = this.BookingServiceOptions.find(opt => opt.value === id);
        return option || { value: id, label: id };
      });
    } else {
      this.selectedBookingService = [];
    }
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

    // Update the form control
    const newValues = this.selectedBookingService.map(service => service.value);
    this.cnForm.patchValue({
      BookingService: newValues
    });
  }

  loadContractOptionsByCustomer(customerId: string = ''): void {
    let payload = {
      "page": 1,
      "limit": 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: {},
      "include": {
        rateCharts:
        {
          include: {
            "rateBasisCode":
            {
              "select":
                { "codeValue": true }
            },
            "service": {
              "select": {
                "nameCode": true
              }
            },
            "chargeType": {
              "select": {
                "codeValue": true
              }
            },
            "subService": {
              "select": {
                "name": true
              }
            },
            "materialType": {
              "select": {
                "nameCode": true
              }
            },
            "vehicleType": {
              "select": {
                "vehicleType": true
              }
            }
          }
        }

      }
    };

    if (customerId) {
      payload.filters = { "customerId": customerId };
    } else {
      payload.filters = { "standardContract": true };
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
          this.cnForm.patchValue({ customerContractId: options[0].value });
          this.contractRateChartList = options[0]?.data?.rateCharts || [];
          this.addChargetable();
        } else {
          this.cnForm.get('customerContractId')?.reset();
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
    if (searchTerm) {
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
  onGcTypeTypeahead(event: any): void {
    this.loadGcTypeOptions(event?.filter ?? '');
  }
  loadGcTypeOptions(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode; // Set this in your endpoints
    const payload: any = {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'CNTYPE' }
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

        // Update contains options if this is for article or material master
        if (targetArray === this.containsOptions) {
          this.containsOptions = [...targetArray];
        }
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
    postalCodeId: string | null,
    targetArray: any[],
    placeholderMessage: string,
    autoSelectCallback?: () => void
  ): void {

    if (!postalCodeId) {
      targetArray.length = 0;
      targetArray.push({ label: placeholderMessage, value: '', disabled: true });
      return;
    }

    const payload = {
      sortBy: 'branchCode',
      sortOrder: 'asc', filters: { postalCodeId }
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
          autoSelectCallback();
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
        // Add new item
        const newGroup = this.createFormGroup(formGroup?.value, validators);
        array.push(newGroup);

        // Update display array
        this.updateDisplayArray(array, array?.length - 1, formGroup?.value);

        // Update instructions display array if this is an instruction
        if (array === this.instructionsArray) {
          this.updateInstructionsDisplayArray();
        }
      }

      // Reset the form
      formGroup?.reset();

      // Reset the appropriate editing index
      (this as any)[editingIndexProperty] = null;

      this.showSuccessMessage(`${itemName} saved successfully!`);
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
  private getLabelFromOptions(value: string, optionsArray: any[], labelField: string = 'label'): string {
    const option = optionsArray.find(opt => opt.value === value);
    return option ? option[labelField] : value;
  }

  parseDimensionsString(dimensionsString: string): void {
    // Parse dimensions string like "10 × 20 × 30" into individual values
    if (dimensionsString && dimensionsString.includes('×')) {
      const parts = dimensionsString.split('×').map(part => part.trim());
      if (parts.length === 3) {
        this.dimensions.length = parseFloat(parts[0]) || 0;
        this.dimensions.width = parseFloat(parts[1]) || 0;
        this.dimensions.height = parseFloat(parts[2]) || 0;
      }
    }
  }

  // Dimension calculation methods
  onDimensionChange(dimension: 'length' | 'width' | 'height', event: any, lengthInput: HTMLInputElement, widthInput: HTMLInputElement, heightInput: HTMLInputElement): void {
    const value = parseFloat(event.target.value) || 0;
    this.dimensions[dimension] = value;
    // Calculate volume and round to 3 decimals
    const volume = this.getCalculatedVolume();
    const roundedVolume = this.roundToDecimals(volume, 3);
    const dimensionsString = this.getDimensionsString();
    // Update the temp form controls
    this.tempShipmentForm.patchValue({
      dimensions: dimensionsString,
      volume: roundedVolume
    });
    // Also update local dimensions object for debugging
    // Update the hidden form control
    this.updateDimensionsFormControl();
  }

  getCalculatedVolume(): number {
    // Always return rounded to 3 decimals for consistency
    const volume = this.dimensions.length * this.dimensions.width * this.dimensions.height;
    return this.roundToDecimals(volume, 3);
  }

  getDimensionsString(): string {
    if (this.dimensions.length > 0 || this.dimensions.width > 0 || this.dimensions.height > 0) {
      return `${this.dimensions.length} × ${this.dimensions.width} × ${this.dimensions.height}`;
    }
    return '';
  }

  private updateDimensionsFormControl(): void {
    // Find the current shipment form and update its dimensions and volume controls
    const shipmentArray = this.cnForm.get('shipmentDetails') as FormArray;
    if (shipmentArray && shipmentArray.length > 0) {
      const currentIndex = shipmentArray.length - 1;
      const currentShipment = shipmentArray.at(currentIndex) as FormGroup;
      if (currentShipment) {
        const volume = this.getCalculatedVolume();
        currentShipment.patchValue({
          dimensions: this.getDimensionsString(),
          volume: volume > 0 ? volume : 0
        });
      }
    }
  }
}


