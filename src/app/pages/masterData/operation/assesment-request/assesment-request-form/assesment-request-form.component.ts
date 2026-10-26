import { Component, OnInit, OnDestroy, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil, combineLatest, distinctUntilChanged, startWith, switchMap, catchError, of } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { TooltipModule } from 'primeng/tooltip';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { OperationService } from '../../operation.service';
import {
  QUICK_CODE_ENDPOINTS,
  SERVICE_ENDPOINTS,
  SUB_SERVICE_ENDPOINTS,
  SHIPPER_ENDPOINTS,
  LOCATION_ENDPOINTS,
  MATERIAL_ENDPOINTS
} from '@/apiEndPoint';

@Component({
  selector: 'app-assesment-request-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DatePickerModule,
    ButtonModule,
    TooltipModule,
    TableModule,
    ConfirmDialogModule,
    LazyDropdownComponent
  ],
  providers: [ConfirmationService],
  templateUrl: './assesment-request-form.component.html',
  styleUrl: './assesment-request-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class AssesmentRequestFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly operationService = inject(OperationService);
  private readonly utilityService = inject(UtilityService);
  private readonly destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  form!: FormGroup;
  isAddMode = true;
  viewOnly = false;
  recordId: string | null = null;
  isSaving = false;
  private isPopulating = false;
  private initialLoadedData: any = null;

  // Main Parameter Table State
  mainParameterList: any[] = [];
  isLoadingParameters = false;
  private readonly fetchParameters$ = new Subject<{ serviceId: string; subServiceId: string; domainId: string }>();

  // Selected Option Data for Lazy Dropdowns
  selectedProductOption: any = null;
  selectedServiceOption: any = null;
  selectedSubServiceOption: any = null;
  selectedDemandedByOption: any = null;
  selectedAssesmentOfOption: any = null;
  selectedDomainOption: any = null;
  selectedLocationOption: any = null;

  // Endpoints
  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly serviceEndpoint = SERVICE_ENDPOINTS.GET_ALL;
  readonly subServiceEndpoint = SUB_SERVICE_ENDPOINTS.GET_ALL;
  readonly shipperEndpoint = SHIPPER_ENDPOINTS.GET_ALL;
  readonly locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  readonly productEndpoint = MATERIAL_ENDPOINTS.GET_ALL

  // Payloads
  readonly productPayload = {
    sortBy: 'nameCode',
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

  get subServicePayload(): any {
    const sId = this.form?.get('serviceId')?.value;
    return {
      filters: sId ? { serviceMasterId: sId } : {},
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  readonly shipperPayload = {
    sortBy: 'companyName',
    sortOrder: 'asc'
  };

  readonly locationPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  ngOnInit(): void {
    this.form = this.fb.group({
      productId: [null],
      serviceId: [null],
      subServiceId: [null],
      toBeCompletedBy: [null],
      demandedBy: [null],
      assesmentOf: [null],
      domains: [null],
      locationId: [null]
    });

    // Pipeline to fetch main parameters when service, subService, and domain are selected
    this.fetchParameters$
      .pipe(
        distinctUntilChanged(
          (prev, curr) =>
            prev.serviceId === curr.serviceId &&
            prev.subServiceId === curr.subServiceId &&
            prev.domainId === curr.domainId
        ),
        switchMap(({ serviceId, subServiceId, domainId }) => {
          this.isLoadingParameters = true;
          const payload = {
            filters: {
              serviceId,
              subServiceId,
              domainId
            },
            limit: 1000
          };
          return this.operationService.getMainParameter(payload).pipe(
            catchError((err: any) => {
              this.utilityService.showError(
                err?.error?.message || this.t('errorMessages.failedToLoadData', 'Failed to load parameters.')
              );
              return of({ data: { data: [] } });
            })
          );
        }),
        takeUntil(this.destroy$)
      )
      .subscribe((res: any) => {
        this.isLoadingParameters = false;
        this.mainParameterList = res?.data?.data || [];
      });

    this.form.get('serviceId')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
      if (!this.isPopulating) {
        this.form.get('subServiceId')?.setValue(null);
        this.selectedSubServiceOption = null;
      }
    });

    combineLatest([
      this.form.get('serviceId')!.valueChanges.pipe(startWith(this.form.get('serviceId')?.value)),
      this.form.get('subServiceId')!.valueChanges.pipe(startWith(this.form.get('subServiceId')?.value)),
      this.form.get('domains')!.valueChanges.pipe(startWith(this.form.get('domains')?.value))
    ])
      .pipe(takeUntil(this.destroy$))
      .subscribe(([serviceId, subServiceId, domains]) => {
        if (this.isPopulating) return;
        if (serviceId && subServiceId && domains) {
          this.fetchParameters$.next({ serviceId, subServiceId, domainId: domains });
        } else {
          this.mainParameterList = [];
        }
      });

    const state = window.history.state;
    const rowId = state?.row?.id || this.route.snapshot.params['id'] || this.route.snapshot.queryParams['id'];
    if (rowId) {
      this.isAddMode = false;
      this.recordId = rowId;
      this.getDetails(rowId);
    }
    if (state?.viewOnly || this.route.snapshot.queryParams['viewOnly'] === 'true' || this.route.snapshot.queryParams['mode'] === 'view') {
      this.viewOnly = true;
      this.form.disable({ emitEvent: false });
    }
  }

  getDetails(id: string): void {
    this.operationService.getAssesmentRequestDetail(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || {};
        this.patchFormWithInitialValue(data);
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadDetails', 'Failed to load details.'));
      }
    });
  }

  patchFormWithInitialValue(data: any): void {
    if (!data) return;

    this.isPopulating = true;
    this.initialLoadedData = data;

    this.selectedProductOption = data.product || null;
    this.selectedServiceOption = data.service || null;
    this.selectedSubServiceOption = data.subService || null;
    this.selectedDemandedByOption = data.demandedBy || null;
    this.selectedAssesmentOfOption = data.assesmentOf || null;
    this.selectedDomainOption = data.domain || data.domains || null;
    this.selectedLocationOption = data.location || null;

    this.form.patchValue({
      productId: data.productId || data.product?.id || null,
      serviceId: data.serviceId || data.service?.id || null,
      subServiceId: data.subServiceId || data.subService?.id || null,
      toBeCompletedBy: data.toBeCompletedBy ? new Date(data.toBeCompletedBy) : null,
      demandedBy: data.demandedBy || data.demandedById || null,
      assesmentOf: data.assesmentOf || data.assesmentOfId || null,
      domains: data.domains || data.domainId || null,
      locationId: data.locationId || data.location?.id || null
    }, { emitEvent: false });

    if (Array.isArray(data.parameter) && data.parameter.length > 0) {
      this.mainParameterList = [...data.parameter];
    } else {
      const sId = data.serviceId || data.service?.id;
      const subId = data.subServiceId || data.subService?.id;
      const dId = data.domains || data.domainId;
      if (sId && subId && dId) {
        this.fetchParameters$.next({ serviceId: sId, subServiceId: subId, domainId: dId });
      }
    }

    if (this.viewOnly) {
      this.form.disable({ emitEvent: false });
    }
    this.isPopulating = false;
  }

  onProductSelect(opt: any): void {
    this.selectedProductOption = opt;
  }

  onServiceSelect(opt: any): void {
    this.selectedServiceOption = opt;
  }

  onSubServiceSelect(opt: any): void {
    this.selectedSubServiceOption = opt;
  }

  onDemandedBySelect(opt: any): void {
    this.selectedDemandedByOption = opt;
  }

  onAssesmentOfSelect(opt: any): void {
    this.selectedAssesmentOfOption = opt;
  }

  onDomainSelect(opt: any): void {
    this.selectedDomainOption = opt;
  }

  onLocationSelect(opt: any): void {
    this.selectedLocationOption = opt;
  }

  onSubmit(): void {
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

    const id = this.recordId || window.history.state?.row?.id;
    this.isSaving = true;

    if (id) {
      this.operationService.updateAssesmentRequest(id, data).pipe(takeUntil(this.destroy$)).subscribe({
        next: (res: any) => {
          this.isSaving = false;
          this.utilityService.showSuccess(res?.message || this.t('common.updatedSuccessfully', 'Assessment Request updated successfully.'));
          this.router.navigate(['/masterData/operation/assesment-request']);
        },
        error: (err: any) => {
          this.isSaving = false;
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdate', 'Failed to update record.'));
        }
      });
      return;
    }

    this.operationService.addAssesmentRequest(data).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.isSaving = false;
        this.utilityService.showSuccess(this.t('common.createdSuccessfully', 'Assessment Request created successfully.'));
        this.router.navigate(['/masterData/operation/assesment-request']);
      },
      error: (err: any) => {
        this.isSaving = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToSave', 'Failed to save record.'));
      }
    });
  }

  onReset(): void {
    if (this.initialLoadedData) {
      this.patchFormWithInitialValue(this.initialLoadedData);
    } else {
      this.form.reset({
        productId: null,
        serviceId: null,
        subServiceId: null,
        toBeCompletedBy: null,
        demandedBy: null,
        assesmentOf: null,
        domains: null,
        locationId: null
      });
      this.selectedProductOption = null;
      this.selectedServiceOption = null;
      this.selectedSubServiceOption = null;
      this.selectedDemandedByOption = null;
      this.selectedAssesmentOfOption = null;
      this.selectedDomainOption = null;
      this.selectedLocationOption = null;
      this.mainParameterList = [];
    }
  }

  onCancel(): void {
    this.router.navigate(['/masterData/operation/assesment-request']);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
