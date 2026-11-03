import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { CardModule } from 'primeng/card';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, FormArray, Validators, FormControl } from '@angular/forms';
import {BookingRequestCreateComponent} from '../../booking-request/booking-request-create/booking-request-create.component';
import { ConfirmationService, MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { HubManagementService } from '../hub-management/hub.service';
import { environment } from '../../../../environment/environment';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { 
  VEHICLE_TYPE_ENDPOINTS, 
  BOOKING_ENDPOINTS, 
  SHIP_POINT_ENDPOINTS,
  GHU_ENDPOINTS,
  GN,
  CUSTOMER_ENDPOINTS,
  CONSIGNOR_CONSIGNEE_ENDPOINTS
} from '../../../apiEndPoint';
import { from } from 'rxjs';

interface bookingJob {
  id?: string;
  from: string;
  jobName: string;
  br: string;
  customer: string;
}

@Component({
  selector: 'app-non-transport-job-planning',
  templateUrl: './non-transport-job-planning.component.html',
  styleUrl: './non-transport-job-planning.component.scss',
  standalone: true,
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
    BookingRequestCreateComponent
  ],
  providers: [
    ConfirmationService,
    MessageService
  ],
})
export class NonTransportJobPlanningComponent {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private commonFunctionService = inject(CommonFunctionService);
  private utilityService = inject(UtilityService);

  constructor(private fb: FormBuilder, private hubService: HubManagementService) { }
  fromPage: string = '';
  selectedBranch:string = '';
  selectedBranchId:string = '';
  userCompany:any[] = [];
  getBranchById=(arr: any[], id: string) => arr.flatMap(item => item.userBranch || []).find(b => b.branchId === id)?.branch || null;
  selectedBranchObject:any = {};
  selectedTasks:any[] = [];
    showTaskDialog: boolean = false;
    locationOptions: any[] = [];
    jobNameOptions:any[] = [];
    brOptions: any[] = [];
    customerOptions: any[] = [];
    filteredEligibleJobs: bookingJob[] = [];
    selectedJobs: bookingJob[] = [];
    selectedPlannedJobs: bookingJob[] = [];
    plannedJobs: bookingJob[] = [];
    latestScannedConsignment: bookingJob | null = null;
    eligibleJobs: bookingJob[] = [];
    selectedVehicleType: any = {};
    openBookingDialog: boolean = false;
    selectedBookingRequest: any = null;
    nonTransportationExecutionForm!: FormGroup;
    selectedJobId: string = '';
  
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
      this.selectedBookingRequest = {...bookingRequest,id: bookingRequest?.gcId};
    }

  onOpenTaskDialog(task: any[]): void {
    this.selectedTasks= task || [];
    this.showTaskDialog = true;
  }

  closeTaskDialog(): void {
    this.showTaskDialog = false;
    this.selectedTasks = [];
  }
  
  
  
    closeDialog(): void {
      this.openBookingDialog = false;
      this.selectedBookingRequest = null;
    }
  
  
    onRowClick(event: any, row: any) {
      this.selectedJobId = row.id;
    }
  
  
  
    ngOnInit(): void {
      this.selectedBranch = localStorage['selectedBranch']|| '';
      this.selectedBranchId = localStorage['selectBranchId'] || '';
      this.userCompany= JSON.parse(localStorage['loginInfo']||'[]')?.userData?.userCompany||[];
      this.selectedBranchObject=this.getBranchById(this.userCompany, this.selectedBranchId || '');
      this.locationOptions = [
        { label: this.selectedBranchObject?.branchName || this.selectedBranch || '', value: this.selectedBranchId ||''},
      ];
  
      this.nonTransportationExecutionForm = this.fb.group({
        from:['', Validators.required],
        jobName: [''],
        br: [''],
        customer: ['']
      });
      this.plannedJobs = [];
      this.filteredEligibleJobs = [...this.eligibleJobs];
      this.selectedJobs = [];
      this.initializeOptions();
    }
  
    initializeOptions(): void {
      this.loadJobName();
      this.loadCustomer();
      this.loadBr();
  
      this.nonTransportationExecutionForm.patchValue({
        from: this.selectedBranchId || ''
      });
      this.nonTransportationExecutionForm.updateValueAndValidity();
    }
  
    clearFilters(): void {
      this.nonTransportationExecutionForm.reset();
       this.nonTransportationExecutionForm.patchValue({
        from:  this.selectedBranchId || ''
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
        if(searchTerm && searchTerm?.length<2){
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
      const endpoint = environment.baseUrls.api + CUSTOMER_ENDPOINTS.GET_ALL; // Adjust if needed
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
          console.error('Error loading customers:', error);
          this.customerOptions = [];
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
        if(searchTerm && searchTerm?.length<2){
          return;
        }
        payload.filters = { jobType:'NON_TRANSPORT',status:"Pending"};
        if (searchTerm) {
          payload.filters = {...payload.filters, jobName: { contains: searchTerm }};
        }
        if (payload.filter) {
          delete payload.filter;
        }
        this.commonFunctionService.searchDropdown(endpoint, payload)
          .subscribe((response: any) => {
            this.jobNameOptions = (response?.data?.data || []).map((item: any) => ({
              label: item.jobName,
              labelGcNumber: item.jobName+'('+item?.bookingRequest?.bookingNo+')',
              value: item.id,
              data: item
            }));
          }, (error: any) => {
            this.jobNameOptions = [];
          });
    }
  

  
    cleanObject(obj: any): any {
      return Object.fromEntries(
        Object.entries(obj).filter(([_, value]) => value)
      );
    }
  
    getTransportationJobs(f: any) {
      const {from, jobName, br, customer} = this.cleanObject(f);
      let filters: any = {
        branchId: from ? { equals: from } : undefined,
          jobName: jobName ? { equals: jobName } : undefined,
        };
        
        if (br) {
          filters["bookingRequest"] ={id:{ in: br }};
        }
  
        if (customer) {
          filters["bookingRequest"] = {...filters.bookingRequest, customerId: { equals: customer }};
        }
        
        Object.keys(filters).forEach(
          key => filters[key] === undefined && delete filters[key]
        );
        this.searchBookingJobs(filters);
  
    }
  
  
    private searchBookingJobs(filters: any={}): void {
        const endpoint = environment.baseUrls.api + BOOKING_ENDPOINTS.GET_ALL_BOOKINGJOBS;
        const payload: any = {
          page: 1,
          limit: 50,
          sortBy: 'jobName',
          sortOrder: 'asc',
          include: {bookingTask: true},
          filters: {
            ...filters,
            jobType:'NON_TRANSPORT',
            status:"Pending"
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
      let {mode, vehicleType, from, to, legBehavior, destination}=this.nonTransportationExecutionForm.value;
      if(mode && mode==='Road' && !vehicleType){
        this.utilityService.showWarn(this.t('errorMessages.selectVehicleTypeRoad', 'Please select vehicle type for Road transport mode'), this.t('buttons.close', 'Close'));
        return;
      }
      let Payload={
        transportMode:mode,
        vehicleTypeId:vehicleType,
        source:from,
        destination:destination,
        via:to,
        legBehavior,
        jobIds:this.plannedJobs.map(j=>j.id)
      }
      Payload = this.cleanObject(Payload);
      this.allocate(Payload);
    }
  
    private allocate(payload: any={}): void {
        const endpoint = environment.baseUrls.api + BOOKING_ENDPOINTS.ALLOCATE_BOOKINGJOBS;
        this.commonFunctionService.searchDropdown(endpoint, payload)
          .subscribe((response: any) => {
            this.utilityService.showSuccess(this.t('toast.tripAllocatedSuccess', 'Trip allocated successfully'), this.t('buttons.close', 'Close'));
            window.location.reload();
          }, (error: any) => {
            this.utilityService.showError(error.message || this.t('errorMessages.errorAllocatingJobs', 'Error allocating booking jobs'), error.status || this.t('errorMessages.unknownError', 'Unknown error'));
          });
    }

}
