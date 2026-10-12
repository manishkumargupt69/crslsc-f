import { Component, OnInit, inject, OnDestroy, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { DropdownModule } from 'primeng/dropdown';
import { DialogModule } from 'primeng/dialog';
import { UtilityService } from '@/layout/service/utility.service';
import { FleetOperationsService } from '../../fleet-operations.service';
import { TripAdvanceRequestService } from '../trip-advance-request.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { FileUploadComponent, FileUploadConfig } from '@/shared/components/file-upload';
import { environment } from 'src/environment/environment';
import { DOCUMENT_TYPE_ENDPOINTS } from '@/apiEndPoint';

const RETURN_ROUTE = '/operations/fleet-operations/trip-advance-request';

const DEFAULT_BUDGET_DETAILS = {
  advance: 0, fuel: 0, fuelLtr: 0, other: 0,
  requestedAdvance: 0, requestedFuelLtr: 0, requestedFuelAmt: 0, requestedOther: 0,
  alreadyGivenAdvance: 0, alreadyGivenFuel: 0, alreadyGivenFuelLtr: 0, alreadyGivenOther: 0,
  unsettledAdvance: 0, unsettledFuel: 0, unsettledFuelLtr: 0, unsettledOther: 0, unsettledAmount: 0
};

@Component({
  selector: 'app-trip-advance-request-form',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, FormsModule, LazyDropdownComponent,
    InputTextModule, InputNumberModule, ButtonModule, CheckboxModule,
    TextareaModule, DropdownModule, DialogModule, FileUploadComponent
  ],
  templateUrl: './trip-advance-request-form.component.html',
})
export class TripAdvanceRequestFormComponent implements OnInit, OnDestroy, OnChanges {
  private fb = inject(FormBuilder);
  private utilityService = inject(UtilityService);
  private fleetOperationsService = inject(FleetOperationsService);
  private tripAdvanceRequestService = inject(TripAdvanceRequestService);
  private router = inject(Router);
  private destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() editId: string | null = null;
  @Input() isViewMode = false;

  tripAdvanceForm!: FormGroup;
  tripDetails: any = null;
  budgetDetails: any = { ...DEFAULT_BUDGET_DETAILS };
  showDetails = true;
  isFuelTypeSelected = false;
  isSubmitting = false;
  isEditMode = false;
  showNoTripDialog = false;

  subAdvanceTypes: any[] = [];
  advanceTypes: any[] = [];
  hsdSources: any[] = [];
  uploadedFiles: any[] = [];
  displayDocumentArray: any[] = [];

  selectedVehicleOption: any = null;
  selectedAdvanceTypeOption: any = null;
  selectedHsdSourceOption: any = null;
  selectedVendorOption: any = null;

  endpoints = this.tripAdvanceRequestService.dropdownEndpoints;

  vendorPayload: any = {
    sortBy: 'nameCode', sortOrder: 'asc',
    include: {
      vendorTypes: { include: { type: { select: { codeValue: true } } } },
      status: { select: { codeValue: true } }
    },
    filters: { status: { codeValue: 'Approved' } }
  };

  fileUploadConfig: FileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.xlsx', '.xls'],
    multipleFiles: true, showPreview: true, showDownload: true, showDelete: true,
    viewMode: 'both', groupByDocumentType: true
  };

  documentTypeOptionsConfig: any = {
    apiUrl: environment.baseUrls.api + DOCUMENT_TYPE_ENDPOINTS.GET_ALL,
    payload: { filters: { documentType: { codeValue: 'Trip Advance Request' } }, sortBy: 'category', sortOrder: 'asc' },
    labelField: 'category', valueField: 'id'
  };

  readonly advanceTypeTransform = (res: any) =>
    (res?.data?.data || []).map((item: any) => ({
      id: item.id,
      codeValue: item.advanceType?.codeValue || '',
      subAdvTypes: item.subAdvTypes || []
    }));

  get advanceTypePayload(): any {
    return { include: { advanceType: true, subAdvTypes: true }, sortBy: 'createdAt', sortOrder: 'desc' };
  }

  get hsdSourcePayload(): any {
    return { filters: { codeType: { equals: 'HSDSource' } }, sortBy: 'codeValue', sortOrder: 'asc', select: { id: true, codeValue: true } };
  }

  get requestedAdvance(): number {
    return this.getEditViewRequestedMetric('adv');
  }

  get requestedFuelLtr(): number {
    return this.getEditViewRequestedMetric('fuelLtr');
  }

  get requestedFuelAmt(): number {
    return this.getEditViewRequestedMetric('fuelAmt');
  }

  get requestedOther(): number {
    return this.getEditViewRequestedMetric('other');
  }

  private getEditViewRequestedMetric(type: 'adv' | 'fuelLtr' | 'fuelAmt' | 'other'): number {
    const advTypeStr = (this.selectedAdvanceTypeOption?.codeValue || '').toUpperCase();
    const isFuel = this.isFuelTypeSelected || advTypeStr.includes('FUEL') || advTypeStr.includes('HSD');
    const isOther = advTypeStr.includes('OTHER');
    const isRouteAdv = !isFuel && !isOther && advTypeStr !== '';

    if (type === 'adv') {
      return isRouteAdv ? (this.tripAdvanceForm?.get('advanceAmount')?.value || this.budgetDetails?.requestedAdvance || 0) : (this.budgetDetails?.requestedAdvance || 0);
    }
    if (type === 'fuelLtr') {
      return isFuel ? (this.tripAdvanceForm?.get('hsdLtr')?.value || this.budgetDetails?.requestedFuelLtr || 0) : (this.budgetDetails?.requestedFuelLtr || 0);
    }
    if (type === 'fuelAmt') {
      return isFuel ? (Math.abs(this.tripAdvanceForm?.get('advanceAmount')?.value || this.budgetDetails?.requestedFuelAmt || this.budgetDetails?.requestedAdvance || 0)) : (this.budgetDetails?.requestedFuelAmt || 0);
    }
    if (type === 'other') {
      return isOther ? (this.tripAdvanceForm?.get('advanceAmount')?.value || this.budgetDetails?.requestedOther || this.budgetDetails?.requestedAdvance || 0) : (this.budgetDetails?.requestedOther || 0);
    }
    return 0;
  }

  toggleDetails(): void { this.showDetails = !this.showDetails; }

  ngOnInit(): void {
    this.initForm();
    const state = window.history.state;
    if (state?.row?.id) {
      this.editId = state.row.id;
      this.isViewMode = state.viewMode === true;
    }
    if (this.editId) {
      this.isEditMode = !this.isViewMode;
      this.loadDetail(this.editId);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isViewMode'] && !changes['isViewMode'].firstChange) {
      this.isViewMode = changes['isViewMode'].currentValue;
      this.isEditMode = !this.isViewMode;
      this.isViewMode ? this.tripAdvanceForm?.disable() : this.tripAdvanceForm?.enable();
    }
    if (changes['editId'] && !changes['editId'].firstChange) {
      const newId = changes['editId'].currentValue;
      this.editId = newId;
      this.isEditMode = !this.isViewMode;
      newId ? this.loadDetail(newId) : this.tripAdvanceForm?.reset();
    }
  }

  private initForm(): void {
    this.tripAdvanceForm = this.fb.group({
      vehicleId: [null, Validators.required],
      advanceRequestId: [null, Validators.required],
      hsdSourceId: [null],
      vendorId: [null],
      hsdLtr: [null],
      advancePurposeId: [null, Validators.required],
      advanceAmount: [null, [Validators.required, Validators.min(1)]],
      remarks: [''],
      isPriority: [false]
    });
  }

  loadDetail(id: string): void {
    const payload = {
      include: {
        attachments: true,
        vehicle: { select: { vehicleNumber: true, id: true, gpsLastLocation: true, gpsLastLocationTime: true } },
        advanceType: { include: { advanceType: { select: { id: true, codeValue: true } }, subAdvTypes: { select: { id: true, subAdvType: true } } } },
        advancePurpose: { select: { id: true, subAdvType: true } },
        hsdSource: { select: { id: true, codeValue: true } },
        fuelType: { select: { id: true, codeValue: true } },
        fuelVendor: { select: { id: true, nameCode: true, vendorName: true } },
        status: { select: { id: true, codeValue: true } },
        trip: {
          include: {
            status: { select: { id: true, codeValue: true } },
            hsdSource: { select: { id: true, codeValue: true } },
            driver: { select: { id: true, name: true, nameCode: true, mobile: true, codeValue: true } },
            tripSheet: {
              include: {
                fromLocation: { select: { id: true, nameCode: true } },
                toLocation: { select: { id: true, nameCode: true } },
                customer: { select: { id: true, name: true, nameCode: true } },
                status: { select: { id: true, codeValue: true } }
              }
            }
          }
        }
      }
    };
    this.tripAdvanceRequestService.detailTripAdvance(id, payload).subscribe({
      next: (res: any) => {
        let data = res?.data?.data || res?.data || {};
        if (Array.isArray(data)) data = data[0] || {};
        this.patchForm(data);
      }
    });
  }

  patchForm(data: any): void {
    this.selectedVehicleOption = data.vehicle ? { ...data.vehicle } : null;

    if (data.trip) {
      this.tripDetails = this.mapTripObject(data);
    }

    this.selectedAdvanceTypeOption = data.advanceTypeId ? {
      id: data.advanceTypeId, codeValue: data.advanceType?.advanceType?.codeValue || '', subAdvTypes: data.advanceType?.subAdvTypes || []
    } : null;

    const hsdSource = data.hsdSource || data.fuelType || data.trip?.hsdSource;
    const hsdSourceId = data.hsdSourceId || data.fuelTypeId || data.trip?.hsdSourceId;
    this.selectedHsdSourceOption = (hsdSourceId && hsdSource) ? { ...hsdSource, id: hsdSourceId } : null;
    this.selectedVendorOption = (data.fuelVendorId && data.fuelVendor) ? { ...data.fuelVendor, id: data.fuelVendorId } : null;

    this.tripAdvanceForm.patchValue({
      vehicleId: data.vehicleId || null,
      advanceRequestId: data.advanceTypeId || null,
      hsdSourceId: hsdSourceId || null,
      vendorId: data.fuelVendorId || null,
      hsdLtr: data.hsdLtr || null,
      advancePurposeId: data.advancePurposeId || null,
      advanceAmount: data.advanceAmount || null,
      remarks: data.remarks || '',
      isPriority: data.priority || false
    }, { emitEvent: false });

    this.displayDocumentArray = Array.isArray(data.attachments) ? data.attachments : (Array.isArray(data.documents) ? data.documents : []);

    if (data.advanceTypeId) this.onAdvanceRequestChange(data.advanceTypeId);
    if (hsdSourceId) this.onHsdSourceChange(hsdSourceId);

    if (data.vehicleId) {
      if (this.isEditMode || this.isViewMode) {
        const vNum = data.vehicleNumber || data.vehicle?.vehicleNumber || data.trip?.vehicleNumber || data.trip?.vehicle?.vehicleNumber || 'N/A';
        const tNum = data.tripNumber || data.tripNo || data.trip?.tripNumber || data.trip?.tripNo || 'N/A';
        const tripId = data.tripId || data.trip?.id;
        this.fetchFinancialDetails(vNum, tNum, tripId);
      } else {
        this.onVehicleChange(data.vehicleId);
      }
    }

    if (this.isViewMode) this.tripAdvanceForm.disable();
  }

  onVehicleChange(vehicleId: any): void {
    if (!vehicleId) {
      this.tripDetails = null;
      this.budgetDetails = { ...DEFAULT_BUDGET_DETAILS };
      return;
    }

    const fetchAllData = (filters: any = {}) => {
      this.fleetOperationsService.getTripDetailsByVehicle(vehicleId, filters, {
        fromLocation: { select: { id: true, nameCode: true } },
        toLocation: { select: { id: true, nameCode: true } },
        driver: { select: { id: true, name: true, nameCode: true, mobile: true, codeValue: true } },
        fleetSupervisor: { select: { id: true, nameCode: true } },
        status: { select: { id: true, codeValue: true } },
        tripSheet: {
          include: {
            fromLocation: { select: { id: true, nameCode: true } },
            toLocation: { select: { id: true, nameCode: true } },
            customer: { select: { id: true, name: true, nameCode: true } },
            status: { select: { id: true, codeValue: true } }
          }
        },
        vehicle: {
          include: { fleetTraffic: { include: { fleetSupervisor: { select: { id: true, nameCode: true } } } } }
        }
      }).pipe(takeUntil(this.destroy$), catchError(() => of(null)))
        .subscribe({
          next: (tripRes: any) => {
            const tripRecords = tripRes?.data?.data || tripRes?.data || [];
            if (tripRecords.length > 0) {
              const trip = tripRecords[0];
              this.tripDetails = this.mapTripObject({ trip });

              const vNum = trip.vehicleNumber || trip.vehicle?.vehicleNumber || 'N/A';
              const tNum = trip.tripNumber || trip.tripNo || 'N/A';
              const tripId = trip.id;
              this.fetchFinancialDetails(vNum, tNum, tripId);
            } else {
              if ('endDate' in filters) {
                fetchAllData({});
              } else {
                this.tripDetails = null;
                this.showNoTripDialog = true;
              }
            }
          },
          error: () => this.utilityService.showError(this.t('errorMessages.failedToFetchTripDetails', 'Failed to fetch details.'))
        });
    };

    fetchAllData({ startDate: { not: null }, endDate: { equals: null } });
  }

  onAdvanceTypeSelect(option: any): void {
    this.selectedAdvanceTypeOption = option;
    this.subAdvanceTypes = option?.subAdvTypes || [];
    this.onAdvanceRequestChange(option);
  }

  onAdvanceRequestChange(optionOrId: any): void {
    const option = typeof optionOrId === 'string'
      ? (this.selectedAdvanceTypeOption?.id === optionOrId ? this.selectedAdvanceTypeOption : null)
      : optionOrId;
    this.subAdvanceTypes = option?.subAdvTypes || [];

    const ctrl = this.tripAdvanceForm.get('advancePurposeId');
    if (this.tripAdvanceForm.get('advanceRequestId')?.dirty) {
      ctrl?.setValue(null);
      ctrl?.markAsUntouched();
    }
    this.updateFuelFieldsVisibility();
  }

  updateFuelFieldsVisibility(): void {
    const advTypeStr = (this.selectedAdvanceTypeOption?.codeValue || '').toUpperCase();
    const isFuel = advTypeStr === 'FUEL';

    this.isFuelTypeSelected = isFuel;

    const hsdSourceCtrl = this.tripAdvanceForm.get('hsdSourceId');
    const vendorCtrl = this.tripAdvanceForm.get('vendorId');
    const hsdLtrCtrl = this.tripAdvanceForm.get('hsdLtr');
    const amtCtrl = this.tripAdvanceForm.get('advanceAmount');

    if (isFuel) {
      hsdSourceCtrl?.setValidators(Validators.required);
      vendorCtrl?.setValidators(Validators.required);
      hsdLtrCtrl?.setValidators([Validators.required, Validators.min(1)]);
      if (!this.isViewMode) {
        amtCtrl?.disable();
        if (!hsdSourceCtrl?.value) vendorCtrl?.disable();
      }
    } else {
      hsdSourceCtrl?.clearValidators();
      vendorCtrl?.clearValidators();
      hsdLtrCtrl?.clearValidators();
      if (!this.isViewMode) {
        amtCtrl?.enable();
        vendorCtrl?.enable();
      }
      if (this.tripAdvanceForm.get('advanceRequestId')?.dirty) {
        this.tripAdvanceForm.patchValue({ hsdSourceId: null, vendorId: null, hsdLtr: null });
      }
    }

    hsdSourceCtrl?.updateValueAndValidity();
    vendorCtrl?.updateValueAndValidity();
    hsdLtrCtrl?.updateValueAndValidity();
    amtCtrl?.updateValueAndValidity();
  }

  onAdvancePurposeChange(purposeId: any): void {
    // Kept for consistency if other purpose-specific logic is needed in the future
  }

  onHsdSourceSelect(option: any): void {
    this.selectedHsdSourceOption = option;
    this.onHsdSourceChange(option);
  }

  onHsdSourceChange(optionOrId: any): void {
    const vendorCtrl = this.tripAdvanceForm.get('vendorId');
    if (this.tripAdvanceForm.get('hsdSourceId')?.dirty) {
      vendorCtrl?.setValue(null);
      vendorCtrl?.markAsUntouched();
    }

    const sourceId = typeof optionOrId === 'string' ? optionOrId : optionOrId?.id;
    const selectedSource = typeof optionOrId === 'string'
      ? (this.selectedHsdSourceOption?.id === sourceId ? this.selectedHsdSourceOption : null)
      : optionOrId;
    const sourceCodeValue = selectedSource?.codeValue || '';

    if (sourceId) {
      if (!this.isViewMode) vendorCtrl?.enable();
      this.vendorPayload = {
        sortBy: 'nameCode', sortOrder: 'asc',
        include: { vendorTypes: { include: { type: { select: { codeValue: true } } } }, status: { select: { codeValue: true } } },
        filters: { vendorTypes: { some: { type: { codeValue: sourceCodeValue } } }, status: { codeValue: 'Approved' } }
      };
    } else {
      if (!this.isViewMode) vendorCtrl?.disable();
      this.vendorPayload = {
        sortBy: 'nameCode', sortOrder: 'asc',
        include: { vendorTypes: { include: { type: { select: { codeValue: true } } } }, status: { select: { codeValue: true } } },
        filters: { status: { codeValue: 'Approved' } }
      };
    }
  }

  onVendorSelect(vendor: any): void { this.selectedVendorOption = vendor || null; }
  onNoTripDialogClose(): void { this.showNoTripDialog = false; this.router.navigate([RETURN_ROUTE]); }
  onCancel(): void { this.router.navigate([RETURN_ROUTE]); }

  onReset(): void {
    this.tripAdvanceForm.reset({
      vehicleId: null, advanceRequestId: null, hsdSourceId: null, vendorId: null,
      hsdLtr: null, advancePurposeId: null, advanceAmount: null, remarks: '', isPriority: false
    });
    this.tripDetails = null;
    this.budgetDetails = { ...DEFAULT_BUDGET_DETAILS };
    this.isFuelTypeSelected = false;
    this.subAdvanceTypes = [];
    this.selectedVehicleOption = null;
    this.selectedAdvanceTypeOption = null;
    this.selectedHsdSourceOption = null;
    this.selectedVendorOption = null;
    this.uploadedFiles = [];
    this.displayDocumentArray = [];
  }

  onFilesChange(files: any[]) {
    const newFiles = files.filter(f => f && f.originalFile);
    if (newFiles && newFiles.length) { this.uploadedFiles = newFiles; }
  }
  onFilePreview(file: any) { }
  onFileDownload(file: any) { }
  onFileDelete(fileId: string) { }

  onSubmit(isSubmitAction: boolean = false): void {
    if (this.tripAdvanceForm.invalid || !this.tripDetails) {
      this.tripAdvanceForm.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.fillAllRequiredFieldsTrip', 'Please fill all required fields and ensure a valid trip exists.'));
      return;
    }

    this.isSubmitting = true;
    const formVal = this.tripAdvanceForm.getRawValue();
    const payload = this.buildSubmitPayload(formVal, isSubmitAction);

    const formData = new FormData();
    formData.append('data', JSON.stringify(payload));
    (this.uploadedFiles || []).forEach((item) => {
      if (item.originalFile instanceof File) {
        formData.append('files', item.originalFile, `${item.id}_${item.originalFile.name}`);
      }
      formData.append('filesMeta', JSON.stringify({ ...item, uniqueId: item.id }));
    });

    const req$ = this.isEditMode && this.editId
      ? this.tripAdvanceRequestService.updateTripAdvanceRequest(this.editId, formData)
      : this.tripAdvanceRequestService.addTripAdvanceRequest(formData);

    req$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.utilityService.showSuccess(
          this.isEditMode ? this.t('info.tripAdvanceUpdated', 'Trip Advance Request updated successfully.') : this.t('info.tripAdvanceSubmitted', 'Trip Advance Request submitted successfully.')
        );
        this.isSubmitting = false;
        setTimeout(() => this.router.navigate([RETURN_ROUTE]), 1000);
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.failedToSubmitTripAdvance', 'Failed to submit Trip Advance Request.'));
        this.isSubmitting = false;
      }
    });
  }

  private mapTripObject(data: any): any {
    const trip = data.trip || data;
    const from = data.tripLoadFrom || trip.source || trip.fromLocation || trip.tripSheet?.fromLocation;
    const to = data.tripLoadTo || trip.destination || trip.toLocation || trip.tripSheet?.toLocation;
    const fromCode = from?.nameCode || from;
    const toCode = to?.nameCode || to;

    const vehicle = data.vehicle || trip.vehicle || {};

    return {
      ...trip,
      fleetTraffic: data.fleetTrafficName || trip.fleetTraffic?.fleetTrafficName || trip.fleetTraffic || '',
      fleetTrafficId: data.fleetTrafficId || trip.fleetTrafficId,
      fleetTrafficName: data.fleetTrafficName || trip.fleetTrafficName,
      fleetSupervisorId: data.fleetSupervisorId || trip.fleetSupervisor?.id || vehicle.fleetTraffic?.fleetSupervisor?.id || null,
      fleetSupervisorName: data.fleetSupervisorName || vehicle.fleetSupervisor || vehicle.fleetTraffic?.fleetSupervisor?.nameCode || trip.fleetSupervisor?.nameCode || '',
      fuelCityId: data.fuelCityId || trip.fuelCityId || null,
      customerId: data.customerId || trip.customerId || trip.tripSheet?.customerId || trip.tripSheet?.customer?.id || null,
      customerName: data.customerName || trip.customerName || trip.tripSheet?.customer?.name || trip.tripSheet?.customer?.nameCode || null,
      driverId: data.driverId || trip.driverId || trip.driver?.id || null,
      driverCode: data.driverCode || trip.driverCode || trip.driver?.code || trip.driver?.driverCode || null,
      driverName: data.driverName || trip.driverName || trip.driver?.name || trip.driver?.nameCode || trip.driver?.driverName || null,
      driverMobile: data.driverMobile || trip.driverMobile || trip.driver?.mobile || trip.driverContact || null,
      driverContact: data.driverMobile || trip.driverContact || trip.driver?.mobile,
      driver: data.driver || trip.driver,
      routeName: trip.routeName || ((fromCode && toCode) ? `${fromCode} - ${toCode}` : ''),
      fromLocation: from, toLocation: to,
      tripLoadFrom: fromCode, tripLoadTo: toCode,
      lastTrip: trip.lastTrip || trip.tripSheet?.lastTrip || null,
      lastTripNumber: trip.lastTripNumber || trip.tripSheet?.lastTripNumber || null,
      tripCategory: data.tripCategory ? { codeValue: data.tripCategory } : trip.tripCategory,
      status: data.tripStatus ? { codeValue: data.tripStatus } : trip.status,
      tripNumber: data.tripNumber || trip.tripNumber,
      gpsLocation: data.gpsLocation || trip.gpsLocation || trip.gpsLocationName || vehicle.gpsLastLocation || vehicle.gpsLocation || null,
      gpsDateTime: data.gpsLocationDateTime || trip.gpsLocationDateTime || trip.gpsDateTime || vehicle.gpsLastLocationTime || vehicle.gpsDateTime || null,
      startKm: vehicle.initialKm || trip.initialKM || trip.initialKm || trip.tripSheet?.initialKM || trip.tripSheet?.initialKm || trip.tripSheet?.startKm || trip.startKm || null,
      kmsTillNow: vehicle.totalKilometer || trip.totalKilometer || trip.kmsTillNow || trip.tripSheet?.totalKilometer || trip.tripSheet?.kmsTillNow || null,
      tripSheet: data.tripSheetStartDate ? {
        tripSheetNumber: data.tripSheetNumber || trip.tripSheet?.tripSheetNumber || 'N/A',
        startDate: data.tripSheetStartDate, fromDate: data.tripSheetStartDate,
        lastTrip: data.lastTrip || trip.tripSheet?.lastTrip,
        lastTripNumber: data.lastTripNumber || trip.tripSheet?.lastTripNumber,
        status: data.tripSheetStatus || trip.tripSheet?.status,
        startKm: vehicle.initialKm || trip.initialKM || trip.initialKm || trip.tripSheet?.initialKM || trip.tripSheet?.initialKm || trip.tripSheet?.startKm || trip.startKm || null,
        kmsTillNow: vehicle.totalKilometer || trip.totalKilometer || trip.kmsTillNow || trip.tripSheet?.totalKilometer || trip.tripSheet?.kmsTillNow || null
      } : trip.tripSheet
    };
  }

  private fetchFinancialDetails(vNum: string, tNum: string, tripId: string): void {
    const budget$ = this.tripAdvanceRequestService.getBudgetAssignment(vNum, tNum).pipe(catchError(() => of(null)));
    const unsettled$ = this.tripAdvanceRequestService.getUnsettledAdvance(vNum).pipe(catchError(() => of(null)));
    const requests$ = tripId
      ? this.tripAdvanceRequestService.getTripAdvanceRequests({
        filters: { tripId: { equals: tripId } },
        include: { advanceType: { include: { advanceType: true } }, status: true }
      }).pipe(catchError(() => of(null)))
      : of(null);

    forkJoin({ budget: budget$, unsettled: unsettled$, requests: requests$ })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.budgetDetails = this.extractBudgetAndUnsettled(res.budget, res.unsettled, res.requests);
        }
      });
  }

  private extractBudgetAndUnsettled(budgetRes: any, unsettledRes: any, requestsRes?: any): any {
    let b = budgetRes?.data?.data || budgetRes?.data || budgetRes || {};
    if (Array.isArray(b)) b = b[0] || {};

    let u = unsettledRes?.data || unsettledRes || {};
    if (Array.isArray(u)) u = u[0] || {};

    let reqs = requestsRes?.data?.data || requestsRes?.data || requestsRes || [];
    if (!Array.isArray(reqs)) reqs = [];

    const advance = b.budgetAmount || b.advance || b.budgetedCash || 0;
    const fuel = b.budgetedHSDAmount || b.fuel || b.budgetedDiesel || 0;
    const fuelLtr = b.budgetedHSD || b.budgetedHSDLtr || b.budgetedDieselLtr || b.budgetedHsdLtr || 0;
    const other = b.otherBudgetedCash || b.otherCashAdvance || b.other || 0;

    const alreadyGivenAdvance = b.advDisbursedAmount || b.alreadyGivenAdvance || b.advanceGivenCash || 0;
    const alreadyGivenFuel = b.advHSDDisbursedAmount || b.alreadyGivenFuel || b.fuelGiven || 0;
    const alreadyGivenFuelLtr = b.advHSDDisbursed || b.alreadyGivenFuelLtr || b.advHSDLtrDisbursed || b.givenDieselLtr || 0;
    const alreadyGivenOther = b.advOtherDisbursedAmount || b.alreadyGivenOther || b.otherGivenCash || b.otherCashGiven || 0;

    const unsettledAdvance = u.advReqAmount || u.unsettledCash || u.unsettledAdvance || 0;
    const unsettledFuel = u.advReqHSDAmount || u.unsettledDiesel || u.unsettledFuel || 0;
    const unsettledFuelLtr = u.advReqHSD || u.unsettledDieselLtr || u.unsettledFuelLtr || 0;
    const unsettledOther = u.advReqOtherAmount || u.unsettledOther || u.unsettledOtherCash || 0;

    let requestedAdvance = 0;
    let requestedFuelLtr = 0;
    let requestedFuelAmt = 0;
    let requestedOther = 0;

    if (reqs.length > 0) {
      reqs.forEach((req: any) => {
        const statusStr = (req.status?.codeValue || req.status || '').toUpperCase();
        if (statusStr === 'REJECTED' || statusStr === 'CANCELLED') {
          return;
        }

        const advTypeStr = (req.advanceType?.advanceType?.codeValue || req.advanceType?.codeValue || '').toUpperCase();
        const hsdLtrVal = req.hsdLtr || 0;
        const isFuel = advTypeStr.includes('FUEL') || advTypeStr.includes('HSD') || hsdLtrVal > 0;
        const isOther = advTypeStr.includes('OTHER');
        const isRouteAdv = !isFuel && !isOther;

        if (isRouteAdv) {
          requestedAdvance += req.advanceAmount || 0;
        } else if (isFuel) {
          requestedFuelLtr += hsdLtrVal;
          requestedFuelAmt += req.advanceAmount || 0;
        } else if (isOther) {
          requestedOther += req.advanceAmount || 0;
        }
      });
    } else {
      requestedAdvance = b.advReqAmount || 0;
      requestedFuelLtr = b.advReqHSD || 0;
      requestedFuelAmt = b.advReqHSDAmount || 0;
      requestedOther = b.advReqOtherAmount || b.advReqOther || 0;
    }

    return {
      advance, fuel, fuelLtr, other,
      requestedAdvance, requestedFuelLtr, requestedFuelAmt, requestedOther,
      alreadyGivenAdvance, alreadyGivenFuel, alreadyGivenFuelLtr, alreadyGivenOther,
      unsettledAdvance, unsettledFuel, unsettledFuelLtr, unsettledOther,
      unsettledAmount: u.unsettledAmount || unsettledAdvance
    };
  }

  private buildSubmitPayload(formVal: any, isSubmitAction: boolean): any {
    const vNumber = this.tripDetails?.vehicleNumber || this.tripDetails?.vehicle?.vehicleNumber || 'N/A';
    const advTypeStr = (this.selectedAdvanceTypeOption?.codeValue || '').toUpperCase();
    const isOther = advTypeStr.includes('OTHER');
    return {
      vehicleNumber: vNumber,
      vehicleId: formVal.vehicleId,
      advanceTypeId: formVal.advanceRequestId,
      advancePurposeId: formVal.advancePurposeId,
      advanceAmount: formVal.advanceAmount || 0,
      tripId: this.tripDetails?.id,
      tripNumber: this.tripDetails?.tripNumber || this.tripDetails?.tripNo,
      customerId: this.tripDetails?.customerId || null,
      customerName: this.tripDetails?.customerName || null,
      tripCategory: this.tripDetails?.tripCategory?.codeValue || this.tripDetails?.tripCategory || null,
      driverId: this.tripDetails?.driverId || null,
      driverCode: this.tripDetails?.driverCode || null,
      driverName: this.tripDetails?.driverName || null,
      driverMobile: this.tripDetails?.driverMobile || null,
      hsdSourceId: formVal.hsdSourceId || null,
      fuelVendorId: formVal.vendorId || null,
      fuelCityId: this.selectedVendorOption?.cityId || this.tripDetails?.fuelCityId || null,
      fuelTypeId: formVal.hsdSourceId || null,
      fleetTrafficId: this.tripDetails?.fleetTrafficId || null,
      fleetTrafficName: this.tripDetails?.fleetTraffic || null,
      fleetSupervisorId: this.tripDetails?.fleetSupervisorId || null,
      fleetSupervisorName: this.tripDetails?.fleetSupervisorName || null,
      tripLoadFrom: this.tripDetails?.tripLoadFrom || this.tripDetails?.tripSheet?.fromLocation?.nameCode || this.tripDetails?.tripSheet?.fromLocation || this.tripDetails?.fromLocation || null,
      tripLoadTo: this.tripDetails?.tripLoadTo || this.tripDetails?.tripSheet?.toLocation?.nameCode || this.tripDetails?.tripSheet?.toLocation || this.tripDetails?.toLocation || null,
      tripStatus: this.tripDetails?.status?.codeValue || this.tripDetails?.status || null,
      tripSheetStatus: this.tripDetails?.tripSheet?.status?.codeValue || this.tripDetails?.tripSheet?.status || null,
      hsdLtr: formVal.hsdLtr || 0,
      budgetedCash: this.budgetDetails?.advance || 0,
      budgetedDiesel: this.budgetDetails?.fuel || 0,
      advanceGivenCash: this.budgetDetails?.alreadyGivenAdvance || 0,
      advDisbursedAmount: this.budgetDetails?.alreadyGivenAdvance || 0,
      advHSDDisbursed: this.budgetDetails?.alreadyGivenFuelLtr || 0,
      advHSDDisbursedAmount: this.budgetDetails?.alreadyGivenFuel || 0,
      otherCashAdvance: isOther ? (formVal.advanceAmount || 0) : (this.budgetDetails?.other || 0),
      otherGivenCash: this.budgetDetails?.alreadyGivenOther || 0,
      unsettledCash: this.budgetDetails?.unsettledAdvance || 0,
      unsettledDiesel: this.budgetDetails?.unsettledFuel || 0,
      unsettledOther: this.budgetDetails?.unsettledOther || 0,
      balanceAmount: this.budgetDetails?.unsettledAmount || 0,
      remarks: formVal.remarks || '',
      priority: formVal.isPriority || false,
      submit: isSubmitAction
    };
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}