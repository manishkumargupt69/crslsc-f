import { Component, OnInit, OnDestroy, AfterViewInit, ViewEncapsulation, ViewChild, TemplateRef, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil, combineLatest, forkJoin, of, Observable } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { OperationService } from '../../operation.service';
import { GlobalService } from '@/pages/masterData/global/global.service';
import {
  QUICK_CODE_ENDPOINTS,
  SERVICE_ENDPOINTS,
  SUB_SERVICE_ENDPOINTS,
  SHIPPER_ENDPOINTS,
  STATE_ENDPOINTS,
  CITY_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  SHIP_POINT_ENDPOINTS
} from '@/apiEndPoint';
import { AdminService } from '@/pages/masterData/admin/admin.service';

@Component({
  selector: 'app-assesment-request-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DatePickerModule,
    InputTextModule,
    ButtonModule,
    TooltipModule,
    ConfirmDialogModule,
    LazyDropdownComponent,
    SortableFilterTableComponent
  ],
  providers: [ConfirmationService],
  templateUrl: './assesment-request-form.component.html',
  styleUrl: './assesment-request-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class AssesmentRequestFormComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly operationService = inject(OperationService);
  private readonly globalService = inject(GlobalService);
  private readonly adminService = inject(AdminService);
  private readonly utilityService = inject(UtilityService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly allSubServiceIdByService = new Map<string, string>();
  private allDomainId: string | null = null;

  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;

  form!: FormGroup;
  isAddMode = true;
  viewOnly = false;
  recordId: string | null = null;
  returnUrl = '/masterData/operation/assesment-request';
  private navigationInfo: any;
  isSaving = false;
  private isPopulating = false;
  initialLoadedData: any = null;
  readonly today = new Date(new Date().setHours(0, 0, 0, 0));
  get minDate(): Date | null {
    return this.isAddMode ? this.today : null;
  }

  // Main Parameter Table State
  mainParameterList: any[] = [];
  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  isLoadingParameters = false;

  // Selected Option Data for Lazy Dropdowns
  selectedMaterialGroupData: any = null;
  selectedServiceData: any = null;
  selectedSubServiceData: any = null;
  selectedDemandedByData: any = null;
  selectedAssesmentOfData: any = null;
  selectedDomainData: any = null;
  selectedGeoTypeData: any = null;
  selectedGeoNameData: any = null;

  // Geo Type & Geo Name state
  readonly geoTypeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly geoTypePayload = { filters: { codeType: 'Geo' }, sortBy: 'codeValue', sortOrder: 'asc' };
  geoEndpoint: string = '';
  geoPayload: any = {};
  geoOptionLabel: string = 'name';
  geoOptionValue: string = 'name';
  showGeoDropdown = true;

  // Endpoints
  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly serviceEndpoint = SERVICE_ENDPOINTS.GET_ALL;
  readonly subServiceEndpoint = SUB_SERVICE_ENDPOINTS.GET_ALL;
  readonly shipperEndpoint = SHIPPER_ENDPOINTS.GET_ALL;
  readonly materialGroupPayload = {
    filters: { codeType: 'MaterialGroup' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };
  readonly domainPayload = {
    filters: { codeType: 'DomainType' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly servicePayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  get subServicePayload(): Record<string, unknown> {
    const sId = this.form.get('serviceId')?.value;
    return {
      filters: sId ? { serviceMasterId: sId } : {},
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  readonly assessmenmtOfPayload = {
    sortBy: 'companyName',
    sortOrder: 'asc',
    filters: {
      shipperType: {
        codeValue: { not: 'Shipper' }
      }
    }
  };

  readonly demandedByPayload = {
    sortBy: 'companyName',
    sortOrder: 'asc'
  };

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navigationInfo = nav?.extras?.info;
    if (this.navigationInfo?.returnUrl) {
      this.returnUrl = this.navigationInfo.returnUrl;
    }
    this.viewOnly = this.navigationInfo?.viewOnly === true;
  }

  ngOnInit(): void {
    this.buildForm();

    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const id = params['id'];
      if (id) {
        this.recordId = id;
        this.isAddMode = false;
        this.getDetails(id);
        return;
      }
      this.recordId = null;
      this.isAddMode = true;
    });

    combineLatest([
      this.form.controls['serviceId'].valueChanges,
      this.form.controls['subServiceId'].valueChanges,
      this.form.controls['domainId'].valueChanges
    ])
      .pipe(takeUntil(this.destroy$))
      .subscribe(([serviceId, subServiceId, domainId]) => {
        if (this.viewOnly || this.isPopulating) return;
        if (serviceId && subServiceId && domainId) {
          this.fetchParameters(serviceId, subServiceId, domainId);
        } else {
          this.mainParameterList = [];
        }
      });
  }

  ngAfterViewInit(): void {
    if (this.lineNoCol) {
      this.cellTemplatesMap = { lineNo: this.lineNoCol };
    }
  }

  private buildForm(): void {
    this.form = this.fb.group({
      materialGroupId: [null],
      serviceId: [null, Validators.required],
      subServiceId: [null],
      toBeCompletedBy: [null],
      demandedById: [null, Validators.required],
      assesmentOfId: [null, Validators.required],
      domainId: [null, Validators.required],
      geoTypeId: [null],
      geoName: [null]
    });
  }

  isFieldRequired(controlName: string): boolean {
    const control = this.form?.get(controlName);
    return control ? control.hasValidator(Validators.required) : false;
  }

  getDetails(id: string): void {
    const payload = {
      include: {
        materialGroup: { select: { id: true, codeValue: true } },
        service: { select: { id: true, nameCode: true } },
        subService: { select: { id: true, name: true } },
        demandedBy: { select: { id: true, companyName: true } },
        assesmentOf: { select: { id: true, companyName: true } },
        domain: { select: { id: true, codeValue: true } },
        geoType: { select: { id: true, codeValue: true } },
        auditors: { include: { auditor: { select: { id: true, nameCode: true } } } },
        parameters: {
          include: {
            mainParameter: { select: { codeValue: true } },
            parameterType: { select: { codeValue: true } },
            domain: { select: { codeValue: true } },
            apiSource: { select: { codeValue: true } },
            country: { select: { nameCode: true } },
            state: { select: { nameCode: true } },
            responseType: { select: { codeValue: true } },
            service: { select: { nameCode: true } },
            subService: { select: { name: true } },
            overallGroupingValue: { select: { codeValue: true } },
            specialCommodityValue: { select: { codeValue: true } },
            productCategory: { select: { codeValue: true } }
          }
        }
      }
    };
    this.operationService.getAssesmentRequestDetail(id, payload).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.populateForm(res.data.data);
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadDetails', 'Failed to load details.'));
      }
    });
  }

  private populateForm(data: any): void {
    this.isPopulating = true;
    this.initialLoadedData = data;

    this.selectedMaterialGroupData = data.materialGroup;
    this.selectedServiceData = data.service;
    this.selectedSubServiceData = data.subService;
    this.selectedDemandedByData = data.demandedBy;
    this.selectedAssesmentOfData = data.assesmentOf;
    this.selectedDomainData = data.domain;
    this.selectedGeoTypeData = data.geoType;

    if (data.geoType?.codeValue) {
      this.setGeoDropdownConfig(data.geoType.codeValue);
    }

    if (data.geoName) {
      this.selectedGeoNameData = { [this.geoOptionValue]: data.geoName, [this.geoOptionLabel]: data.geoName };
    }

    this.form.patchValue({
      materialGroupId: data.materialGroupId,
      serviceId: data.serviceId,
      subServiceId: data.subServiceId,
      toBeCompletedBy: data.toBeCompletedBy ? new Date(data.toBeCompletedBy) : null,
      demandedById: data.demandedById,
      assesmentOfId: data.assesmentOfId,
      domainId: data.domainId,
      geoTypeId: data.geoTypeId ?? data.geoType?.id,
      geoName: data.geoName
    });

    this.mainParameterList = data.parameters ?? [];

    if (this.viewOnly) {
      this.form.disable();
    }
    this.isPopulating = false;
    this.cdr.markForCheck();
  }

  private resolveAllIds(serviceId?: string): Observable<{ allSubServiceId: string | null; allDomainId: string | null }> {
    const cachedSubServiceId = serviceId ? this.allSubServiceIdByService.get(serviceId) : null;

    const subServiceReq = cachedSubServiceId
      ? of(cachedSubServiceId)
      : this.operationService.getSubService({
        filters: {
          name: 'All',
          ...(serviceId ? { serviceMasterId: serviceId } : {})
        },
        select: { id: true, name: true }
      }).pipe(
        map((res: any) => {
          const list = res?.data?.data || res?.data || [];
          return (Array.isArray(list) && list.length ? list[0]?.id : null) || null;
        }),
        tap((id: string | null) => {
          if (id && serviceId) {
            this.allSubServiceIdByService.set(serviceId, id);
          }
        }),
        catchError(() => of(null))
      );

    const domainReq = this.allDomainId
      ? of(this.allDomainId)
      : this.globalService.getQuickCode({
        filters: { codeType: 'DomainType', codeValue: 'All' },
        select: { id: true, codeValue: true }
      }).pipe(
        map((res: any) => {
          const list = res?.data?.data || res?.data || [];
          return (Array.isArray(list) && list.length ? list[0]?.id : null) || null;
        }),
        tap((id: string | null) => {
          if (id) {
            this.allDomainId = id;
          }
        }),
        catchError(() => of(null))
      );

    return forkJoin({ allSubServiceId: subServiceReq, allDomainId: domainReq });
  }

  private fetchParameters(serviceId: string, subServiceId: string, domainId: string): void {
    this.isLoadingParameters = true;
    this.resolveAllIds(serviceId).pipe(takeUntil(this.destroy$)).subscribe({
      next: ({ allSubServiceId, allDomainId }) => {
        const subServiceIds = Array.from(new Set([subServiceId, allSubServiceId].filter(Boolean)));
        const domainIds = Array.from(new Set([domainId, allDomainId].filter(Boolean)));

        const payload = {
          filters: {
            serviceId,
            subServiceId: { in: subServiceIds },
            domainId: { in: domainIds }
          },
          include: {
            mainParameter: { select: { codeValue: true } },
            parameterType: { select: { codeValue: true } },
            domain: { select: { codeValue: true } },
            apiSource: { select: { codeValue: true } },
            country: { select: { nameCode: true } },
            state: { select: { nameCode: true } },
            responseType: { select: { codeValue: true } },
            service: { select: { nameCode: true } },
            subService: { select: { name: true } },
            overallGroupingValue: { select: { codeValue: true } },
            specialCommodityValue: { select: { codeValue: true } },
            productCategory: { select: { codeValue: true } }
          }
        };
        this.adminService.getMainParameter(payload).pipe(takeUntil(this.destroy$)).subscribe({
          next: (res: any) => {
            this.isLoadingParameters = false;
            this.mainParameterList = res?.data?.data || [];
            this.cdr.markForCheck();
          },
          error: (err: any) => {
            this.isLoadingParameters = false;
            this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadData', 'Failed to load parameters.'));
            this.cdr.markForCheck();
          }
        });
      },
      error: () => {
        this.isLoadingParameters = false;
        this.cdr.markForCheck();
      }
    });
  }

  onMaterialGroupSelect(opt: any): void {
    this.selectedMaterialGroupData = opt;
  }

  onServiceSelect(opt: any): void {
    this.selectedServiceData = opt;
    this.form.patchValue({ subServiceId: null });
    this.selectedSubServiceData = null;
  }

  onSubServiceSelect(opt: any): void {
    this.selectedSubServiceData = opt;
  }

  onDemandedBySelect(opt: any): void {
    this.selectedDemandedByData = opt;
  }

  onAssesmentOfSelect(opt: any): void {
    this.selectedAssesmentOfData = opt;
  }

  onDomainSelect(opt: any): void {
    this.selectedDomainData = opt;
  }

  onGeoTypeSelect(opt: any): void {
    this.selectedGeoTypeData = opt;
    const codeValue = opt?.codeValue;
    this.setGeoDropdownConfig(codeValue);
    if (!this.isPopulating) {
      this.form.controls['geoName'].setValue(null, { emitEvent: false });
      this.selectedGeoNameData = null;
    }
    this.showGeoDropdown = false;
    this.cdr.detectChanges();
    setTimeout(() => {
      this.showGeoDropdown = true;
      this.cdr.markForCheck();
    });
  }

  onGeoNameSelect(opt: any): void {
    this.selectedGeoNameData = opt;
  }

  private setGeoDropdownConfig(geoType?: string): void {
    const endpoints: Record<string, string> = {
      State: STATE_ENDPOINTS.GET_ALL,
      City: CITY_ENDPOINTS.GET_ALL,
      Country: COUNTRY_ENDPOINTS.GET_ALL,
      ShipPoint: SHIP_POINT_ENDPOINTS.GET_ALL
    };

    this.geoEndpoint = (geoType && endpoints[geoType]) || '';
    if (this.geoEndpoint) {
      const field = geoType === 'City' ? 'name' : 'nameCode';
      this.geoPayload = { sortBy: field, sortOrder: 'asc' };
      this.geoOptionLabel = field;
      this.geoOptionValue = 'name';
    } else {
      this.geoPayload = {};
    }
  }

  onSubmit(exit = true): void {
    if (this.viewOnly || this.isSaving) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValue = this.form.getRawValue();
    const data = {
      ...formValue,
      toBeCompletedBy: formValue.toBeCompletedBy ? new Date(formValue.toBeCompletedBy).toISOString() : null,
      parameter: this.mainParameterList
    };

    this.isSaving = true;

    if (this.recordId) {
      this.operationService.updateAssesmentRequest(this.recordId, data).pipe(takeUntil(this.destroy$)).subscribe({
        next: (res: any) => {
          this.isSaving = false;
          this.utilityService.showSuccess(res?.message || this.t('common.updatedSuccessfully', 'Assessment Request updated successfully.'));
          if (exit) {
            this.router.navigateByUrl(this.returnUrl);
          }
        },
        error: (err: any) => {
          this.isSaving = false;
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdate', 'Failed to update record.'));
        }
      });
      return;
    }

    this.operationService.addAssesmentRequest(data).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.isSaving = false;
        this.utilityService.showSuccess(res?.message || this.t('common.createdSuccessfully', 'Assessment Request created successfully.'));
        if (exit) {
          this.router.navigateByUrl(this.returnUrl);
        } else {
          this.recordId = null;
          this.isAddMode = true;
          this.initialLoadedData = null;
          this.onReset();
        }
      },
      error: (err: any) => {
        this.isSaving = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToSave', 'Failed to save record.'));
      }
    });
  }

  onReset(): void {
    if (this.initialLoadedData) {
      this.populateForm(this.initialLoadedData);
      return;
    }
    this.form.reset();
    this.selectedMaterialGroupData = null;
    this.selectedServiceData = null;
    this.selectedSubServiceData = null;
    this.selectedDemandedByData = null;
    this.selectedAssesmentOfData = null;
    this.selectedDomainData = null;
    this.selectedGeoTypeData = null;
    this.selectedGeoNameData = null;
    this.mainParameterList = [];
    this.setGeoDropdownConfig('');
    this.cdr.markForCheck();
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
