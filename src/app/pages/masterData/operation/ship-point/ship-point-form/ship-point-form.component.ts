import { Component, OnInit, ChangeDetectorRef, inject, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subject, merge, EMPTY } from 'rxjs';
import { takeUntil, debounceTime } from 'rxjs/operators';
import { TranslationService } from '@/core/i18n/translation.service';
import { ShipPointFormService } from './ship-point-form.service';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { MasterApiService } from '@/shared/services/master-api.service';
import { QUICK_CODE_ENDPOINTS, CUSTOMER_ENDPOINTS, STATE_ENDPOINTS, CITY_ENDPOINTS, POSTALCODE_ENDPOINTS } from '@/apiEndPoint';

import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { DialogModule } from 'primeng/dialog';
import { LazyDropdownComponent } from 'src/app/shared/lazy-dropdown/lazy-dropdown.component';
import { GeofenceMapComponent } from 'src/app/shared/components/geofence-map/geofence-map.component';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { CheckboxModule } from 'primeng/checkbox';
import { OlaMapsService } from '@/core/ola-maps/ola-maps.service';

@Component({
  selector: 'app-ship-point-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    DropdownModule,
    LazyDropdownComponent,
    DialogModule,
    GeofenceMapComponent,
    AutoCompleteModule,
    CheckboxModule
  ],
  templateUrl: './ship-point-form.component.html',
  styleUrl: './ship-point-form.component.scss'
})
export class ShipPointFormComponent implements OnInit, OnDestroy {
  form!: FormGroup;
  viewOnly = false;
  editId: string | null = null;
  initialValue: any = null;

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private utilityService = inject(UtilityService);
  private commonFunctionService = inject(CommonFunctionService);
  private masterApiService = inject(MasterApiService);
  private shipPointFormService = inject(ShipPointFormService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private olaMapsService = inject(OlaMapsService);
  locationSuggestions: any[] = [];
  private locationMap = new Map<string, string>();

  private destroy$ = new Subject<void>();
  private _shipPointNameManualEdit = false;
  private _isAutoFillingName = false;

  // Endpoints
  shipPointTypeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  shipPointTypePayload = { filters: { codeType: 'ShipPointType' }, sortBy: 'codeValue', sortOrder: 'asc' };

  consigneeTypeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  consigneeTypePayload = { filters: { codeType: 'ConsignorType' }, sortBy: 'codeValue', sortOrder: 'asc' };

  customerEndpoint = CUSTOMER_ENDPOINTS.GET_ALL;
  customerPayload = { sortBy: 'nameCode', sortOrder: 'asc', select: { nameCode: true, id: true, name: true, code: true } };

  stateEndpoint = STATE_ENDPOINTS.GET_ALL;
  statePayload = { sortBy: 'nameCode', sortOrder: 'asc' };

  cityEndpoint = CITY_ENDPOINTS.GET_ALL;
  cityPayload: any = { sortBy: 'name', sortOrder: 'asc', select: { name: true, id: true, cityCode: true } };

  postalCodeEndpoint = POSTALCODE_ENDPOINTS.GET_ALL;
  postalCodePayload: any = { include: { area: { orderBy: { code: 'asc' } } } };

  postalCodeResponseTransform = (response: any) => {
    const areas = response.data?.data?.flatMap((postalCode: any) => postalCode?.area || []) || [];
    return areas.sort((a: { code: string }, b: { code: string }) =>
      a.code.localeCompare(b.code)
    );
  };

  geofencingOptions = [
    { label: 'YES', value: 'YES' },
    { label: 'NO', value: 'NO' },
    { label: 'NOT_REQUIRED', value: 'NOT_REQUIRED' }
  ];

  selectedStateId: any = null;
  selectedCityId: any = null;
  selectedShipPointType: any = null;

  private activatedRoute = inject(ActivatedRoute);

  ngOnInit(): void {
    const state = window.history.state;
    this.initialValue = state?.info?.initialValue || null;

    // Check mode
    const mode = this.activatedRoute.snapshot.queryParamMap.get('mode');
    this.viewOnly = mode === 'view' || !!(state?.info && state.info.viewOnly);

    // Read from route param first, fallback to initialValue
    this.editId = this.activatedRoute.snapshot.paramMap.get('id') || this.initialValue?.id || null;

    this.initForm();
    this.setupShipPointNameAutoFill();
    this.setupLocationNameAutoFill();

    if (this.editId) {
      const payload = {
        include: {
          state: true,
          city: true,
          postalCode: true,
          customer: true,
          type: true
        }
      };
      this.masterApiService.getMasterDetail('ship-point', this.editId, payload).subscribe({
        next: (res: any) => {
          const detailData = res?.data || res;
          this.initialValue = { ...this.initialValue, ...detailData?.data };
          this.patchDetailData(this.initialValue);
        },
        error: (err: any) => {
          console.error('Error fetching ship point details', err);
          if (this.initialValue) {
            this.patchDetailData(this.initialValue);
          }
        }
      });
    }
  }

  initForm() {
    this.form = this.fb.group({
      name: [{ value: '', disabled: this.viewOnly }, [Validators.required]],
      typeId: [{ value: null, disabled: this.viewOnly }, [Validators.required]],
      additionalName: [{ value: '', disabled: this.viewOnly }],
      consigneeType: [{ value: null, disabled: this.viewOnly }],
      dealerName: [{ value: '', disabled: this.viewOnly }],
      customerId: [{ value: null, disabled: this.viewOnly }],
      autoCodeGenerated: [{ value: true, disabled: this.viewOnly }],
      code: [{ value: '', disabled: this.viewOnly }],

      address1: [{ value: '', disabled: this.viewOnly }, [Validators.required]],
      address2: [{ value: '', disabled: this.viewOnly }],
      locationName: [{ value: '', disabled: this.viewOnly }, [Validators.required]],
      stateId: [{ value: null, disabled: this.viewOnly }, [Validators.required]],
      cityId: [{ value: null, disabled: this.viewOnly }, [Validators.required]],
      postalCodeId: [{ value: null, disabled: this.viewOnly }, [Validators.required]],
      Geofencing: [{ value: null, disabled: this.viewOnly }],
      geofencePolygon: [{ value: null, disabled: this.viewOnly }],
      geofenceShape: [{ value: null, disabled: this.viewOnly }],

      latitude: [{ value: null, disabled: true }],
      longitude: [{ value: null, disabled: true }],
      googleLocation: [{ value: '', disabled: true }],

      contactPerson: [{ value: '', disabled: this.viewOnly }, [Validators.required, Validators.pattern('^[A-Za-z\\s]+$')]],
      contactPhone: [{ value: '', disabled: this.viewOnly }, [Validators.required, Validators.pattern('^[6-9]\\d{9}$')]],
      contactEmail: [{ value: '', disabled: this.viewOnly }, [Validators.required, Validators.pattern('^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,4}$')]]
    });

    this.form.get('stateId')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(stateId => {
      this.selectedStateId = stateId;
      if (!this._isAutoFillingName) {
        this.cityPayload = { ...this.cityPayload, filters: { stateId: { equals: stateId } } };
        this.form.get('cityId')?.setValue(null);
        this.form.get('postalCodeId')?.setValue(null);
      }
    });

    this.form.get('cityId')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(cityId => {
      this.selectedCityId = cityId;
      if (!this._isAutoFillingName) {
        this.postalCodePayload = { ...this.postalCodePayload, filters: { cityId: { equals: cityId } } };
        this.form.get('postalCodeId')?.setValue(null);
      }
    });

    this.form.get('typeId')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(type => {
      if (!type) {
        this.selectedShipPointType = null;
      }
      const isConsignorConsignee = this.selectedShipPointType?.codeValue === 'Consignor-Consignee';
      const consigneeTypeCtrl = this.form.get('consigneeType');
      const customerIdCtrl = this.form.get('customerId');
      const autoCodeGeneratedCtrl = this.form.get('autoCodeGenerated');
      const codeCtrl = this.form.get('code');

      if (!isConsignorConsignee) {
        consigneeTypeCtrl?.setValue(null);
        this.form.get('dealerName')?.setValue('');
        customerIdCtrl?.setValue(null);

        consigneeTypeCtrl?.clearValidators();
        customerIdCtrl?.clearValidators();

        autoCodeGeneratedCtrl?.setValue(true, { emitEvent: false });
        codeCtrl?.setValue('');
        codeCtrl?.clearValidators();
      } else {
        this.form.get('additionalName')?.setValue('');

        consigneeTypeCtrl?.setValidators([Validators.required]);
        customerIdCtrl?.setValidators([Validators.required]);

        if (autoCodeGeneratedCtrl?.value === false) {
          codeCtrl?.setValidators([Validators.required]);
        } else {
          codeCtrl?.clearValidators();
        }
      }

      consigneeTypeCtrl?.updateValueAndValidity({ emitEvent: false });
      customerIdCtrl?.updateValueAndValidity({ emitEvent: false });
      codeCtrl?.updateValueAndValidity({ emitEvent: false });
    });

    this.form.get('autoCodeGenerated')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(autoGen => {
      const codeCtrl = this.form.get('code');
      const isConsignorConsignee = this.selectedShipPointType?.codeValue === 'Consignor-Consignee';

      if (!autoGen && isConsignorConsignee) {
        codeCtrl?.setValidators([Validators.required]);
      } else {
        codeCtrl?.clearValidators();
        if (autoGen) {
          codeCtrl?.setValue('');
        }
      }
      codeCtrl?.updateValueAndValidity({ emitEvent: false });
    });

    this.form.get('consigneeType')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(type => {
      const dealerNameCtrl = this.form.get('dealerName');
      if (type !== 'DEALER') {
        dealerNameCtrl?.setValue('');
      }
      dealerNameCtrl?.clearValidators();
      dealerNameCtrl?.updateValueAndValidity({ emitEvent: false });
    });
  }

  showAdditionalName(): boolean {
    if (!this.selectedShipPointType) return false;
    return this.selectedShipPointType.codeValue !== 'Consignor-Consignee';
  }

  showGeofenceModal = false;

  openGeofenceModal() {
    this.showGeofenceModal = true;
  }

  closeGeofenceModal() {
    this.showGeofenceModal = false;
  }

  onGeofenceCaptured(data: any) {
    if (data) {
      this.form.get('geofencePolygon')?.setValue(data.polygon);
      this.form.get('geofenceShape')?.setValue(data.shapeType);
    } else {
      this.form.get('geofencePolygon')?.setValue(null);
      this.form.get('geofenceShape')?.setValue(null);
    }

    this.closeGeofenceModal();
  }

  onClearGeofence() {
    this.form.get('geofencePolygon')?.setValue(null);
    this.form.get('geofenceShape')?.setValue(null);
  }


  showConsignorConsigneeFields(): boolean {
    return this.selectedShipPointType?.codeValue === 'Consignor-Consignee';
  }

  showAutoCodeGenerated(): boolean {
    return this.showConsignorConsigneeFields();
  }

  showCodeField(): boolean {
    return this.showConsignorConsigneeFields() && !this.form.get('autoCodeGenerated')?.value;
  }

  showDealerName(): boolean {
    const val = this.form.get('consigneeType')?.value;
    return val === 'DEALER';
  }

  private patchDetailData(data: any) {
    if (!data) return;
    this._isAutoFillingName = true;

    // Set these before patchValue so any triggered valueChanges (like name autofill) have the correct references
    this.selectedStateId = data.stateId;
    this.selectedCityId = data.cityId;
    this.selectedShipPointType = data.type || null;

    if (data.stateId) {
      this.cityPayload = { ...this.cityPayload, filters: { stateId: { equals: data.stateId } } };
    }
    if (data.cityId) {
      this.postalCodePayload = { ...this.postalCodePayload, filters: { cityId: { equals: data.cityId } } };
    }

    const isConsignorConsignee = this.selectedShipPointType?.codeValue === 'Consignor-Consignee';
    const autoCodeGenerated = data.autoCodeGenerated !== undefined && data.autoCodeGenerated !== null
      ? !!data.autoCodeGenerated
      : !data.code;

    // For dropdowns, we need to ensure the ID is set correctly.
    // We might need to map typeId based on label if it's an object in the initial data
    this.form.patchValue({
      name: data.name || '',
      typeId: data.typeId || null,
      additionalName: data.additionalName || '',
      consigneeType: data.consigneeType || null,
      dealerName: data.dealerName || '',
      customerId: data.customerId || null,
      autoCodeGenerated: autoCodeGenerated,
      code: data.code || '',

      address1: data.address1 || '',
      address2: data.address2 || '',
      locationName: data.locationName || '',
      stateId: data.stateId || null,
      cityId: data.cityId || null,
      postalCodeId: data.postalCodeId || null,
      Geofencing: data.Geofencing || null,
      geofencePolygon: data.geofencePolygon || null,

      latitude: data.latitude || null,
      longitude: data.longitude || null,
      googleLocation: data.googleLocation || '',

      contactPerson: data.contactPerson || '',
      contactPhone: data.contactPhone || '',
      contactEmail: data.contactEmail || ''
    });

    const codeCtrl = this.form.get('code');
    if (isConsignorConsignee && !autoCodeGenerated) {
      codeCtrl?.setValidators([Validators.required]);
    } else {
      codeCtrl?.clearValidators();
    }
    codeCtrl?.updateValueAndValidity({ emitEvent: false });

    // Handle state name mapping since dropdown expects nameCode
    if (this.initialValue.state && !this.initialValue.state.nameCode && this.initialValue.state.name) {
      this.initialValue.state.nameCode = this.initialValue.state.name;
    }

    // Handle customer object missing in data but customerId present
    if (data.customerId && !data.customer) {
      this.shipPointFormService.getCustomerById(data.customerId).subscribe({
        next: (cust: any) => {
          if (cust) {
            this.initialValue.customer = cust;
            this.initialValue = { ...this.initialValue };
            this.updateShipPointName();
          }
        },
        error: () => { }
      });
    }

    this._isAutoFillingName = false;
  }

  updateShipPointName() {
    if (this._shipPointNameManualEdit || this.viewOnly) return;

    const isConsignorConsignee = this.selectedShipPointType?.codeValue === 'Consignor-Consignee';

    let nameParts: string[] = [];

    if (isConsignorConsignee) {
      const customer = this.initialValue?.customer;
      const customerCode = customer?.code || '';
      const customerName = customer?.name || '';

      const consigneeType = this.form.get('consigneeType')?.value || '';
      const dealerName = this.form.get('dealerName')?.value || '';

      if (customerCode) nameParts.push(customerCode);
      if (consigneeType) nameParts.push(consigneeType);

      const namePart = dealerName ? dealerName : customerName;
      if (namePart) nameParts.push(namePart);
    } else {
      const typeLabel = this.selectedShipPointType?.codeValue || '';
      const additionalName = this.form.get('additionalName')?.value || '';

      if (typeLabel) nameParts.push(typeLabel);
      if (additionalName) nameParts.push(additionalName);
    }

    const cityCode = this.initialValue?.city?.cityCode || '';
    const postalCode = this.initialValue?.postalCode?.code || '';
    const postalCodeLastTwo = postalCode ? String(postalCode).slice(-2) : '';

    if (cityCode) nameParts.push(cityCode);
    if (postalCodeLastTwo) nameParts.push(postalCodeLastTwo);

    const joined = nameParts.filter(Boolean).map(part => this.toTitleCase(part)).join('-');

    this._isAutoFillingName = true;
    this.form.get('name')?.setValue(joined, { emitEvent: false });
    this._isAutoFillingName = false;
  }

  private toTitleCase(str: string): string {
    if (!str) return '';
    return str.split(' ').map(word => {
      if (word.length === 0) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    }).join(' ');
  }

  private setupShipPointNameAutoFill() {
    const nameCtrl = this.form.get('name');
    const typeIdCtrl = this.form.get('typeId');
    const dealerNameCtrl = this.form.get('dealerName');
    const additionalNameCtrl = this.form.get('additionalName');
    const customerIdCtrl = this.form.get('customerId');
    const cityIdCtrl = this.form.get('cityId');
    const postalCodeIdCtrl = this.form.get('postalCodeId');
    const consigneeTypeCtrl = this.form.get('consigneeType');

    if (!nameCtrl) return;

    nameCtrl.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(val => {
      if (val && val.length > 0 && !this._isAutoFillingName) {
        this._shipPointNameManualEdit = true;
      }
    });

    merge(
      typeIdCtrl?.valueChanges || EMPTY,
      customerIdCtrl?.valueChanges || EMPTY,
      consigneeTypeCtrl?.valueChanges || EMPTY,
      dealerNameCtrl?.valueChanges || EMPTY,
      additionalNameCtrl?.valueChanges || EMPTY,
      cityIdCtrl?.valueChanges || EMPTY,
      postalCodeIdCtrl?.valueChanges || EMPTY
    ).pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.updateShipPointName();
    });
  }

  private setupLocationNameAutoFill() {
    const locationNameCtrl = this.form.get('locationName');
    if (!locationNameCtrl) return;

    locationNameCtrl.valueChanges.pipe(
      debounceTime(1000),
      takeUntil(this.destroy$)
    ).subscribe(val => {
      if (!val || (typeof val === 'string' && !val.trim())) {
        this.form.patchValue({ latitude: null, longitude: null, googleLocation: '' });
      }
    });
  }

  searchLocation(event: any) {
    const query = event.query;
    if (!query || query.trim() === '') {
      this.locationSuggestions = [];
      return;
    }

    let searchQuery = query;
    const cityName = this.initialValue?.city?.name;
    const stateName = this.initialValue?.state?.nameCode || this.initialValue?.state?.name;

    if (cityName) {
      searchQuery += ` ${cityName}`;
    }
    if (stateName) {
      searchQuery += ` ${stateName}`;
    }

    this.olaMapsService.autocomplete({ input: searchQuery }).subscribe({
      next: (res: any) => {
        let predictions = res?.predictions || res?.data?.predictions || (Array.isArray(res) ? res : []);

        this.locationMap.clear();
        this.locationSuggestions = predictions.map((p: any) => {
          const desc = typeof p === 'string' ? p : (p.description || p.name || p.formattedAddress || 'Unknown Location');
          const placeId = p.place_id || p.id;
          if (placeId) {
            this.locationMap.set(desc, placeId);
          }
          return desc;
        });
      },
      error: () => {
        this.locationSuggestions = [];
      }
    });
  }

  onLocationSelect(event: any) {
    const selectedVal = (event && event.value !== undefined) ? event.value : event;
    const locationNameStr = typeof selectedVal === 'string' ? selectedVal : (selectedVal?.description || selectedVal?.name || selectedVal || '');

    this.form.get('locationName')?.setValue(locationNameStr);

    const placeId = this.locationMap.get(locationNameStr);
    if (placeId) {
      this.olaMapsService.getPlaceDetails(placeId).subscribe({
        next: (res: any) => this.extractAndSetLatLng(res, locationNameStr),
        error: (err: any) => console.error('Place details error', err)
      });
    } else {
      this.olaMapsService.geocode({ address: locationNameStr }).subscribe({
        next: (res: any) => this.extractAndSetLatLng(res, locationNameStr),
        error: (err: any) => console.error('Geocode error', err)
      });
    }
  }

  get mapSearchContext(): string {
    const cityName = this.initialValue?.city?.name;
    const stateName = this.initialValue?.state?.nameCode || this.initialValue?.state?.name;
    let context = '';
    if (cityName) context += ` ${cityName}`;
    if (stateName) context += ` ${stateName}`;
    return context.trim();
  }

  onMapLocationSelected(event: { name: string, lat: number, lng: number, formattedAddress: string }) {
    let link = `https://www.google.com/maps?q=${event.lat},${event.lng}`;
    this.form.patchValue({
      locationName: event.name,
      latitude: event.lat,
      longitude: event.lng,
      googleLocation: link
    });
  }

  private extractAndSetLatLng(res: any, formattedAddress: string) {
    let lat = null;
    let lng = null;

    // Robust extraction for Ola Maps and Google Maps APIs
    if (res?.result?.geometry?.location) {
      lat = res.result.geometry.location.lat;
      lng = res.result.geometry.location.lng;
    } else if (res?.results?.[0]?.geometry?.location) {
      lat = res.results[0].geometry.location.lat;
      lng = res.results[0].geometry.location.lng;
    } else if (res?.geometry?.location) {
      lat = res.geometry.location.lat;
      lng = res.geometry.location.lng;
    } else if (res?.geocodingResults?.[0]?.geometry?.location) {
      lat = res.geocodingResults[0].geometry.location.lat;
      lng = res.geocodingResults[0].geometry.location.lng;
    } else if (res?.location?.lat) {
      lat = res.location.lat;
      lng = res.location.lng;
    } else if (res?.lat) {
      lat = res.lat;
      lng = res.lng;
    } else if (res?.data?.location?.lat) {
      lat = res.data.location.lat;
      lng = res.data.location.lng;
    } else if (res?.data?.lat) {
      lat = res.data.lat;
      lng = res.data.lng;
    } else if (res?.result?.lat && res?.result?.lng) {
      lat = res.result.lat;
      lng = res.result.lng;
    }

    let addr = formattedAddress || res?.result?.formattedAddress || res?.results?.[0]?.formattedAddress || res?.geocodingResults?.[0]?.formattedAddress || '';

    let link = '';
    if (lat && lng) {
      link = `https://www.google.com/maps?q=${lat},${lng}`;
    } else if (addr) {
      link = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
    }

    this.form.patchValue({ latitude: lat, longitude: lng, googleLocation: link });
  }

  // Handle Option selects to capture labels for auto-fill
  onTypeSelect(option: any) {
    this.selectedShipPointType = option;
    if (this.initialValue) {
      this.initialValue.type = option;
    } else {
      this.initialValue = { type: option };
    }
    this.form.get('typeId')?.setValue(option.id);
  }

  onCustomerSelect(option: any) {
    if (this.initialValue) {
      this.initialValue.customer = option;
    } else {
      this.initialValue = { customer: option };
    }
    this.form.get('customerId')?.setValue(option.id);
  }

  onStateSelect(option: any) {
    if (this.initialValue) {
      this.initialValue.state = option;
    } else {
      this.initialValue = { state: option };
    }
    this.form.get('stateId')?.setValue(option.id);
  }

  onCitySelect(option: any) {
    if (this.initialValue) {
      this.initialValue.city = option;
    } else {
      this.initialValue = { city: option };
    }
    this.form.get('cityId')?.setValue(option.id);
  }

  onPostalCodeSelect(option: any) {
    if (this.initialValue) {
      this.initialValue.postalCode = option;
    } else {
      this.initialValue = { postalCode: option };
    }
    this.form.get('postalCodeId')?.setValue(option.id);
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const rawValue = this.form.getRawValue();
    const payload: any = {};
    Object.keys(rawValue).forEach(key => {
      payload[key] = rawValue[key] === '' ? null : rawValue[key];
    });

    if (this.showConsignorConsigneeFields()) {
      payload.autoCodeGenerated = !!rawValue.autoCodeGenerated;
      if (payload.autoCodeGenerated) {
        delete payload.code;
      } else {
        payload.code = rawValue.code ? String(rawValue.code).trim().toUpperCase() : null;
      }
    } else {
      delete payload.autoCodeGenerated;
      delete payload.code;
    }

    if (this.editId) {
      this.masterApiService.updateMaster('ship-point', this.editId, payload).subscribe({
        next: () => {
          this.router.navigate(['/masterData/operation/ship-point']);
        }
      });
    } else {
      this.masterApiService.addMaster('ship-point', payload).subscribe({
        next: () => {
          this.router.navigate(['/masterData/operation/ship-point']);
        }
      });
    }
  }

  goBack() {
    this.router.navigate(['masterData/operation/ship-point']);
  }

  onCancel() {
    this.goBack();
  }

  onReset() {
    this.form.reset();
    this.form.reset({
      autoCodeGenerated: true
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
