import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, ChangeDetectorRef, inject, signal } from '@angular/core';
import { ConfirmationService } from 'primeng/api';
import { Router } from '@angular/router';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { FormBuilder, FormGroup, Validators, FormArray, AbstractControl, ValidationErrors, ReactiveFormsModule } from '@angular/forms';
import type { ValidatorFn } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TooltipModule } from 'primeng/tooltip';
import { CheckboxModule } from 'primeng/checkbox';
import { ServiceNetworkService } from '../service-network.service';
import { LazyDropdownComponent } from 'src/app/shared/lazy-dropdown/lazy-dropdown.component';
import { QUICK_CODE_ENDPOINTS, SERVICE_ENDPOINTS, SUB_SERVICE_ENDPOINTS, TRANSPORT_ROUTE_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-service-network-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DropdownModule,
    InputTextModule,
    ButtonModule,
    ConfirmDialogModule,
    TooltipModule,
    CheckboxModule,
    LazyDropdownComponent
  ],
  providers: [ConfirmationService],
  templateUrl: './service-network-form.component.html',
  styleUrl: './service-network-form.component.scss'
})

export class ServiceNetworkFormComponent implements OnInit {
  transitTimeDays = signal<number>(0);
  selectedTransportModeIdForNewLeg: string = '';
  editId: string | null = null;
  form!: FormGroup;
  transportModeOptions: any[] = [];
  routeOptions: any[] = [];
  private commonFunctionService = inject(CommonFunctionService);
  private confirmationService = inject(ConfirmationService);
  readonly translationService = inject(TranslationService);
  private serviceNetworkService = inject(ServiceNetworkService);
  readonly t = this.translationService.translate.bind(this.translationService);
  viewOnly = false;
  newLegForm: FormGroup;
  geoTypeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly geoTypePayload = { filters: { codeType: 'Geo' }, sortBy: 'codeValue', sortOrder: 'asc' };
  fromToGeoEndpoint: string = '';
  fromToGeoPayload: any = {};
  fromToGeoOptionLabel: string = 'name';
  fromToGeoOptionValue: string = 'name';
  showGeoDropdowns = true;
  serviceEndpoint = SERVICE_ENDPOINTS.GET_ALL;
  readonly servicePayload = { sortBy: 'nameCode', sortOrder: 'asc' };
  subServiceEndpoint = SUB_SERVICE_ENDPOINTS.GET_ALL;
  subServicePayload: any = {};
  selectedServiceOption: any = null;
  selectedSubServiceOption: any = null;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private utilityService: UtilityService,
    private router: Router
  ) {
    this.newLegForm = this.fb.group({
      routeId: [null, Validators.required],
      from: [{ value: '', disabled: true }, Validators.required],
      to: [{ value: '', disabled: true }, Validators.required],
      mode: [null, Validators.required],
      transitTime: [{ value: '', disabled: true }, [Validators.required, Validators.min(0)]],
      googleKm: [{ value: '', disabled: true }]
    });
  }

  get networkArray(): FormArray {
    return this.form.get('network') as FormArray;
  }

  ngOnInit() {
    this.newLegForm.get('transitTime')?.valueChanges.subscribe(val => {
      this.transitTimeDays.set((Number(val) || 0) / 24);
    });

    const state = window.history.state;
    this.viewOnly = !!(state && state.viewOnly);
    this.editId = state?.row?.id || null;

    // Listen for routeId changes in the new leg form to auto-populate fields
    this.newLegForm.get('routeId')?.valueChanges.subscribe((routeId: any) => {
      const selectedRoute = this.routeOptions.find((opt: any) => opt.value === routeId);
      if (selectedRoute && selectedRoute.data) {
        this.newLegForm.patchValue({
          from: selectedRoute.data.fromGeoName || '',
          to: selectedRoute.data.toGeoName || '',
          mode: selectedRoute.data.transportMode?.codeValue || '',
          transitTime: selectedRoute.data.t_hrs || '',
          googleKm: selectedRoute.data.googleKm ?? ''
        }, { emitEvent: false });
        this.transitTimeDays.set((Number(selectedRoute.data.t_hrs) || 0) / 24);
        this.selectedTransportModeIdForNewLeg = selectedRoute.data.transportModeId;
      } else {
        this.newLegForm.patchValue({ from: '', to: '', mode: '', transitTime: '', googleKm: '' }, { emitEvent: false });
        this.transitTimeDays.set(0);
        this.selectedTransportModeIdForNewLeg = '';
      }
    });

    this.form = this.fb.group({
      name: [{ value: '', disabled: this.viewOnly }, Validators.required],
      geoType: [{ value: null, disabled: this.viewOnly }, Validators.required],
      fromGeoName: [{ value: null, disabled: this.viewOnly }, Validators.required],
      toGeoName: [{ value: null, disabled: this.viewOnly }, Validators.required],
      serviceId: [{ value: null, disabled: this.viewOnly }, Validators.required],
      subServiceId: [{ value: null, disabled: this.viewOnly }, Validators.required],
      pickupAndDelivery: [{ value: false, disabled: this.viewOnly }],
      network: this.fb.array([])
    }, { validators: [this.geoNamesNotSameValidator()] });

    if (this.editId) {
      const payload = {
        include: {
          serviceType: { select: { nameCode: true } },
          subServiceType: { select: { name: true } },
          network: { include: { route: { select: { name: true } } } }
        }
      }
      this.serviceNetworkService.detailServiceNetwork(this.editId, payload).subscribe(res => {
        const data = res?.data?.data;
        this.patchDetailData(data);
      });
    }

    this.form.get('fromGeoName')?.valueChanges.subscribe(() => this.updateNetworkName());
    this.form.get('toGeoName')?.valueChanges.subscribe(() => this.updateNetworkName());
    this.form.get('serviceId')?.valueChanges.subscribe(() => this.updateNetworkName());
    this.form.get('subServiceId')?.valueChanges.subscribe(() => this.updateNetworkName());

    this.routeOptions = [];
    this.form.get('geoType')?.valueChanges.subscribe((geoType: string) => {
      this.form.get('fromGeoName')?.setValue(null, { emitEvent: false });
      this.form.get('toGeoName')?.setValue(null, { emitEvent: false });
      this.setGeoDropdownConfig(geoType);
      this.networkArray.clear();
      this.newLegForm.reset({}, { emitEvent: false });
      this.transitTimeDays.set(0);
      this.form.updateValueAndValidity();

      this.showGeoDropdowns = false;
      this.cdr.detectChanges();
      setTimeout(() => {
        this.showGeoDropdowns = true;
        this.cdr.markForCheck();
      });
    });

    this.http.post<any>(
      environment.baseUrls.api + TRANSPORT_ROUTE_ENDPOINTS.GET_ALL,
      { sortBy: 'name', sortOrder: 'asc', include: { transportMode: true }, page: 1, limit: 10 }
    ).subscribe(res => {
      const arr = res?.data?.data || [];
      this.routeOptions = arr.map((item: any) => ({ label: item.name, value: item.id, data: item }));
      const modeMap: { [key: string]: string } = {};
      arr.forEach((item: any) => {
        if (item.transportModeId && item.transportMode && item.transportMode.codeValue) {
          modeMap[item.transportModeId] = item.transportMode.codeValue;
        }
      });
      this.transportModeOptions = Object.entries(modeMap).map(([value, label]) => ({ value, label }));
      this.cdr.markForCheck();
    });
  }

  private setGeoDropdownConfig(geoType: string) {
    if (geoType === 'State') {
      this.fromToGeoEndpoint = 'state/search-state';
      this.fromToGeoPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
      this.fromToGeoOptionLabel = 'nameCode';
      this.fromToGeoOptionValue = 'name';
    } else if (geoType === 'City') {
      this.fromToGeoEndpoint = 'city/search-city';
      this.fromToGeoPayload = { sortBy: 'name', sortOrder: 'asc' };
      this.fromToGeoOptionLabel = 'name';
      this.fromToGeoOptionValue = 'name';
    } else if (geoType === 'Country') {
      this.fromToGeoEndpoint = 'country/search-country';
      this.fromToGeoPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
      this.fromToGeoOptionLabel = 'nameCode';
      this.fromToGeoOptionValue = 'name';
    } else if (geoType === 'ShipPoint') {
      this.fromToGeoEndpoint = 'shipPoint/search-shipPoint';
      this.fromToGeoPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
      this.fromToGeoOptionLabel = 'nameCode';
      this.fromToGeoOptionValue = 'name';
    } else {
      this.fromToGeoEndpoint = '';
      this.fromToGeoPayload = {};
    }
  }

  private patchDetailData(data: any) {
    if (!data) return;

    this.form.patchValue({
      name: data.name || '',
      geoType: data.geoType || null,
      fromGeoName: data.fromGeoName || null,
      toGeoName: data.toGeoName || null,
      serviceId: data.serviceId || null,
      subServiceId: data.subServiceId || null,
      pickupAndDelivery: data.pickupAndDelivery || false
    }, { emitEvent: false });

    // Nested serviceType/subServiceType don't carry id, so construct manually for lazy-dropdown label seeding
    this.selectedServiceOption = data.serviceId
      ? { id: data.serviceId, nameCode: data.serviceType?.nameCode }
      : null;
    this.selectedSubServiceOption = data.subServiceId
      ? { id: data.subServiceId, name: data.subServiceType?.name }
      : null;

    if (data.serviceId) {
      this.subServicePayload = {
        filters: { serviceMasterId: { equals: data.serviceId } },
        sortBy: 'name',
        sortOrder: 'asc'
      };
    }

    if (data.geoType) {
      this.setGeoDropdownConfig(data.geoType);
    }

    const arr = this.form.get('network') as FormArray;
    arr.clear();
    (data.network || []).forEach((leg: any) => {
      arr.push(this.fb.group({
        routeId: [leg.routeId, Validators.required],
        routeLabel: [leg.route?.name || ''],
        from: [leg.from, Validators.required],
        to: [leg.to, Validators.required],
        mode: [leg.mode, Validators.required],
        transitTime: [leg.transitTime || 0, [Validators.required, Validators.min(0)]],
        googleKm: [leg.googleKm || 0]
      }));
    });

    this.cdr.markForCheck();
  }

  onServiceOptionSelect(option: any) {
    this.selectedServiceOption = option;
    this.updateNetworkName();
  }

  onSubServiceOptionSelect(option: any) {
    this.selectedSubServiceOption = option;
    this.updateNetworkName();
  }

  onServiceValueChange(serviceId: any): void {
    this.form.get('serviceId')?.setValue(serviceId);
    this.form.patchValue({ subServiceId: null }, { emitEvent: false });
    this.selectedSubServiceOption = null;
    this.subServicePayload = serviceId
      ? { filters: { serviceMasterId: { equals: serviceId } }, sortBy: 'name', sortOrder: 'asc' }
      : {};
    this.updateNetworkName();
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.form.updateValueAndValidity();
      return;
    }

    const networkLegs = this.networkArray.controls.map(ctrl => {
      const routeId = ctrl.get('routeId')?.value;
      return {
        routeId: routeId,
        from: ctrl.get('from')?.value,
        to: ctrl.get('to')?.value,
        mode: ctrl.get('mode')?.value,
        transitTime: ctrl.get('transitTime')?.value,
        googleKm: ctrl.get('googleKm')?.value || 0
      };
    });

    const payload = {
      name: this.form.get('name')?.value,
      geoType: this.form.get('geoType')?.value,
      fromGeoName: this.form.get('fromGeoName')?.value,
      toGeoName: this.form.get('toGeoName')?.value,
      serviceId: this.form.get('serviceId')?.value,
      subServiceId: this.form.get('subServiceId')?.value,
      pickupAndDelivery: this.form.get('pickupAndDelivery')?.value,
      totalDistance: this.totalDistance,
      network: networkLegs
    };

    if (!(payload.network && Array.isArray(payload.network) && payload.network.length)) {
      this.utilityService.showError("Network Leg is required");
      return;
    }

    if (this.editId) {
      this.serviceNetworkService.updateServiceNetwork(this.editId, payload).subscribe({
        next: (res: any) => {
          this.router.navigate(['/masterData/operation/service-network']);
        },
        error: (err: any) => {
        }
      });
    } else {
      this.serviceNetworkService.addServiceNetwork(payload).subscribe({
        next: (res: any) => {
          this.router.navigate(['/masterData/operation/service-network']);
        },
        error: (err: any) => {
        }
      });
    }
  }

  geoNamesNotSameValidator(): ValidatorFn {
    return (group: AbstractControl): ValidationErrors | null => {
      const fromGeoName = group.get('fromGeoName')?.value;
      const toGeoName = group.get('toGeoName')?.value;
      if (fromGeoName && toGeoName && fromGeoName === toGeoName) {
        return { geoNamesSame: true };
      }
      return null;
    };
  }

  addNetworkLeg() {
    const legGroup = this.fb.group({
      routeId: [{ value: null, disabled: this.viewOnly }, Validators.required],
      from: [{ value: '', disabled: true }, Validators.required],
      to: [{ value: '', disabled: true }, Validators.required],
      mode: [{ value: null, disabled: this.viewOnly }, Validators.required],
      transitTime: [{ value: '', disabled: true }, [Validators.required, Validators.min(0)]]
    });
    if (this.viewOnly) {
      this.form.disable({ emitEvent: false });
      this.newLegForm.disable({ emitEvent: false });
    }

    legGroup.get('routeId')?.valueChanges.subscribe((routeId: string | null) => {
      const selectedRoute = this.routeOptions.find(opt => opt.value === routeId);
      if (selectedRoute && selectedRoute.data) {
        legGroup.patchValue({
          from: selectedRoute.data.fromGeoName || null,
          to: selectedRoute.data.toGeoName || null,
          mode: selectedRoute.data.transportMode?.codeValue || null,
          transitTime: selectedRoute.data.t_hrs || null
        }, { emitEvent: false });
      } else {
        legGroup.patchValue({ from: null, to: null, mode: null, transitTime: null }, { emitEvent: false });
      }
    });
    this.networkArray.push(legGroup);
  }

  removeNetworkLeg(index: number) {
    const arr = this.networkArray;
    const rowsToDelete = arr.length - index;

    const messageTemplate = rowsToDelete > 1
      ? this.t('dialogs.deleteRowAndBelow', `Deleting this row will also delete ${rowsToDelete - 1} row(s) below. Are you sure?`)
      : this.t('dialogs.deleteRowConfirmation', 'Are you sure you want to delete this row?');

    const headerText = this.t('dialogs.deleteConfirmation', 'Delete Confirmation');

    this.confirmationService.confirm({
      message: messageTemplate,
      header: headerText,
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        while (arr.length > index) {
          arr.removeAt(index);
        }
        this.form.updateValueAndValidity();
      }
    });
  }

  updateNetworkName() {
    const from = this.form.get('fromGeoName')?.value || '';
    const to = this.form.get('toGeoName')?.value || '';

    const serviceLabel = this.selectedServiceOption?.nameCode || '';
    const subServiceLabel = this.selectedSubServiceOption?.name || '';

    let name = '';
    if (from && to) {
      name = `${from} to ${to}`;
      if (serviceLabel) {
        name += ` - ${serviceLabel}`;
      }
      if (subServiceLabel) {
        name += `-${subServiceLabel}`;
      }
    }
    this.form.get('name')?.setValue(name, { emitEvent: false });
  }

  addLegFromInput() {
    if (this.newLegForm.invalid) {
      this.newLegForm.markAllAsTouched();
      return;
    }

    const selectedRoute = this.routeOptions.find(opt => opt.value === this.newLegForm.get('routeId')?.value);
    const newLeg = {
      routeId: this.newLegForm.get('routeId')?.value,
      routeLabel: selectedRoute ? selectedRoute.label : '',
      from: this.newLegForm.get('from')?.value,
      to: this.newLegForm.get('to')?.value,
      mode: this.newLegForm.get('mode')?.value || '',
      transitTime: this.newLegForm.get('transitTime')?.value || 0,
      googleKm: this.newLegForm.get('googleKm')?.value || 0
    };

    if (this.networkArray.length === 0) {
      const mainFrom = this.form.get('fromGeoName')?.value;
      if (mainFrom && newLeg.from && mainFrom.toLowerCase() !== newLeg.from.toLowerCase()) {
        this.utilityService.showWarn(
          this.t('errorMessages.fromPointShouldBeSame', 'From point should be same')
        );
        return;
      }
    } else {
      const prevLeg = this.networkArray.at(this.networkArray.length - 1);
      const prevTo = prevLeg.get('to')?.value;
      if (prevTo && newLeg.from && prevTo.toLowerCase() !== newLeg.from.toLowerCase()) {
        this.utilityService.showWarn(
          this.t('errorMessages.newLegMustStartFromPreviousTo', 'Each new leg must start from the previous leg\'s To location')
        );
        return;
      }
    }

    this.networkArray.push(this.fb.group({
      routeId: [newLeg.routeId, Validators.required],
      routeLabel: [newLeg.routeLabel],
      from: [newLeg.from, Validators.required],
      to: [newLeg.to, Validators.required],
      mode: [newLeg.mode, Validators.required],
      transitTime: [newLeg.transitTime || 0, [Validators.required, Validators.min(0)]],
      googleKm: [newLeg.googleKm || 0]
    }));
    this.networkArray.markAsTouched();
    this.form.updateValueAndValidity();
    this.newLegForm.reset({}, { emitEvent: false });
    this.transitTimeDays.set(0);
  }

  getRouteLabel(routeId: any): string {
    const found = this.routeOptions.find((opt: any) => opt.value === routeId);
    if (found) return found.label;
    const leg = this.networkArray.controls.find(ctrl => ctrl.get('routeId')?.value === routeId);
    return leg ? leg.get('routeLabel')?.value : '';
  }

  getModeLabel(mode: any): string {
    const route = this.routeOptions.find(opt => opt.data && opt.data.transportModeId === mode);
    if (route && route.data && route.data.transportMode && route.data.transportMode.codeValue) {
      return route.data.transportMode.codeValue;
    }
    return '';
  }

  goBack() {
    this.router.navigate(['masterData/operation/service-network']);
  }

  onCancel() {
    this.goBack();
  }

  onReset() {
    this.form.reset();
    this.newLegForm.reset();
    this.transitTimeDays.set(0);
    (this.form.get('network') as FormArray).clear();
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.form.updateValueAndValidity();
  }

  onFilterRoute(event: { filter: string }) {
    let startsWithValue = '';
    if (this.networkArray.length === 0) {
      startsWithValue = this.form.get('fromGeoName')?.value || '';
    } else {
      const lastLeg = this.networkArray.at(this.networkArray.length - 1);
      startsWithValue = lastLeg.get('to')?.value || '';
    }
    const payload = {
      page: 1,
      filters: { name: { startsWith: startsWithValue } },
      sortBy: 'name',
      sortOrder: 'asc',
      include: { transportMode: true }
    };
    this.commonFunctionService.typeaheadDropdown(
      environment.baseUrls.api + TRANSPORT_ROUTE_ENDPOINTS.GET_ALL,
      event.filter,
      'name',
      payload
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.routeOptions = arr.map((item: any) => ({ label: item.name, value: item.id, data: {...item, t_hrs: (item.t_hrs||0)+(item.t_days||0)*24} }));
      this.cdr.markForCheck();
    });
  }

  isRouteNetworkValid(form: FormGroup): boolean {
    const network = form.get('network')?.value;
    const fromGeoName = form.get('fromGeoName')?.value;
    const toGeoName = form.get('toGeoName')?.value;

    if (this.form.invalid) {
      return false;
    }
    if (!network || network.length === 0) {
      return true;
    }

    if (fromGeoName !== network[0].from) {
      return false;
    }

    const lastIndex = network.length - 1;
    if (toGeoName !== network[lastIndex].to) {
      return false;
    }

    for (let i = 0; i < network.length - 1; i++) {
      if (network[i].to !== network[i + 1].from) {
        return false;
      }
    }
    return true;
  }

  isFormInvalid(): boolean {
    return !this.isRouteNetworkValid(this.form);
  }

  get totalDistance(): number {
    return this.networkArray.controls.reduce((sum, ctrl) => {
      return sum + (Number(ctrl.get('googleKm')?.value) || 0);
    }, 0);
  }
}