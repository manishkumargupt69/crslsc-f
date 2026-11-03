import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { CardModule } from 'primeng/card';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BookingRequestCreateComponent } from '../../booking-request/booking-request-create/booking-request-create.component';
import { ConfirmationService, MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { RadioButtonModule } from 'primeng/radiobutton';
import { InputTextarea } from 'primeng/inputtextarea';
import { HubManagementService } from '../hub-management/hub.service';
import { environment } from '../../../../environment/environment';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UtilityService } from '@/layout/service/utility.service';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import {
  BOOKING_ENDPOINTS,
  LOCATION_ENDPOINTS,
  GHU_ENDPOINTS,
  GN,
  CUSTOMER_ENDPOINTS,
  CONSIGNOR_CONSIGNEE_ENDPOINTS
} from '../../../apiEndPoint';

interface bookingJob {
  packageType: string;
  id?: string;
  selected?: boolean;
  mode: string;
  vehicleType: string;
  from: string;
  legBehavior: string;
  jobName: string;
  packageNumber: string;
  to: string;
  destination: string;
  ghu: string;
  br: string;
  cn: string;
  customer: string;
  consignee: string;
  totalWeight: number;
  totalVolume: number;
  ageingDays?: number;
  expectedDeliveryDate?: string;
  bookingRequest?: any;
}

@Component({
  selector: 'app-non-transportation-job-planning',
  imports: [
    InputTextModule,
    ButtonModule,
    TableModule,
    CommonModule,
    CardModule,
    FormsModule,
    ReactiveFormsModule,
    DialogModule,
    DropdownModule,
    CalendarModule,
    CheckboxModule,
    SelectModule,
    MultiSelectModule,
    RadioButtonModule,
    InputTextModule,
    BookingRequestCreateComponent,
    primeNgModules
  ],
  providers: [
    ConfirmationService,
    MessageService
  ],
  standalone: true,
  templateUrl: './non-transportation-job-planning.component.html',
  styleUrl: './non-transportation-job-planning.component.scss'
})
export class NonTransportationJobPlanningComponent implements OnInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private commonFunctionService = inject(CommonFunctionService);
  private utilityService = inject(UtilityService);

  constructor(private fb: FormBuilder, private hubService: HubManagementService) { }
  
  fromPage: string = '';
  isFilterVisible = signal(false);

  // Options for dropdowns
  locationOptions: any[] = [];
  jobNameOptions: any[] = [];
  ghuOptions: any[] = [];
  brOptions: any[] = [];
  cnOptions: any[] = [];
  customerOptions: any[] = [];
  consigneeOptions: any[] = [];
  handlerOptions: any[] = [];
  equipmentOptions: any[] = [];

  // Job lists
  filteredEligibleJobs: bookingJob[] = [];
  selectedJob: bookingJob | null = null; // Changed to single selection
  selectedPlannedJobs: bookingJob[] = [];
  plannedJobs: bookingJob[] = [];
  eligibleJobs: bookingJob[] = [];

  // Dialog states
  openBookingDialog: boolean = false;
  showResourceDialog: boolean = false;
  selectedBookingRequest: any = null;

  // Forms
  ntJobPlanningForm!: FormGroup;
  resourceAllocationForm!: FormGroup;

  ngOnInit(): void {
    this.initializeForms();
    this.initializeOptions();
    this.loadHandlersAndEquipment();
  }

  initializeForms(): void {
    this.ntJobPlanningForm = this.fb.group({
      location: [null, [Validators.required]],
      jobName: [''],
      ghu: [''],
      br: [''],
      cn: [''],
      customer: [''],
      consignee: ['']
    });

    this.resourceAllocationForm = this.fb.group({
      handlers: [[], [Validators.required]],
      equipment: [[], [Validators.required]],
      remarks: ['']
    });

    this.plannedJobs = [];
    this.filteredEligibleJobs = [...this.eligibleJobs];
  }

  toggleFilter() {
    this.isFilterVisible.update(value => !value);
    if (this.isFilterVisible()) {
      if (!this.brOptions || this.brOptions.length === 0) this.loadBr();
      if (!this.cnOptions || this.cnOptions.length === 0) this.loadCn();
      if (!this.jobNameOptions || this.jobNameOptions.length === 0) this.loadJobName();
      if (!this.locationOptions || this.locationOptions.length === 0) this.loadLocation();
      if (!this.customerOptions || this.customerOptions.length === 0) this.loadCustomer();
      if (!this.consigneeOptions || this.consigneeOptions.length === 0) this.loadConsignorConsignee();
    }
  }

  initializeOptions(): void {
    // Options are loaded on-demand when filters are opened.
  }

  loadHandlersAndEquipment(): void {
    // Dummy data for handlers - replace with actual API call
    this.handlerOptions = [
      { label: 'Handler 1 - John Doe', value: 'handler1' },
      { label: 'Handler 2 - Jane Smith', value: 'handler2' },
      { label: 'Handler 3 - Mike Johnson', value: 'handler3' },
      { label: 'Handler 4 - Sarah Williams', value: 'handler4' },
      { label: 'Handler 5 - Tom Brown', value: 'handler5' }
    ];

    // Dummy data for equipment - replace with actual API call
    this.equipmentOptions = [
      { label: 'Forklift - FK001', value: 'equip1' },
      { label: 'Pallet Jack - PJ002', value: 'equip2' },
      { label: 'Hand Truck - HT003', value: 'equip3' },
      { label: 'Crane - CR004', value: 'equip4' },
      { label: 'Conveyor Belt - CB005', value: 'equip5' }
    ];
  }

  openResourceAllocationDialog(): void {
    if (!this.selectedJob) {
      this.utilityService.showWarn(this.t('errorMessages.selectJobFirst', 'Please select a job first'), this.t('buttons.close', 'Close'));
      return;
    }
    this.resourceAllocationForm.reset();
    this.showResourceDialog = true;
  }

  closeResourceDialog(): void {
    this.showResourceDialog = false;
    this.resourceAllocationForm.reset();
  }

  allocateResourceAndPlan(): void {
    if (this.resourceAllocationForm.invalid || !this.selectedJob) {
      this.utilityService.showWarn(this.t('errorMessages.fillAllRequiredFields', 'Please fill all required fields'), this.t('buttons.close', 'Close'));
      return;
    }

    const resourceData = this.resourceAllocationForm.value;
    
    // Prepare payload for planning API
    const planningPayload = {
      jobId: this.selectedJob.id,
      handlers: resourceData.handlers,
      equipment: resourceData.equipment,
      remarks: resourceData.remarks
    };

    // Call planning API (using dummy endpoint for now)
    this.planJob(planningPayload);
  }

  private planJob(payload: any): void {
    // Dummy API endpoint - replace with actual endpoint
    const endpoint = environment.baseUrls.api + '/api/booking-jobs/plan'; // Dummy endpoint
    
    // For now, simulate API call with timeout
    setTimeout(() => {
      // Move the selected job to planned section
      if (this.selectedJob) {
        const idx = this.eligibleJobs.findIndex(c => c.id === this.selectedJob!.id);
        if (idx !== -1) {
          const job = this.eligibleJobs.splice(idx, 1)[0];
          if (!this.plannedJobs.some(p => p.id === job.id)) {
            this.plannedJobs.push({ ...job, selected: false });
          }
        }
      }

      this.filteredEligibleJobs = [...this.eligibleJobs];
      this.selectedJob = null;
      this.closeResourceDialog();
      this.utilityService.showSuccess(this.t('info.jobPlannedSuccess', 'Job planned successfully'), this.t('buttons.close', 'Close'));
    }, 500);

    // Uncomment when actual API is available:
    /*
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        // Move the selected job to planned section
        if (this.selectedJob) {
          const idx = this.eligibleJobs.findIndex(c => c.id === this.selectedJob!.id);
          if (idx !== -1) {
            const job = this.eligibleJobs.splice(idx, 1)[0];
            if (!this.plannedJobs.some(p => p.id === job.id)) {
              this.plannedJobs.push({ ...job, selected: false });
            }
          }
        }
        
        this.filteredEligibleJobs = [...this.eligibleJobs];
        this.selectedJob = null;
        this.closeResourceDialog();
        this.utilityService.showSuccess('Job planned successfully', 'Close');
      }, (error: any) => {
        this.utilityService.showError(error.message || 'Error planning job', 'Close');
      });
    */
  }

  clearFilters(): void {
    this.ntJobPlanningForm.reset();
  }

  onOpenBookingDialog(event: any, bookingRequest: any) {
    this.fromPage = 'BR';
    event.stopPropagation();
    this.openBookingDialog = true;
    this.selectedBookingRequest = bookingRequest;
  }

  onOpenGcDialog(event: any, bookingRequest: any) {
    this.fromPage = 'CN';
    event.stopPropagation();
    this.openBookingDialog = true;
    this.selectedBookingRequest = { ...bookingRequest, id: bookingRequest?.gcId };
  }

  closeDialog(): void {
    this.openBookingDialog = false;
    this.selectedBookingRequest = null;
  }

  onSelectAllScanned(event: any) {
    if (event && event.checked) {
      this.selectedPlannedJobs = [...this.plannedJobs];
      this.plannedJobs.forEach(item => item.selected = true);
    } else {
      this.selectedPlannedJobs = [];
      this.plannedJobs.forEach(item => item.selected = false);
    }
  }

  onRowSelectScanned(event: any, row: any) {
    if (event.checked) {
      this.selectedPlannedJobs.push(row);
    } else {
      const index = this.selectedPlannedJobs.findIndex(x => x.id === row.id);
      if (index >= 0) {
        this.selectedPlannedJobs.splice(index, 1);
      }
    }
    if (this.selectedPlannedJobs.length === this.plannedJobs.length) {
      this.onSelectAllScanned({ checked: true });
    } else {
      this.selectedPlannedJobs = [...this.selectedPlannedJobs];
      this.plannedJobs = [...this.plannedJobs];
    }
  }

  onUndoScanSelected(rows: bookingJob[] | bookingJob) {
    let toUndo: bookingJob[] = [];
    if (Array.isArray(rows)) {
      toUndo = rows;
    } else if (rows) {
      toUndo = [rows];
    }
    
    toUndo.forEach(row => {
      row.selected = false;
      const idx = this.plannedJobs.findIndex(c => c.id === row.id);
      if (idx !== -1) {
        this.plannedJobs.splice(idx, 1);
      }
    });
    
    const newItems = toUndo.filter(
      undoItem => !this.eligibleJobs.some(job => job.id === undoItem.id)
    );
    this.eligibleJobs = [...this.eligibleJobs, ...newItems];
    this.filteredEligibleJobs = [...this.eligibleJobs];
    this.selectedPlannedJobs = [];
  }

  cleanObject(obj: any): any {
    return Object.fromEntries(
      Object.entries(obj).filter(([_, value]) => value)
    );
  }

  getNonTransportationJobs(f: any) {
    const { jobName, location, br, cn, consignee, customer } = this.cleanObject(f);
    let filters: any = {
      jobName: jobName ? { equals: jobName } : undefined,
      jobLocation: location ? { equals: location } : undefined,
    };

    if (br) {
      filters["bookingRequest"] = { id: { in: br } };
    }

    if (cn) {
      filters["bookingRequest"] = { ...filters.bookingRequest, gcId: { in: cn } };
    }

    if (customer) {
      filters["bookingRequest"] = { ...filters.bookingRequest, customerId: { equals: customer } };
    }

    if (consignee) {
      filters["bookingRequest"] = { ...filters.bookingRequest, consigneeId: { equals: consignee } };
    }

    Object.keys(filters).forEach(
      key => filters[key] === undefined && delete filters[key]
    );
    this.searchBookingJobs(filters);
  }

  private searchBookingJobs(filters: any = {}): void {
    const endpoint = environment.baseUrls.api + BOOKING_ENDPOINTS.GET_ALL_BOOKINGJOBS;
    const payload: any = {
      page: 1,
      limit: 50,
      sortBy: 'jobName',
      sortOrder: 'asc',
      filters: {
        ...filters,
        jobType: 'NON_TRANSPORT',
        status: "Pending"
      }
    };
    
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        const scannedIds = new Set((this.plannedJobs || []).map((job: any) => job.id));
        const allJobs = (response?.data?.data || []).map((item: any) => ({
          ...item
        }));
        this.eligibleJobs = allJobs.filter((job: any) => !scannedIds.has(job.id));
        this.filteredEligibleJobs = [...this.eligibleJobs];
      }, (error: any) => {
        this.eligibleJobs = [];
        this.filteredEligibleJobs = [];
      });
  }

  onFormSubmit() {
    let { location } = this.ntJobPlanningForm.value;
    let Payload = {
      location: location,
      jobIds: this.plannedJobs.map(j => j.id)
    }
    Payload = this.cleanObject(Payload);
    this.allocate(Payload);
  }

  private allocate(payload: any = {}): void {
    const endpoint = environment.baseUrls.api + BOOKING_ENDPOINTS.ALLOCATE_BOOKINGJOBS;
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        this.utilityService.showSuccess(this.t('info.tripAllocatedSuccess', 'Trip allocated successfully'), this.t('buttons.close', 'Close'));
        window.location.reload();
      }, (error: any) => {
        this.utilityService.showError(error.message || this.t('errorMessages.errorAllocatingJobs', 'Error allocating booking jobs'), error.status || this.t('common.unknownError', 'Unknown error'));
      });
  }

  // Filter methods
  onCnFilter(event: any): void {
    this.loadCn(event?.filter ?? '');
  }

  private loadCn(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + GN.GET_ALL;
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'gcNumber',
      sortOrder: 'asc',
    };
    if (searchTerm && searchTerm?.length < 2) {
      return;
    }
    if (searchTerm) {
      payload.filters = { gcNumber: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        this.cnOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.gcNumber,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.cnOptions = [];
      });
  }

  onBrFilter(event: any): void {
    this.loadBr(event?.filter ?? '');
  }

  private loadBr(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + BOOKING_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'bookingNo',
      sortOrder: 'asc',
    };
    if (searchTerm && searchTerm?.length < 2) {
      return;
    }
    if (searchTerm) {
      payload.filters = { bookingNo: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        this.brOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.bookingNo,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.brOptions = [];
      });
  }

  onCustomerFilter(event: any): void {
    this.loadCustomer(event?.filter ?? '');
  }

  private loadCustomer(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + CUSTOMER_ENDPOINTS.GET_ALL;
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
        this.customerOptions = [];
      });
  }

  onConsigneeFilter(event: any): void {
    this.loadConsignorConsignee(event?.filter ?? '');
  }

  private loadConsignorConsignee(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + CONSIGNOR_CONSIGNEE_ENDPOINTS.GET_ALL;
    const payload: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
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
        this.consigneeOptions = (response?.data?.data || []).map((item: any) => ({
          label: item?.nameCode || item?.contactPerson || 'Unknown',
          value: item?.id,
          data: item
        }));
      }, (error: any) => {
        this.consigneeOptions = [];
      });
  }

  onGhuFilter(event: any): void {
    this.loadGhu(event?.filter ?? '');
  }

  loadGhu(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + GHU_ENDPOINTS.GET_ALL;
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

  onLocationFilter(event: any): void {
    this.loadLocation(event?.filter ?? '');
  }

  private loadLocation(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + LOCATION_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'nameCode',
      sortOrder: 'asc',
    };
    if (searchTerm && searchTerm?.length < 2) {
      return;
    }
    if (searchTerm) {
      payload.filters = { nameCode: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        const options = (response?.data?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.nameCode,
          id: item.id,
          data: item
        }));
        this.locationOptions = options;
      }, (error: any) => {
        this.locationOptions = [];
      });
  }

  onJobNameFilter(event: any): void {
    this.loadJobName(event?.filter ?? '');
  }

  private loadJobName(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + BOOKING_ENDPOINTS.GET_ALL_BOOKINGJOBS;
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'jobName',
      sortOrder: 'asc',
    };
    if (searchTerm && searchTerm?.length < 2) {
      return;
    }
    payload.filters = { jobType: 'NON_TRANSPORT', status: "Pending" };
    if (searchTerm) {
      payload.filters = { ...payload.filters, jobName: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.searchDropdown(endpoint, payload)
      .subscribe((response: any) => {
        this.jobNameOptions = (response?.data?.data || []).map((item: any) => ({
          label: item.jobName,
          labelGcNumber: item.jobName + '(' + item?.bookingRequest?.bookingNo + ')',
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.jobNameOptions = [];
      });
  }
}
