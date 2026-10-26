import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import { SortableFilterColumn, SortableFilterTableComponent } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { MobileCountryInputComponent } from '@/shared/components/mobile-country-input/mobile-country-input.component';
import {
  CITY_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  SERVICE_ENDPOINTS,
  STATE_ENDPOINTS,
  SUB_SERVICE_ENDPOINTS
} from '@/apiEndPoint';
import { GlobalService } from '../../global.service';
import { CreateShipperPayload } from '../shipper.model';

type ShipperOption = {
  id: string;
  codeValue?: string;
  nameCode?: string;
  name?: string;
  code?: string;
  phoneCode?: string;
};

type ServiceRow = {
  serviceId: string;
  serviceName: string;
  serviceData: ShipperOption;
  subServiceIds: string[];
  subServiceOptions: ShipperOption[];
  subServicesDisplay: string;
  rowNumber: number;
};

type ContactRow = {
  roleId: string;
  roleName: string;
  roleData: ShipperOption;
  contactName: string;
  countryId: string;
  countryCallingCode: string;
  phone: string;
  email: string;
  rowNumber: number;
};

type ShipperFormControls = {
  companyName: FormControl<string>;
  cin: FormControl<string | null>;
  shipperTypeId: FormControl<string | null>;
  domainId: FormControl<string | null>;
  address: FormControl<string | null>;
  countryId: FormControl<string | null>;
  stateId: FormControl<string | null>;
  cityId: FormControl<string | null>;
  postalCodeId: FormControl<string | null>;
  expiryDate: FormControl<Date | null>;
};

type ServiceEntryControls = {
  serviceId: FormControl<string | null>;
  subServiceId: FormControl<string[]>;
};

type ContactEntryControls = {
  roleId: FormControl<string | null>;
  contactName: FormControl<string>;
  countryId: FormControl<string | null>;
  phone: FormControl<string>;
  email: FormControl<string>;
};

interface ShipperNavigationInfo {
  returnUrl?: string;
  viewOnly?: boolean;
}

@Component({
  selector: 'app-shipper-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    primeNgModules,
    LazyDropdownComponent,
    LazyMultiselectDropdownComponent,
    SortableFilterTableComponent,
    MobileCountryInputComponent
  ],
  templateUrl: './shipper-form.component.html',
  styleUrl: './shipper-form.component.scss'
})
export class ShipperFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly globalService = inject(GlobalService);
  private readonly utilityService = inject(UtilityService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @ViewChild(MobileCountryInputComponent) private mobileCountryInput!: MobileCountryInputComponent;

  shipperForm!: FormGroup<ShipperFormControls>;
  serviceEntryForm!: FormGroup<ServiceEntryControls>;
  contactEntryForm!: FormGroup<ContactEntryControls>;

  readonly shipperTypeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly domainEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly roleEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly countryEndpoint = COUNTRY_ENDPOINTS.GET_ALL;
  readonly stateEndpoint = STATE_ENDPOINTS.GET_ALL;
  readonly cityEndpoint = CITY_ENDPOINTS.GET_ALL
  readonly postalCodeEndpoint = POSTALCODE_ENDPOINTS.GET_ALL;
  readonly serviceEndpoint = SERVICE_ENDPOINTS.GET_ALL;
  readonly subServiceEndpoint = SUB_SERVICE_ENDPOINTS.GET_ALL;

  readonly shipperTypePayload = {
    filters: { codeType: 'ShipperType' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };
  readonly domainPayload = {
    filters: { codeType: 'DomainType' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };
  readonly rolePayload = {
    filters: { codeType: 'ShipperRole' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };
  readonly countryPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };
  readonly servicePayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  serviceRows: ServiceRow[] = [];
  contactRows: ContactRow[] = [];
  serviceColumns: SortableFilterColumn[] = [];
  contactColumns: SortableFilterColumn[] = [];
  selectedShipperTypeData: ShipperOption | null = null;
  selectedDomainData: ShipperOption | null = null;
  selectedCountryData: ShipperOption | null = null;
  selectedStateData: ShipperOption | null = null;
  selectedCityData: ShipperOption | null = null;
  selectedPostalCodeData: ShipperOption | null = null;
  selectedServiceData: ShipperOption | null = null;
  selectedSubServiceData: ShipperOption[] = [];
  selectedRoleData: ShipperOption | null = null;

  shipperId: string | null = null;
  moduleName: string | undefined;
  componentName: string | undefined;
  returnUrl!: string;
  isReadOnly = false;
  isEditMode = false;
  isEditingService = false;
  isEditingContact = false;
  isSubmitting = false;
  loadingDetail = false;
  detailLoadFailed = false;

  private readonly navigationInfo: ShipperNavigationInfo | undefined;
  private loadedDetail: any = null;

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navigationInfo = nav?.extras?.info as ShipperNavigationInfo | undefined;
    this.returnUrl = this.navigationInfo?.returnUrl || '/masterData/global/shipper';
    this.isReadOnly = this.navigationInfo?.viewOnly === true;

    this.buildForms();
    this.initializeColumns();
    this.route.queryParams
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        const isView = params['viewOnly'] === 'true' || params['viewOnly'] === true || this.navigationInfo?.viewOnly === true;
        this.isReadOnly = isView;
        const targetId = params['id'] || (this.navigationInfo as any)?.initialValue?.id;
        if (targetId) {
          this.shipperId = targetId;
          this.isEditMode = !isView;
          this.loadDetail(targetId);
          return;
        }
        this.shipperId = null;
        this.isEditMode = false;
      });
  }

  get statePayload(): Record<string, unknown> {
    return {
      filters: { countryId: this.shipperForm.controls.countryId.value },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
  }

  get cityPayload(): Record<string, unknown> {
    return {
      filters: { stateId: this.shipperForm.controls.stateId.value },
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  get postalCodePayload(): Record<string, unknown> {
    const cityId = this.shipperForm.controls.cityId.value;
    return {
      filters: cityId ? { cityId } : {},
      include: { area: { orderBy: { code: 'asc' } } },
      sortBy: '',
      sortOrder: 'asc'
    };
  }

  postalCodeResponseTransform = (response: any) => {
    const areas = response.data?.data?.flatMap((postalCode: any) => postalCode?.area || []) || [];
    return areas.sort((a: { code: string }, b: { code: string }) =>
      (a.code || '').localeCompare(b.code || '')
    );
  };

  postalCodeCustomSearchFilter = (searchTerm: string) => ({
    area: {
      some: {
        code: {
          contains: searchTerm
        }
      }
    }
  });

  get subServicePayload(): Record<string, unknown> {
    return {
      filters: { serviceMasterId: this.serviceEntryForm.controls.serviceId.value },
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  onCountrySelect(): void {
    this.shipperForm.patchValue({ stateId: null, cityId: null, postalCodeId: null });
    this.selectedStateData = null;
    this.selectedCityData = null;
    this.selectedPostalCodeData = null;
  }

  onStateSelect(): void {
    this.shipperForm.patchValue({ cityId: null, postalCodeId: null });
    this.selectedCityData = null;
    this.selectedPostalCodeData = null;
  }

  onCitySelect(): void {
    this.shipperForm.controls.postalCodeId.setValue(null);
    this.selectedPostalCodeData = null;
  }

  onCinInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const uppercaseValue = input.value.toUpperCase();
    input.value = uppercaseValue;
    this.shipperForm.controls.cin.setValue(uppercaseValue);
  }

  onServiceSelect(option: ShipperOption): void {
    this.selectedServiceData = option;
    this.serviceEntryForm.controls.subServiceId.reset([]);
    this.selectedSubServiceData = [];
  }

  onSubServiceSelect(options: ShipperOption[]): void {
    this.selectedSubServiceData = options;
  }

  addService(): void {
    // Add the selected service and sub-services as one table row.
    if (this.serviceEntryForm.invalid) {
      this.serviceEntryForm.markAllAsTouched();
      return;
    }

    const serviceId = this.serviceEntryForm.controls.serviceId.value;
    const service = this.selectedServiceData;
    if (!serviceId || !service) {
      this.serviceEntryForm.markAllAsTouched();
      return;
    }
    if (this.serviceRows.some(row => row.serviceId === serviceId)) {
      this.utilityService.showWarn(this.t('errorMessages.optionAlreadyExists', 'This option already exists.'));
      return;
    }

    const selectedIds = this.serviceEntryForm.controls.subServiceId.value;
    const selectedOptions = this.selectedSubServiceData.filter(option => selectedIds.includes(option.id));
    this.serviceRows = [
      ...this.serviceRows,
      {
        serviceId,
        serviceName: service.nameCode || '',
        serviceData: service,
        subServiceIds: selectedIds,
        subServiceOptions: selectedOptions,
        subServicesDisplay: selectedOptions.map(option => option.name || '').join(', '),
        rowNumber: this.serviceRows.length + 1
      }
    ];
    this.isEditingService = false;
    this.resetServiceEntry();
  }

  editService(index: number): void {
    const row = this.serviceRows[index];
    this.isEditingService = true;
    this.selectedServiceData = row.serviceData;
    this.selectedSubServiceData = row.subServiceOptions;
    this.serviceEntryForm.patchValue({
      serviceId: row.serviceId,
      subServiceId: row.subServiceIds
    });
    this.serviceRows = this.serviceRows.filter((_, rowIndex) => rowIndex !== index);
    this.resequenceServiceRows();
  }

  removeService(index: number): void {
    this.serviceRows = this.serviceRows.filter((_, rowIndex) => rowIndex !== index);
    this.resequenceServiceRows();
  }

  onRoleSelect(option: ShipperOption): void {
    this.selectedRoleData = option;
  }

  addContact(): void {
    // Keep contact phone and calling code together in the saved row.
    if (this.contactEntryForm.invalid) {
      this.contactEntryForm.markAllAsTouched();
      return;
    }

    const value = this.contactEntryForm.getRawValue();
    const role = this.selectedRoleData;
    const countryCallingCode = this.mobileCountryInput?.selectedCountry?.callingCode || value.countryId;
    if (!role || !countryCallingCode || !value.roleId || !value.countryId) {
      this.contactEntryForm.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.countryRequired', 'Please select a country.'));
      return;
    }

    this.contactRows = [
      ...this.contactRows,
      {
        roleId: value.roleId,
        roleName: role.codeValue || '',
        roleData: role,
        contactName: value.contactName,
        countryId: value.countryId,
        countryCallingCode,
        phone: value.phone,
        email: value.email,
        rowNumber: this.contactRows.length + 1
      }
    ];
    this.isEditingContact = false;
    this.resetContactEntry();
  }

  editContact(index: number): void {
    const row = this.contactRows[index];
    this.isEditingContact = true;
    this.selectedRoleData = row.roleData;
    this.contactEntryForm.patchValue({
      roleId: row.roleId,
      contactName: row.contactName,
      countryId: row.countryCallingCode,
      phone: row.phone,
      email: row.email
    });
    this.contactRows = this.contactRows.filter((_, rowIndex) => rowIndex !== index);
    this.resequenceContactRows();
  }

  removeContact(index: number): void {
    this.contactRows = this.contactRows.filter((_, rowIndex) => rowIndex !== index);
    this.resequenceContactRows();
  }

  onReset(): void {
    if (this.loadedDetail) {
      this.populateForm(this.loadedDetail);
      return;
    }
    this.shipperForm.reset();
    this.serviceRows = [];
    this.contactRows = [];
    this.selectedShipperTypeData = null;
    this.selectedDomainData = null;
    this.selectedCountryData = null;
    this.selectedStateData = null;
    this.selectedCityData = null;
    this.selectedPostalCodeData = null;
    this.resetServiceEntry();
    this.resetContactEntry();
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  onSave(exitAfterSave: boolean): void {
    if (this.isReadOnly || this.loadingDetail || this.detailLoadFailed || this.isSubmitting) {
      return;
    }
    if (this.shipperForm.invalid) {
      this.shipperForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const payload = this.buildPayload();
    let request: Observable<unknown>;
    if (this.isEditMode) {
      const id = this.shipperId;
      if (id === null) {
        this.isSubmitting = false;
        this.utilityService.showError(this.t('errorMessages.invalidRecordId', 'Invalid record ID.'));
        return;
      }
      request = this.globalService.updateShipper(id, { ...payload, id });
    } else {
      request = this.globalService.addShipper(payload);
    }

    request
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting = false;
          this.utilityService.showSuccess(this.t(
            this.isEditMode ? 'errorMessages.shipperUpdatedSuccess' : 'errorMessages.shipperSavedSuccess',
            this.isEditMode ? 'Shipper updated successfully.' : 'Shipper saved successfully.'
          ));
          if (this.isEditMode || exitAfterSave) {
            this.onCancel();
            return;
          }
          this.onReset();
        },
        error: () => {
          this.isSubmitting = false;
          this.utilityService.showError(this.t(
            this.isEditMode ? 'errorMessages.failedToUpdate' : 'errorMessages.failedToSave',
            this.isEditMode ? 'Failed to update record.' : 'Failed to save record.'
          ));
        }
      });
  }

  hasError(controlName: keyof ShipperFormControls | keyof ServiceEntryControls | keyof ContactEntryControls, error: string): boolean {
    const control = this.shipperForm.get(controlName)
      ?? this.serviceEntryForm.get(controlName)
      ?? this.contactEntryForm.get(controlName);
    return !!control?.hasError(error) && (control.dirty || control.touched);
  }

  private buildForms(): void {
    this.shipperForm = this.fb.group({
      companyName: this.fb.nonNullable.control<string>('', Validators.required),
      cin: this.fb.control<string | null>('', Validators.pattern(/^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/)),
      shipperTypeId: this.fb.control<string | null>(null),
      domainId: this.fb.control<string | null>(null),
      address: this.fb.control<string | null>(''),
      countryId: this.fb.control<string | null>(null),
      stateId: this.fb.control<string | null>(null),
      cityId: this.fb.control<string | null>(null),
      postalCodeId: this.fb.control<string | null>(null),
      expiryDate: this.fb.control<Date | null>(null)
    });

    this.serviceEntryForm = this.fb.group({
      serviceId: this.fb.control<string | null>(null, Validators.required),
      subServiceId: this.fb.nonNullable.control<string[]>([], Validators.required)
    });

    this.contactEntryForm = this.fb.group({
      roleId: this.fb.control<string | null>(null, Validators.required),
      contactName: this.fb.nonNullable.control('', Validators.required),
      countryId: this.fb.control<string | null>(null, Validators.required),
      phone: this.fb.nonNullable.control('', Validators.required),
      email: this.fb.nonNullable.control('', [Validators.required, Validators.email])
    });
  }

  private initializeColumns(): void {
    this.serviceColumns = [
      { key: 'rowNumber', header: '#', sortable: false, filterable: false, minWidth: '4rem', align: 'center' },
      { key: 'serviceName', header: this.t('label.service', 'Service'), minWidth: '12rem' },
      {
        key: 'subServicesDisplay',
        header: this.t('group.subServices', 'Sub Services'),
        minWidth: '18rem'
      }
    ];
    this.contactColumns = [
      { key: 'rowNumber', header: '#', sortable: false, filterable: false, minWidth: '4rem', align: 'center' },
      { key: 'roleName', header: this.t('label.role', 'Role'), minWidth: '10rem' },
      { key: 'contactName', header: this.t('label.contactName', 'Contact Name'), minWidth: '12rem' },
      {
        key: 'phone',
        header: this.t('label.phone', 'Phone'),
        minWidth: '12rem',
        getValue: row => `${row.countryCallingCode} ${row.phone}`
      },
      { key: 'email', header: this.t('label.email', 'Email'), minWidth: '16rem' }
    ];
  }

  private loadDetail(id: string): void {
    this.loadingDetail = true;
    this.detailLoadFailed = false;
    this.globalService.getShipperDetail(id, {
      include: {
        shipperType: { select: { id: true, codeValue: true } },
        domain: { select: { id: true, codeValue: true } },
        country: { select: { id: true, nameCode: true, phoneCode: true } },
        state: { select: { id: true, nameCode: true, countryId: true } },
        city: { select: { id: true, name: true, stateId: true } },
        postalCode: { select: { id: true, code: true, cityId: true } },
        services: {
          include: {
            service: { select: { id: true, nameCode: true } },
            subServices: { include: { subService: { select: { id: true, name: true } } } }
          }
        },
        contacts: {
          include: {
            role: { select: { id: true, codeValue: true } }
          }
        }
      }
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.loadingDetail = false;
          const data = response?.data?.data || response?.data || {};
          this.loadedDetail = data;
          this.populateForm(data);
        },
        error: () => {
          this.loadingDetail = false;
          this.detailLoadFailed = true;
          this.utilityService.showError(this.t('errorMessages.failedToLoadShipper', 'Failed to load shipper details.'));
        }
      });
  }

  private populateForm(data: any): void {
    if (!data) return;

    this.selectedShipperTypeData = data.shipperType;
    this.selectedDomainData = data.domain;
    this.selectedCountryData = data.country;
    this.selectedStateData = data.state;
    this.selectedCityData = data.city;
    this.selectedPostalCodeData = data.postalCode;

    this.shipperForm.patchValue({
      companyName: data.companyName,
      cin: data.cin,
      shipperTypeId: data.shipperTypeId,
      domainId: data.domainId,
      address: data.address,
      countryId: data.countryId,
      stateId: data.stateId,
      cityId: data.cityId,
      postalCodeId: data.postalCodeId,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : null
    });

    this.serviceRows = (data.services || []).map((item: any, index: number) => {
      const subServices = item.subServices || [];
      const subServiceOptions = subServices.map((subServiceItem: any) => subServiceItem.subService);
      return {
        serviceId: item.serviceId,
        serviceName: item.service?.nameCode || '',
        serviceData: item.service,
        subServiceIds: subServices.map((subServiceItem: any) => subServiceItem.subServiceId),
        subServiceOptions,
        subServicesDisplay: subServiceOptions.map((option: any) => option?.name || '').filter(Boolean).join(', '),
        rowNumber: index + 1
      };
    });

    this.contactRows = (data.contacts || []).map((contact: any, index: number) => this.toContactRow(contact, index));

    if (this.isReadOnly) {
      this.shipperForm.disable({ emitEvent: false });
    }

    this.resetServiceEntry();
    this.resetContactEntry();
    this.cdr.markForCheck();
  }

  private toContactRow(contact: any, index: number): ContactRow {
    return {
      roleId: contact.roleId,
      roleName: contact.role?.codeValue || '',
      roleData: contact.role,
      contactName: contact.contactName,
      countryId: contact.countryCallingCode,
      countryCallingCode: contact.countryCallingCode,
      phone: contact.phone,
      email: contact.email,
      rowNumber: index + 1
    };
  }

  private buildPayload(): CreateShipperPayload {
    const value = this.shipperForm.getRawValue();
    return {
      companyName: value.companyName,
      cin: value.cin,
      shipperTypeId: value.shipperTypeId,
      domainId: value.domainId,
      address: value.address,
      countryId: value.countryId,
      stateId: value.stateId,
      cityId: value.cityId,
      postalCodeId: value.postalCodeId,
      expiryDate: value.expiryDate ? value.expiryDate.toISOString() : null,
      services: this.serviceRows.map(row => ({
        serviceId: row.serviceId,
        subServices: row.subServiceIds.map(subServiceId => ({ subServiceId }))
      })),
      contacts: this.contactRows.map(row => ({
        roleId: row.roleId,
        contactName: row.contactName,
        countryCallingCode: row.countryCallingCode,
        phone: row.phone,
        email: row.email
      }))
    };
  }

  private resetServiceEntry(): void {
    this.isEditingService = false;
    this.serviceEntryForm.reset({ serviceId: null, subServiceId: [] });
    this.selectedServiceData = null;
    this.selectedSubServiceData = [];
  }

  private resetContactEntry(): void {
    this.isEditingContact = false;
    this.contactEntryForm.reset({
      roleId: null,
      contactName: '',
      countryId: null,
      phone: '',
      email: ''
    });
    this.selectedRoleData = null;
  }

  private resequenceServiceRows(): void {
    this.serviceRows = this.serviceRows.map((row, index) => ({ ...row, rowNumber: index + 1 }));
  }

  private resequenceContactRows(): void {
    this.contactRows = this.contactRows.map((row, index) => ({ ...row, rowNumber: index + 1 }));
  }
}
