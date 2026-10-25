import { Component, OnInit, AfterViewInit, ViewChild, TemplateRef, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, AbstractControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DatePickerModule } from 'primeng/datepicker';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { GlobalService } from '../../global.service';
import {
  COUNTRY_ENDPOINTS,
  STATE_ENDPOINTS,
  CITY_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  SERVICE_ENDPOINTS,
  SUB_SERVICE_ENDPOINTS
} from '@/apiEndPoint';
import {
  ShipperDetailPayload,
  ShipperContactPayload,
  ShipperContactItem,
  ShipperServiceTableRow,
  SHIPPER_CONSTANTS
} from '../shipper.model';

export type ShipperContact = ShipperContactItem;

const RETURN_ROUTE = SHIPPER_CONSTANTS.DEFAULT_RETURN_URL;

export function minFormArrayLength(min: number) {
  return (control: AbstractControl) => {
    const arr = control as FormArray;
    return arr && arr.length >= min
      ? null
      : { minLength: { requiredLength: min, actualLength: arr?.length || 0 } };
  };
}

@Component({
  selector: 'app-shipper-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    DatePickerModule,
    DropdownModule,
    CheckboxModule,
    DialogModule,
    TooltipModule,
    LazyDropdownComponent,
    LazyMultiselectDropdownComponent,
    SortableFilterTableComponent
  ],
  templateUrl: './shipper-form.component.html',
  styleUrl: './shipper-form.component.scss'
})
export class ShipperFormComponent implements OnInit, AfterViewInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly utilityService = inject(UtilityService);
  private readonly globalService = inject(GlobalService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly navigationInfo: any;
  private isPopulating = false;

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navigationInfo = nav?.extras?.info || window.history.state?.info || window.history.state || {};
  }

  get showIsActive(): boolean {
    return this.addEditType === 'Update' || this.isReadOnly;
  }

  @ViewChild('sortableTable') sortableTable!: SortableFilterTableComponent;
  @ViewChild('servicesTable') servicesTable!: SortableFilterTableComponent;
  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('actionCol', { static: false }) actionCol!: TemplateRef<any>;
  @ViewChild('serviceActionCol', { static: false }) serviceActionCol!: TemplateRef<any>;
  @ViewChild('subServicesCell', { static: false }) subServicesCell!: TemplateRef<any>;

  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  serviceCellTemplatesMap: { [key: string]: TemplateRef<any> } = {};

  form!: FormGroup;
  serviceEntryForm!: FormGroup;
  contactForm!: FormGroup;

  shipperId: string | null = null;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  isSubmitting = false;
  isExiting = false;
  returnUrl = RETURN_ROUTE;

  // Services State
  servicesTableColumns: SortableFilterColumn[] = [];
  servicesTableData: ShipperServiceTableRow[] = [];
  selectedServiceEntryOption: any = null;
  selectedSubServiceEntryOptions: any[] = [];
  editingServiceIndex: number | null = null;
  showDeleteServiceDialog = false;
  serviceToDeleteIndex: number | null = null;

  // Contacts State
  tableColumns: SortableFilterColumn[] = [];
  contactsTableData: ShipperContactItem[] = [];
  editingContactIndex: number | null = null;
  showDeleteContactDialog = false;
  contactToDeleteIndex: number | null = null;

  countryCallingCodeOptions: Array<{
    id?: string;
    name: string;
    code: string;
    callingCode: string;
    flagCode: string;
    searchText: string;
  }> = [];

  // Selected Option Data for Lazy Dropdowns
  selectedShipperTypeOption: any = null;
  selectedCountryOption: any = null;
  selectedStateOption: any = null;
  selectedCityOption: any = null;
  selectedPostalCodeOption: any = null;
  selectedDomainOption: any = null;
  selectedContactRoleOption: any = null;

  get isEditingService(): boolean {
    return this.editingServiceIndex !== null;
  }

  get isEditingContact(): boolean {
    return this.editingContactIndex !== null;
  }

  // ── FormArray Getters ──────────────────────────────────────
  get servicesArray(): FormArray<FormGroup> {
    return this.form.get('services') as FormArray<FormGroup>;
  }

  get contactsArray(): FormArray<FormGroup> {
    return this.form.get('contacts') as FormArray<FormGroup>;
  }

  private updateServicesTableData(): void {
    this.servicesTableData = [...(this.servicesArray?.value || [])];
  }

  private updateContactsTableData(): void {
    this.contactsTableData = [...(this.contactsArray?.value || [])];
  }

  // ── Form Group Factories ───────────────────────────────────
  createServiceGroup(service?: Partial<ShipperServiceTableRow>): FormGroup {
    return this.fb.group({
      id: [service?.id || null],
      serviceId: [service?.serviceId || null, Validators.required],
      serviceName: [service?.serviceName || '', Validators.required],
      subServiceId: [service?.subServiceId || [], Validators.required],
      subServiceNames: [service?.subServiceNames || []],
      subServicesDisplay: [service?.subServicesDisplay || '']
    });
  }

  createContactGroup(contact?: Partial<ShipperContactItem>): FormGroup {
    return this.fb.group({
      id: [contact?.id || null],
      roleId: [contact?.roleId || null, Validators.required],
      roleName: [contact?.roleName || ''],
      contactName: [contact?.contactName || '', Validators.required],
      countryCallingCode: [contact?.countryCallingCode || null, Validators.required],
      countryId: [contact?.countryId || null],
      phone: [contact?.phone || '', [Validators.required, Validators.pattern(/^[0-9]{7,15}$/)]],
      email: [contact?.email || '', [Validators.required, Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)]]
    });
  }

  // Endpoints
  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly countryEndpoint = COUNTRY_ENDPOINTS.GET_ALL;
  readonly stateEndpoint = STATE_ENDPOINTS.GET_ALL;
  readonly cityEndpoint = CITY_ENDPOINTS.GET_ALL;
  readonly postalCodeEndpoint = POSTALCODE_ENDPOINTS.GET_ALL;
  readonly roleEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly serviceEndpoint = SERVICE_ENDPOINTS.GET_ALL;
  readonly subServiceEndpoint = SUB_SERVICE_ENDPOINTS.GET_ALL;

  // Payloads
  readonly shipperTypePayload = {
    filters: { codeType: SHIPPER_CONSTANTS.CODE_TYPES.SHIPPER_TYPE },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly countryPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  get statePayload(): any {
    const countryId = this.form?.get('countryId')?.value;
    return {
      filters: countryId ? { countryId } : {},
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
  }

  get cityPayload(): any {
    const stateId = this.form?.get('stateId')?.value;
    return {
      filters: stateId ? { stateId } : {},
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  get postalCodePayload(): any {
    const cityId = this.form?.get('cityId')?.value;
    return {
      filters: cityId ? { cityId } : {},
      include: { area: true },
      sortBy: 'createdAt',
      sortOrder: 'desc'
    };
  }

  readonly domainPayload = {
    filters: { codeType: SHIPPER_CONSTANTS.CODE_TYPES.DOMAIN },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly servicePayload = {
    include: { serviceName: true },
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  get subServiceEntryPayload(): any {
    const serviceMasterId = this.serviceEntryForm?.get('serviceId')?.value;
    return {
      filters: serviceMasterId ? { serviceMasterId } : {},
      select: { id: true, name: true, serviceMasterId: true },
      sortBy: 'name',
      sortOrder: 'asc',
      limit: serviceMasterId ? 100 : 0
    };
  }

  subServiceResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || res?.data || [];
    return Array.isArray(list)
      ? list.map((item: any) => ({
          ...item,
          displayName: item.name || item.codeValue || ''
        }))
      : [];
  };

  serviceResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || res?.data || [];
    return Array.isArray(list)
      ? list.map((item: any) => ({
          ...item,
          displayName: item.serviceName?.codeValue || item.serviceName?.nameCode || item.nameCode || ''
        }))
      : [];
  };

  readonly rolePayload = {
    filters: { codeType: SHIPPER_CONSTANTS.CODE_TYPES.SHIPPER_ROLE },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  postalCodeResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || [];
    if (!Array.isArray(list)) return [];
    const flattened: any[] = [];
    list.forEach((pc: any) => {
      if (Array.isArray(pc?.area) && pc.area.length > 0) {
        pc.area.forEach((a: any) => {
          flattened.push({
            ...a,
            parentPostalCodeId: pc.id,
            code: a.code || pc.code,
            name: a.name || pc.code
          });
        });
      } else if (pc) {
        flattened.push(pc);
      }
    });
    return flattened;
  };

  ngOnInit(): void {
    this.initForms();
    this.initColumns();
    this.loadCountryCallingCodes();
    this.extractNavigationState();
  }

  private loadCountryCallingCodes(): void {
    this.globalService.getCountry({
      page: 1,
      limit: 500,
      sortBy: 'name',
      sortOrder: 'asc',
      select: { id: true, name: true, code: true, callingCode: true }
    }).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || [];
        this.countryCallingCodeOptions = data
          .filter((c: any) => c.callingCode)
          .map((c: any) => {
            const code = (c.code || '').toUpperCase();
            const raw = String(c.callingCode);
            const callingCode = raw.startsWith('+') ? raw : `+${raw}`;
            return {
              id: c.id,
              name: c.name,
              code,
              callingCode,
              flagCode: code.toLowerCase(),
              searchText: `${c.name} ${callingCode} ${code}`
            };
          });
        this.cdr.markForCheck();
      }
    });
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      lineNo: this.lineNoCol
    };
    this.serviceCellTemplatesMap = {
      lineNo: this.lineNoCol,
      subServicesDisplay: this.subServicesCell
    };
    this.cdr.markForCheck();
  }

  private initForms(): void {
    this.form = this.fb.group({
      shipperTypeId: [null, Validators.required],
      companyName: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9\s.,&'-]+$/)]],
      cin: ['', [Validators.required, Validators.pattern(/^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/i)]],
      address: ['', Validators.required],
      countryId: [null, Validators.required],
      stateId: [null, Validators.required],
      cityId: [null, Validators.required],
      postalCodeId: [null, Validators.required],
      expiryDate: [null, Validators.required],
      domainId: [null, Validators.required],
      isActive: [true],
      services: this.fb.array<FormGroup>([], minFormArrayLength(1)),
      contacts: this.fb.array<FormGroup>([], minFormArrayLength(1))
    });

    this.serviceEntryForm = this.fb.group({
      serviceId: [null, Validators.required],
      subServiceId: [[], Validators.required]
    });

    this.contactForm = this.fb.group({
      roleId: [null, Validators.required],
      roleName: [''],
      contactName: ['', Validators.required],
      countryCallingCode: [null, Validators.required],
      countryId: [null],
      phone: ['', [Validators.required, Validators.pattern(/^[0-9]{7,15}$/)]],
      email: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)]]
    });
  }

  onCinInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input) {
      const upper = (input.value || '').toUpperCase();
      if (input.value !== upper) {
        input.value = upper;
        this.form.get('cin')?.setValue(upper, { emitEvent: false });
      }
    }
  }

  onContactPhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input) {
      const digits = input.value.replace(/\D/g, '');
      this.contactForm.get('phone')?.setValue(digits);
      input.value = digits;
    }
  }

  private initColumns(): void {
    this.servicesTableColumns = [
      { key: 'lineNo', header: '#', sortable: false, filterable: false, minWidth: '4rem', align: 'center' },
      { key: 'serviceName', header: this.t('label.service', 'Service'), sortable: true, filterable: true, minWidth: '14rem' },
      { key: 'subServicesDisplay', header: this.t('label.subServices', 'Sub Services'), sortable: true, filterable: true, minWidth: '20rem' }
    ];

    this.tableColumns = [
      { key: 'lineNo', header: '#', sortable: false, filterable: false, minWidth: '4rem', align: 'center' },
      { key: 'roleName', header: this.t('label.role', 'Role'), sortable: true, filterable: true, minWidth: '12rem' },
      { key: 'contactName', header: this.t('label.contactName', 'Contact Name'), sortable: true, filterable: true, minWidth: '14rem' },
      {
        key: 'phone',
        header: this.t('label.phone', 'Phone'),
        sortable: true,
        filterable: true,
        minWidth: '12rem',
        getValue: (row: any) => `${row.countryCallingCode ? row.countryCallingCode + ' ' : ''}${row.phone || ''}`
      },
      { key: 'email', header: this.t('label.email', 'Email'), sortable: true, filterable: true, minWidth: '16rem' }
    ];
  }

  private extractNavigationState(): void {
    const navInfo = this.navigationInfo || {};
    const queryParams = this.route.snapshot.queryParams || {};
    const routeParams = this.route.snapshot.params || {};
    const initialValue = navInfo.initialValue || navInfo.row || {};

    const targetId =
      queryParams['id'] ||
      routeParams['id'] ||
      initialValue?.id ||
      navInfo.id;

    const returnUrl =
      queryParams['returnUrl'] ||
      navInfo.returnUrl ||
      window.history.state?.returnUrl;

    if (returnUrl) {
      this.returnUrl = returnUrl;
    }

    this.isReadOnly =
      !!navInfo.viewOnly ||
      !!window.history.state?.viewOnly ||
      queryParams['viewOnly'] === 'true' ||
      queryParams['mode'] === 'view';

    if (targetId) {
      this.shipperId = targetId;
      this.addEditType = 'Update';
      if (initialValue && typeof initialValue === 'object' && Object.keys(initialValue).length > 1) {
        this.patchFormValues(initialValue);
      }
      this.loadShipperDetail(targetId);
    }

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
      this.serviceEntryForm.disable({ emitEvent: false });
      this.contactForm.disable({ emitEvent: false });
    }

    this.cdr.markForCheck();
  }

  private loadShipperDetail(id: string): void {
    const detailPayload: ShipperDetailPayload = {
      include: {
        shipperType: true,
        country: true,
        state: true,
        city: true,
        postalCode: true,
        domain: true,
        services: {
          include: {
            service: { include: { serviceName: true } },
            subServices: { include: { subService: true } }
          }
        },
        contacts: {
          include: { role: true }
        }
      }
    };

    this.globalService.getShipperDetail(id, detailPayload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data;
        if (data) {
          this.patchFormValues(data);
        }
      }
    });
  }

  private buildServicesPayload(): Array<{ serviceId: string; subServiceId: string[] }> {
    return this.servicesArray.controls.map(ctrl => ({
      serviceId: ctrl.get('serviceId')?.value,
      subServiceId: ctrl.get('subServiceId')?.value || []
    }));
  }

  private buildContactsPayload(): Array<ShipperContactPayload> {
    return this.contactsArray.controls.map(ctrl => {
      const id = ctrl.get('id')?.value;
      return {
        ...(id ? { id } : {}),
        roleId: ctrl.get('roleId')?.value,
        contactName: ctrl.get('contactName')?.value.trim(),
        countryCallingCode: ctrl.get('countryCallingCode')?.value,
        phone: ctrl.get('phone')?.value.trim(),
        email: ctrl.get('email')?.value.trim().toLowerCase()
      };
    });
  }

  private patchFormValues(data: any): void {
    if (!data) return;

    this.isPopulating = true;
    try {
      // 1. Services FormArray mapping
      this.servicesArray.clear();
      if (Array.isArray(data.services)) {
        data.services.forEach((item: any) => {
          const subServices = Array.isArray(item.subServices) ? item.subServices : [];
          const subServiceId = subServices.map((sub: any) => sub.subServiceId);
          const subServiceNames = subServices.map((sub: any) => sub.subService?.name || '');
          this.servicesArray.push(this.createServiceGroup({
            id: item.id,
            serviceId: item.serviceId,
            serviceName: item.service?.serviceName?.codeValue || item.service?.nameCode || '',
            subServiceId,
            subServiceNames,
            subServicesDisplay: subServiceNames.join(', ')
          }));
        });
      }
      this.updateServicesTableData();

      // 2. Contacts FormArray mapping
      this.contactsArray.clear();
      if (Array.isArray(data.contacts)) {
        data.contacts.forEach((c: any) => {
          this.contactsArray.push(this.createContactGroup({
            id: c.id,
            roleId: c.roleId,
            roleName: c.role?.codeValue || '',
            contactName: c.contactName,
            countryCallingCode: c.countryCallingCode,
            countryId: c.countryId,
            phone: c.phone,
            email: c.email
          }));
        });
      }
      this.updateContactsTableData();

      // 3. Patch main form controls
      this.form.patchValue({
        shipperTypeId: data.shipperTypeId,
        companyName: data.companyName,
        cin: data.cin,
        address: data.address,
        countryId: data.countryId,
        stateId: data.stateId,
        cityId: data.cityId,
        postalCodeId: data.postalCodeId,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        domainId: data.domainId,
        isActive: !!data.isActive
      });

      // 4. Dropdown option objects for display
      this.selectedShipperTypeOption = data.shipperType || null;
      this.selectedCountryOption = data.country || null;
      this.selectedStateOption = data.state || null;
      this.selectedCityOption = data.city || null;
      this.selectedPostalCodeOption = data.postalCode || null;
      this.selectedDomainOption = data.domain || null;

      if (this.isReadOnly) {
        this.form.disable({ emitEvent: false });
        this.serviceEntryForm.disable({ emitEvent: false });
        this.contactForm.disable({ emitEvent: false });
      }
    } finally {
      this.isPopulating = false;
    }

    this.cdr.markForCheck();
  }

  // Dropdown Select & Value Change handlers
  onShipperTypeValueChange(shipperTypeId: any): void {
    this.form.get('shipperTypeId')?.setValue(shipperTypeId);
    this.form.get('shipperTypeId')?.markAsTouched();
  }

  onShipperTypeSelect(option: any): void {
    this.selectedShipperTypeOption = option;
  }

  onCountryValueChange(countryId: any): void {
    this.form.get('countryId')?.setValue(countryId);
    this.form.get('countryId')?.markAsTouched();
    if (this.isPopulating) return;
    this.form.patchValue({ stateId: null, cityId: null, postalCodeId: null });
    this.selectedStateOption = null;
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;
  }

  onCountrySelect(option: any): void {
    this.selectedCountryOption = option;
    if (this.isPopulating) return;
    this.form.patchValue({ stateId: null, cityId: null, postalCodeId: null });
    this.selectedStateOption = null;
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;

    if (option?.callingCode && !this.contactForm.get('countryCallingCode')?.value) {
      this.contactForm.get('countryCallingCode')?.setValue(option.callingCode);
    }
    this.cdr.markForCheck();
  }

  onStateValueChange(stateId: any): void {
    this.form.get('stateId')?.setValue(stateId);
    this.form.get('stateId')?.markAsTouched();
    if (this.isPopulating) return;
    this.form.patchValue({ cityId: null, postalCodeId: null });
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;
  }

  onStateSelect(option: any): void {
    this.selectedStateOption = option;
    if (this.isPopulating) return;
    this.form.patchValue({ cityId: null, postalCodeId: null });
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;
  }

  onCityValueChange(cityId: any): void {
    this.form.get('cityId')?.setValue(cityId);
    this.form.get('cityId')?.markAsTouched();
    if (this.isPopulating) return;
    this.form.patchValue({ postalCodeId: null });
    this.selectedPostalCodeOption = null;
  }

  onCitySelect(option: any): void {
    this.selectedCityOption = option;
    if (this.isPopulating) return;
    this.form.patchValue({ postalCodeId: null });
    this.selectedPostalCodeOption = null;
  }

  onPostalCodeValueChange(postalCodeId: any): void {
    this.form.get('postalCodeId')?.setValue(postalCodeId);
    this.form.get('postalCodeId')?.markAsTouched();
  }

  onPostalCodeSelect(option: any): void {
    this.selectedPostalCodeOption = option;
  }

  onDomainValueChange(domainId: any): void {
    this.form.get('domainId')?.setValue(domainId);
    this.form.get('domainId')?.markAsTouched();
  }

  onDomainSelect(option: any): void {
    this.selectedDomainOption = option;
  }

  onServiceEntryValueChange(serviceId: any): void {
    this.serviceEntryForm.get('serviceId')?.setValue(serviceId);
    this.serviceEntryForm.get('serviceId')?.markAsTouched();
    if (this.isPopulating) return;
    this.serviceEntryForm.get('subServiceId')?.reset([]);
    this.selectedSubServiceEntryOptions = [];
    this.cdr.markForCheck();
  }

  onServiceEntrySelect(option: any): void {
    this.selectedServiceEntryOption = option;
    if (this.isPopulating) return;
    this.serviceEntryForm.get('subServiceId')?.reset([]);
    this.selectedSubServiceEntryOptions = [];
    this.cdr.markForCheck();
  }

  onSubServiceEntryValueChange(subServiceIds: any): void {
    if (this.isPopulating) return;
    this.serviceEntryForm.get('subServiceId')?.setValue(Array.isArray(subServiceIds) ? subServiceIds : []);
    this.serviceEntryForm.get('subServiceId')?.markAsTouched();
  }

  onSubServiceEntrySelect(options: any[]): void {
    if (this.isPopulating) return;
    this.selectedSubServiceEntryOptions = Array.isArray(options) ? options : [];
  }

  // ── Services FormArray Operations ──────────────────────────
  addOrUpdateService(): void {
    if (this.isReadOnly) return;
    const serviceControl = this.serviceEntryForm.get('serviceId');
    const subServiceControl = this.serviceEntryForm.get('subServiceId');

    const serviceId = serviceControl?.value;
    const subServiceIds: string[] = subServiceControl?.value || [];

    const duplicateIndex = this.servicesArray.controls.findIndex(
      ctrl => ctrl.get('serviceId')?.value === serviceId
    );
    const isDuplicate = this.editingServiceIndex === null
      ? duplicateIndex !== -1
      : duplicateIndex !== -1 && duplicateIndex !== this.editingServiceIndex;

    if (isDuplicate) {
      serviceControl?.setErrors({ duplicate: true });
    }

    this.serviceEntryForm.markAllAsTouched();
    if (this.serviceEntryForm.invalid || !serviceId || subServiceIds.length === 0) {
      return;
    }

    const serviceName = this.selectedServiceEntryOption?.displayName || this.selectedServiceEntryOption?.nameCode || '';
    const subServiceNames = this.selectedSubServiceEntryOptions.map(o => o.name || '');

    const item: ShipperServiceTableRow = {
      serviceId,
      serviceName,
      subServiceId: subServiceIds,
      subServiceNames,
      subServicesDisplay: subServiceNames.join(', ')
    };

    if (this.editingServiceIndex !== null) {
      const existingGroup = this.servicesArray.at(this.editingServiceIndex);
      existingGroup.patchValue({
        ...item,
        id: existingGroup.get('id')?.value
      });
      this.editingServiceIndex = null;
    } else {
      this.servicesArray.push(this.createServiceGroup(item));
    }

    this.updateServicesTableData();
    this.servicesArray.markAsTouched();
    this.servicesArray.updateValueAndValidity();
    this.resetServiceEntryForm();
    this.cdr.markForCheck();
  }

  editService(row: ShipperServiceTableRow, index: number): void {
    if (this.isReadOnly) return;
    this.editingServiceIndex = index;
    const group = this.servicesArray.at(index);
    if (!group) return;

    const serviceId = group.get('serviceId')?.value;
    const subServiceId = group.get('subServiceId')?.value || [];
    const serviceName = group.get('serviceName')?.value || '';
    const subServiceNames = group.get('subServiceNames')?.value || [];

    this.serviceEntryForm.patchValue({
      serviceId,
      subServiceId: [...subServiceId]
    });
    this.selectedServiceEntryOption = { id: serviceId, displayName: serviceName, nameCode: serviceName };
    this.selectedSubServiceEntryOptions = subServiceId.map((id: string, idx: number) => ({
      id,
      name: subServiceNames[idx] || id,
      serviceMasterId: serviceId
    }));
    this.cdr.markForCheck();
  }

  cancelServiceEdit(): void {
    this.editingServiceIndex = null;
    this.resetServiceEntryForm();
  }

  confirmDeleteService(index: number): void {
    if (this.isReadOnly) return;
    this.serviceToDeleteIndex = index;
    this.showDeleteServiceDialog = true;
  }

  handleDeleteServiceConfirmed(): void {
    if (this.isReadOnly) return;
    if (this.serviceToDeleteIndex !== null && this.serviceToDeleteIndex >= 0) {
      this.servicesArray.removeAt(this.serviceToDeleteIndex);
      this.updateServicesTableData();
      this.servicesArray.markAsTouched();
      this.servicesArray.updateValueAndValidity();
      if (this.editingServiceIndex === this.serviceToDeleteIndex) {
        this.cancelServiceEdit();
      } else if (this.editingServiceIndex !== null && this.editingServiceIndex > this.serviceToDeleteIndex) {
        this.editingServiceIndex--;
      }
    }
    this.serviceToDeleteIndex = null;
    this.showDeleteServiceDialog = false;
    this.cdr.markForCheck();
  }

  handleDeleteServiceCancelled(): void {
    this.serviceToDeleteIndex = null;
    this.showDeleteServiceDialog = false;
  }

  private resetServiceEntryForm(): void {
    this.serviceEntryForm.reset({
      serviceId: null,
      subServiceId: []
    });
    this.selectedServiceEntryOption = null;
    this.selectedSubServiceEntryOptions = [];
  }

  onContactRoleValueChange(roleId: any): void {
    this.contactForm.get('roleId')?.setValue(roleId);
    this.contactForm.get('roleId')?.markAsTouched();
  }

  onContactRoleSelect(option: any): void {
    this.selectedContactRoleOption = option;
    this.contactForm.get('roleName')?.setValue(option?.codeValue || '');
  }

  // ── Contacts FormArray Operations ──────────────────────────
  addOrUpdateContact(): void {
    if (this.isReadOnly) return;
    this.contactForm.markAllAsTouched();
    if (this.contactForm.invalid) return;

    const value = this.contactForm.value;
    const contactItem: ShipperContactItem = {
      roleId: value.roleId,
      roleName: value.roleName || this.selectedContactRoleOption?.codeValue || '',
      contactName: value.contactName.trim(),
      countryCallingCode: value.countryCallingCode,
      countryId: value.countryId || null,
      phone: value.phone.trim(),
      email: value.email.trim().toLowerCase()
    };

    if (this.editingContactIndex !== null) {
      const existingGroup = this.contactsArray.at(this.editingContactIndex);
      existingGroup.patchValue({
        ...contactItem,
        id: existingGroup.get('id')?.value
      });
      this.editingContactIndex = null;
    } else {
      this.contactsArray.push(this.createContactGroup(contactItem));
    }

    this.updateContactsTableData();
    this.contactsArray.markAsTouched();
    this.contactsArray.updateValueAndValidity();
    this.resetContactForm();
    this.cdr.markForCheck();
  }

  editContact(contact: ShipperContactItem, index: number): void {
    if (this.isReadOnly) return;
    this.editingContactIndex = index;
    const group = this.contactsArray.at(index);
    if (!group) return;

    this.contactForm.patchValue({
      roleId: group.get('roleId')?.value,
      roleName: group.get('roleName')?.value,
      contactName: group.get('contactName')?.value,
      countryCallingCode: group.get('countryCallingCode')?.value,
      countryId: group.get('countryId')?.value,
      phone: group.get('phone')?.value,
      email: group.get('email')?.value
    });
    this.selectedContactRoleOption = {
      id: group.get('roleId')?.value,
      codeValue: group.get('roleName')?.value
    };
    this.cdr.markForCheck();
  }

  cancelContactEdit(): void {
    this.editingContactIndex = null;
    this.resetContactForm();
  }

  confirmDeleteContact(index: number): void {
    if (this.isReadOnly) return;
    this.contactToDeleteIndex = index;
    this.showDeleteContactDialog = true;
  }

  handleDeleteContactConfirmed(): void {
    if (this.isReadOnly) return;
    if (this.contactToDeleteIndex !== null && this.contactToDeleteIndex >= 0) {
      this.contactsArray.removeAt(this.contactToDeleteIndex);
      this.updateContactsTableData();
      this.contactsArray.markAsTouched();
      this.contactsArray.updateValueAndValidity();
      if (this.editingContactIndex === this.contactToDeleteIndex) {
        this.cancelContactEdit();
      } else if (this.editingContactIndex !== null && this.editingContactIndex > this.contactToDeleteIndex) {
        this.editingContactIndex--;
      }
    }
    this.contactToDeleteIndex = null;
    this.showDeleteContactDialog = false;
    this.cdr.markForCheck();
  }

  handleDeleteContactCancelled(): void {
    this.contactToDeleteIndex = null;
    this.showDeleteContactDialog = false;
  }

  private resetContactForm(): void {
    this.contactForm.reset({
      roleId: null,
      roleName: '',
      contactName: '',
      countryCallingCode: null,
      countryId: null,
      phone: '',
      email: ''
    });
    this.selectedContactRoleOption = null;
  }

  onCancel(): void {
    this.onGoToList();
  }

  onGoToList(): void {
    let target = (this.returnUrl || '').trim();
    if (!target || target.includes('shipper-form')) {
      target = '/masterData/global/shipper';
    }
    if (!target.includes('?')) {
      const moduleName = sessionStorage.getItem('currentModule');
      const componentName = sessionStorage.getItem('currentComponent');
      if (moduleName && componentName) {
        target = `${target}?moduleName=${encodeURIComponent(moduleName)}&componentName=${encodeURIComponent(componentName)}`;
      }
    }
    this.router.navigateByUrl(target);
  }

  onReset(): void {
    if (this.isReadOnly) return;
    this.form.reset({
      shipperTypeId: null,
      companyName: '',
      cin: '',
      address: '',
      countryId: null,
      stateId: null,
      cityId: null,
      postalCodeId: null,
      expiryDate: null,
      domainId: null,
      isActive: true
    });
    this.servicesArray.clear();
    this.contactsArray.clear();
    this.updateServicesTableData();
    this.updateContactsTableData();
    this.selectedShipperTypeOption = null;
    this.selectedCountryOption = null;
    this.selectedStateOption = null;
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;
    this.selectedDomainOption = null;
    this.editingServiceIndex = null;
    this.resetServiceEntryForm();
    this.editingContactIndex = null;
    this.resetContactForm();
  }

  onSave(isExit: boolean = false): void {
    if (this.isReadOnly) return;
    this.form.markAllAsTouched();
    this.servicesArray.markAllAsTouched();
    this.contactsArray.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    const formVal = this.form.getRawValue();
    const payload = {
      companyName: formVal.companyName.trim(),
      cin: formVal.cin.trim().toUpperCase(),
      shipperTypeId: formVal.shipperTypeId,
      address: formVal.address.trim(),
      countryId: formVal.countryId,
      stateId: formVal.stateId,
      cityId: formVal.cityId,
      postalCodeId: formVal.postalCodeId,
      expiryDate: formVal.expiryDate ? new Date(formVal.expiryDate).toISOString() : '',
      domainId: formVal.domainId,
      isActive: !!formVal.isActive,
      services: this.buildServicesPayload(),
      contacts: this.buildContactsPayload(),
      include: {
        service: true,
        subService: true,
        services: {
          include: {
            service: {
              include: {
                serviceName: true
              }
            },
            subServices: {
              include: {
                subService: true
              }
            }
          }
        }
      }
    };

    this.isSubmitting = true;
    this.isExiting = isExit;

    const request$ = this.addEditType === 'Update' && this.shipperId
      ? this.globalService.updateShipper(this.shipperId, payload)
      : this.globalService.addShipper(payload);

    request$.subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        const msgKey = this.addEditType === 'Update' ? 'errorMessages.shipperUpdatedSuccess' : 'errorMessages.shipperSavedSuccess';
        const fallbackMsg = this.addEditType === 'Update' ? 'Shipper updated successfully.' : 'Shipper saved successfully.';
        this.utilityService.showSuccess(this.t(msgKey, fallbackMsg));

        const data = res?.data?.data || res?.data;
        if (!isExit && data) {
          if (data.id) {
            this.shipperId = data.id;
            this.addEditType = 'Update';
          }
          this.patchFormValues(data);
        } else if (isExit) {
          this.onGoToList();
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isSubmitting = false;
        this.cdr.markForCheck();
      }
    });
  }

  onSubmit(): void {
    this.onSave(true);
  }

  hasError(controlName: string, errorName = 'required'): boolean {
    const control = this.form?.get(controlName);
    return !!(control && control.touched && control.hasError(errorName));
  }

  hasServiceEntryError(controlName: string, errorName = 'required'): boolean {
    const control = this.serviceEntryForm?.get(controlName);
    return !!(control && control.touched && control.hasError(errorName));
  }

  hasContactError(controlName: string, errorName = 'required'): boolean {
    const control = this.contactForm?.get(controlName);
    return !!(control && control.touched && control.hasError(errorName));
  }

  hasArrayError(arrayName: 'services' | 'contacts'): boolean {
    const arr = this.form?.get(arrayName) as FormArray;
    return !!(arr && arr.touched && arr.invalid);
  }
}
