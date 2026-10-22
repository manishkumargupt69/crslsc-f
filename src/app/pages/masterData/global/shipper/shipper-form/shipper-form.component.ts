import { Component, OnInit, AfterViewInit, ViewChild, TemplateRef, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DatePickerModule } from 'primeng/datepicker';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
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
  CreateShipperPayload,
  UpdateShipperPayload,
  ShipperDetailPayload,
  ShipperContactItem
} from '../shipper.model';

export type ShipperContact = ShipperContactItem;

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
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly navigationDataService = inject(NavigationDataService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly navigationInfo: any;
  private isPopulating = false;

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navigationInfo =
      this.navigationDataService.getData() ||
      nav?.extras?.info ||
      (nav?.extras?.state as any)?.info ||
      (nav?.extras?.state as any) ||
      window.history.state?.info ||
      window.history.state ||
      {};
  }

  get isSuperAdmin(): boolean {
    if (this.commonFunctionService.isCurrentUserSuperAdmin()) {
      return true;
    }
    try {
      const userDataStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        return userData?.isSuperAdmin === true || Number(userData?.clientId) === 1000;
      }
    } catch {
      return false;
    }
    return false;
  }

  get showIsActive(): boolean {
    return this.addEditType === 'Update' || this.isReadOnly;
  }

  @ViewChild('sortableTable') sortableTable!: SortableFilterTableComponent;
  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('actionCol', { static: false }) actionCol!: TemplateRef<any>;

  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};

  form!: FormGroup;
  contactForm!: FormGroup;

  shipperId: string | null = null;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  isSubmitting = false;
  isExiting = false;
  returnUrl = '/masterData/global/shipper';

  contacts: ShipperContactItem[] = [];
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
  selectedServiceOption: any = null;
  selectedSubServiceOption: any = null;
  selectedContactRoleOption: any = null;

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
    filters: { codeType: 'ShipperType' },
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
    filters: { codeType: 'DomainType' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly servicePayload = {
    include: { serviceName: true },
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  get subServicePayload(): any {
    const serviceId = this.form?.get('serviceId')?.value;
    return {
      filters: serviceId ? { serviceMasterId: serviceId } : {},
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  serviceResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || res?.data || [];
    if (!Array.isArray(list)) {
      return [];
    }
    return list.map((item: any) => {
      const label = item.serviceName?.codeValue ||
        item.serviceName?.nameCode ||
        item.nameCode ||
        item.codeValue ||
        item.serviceName?.itemName || '';
      return {
        ...item,
        nameCode: item.nameCode || label,
        displayName: label
      };
    });
  };

  readonly rolePayload = {
    filters: { codeType: 'ShipperRole' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  postalCodeResponseTransform = (res: any): any[] => {
    const postalCodes = res?.data?.data || [];
    if (!Array.isArray(postalCodes)) {
      return [];
    }
    const flattenedAreas: any[] = [];
    postalCodes.forEach((pc: any) => {
      if (Array.isArray(pc?.area) && pc.area.length > 0) {
        pc.area.forEach((a: any) => {
          flattenedAreas.push({
            ...a,
            id: a.id,
            areaId: a.id,
            parentPostalCodeId: pc.id,
            code: a.code || pc.code,
            name: a.name || pc.code
          });
        });
      } else if (pc) {
        flattenedAreas.push(pc);
      }
    });
    return flattenedAreas;
  };

  tableColumns: SortableFilterColumn[] = [];

  get isEditingContact(): boolean {
    return this.editingContactIndex !== null;
  }

  ngOnInit(): void {
    this.initForms();
    this.initColumns();
    this.loadCountryCallingCodes();
    this.extractNavigationState();
  }

  private loadCountryCallingCodes(): void {
    this.countryCallingCodeOptions = [];
    this.globalService.getCountry({
      page: 1,
      limit: 500,
      sortBy: 'name',
      sortOrder: 'asc',
      select: { id: true, name: true, code: true, callingCode: true }
    }).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || [];
        if (Array.isArray(data) && data.length > 0) {
          const mapped = data
            .filter((c: any) => c.callingCode)
            .map((c: any) => {
              const code = (c.code || '').trim().toUpperCase();
              const rawCalling = String(c.callingCode || '').trim();
              const callingCode = rawCalling.startsWith('+') ? rawCalling : `+${rawCalling}`;
              const flagCode = (c.code || '').toLowerCase();
              return {
                id: c.id,
                name: c.name || code,
                code,
                callingCode,
                flagCode,
                searchText: `${c.name || ''} ${callingCode} ${code}`
              };
            });
          if (mapped.length > 0) {
            this.countryCallingCodeOptions = mapped;
            const currentCallingCode = this.contactForm.get('countryCallingCode')?.value;
            if (!currentCallingCode || currentCallingCode === '+39') {
              const defaultCallingCode = this.getDefaultCallingCode();
              if (defaultCallingCode) {
                this.contactForm.get('countryCallingCode')?.setValue(defaultCallingCode);
              }
            }
            this.cdr.markForCheck();
          }
        }
      },
      error: () => {
        this.countryCallingCodeOptions = [{
          id: '',
          name: 'India',
          code: 'IN',
          callingCode: '+91',
          flagCode: 'in',
          searchText: 'India +91 IN'
        }];
        if (!this.contactForm.get('countryCallingCode')?.value) {
          this.contactForm.get('countryCallingCode')?.setValue('+91');
        }
      }
    });
  }

  private getDefaultCallingCode(): string {
    const india = this.countryCallingCodeOptions?.find(
      c => c.callingCode === '+91' || c.code === 'IN' || (c.name || '').toLowerCase() === 'india'
    );
    return india ? india.callingCode : '+91';
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      lineNo: this.lineNoCol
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
      serviceId: [null, Validators.required],
      subServiceId: [null, Validators.required],
      isActive: [true]
    });

    this.contactForm = this.fb.group({
      roleId: [null, Validators.required],
      roleName: [''],
      contactName: ['', Validators.required],
      countryCallingCode: ['+91', Validators.required],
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
      const digitsOnly = input.value.replace(/\D/g, '');
      this.contactForm.get('phone')?.setValue(digitsOnly);
      input.value = digitsOnly;
    }
  }

  private initColumns(): void {
    this.tableColumns = [
      {
        key: 'lineNo',
        header: '#',
        sortable: false,
        filterable: false,
        minWidth: '4rem',
        align: 'center'
      },
      {
        key: 'roleName',
        header: this.t('label.role', 'Role'),
        sortable: true,
        filterable: true,
        minWidth: '12rem',
        getValue: (row: any) => row.roleName || ''
      },
      {
        key: 'contactName',
        header: this.t('label.contactName', 'Contact Name'),
        sortable: true,
        filterable: true,
        minWidth: '14rem',
        getValue: (row: any) => row.contactName || ''
      },
      {
        key: 'phone',
        header: this.t('label.phone', 'Phone'),
        sortable: true,
        filterable: true,
        minWidth: '12rem',
        getValue: (row: any) => {
          const prefix = row.countryCallingCode ? `${row.countryCallingCode} ` : '';
          return `${prefix}${row.phone || ''}`;
        }
      },
      {
        key: 'email',
        header: this.t('label.email', 'Email'),
        sortable: true,
        filterable: true,
        minWidth: '16rem',
        getValue: (row: any) => row.email || ''
      }
    ];
  }

  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const navInfo =
      this.navigationInfo ||
      nav?.extras?.info ||
      (nav?.extras?.state as any)?.info ||
      (nav?.extras?.state as any) ||
      window.history.state?.info ||
      window.history.state ||
      {};

    const routeParamId = this.route.snapshot.params['id'];
    const queryParamId = this.route.snapshot.queryParams['id'];

    const initialValue =
      navInfo?.initialValue ||
      navInfo?.row ||
      window.history.state?.initialValue ||
      window.history.state?.row ||
      {};

    const targetId =
      routeParamId ||
      queryParamId ||
      initialValue?.id ||
      navInfo?.id ||
      window.history.state?.id;

    this.returnUrl =
      navInfo?.returnUrl ||
      window.history.state?.returnUrl ||
      this.returnUrl;

    const isExplicitReadOnly =
      !!navInfo?.viewOnly ||
      !!window.history.state?.viewOnly ||
      this.route.snapshot.queryParams['viewOnly'] === 'true' ||
      this.route.snapshot.queryParams['mode'] === 'view';

    this.isReadOnly = isExplicitReadOnly || !this.isSuperAdmin;

    if (targetId) {
      this.shipperId = targetId;
      this.addEditType = 'Update';
      if (initialValue && typeof initialValue === 'object' && Object.keys(initialValue).length > 1) {
        this.patchFormValues(initialValue);
      }
      this.loadShipperDetail(targetId, initialValue);
    }

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
      this.contactForm.disable({ emitEvent: false });
    }

    this.cdr.markForCheck();
  }

  private loadShipperDetail(id: string, initialFallback?: any): void {
    if (!id) return;

    const detailPayload: ShipperDetailPayload = {
      include: {
        shipperType: true,
        country: true,
        state: true,
        city: true,
        postalCode: true,
        domain: true,
        service: true,
        subService: true,
        contacts: {
          include: {
            role: true
          }
        }
      }
    };

    this.globalService.getShipperDetail(id, detailPayload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data;
        if (data) {
          this.patchFormValues(data);
        } else if (initialFallback && Object.keys(initialFallback).length > 1) {
          this.patchFormValues(initialFallback);
        }
      },
      error: (err: any) => {
        if (initialFallback && Object.keys(initialFallback).length > 1) {
          this.patchFormValues(initialFallback);
        }
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.failedToLoadShipper', 'Failed to load shipper details.')
        );
      }
    });
  }

  private patchFormValues(data: any): void {
    if (!data) return;

    this.isPopulating = true;
    try {
      let expiry: Date | null = null;
      if (data.expiryDate) {
        const parsed = new Date(data.expiryDate);
        expiry = isNaN(parsed.getTime()) ? null : parsed;
      }

      const shipperTypeId = data.shipperTypeId || data.shipperType?.id || null;
      const countryId = data.countryId || data.country?.id || null;
      const stateId = data.stateId || data.state?.id || null;
      const cityId = data.cityId || data.city?.id || null;
      const postalCodeId = data.postalCodeId || data.postalCode?.id || null;
      const domainId = data.domainId || data.domain?.id || null;
      const serviceId = data.serviceId || data.service?.id || null;
      const subServiceId = data.subServiceId || data.subService?.id || null;

      this.form.patchValue({
        shipperTypeId,
        companyName: data.companyName || '',
        cin: data.cin || '',
        address: data.address || '',
        countryId,
        stateId,
        cityId,
        postalCodeId,
        expiryDate: expiry,
        domainId,
        serviceId,
        subServiceId,
        isActive: data.isActive !== undefined ? !!data.isActive : true
      });

      if (shipperTypeId) {
        const codeValue = data.shipperType?.codeValue || data.shipperTypeName || data.shipperTypeCode || '';
        this.selectedShipperTypeOption = { id: shipperTypeId, codeValue };
      }
      if (countryId) {
        const nameCode = data.country?.nameCode || data.country?.name || data.countryName || '';
        this.selectedCountryOption = { id: countryId, nameCode, name: nameCode };
      }
      if (stateId) {
        const nameCode = data.state?.nameCode || data.state?.name || data.stateName || '';
        this.selectedStateOption = { id: stateId, nameCode, name: nameCode };
      }
      if (cityId) {
        const name = data.city?.name || data.cityName || '';
        this.selectedCityOption = { id: cityId, name };
      }
      if (postalCodeId) {
        const code = data.postalCode?.code || data.postalCodeName || '';
        this.selectedPostalCodeOption = { id: postalCodeId, code, name: code };
      }
      if (domainId) {
        const codeValue = data.domain?.codeValue || data.domainName || '';
        this.selectedDomainOption = { id: domainId, codeValue };
      }
      if (serviceId) {
        const display =
          data.service?.displayName ||
          data.service?.serviceName?.codeValue ||
          data.service?.serviceName?.nameCode ||
          data.service?.nameCode ||
          data.service?.codeValue ||
          data.service?.serviceName?.itemName ||
          data.serviceName ||
          '';
        this.selectedServiceOption = {
          id: serviceId,
          displayName: display,
          nameCode: display,
          codeValue: display
        };
      }
      if (subServiceId) {
        const subName = data.subService?.name || data.subService?.codeValue || data.subServiceName || '';
        this.selectedSubServiceOption = {
          id: subServiceId,
          name: subName,
          codeValue: subName
        };
      }

      if (Array.isArray(data.contacts)) {
        this.contacts = data.contacts.map((c: any) => ({
          id: c.id,
          roleId: c.roleId || c.role?.id,
          roleName: c.role?.codeValue || c.role?.nameCode || c.role?.name || c.roleName || '',
          contactName: c.contactName || '',
          countryCallingCode: c.countryCallingCode || '',
          countryId: c.countryId || null,
          phone: c.phone || '',
          email: c.email || ''
        }));
      }

      if (this.isReadOnly || !this.isSuperAdmin) {
        this.isReadOnly = true;
        this.form.disable({ emitEvent: false });
        this.contactForm.disable({ emitEvent: false });
      }
    } finally {
      this.isPopulating = false;
    }

    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  // Dropdown Select handlers
  onShipperTypeSelect(option: any): void {
    this.selectedShipperTypeOption = option;
  }

  onCountrySelect(option: any): void {
    this.selectedCountryOption = option;
    if (this.isPopulating) return;
    this.form.get('stateId')?.reset();
    this.form.get('cityId')?.reset();
    this.form.get('postalCodeId')?.reset();
    this.selectedStateOption = null;
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;
  }

  onStateSelect(option: any): void {
    this.selectedStateOption = option;
    if (this.isPopulating) return;
    this.form.get('cityId')?.reset();
    this.form.get('postalCodeId')?.reset();
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;
  }

  onCitySelect(option: any): void {
    this.selectedCityOption = option;
    if (this.isPopulating) return;
    this.form.get('postalCodeId')?.reset();
    this.selectedPostalCodeOption = null;
  }

  onPostalCodeSelect(option: any): void {
    this.selectedPostalCodeOption = option;
  }

  onDomainSelect(option: any): void {
    this.selectedDomainOption = option;
  }

  onServiceValueChange(serviceId: any): void {
    if (this.isPopulating) return;
    const previousServiceId = this.form.get('serviceId')?.value;
    if (serviceId !== previousServiceId) {
      this.form.get('serviceId')?.setValue(serviceId);
      this.form.get('serviceId')?.markAsTouched();
      this.form.get('subServiceId')?.reset();
      this.selectedSubServiceOption = null;
    }
  }

  onServiceSelect(option: any): void {
    if (this.isPopulating) return;
    const previousServiceId = this.form.get('serviceId')?.value;
    this.selectedServiceOption = option;
    if (previousServiceId !== option?.id) {
      this.form.get('subServiceId')?.reset();
      this.selectedSubServiceOption = null;
    }
  }

  onSubServiceSelect(option: any): void {
    this.selectedSubServiceOption = option;
  }

  onContactRoleSelect(option: any): void {
    this.selectedContactRoleOption = option;
    const roleName = option?.codeValue || option?.nameCode || option?.name || '';
    this.contactForm.get('roleName')?.setValue(roleName);
  }

  // Contact Sub-table Actions
  addOrUpdateContact(): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      this.utilityService.showWarn(
        this.t('errorMessages.onlySuperAdminCanAddOrEditShipper', 'Only Super Admin can add or edit shipper records.')
      );
      return;
    }
    this.contactForm.markAllAsTouched();
    if (this.contactForm.invalid) {
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required contact fields.'));
      return;
    }

    const value = this.contactForm.value;
    const contactItem: ShipperContactItem = {
      roleId: value.roleId,
      roleName: value.roleName || this.selectedContactRoleOption?.codeValue || this.selectedContactRoleOption?.nameCode || this.selectedContactRoleOption?.name || '',
      contactName: (value.contactName || '').trim(),
      countryCallingCode: value.countryCallingCode || '',
      countryId: value.countryId || null,
      phone: (value.phone || '').trim(),
      email: (value.email || '').trim().toLowerCase()
    };

    if (this.editingContactIndex !== null) {
      const updated = [...this.contacts];
      updated[this.editingContactIndex] = {
        ...updated[this.editingContactIndex],
        ...contactItem
      };
      this.contacts = updated;
      this.editingContactIndex = null;
    } else {
      this.contacts = [...this.contacts, contactItem];
    }

    this.resetContactForm();
    this.cdr.markForCheck();
  }

  editContact(contact: ShipperContactItem, index: number): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      return;
    }
    this.editingContactIndex = index;
    this.contactForm.patchValue({
      roleId: contact.roleId,
      roleName: contact.roleName,
      contactName: contact.contactName,
      countryCallingCode: contact.countryCallingCode || null,
      countryId: contact.countryId || null,
      phone: contact.phone,
      email: contact.email
    });
    this.selectedContactRoleOption = {
      id: contact.roleId,
      codeValue: contact.roleName,
      nameCode: contact.roleName
    };
    this.cdr.markForCheck();
  }

  cancelContactEdit(): void {
    this.editingContactIndex = null;
    this.resetContactForm();
  }

  confirmDeleteContact(index: number): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      return;
    }
    this.contactToDeleteIndex = index;
    this.showDeleteContactDialog = true;
  }

  handleDeleteContactConfirmed(): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      return;
    }
    if (this.contactToDeleteIndex !== null && this.contactToDeleteIndex >= 0) {
      this.contacts = this.contacts.filter((_, idx) => idx !== this.contactToDeleteIndex);
      if (this.editingContactIndex === this.contactToDeleteIndex) {
        this.cancelContactEdit();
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
      countryCallingCode: this.getDefaultCallingCode() || '+91',
      countryId: null,
      phone: '',
      email: ''
    });
    this.selectedContactRoleOption = null;
  }

  // Header Navigation
  onGoToList(): void {
    this.router.navigate([this.returnUrl]);
  }

  // Form Reset
  onReset(): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      return;
    }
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
      serviceId: null,
      subServiceId: null,
      isActive: true
    });
    this.selectedShipperTypeOption = null;
    this.selectedCountryOption = null;
    this.selectedStateOption = null;
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;
    this.selectedDomainOption = null;
    this.selectedServiceOption = null;
    this.selectedSubServiceOption = null;
    this.contacts = [];
    this.resetContactForm();
  }

  // Save and Save & Exit Submission
  onSave(isExit: boolean = false): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      this.utilityService.showWarn(
        this.t('errorMessages.onlySuperAdminCanAddOrEditShipper', 'Only Super Admin can add or edit shipper records.')
      );
      return;
    }
    this.form.markAllAsTouched();
    const cinControl = this.form.get('cin');
    if (cinControl && cinControl.value && (cinControl.hasError('pattern') || cinControl.invalid)) {
      this.utilityService.showError(
        this.t('errorMessages.cinInvalid', 'Wrong CIN format has entered. Please enter 21-character alphanumeric code.')
      );
      return;
    }
    if (this.form.invalid) {
      this.utilityService.showWarn(this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.'));
      return;
    }

    if (this.contacts.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.atLeastOneContactRequired', 'Please add at least one contact.'));
      return;
    }

    const formVal = this.form.value;
    const expiryDateIso = formVal.expiryDate
      ? (formVal.expiryDate instanceof Date
        ? formVal.expiryDate.toISOString()
        : new Date(formVal.expiryDate).toISOString())
      : '';

    const baseData = {
      companyName: (formVal.companyName || '').trim(),
      cin: (formVal.cin || '').trim().toUpperCase(),
      shipperTypeId: formVal.shipperTypeId,
      address: (formVal.address || '').trim(),
      countryId: formVal.countryId,
      stateId: formVal.stateId,
      cityId: formVal.cityId,
      postalCodeId: formVal.postalCodeId,
      expiryDate: expiryDateIso,
      domainId: formVal.domainId,
      serviceId: formVal.serviceId,
      subServiceId: formVal.subServiceId,
      isActive: this.addEditType === 'Update'
        ? (formVal.isActive !== undefined ? !!formVal.isActive : true)
        : true
    };

    this.isSubmitting = true;
    this.isExiting = isExit;

    if (this.addEditType === 'Update' && this.shipperId) {
      const updatePayload: UpdateShipperPayload = {
        ...baseData,
        contacts: this.contacts.map(c => ({
          ...(c.id ? { id: c.id } : {}),
          roleId: c.roleId,
          contactName: c.contactName,
          countryCallingCode: c.countryCallingCode || '',
          phone: c.phone,
          email: c.email
        }))
      };

      this.globalService.updateShipper(this.shipperId, updatePayload).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.utilityService.showSuccess(this.t('errorMessages.shipperUpdatedSuccess', 'Shipper updated successfully.'));
          if (isExit) {
            this.onGoToList();
          }
        },
        error: (err: any) => {
          this.isSubmitting = false;
          this.utilityService.showError(err?.error?.message || this.t('common.updateFailed', 'Update failed.'));
        }
      });
    } else {
      const addPayload: CreateShipperPayload = {
        ...baseData,
        contacts: this.contacts.map(c => ({
          roleId: c.roleId,
          contactName: c.contactName,
          countryCallingCode: c.countryCallingCode || '',
          phone: c.phone,
          email: c.email
        }))
      };

      this.globalService.addShipper(addPayload).subscribe({
        next: (res: any) => {
          this.isSubmitting = false;
          this.utilityService.showSuccess(this.t('errorMessages.shipperSavedSuccess', 'Shipper saved successfully.'));
          const createdId = res?.data?.id || res?.data?.data?.id;
          if (createdId) {
            this.shipperId = createdId;
            this.addEditType = 'Update';
          }
          if (isExit) {
            this.onGoToList();
          }
        },
        error: (err: any) => {
          this.isSubmitting = false;
          this.utilityService.showError(err?.error?.message || this.t('common.saveFailed', 'Save failed.'));
        }
      });
    }
  }

  onSubmit(): void {
    this.onSave(true);
  }

  hasError(controlName: string, errorName = 'required'): boolean {
    const control = this.form?.get(controlName);
    return !!(control && control.touched && control.hasError(errorName));
  }

  hasContactError(controlName: string, errorName = 'required'): boolean {
    const control = this.contactForm?.get(controlName);
    return !!(control && control.touched && control.hasError(errorName));
  }
}
