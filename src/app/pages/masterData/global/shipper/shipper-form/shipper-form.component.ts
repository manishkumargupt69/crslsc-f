import { Component, OnInit, AfterViewInit, OnDestroy, ViewChild, TemplateRef, ChangeDetectorRef, inject } from '@angular/core';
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
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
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
  ShipperContactItem,
  ShipperServiceTableRow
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
    LazyMultiselectDropdownComponent,
    SortableFilterTableComponent
  ],
  templateUrl: './shipper-form.component.html',
  styleUrl: './shipper-form.component.scss'
})
export class ShipperFormComponent implements OnInit, AfterViewInit, OnDestroy {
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
  private isDestroyed = false;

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
  returnUrl = '/masterData/global/shipper';

  // Services Table State
  servicesTableColumns: SortableFilterColumn[] = [];
  servicesTableData: ShipperServiceTableRow[] = [];
  selectedServiceEntryOption: any = null;
  selectedSubServiceEntryOptions: any[] = [];
  editingServiceIndex: number | null = null;
  showDeleteServiceDialog = false;
  serviceToDeleteIndex: number | null = null;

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
  selectedContactRoleOption: any = null;

  get isEditingService(): boolean {
    return this.editingServiceIndex !== null;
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

  get subServiceEntryPayload(): any {
    const sId = this.serviceEntryForm?.get('serviceId')?.value;
    if (!sId) {
      return {
        select: { id: true, name: true, serviceMasterId: true },
        sortBy: 'name',
        sortOrder: 'asc',
        limit: 0
      };
    }

    return {
      filters: {
        serviceMasterId: sId
      },
      select: { id: true, name: true, serviceMasterId: true },
      sortBy: 'name',
      sortOrder: 'asc',
      limit: 100
    };
  }

  subServiceResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || res?.data || [];
    if (!Array.isArray(list)) {
      return [];
    }
    return list.map((item: any) => {
      const label = item.name || item.codeValue || item.subServiceName || '';
      return {
        ...item,
        name: label,
        displayName: label,
        serviceMasterId: item.serviceMasterId || item.serviceId
      };
    });
  };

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
    this.serviceCellTemplatesMap = {
      lineNo: this.lineNoCol,
      subServicesDisplay: this.subServicesCell
    };
    this.cdr.markForCheck();
  }

  ngOnDestroy(): void {
    this.isDestroyed = true;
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
      serviceId: [[]],
      subServiceId: [[]],
      isActive: [true]
    });

    this.serviceEntryForm = this.fb.group({
      serviceId: [null, Validators.required],
      subServiceId: [[], Validators.required]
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
    this.servicesTableColumns = [
      {
        key: 'lineNo',
        header: '#',
        sortable: false,
        filterable: false,
        minWidth: '4rem',
        align: 'center'
      },
      {
        key: 'serviceName',
        header: this.t('label.service', 'Service'),
        sortable: true,
        filterable: true,
        minWidth: '14rem',
        getValue: (row: any) => row.serviceName || ''
      },
      {
        key: 'subServicesDisplay',
        header: this.t('label.subServices', 'Sub Services'),
        sortable: true,
        filterable: true,
        minWidth: '20rem',
        getValue: (row: any) => row.subServicesDisplay || (row.subServiceNames ? row.subServiceNames.join(', ') : '')
      }
    ];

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
      this.serviceEntryForm.disable({ emitEvent: false });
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
        },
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

  private normalizeIdArray(val: any): string[] {
    if (!val) return [];
    if (Array.isArray(val)) {
      return val
        .map((item: any) =>
          typeof item === 'object' && item !== null
            ? (item.serviceId || item.subServiceId || item.id)
            : item
        )
        .filter((id: any) => typeof id === 'string' && id.trim().length > 0);
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        try {
          const parsed = JSON.parse(trimmed);
          return this.normalizeIdArray(parsed);
        } catch {
          // not JSON
        }
      }
      if (trimmed.includes(',')) {
        return trimmed
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
      }
      return [trimmed];
    }
    if (typeof val === 'object' && val !== null) {
      const targetId = val.serviceId || val.subServiceId || val.id;
      if (typeof targetId === 'string' && targetId.trim().length > 0) {
        return [targetId.trim()];
      }
    }
    return [];
  }

  private buildServicesPayload(): Array<{ serviceId: string; subServiceId: string[] }> {
    return this.servicesTableData.map(item => ({
      serviceId: item.serviceId,
      subServiceId: [...item.subServiceId]
    }));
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

      let rawServices = data.services ?? data.shipperServices ?? data.serviceList ?? data.shipperService;
      if (typeof rawServices === 'string') {
        const trimmed = rawServices.trim();
        if ((trimmed.startsWith('[') && trimmed.endsWith(']')) || (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
          try {
            rawServices = JSON.parse(trimmed);
          } catch {
            // not valid JSON
          }
        }
      }
      if (rawServices && !Array.isArray(rawServices) && typeof rawServices === 'object') {
        rawServices = [rawServices];
      }

      const parsedTableRows: ShipperServiceTableRow[] = [];
      const rowsByServiceId = new Map<string, ShipperServiceTableRow>();

      if (Array.isArray(rawServices) && rawServices.length > 0) {
        rawServices.forEach((s: any) => {
          const sId = typeof s === 'string'
            ? s.trim()
            : (s?.serviceId || s?.id || s?.service?.id || '');
          if (!sId) return;

          const sDisplay = typeof s === 'object' && s !== null
            ? (s.displayName || s.serviceName?.codeValue || s.serviceName?.nameCode || s.nameCode || s.codeValue || s.service?.displayName || s.service?.serviceName?.codeValue || s.service?.nameCode || s.service?.name || '')
            : '';

          const rawSubs = s?.subServiceId ?? s?.subServices ?? s?.subService ?? s?.subservices ?? s?.subServiceIds ?? s?.sub_service_id;
          const rowSubIds: string[] = [];
          const rowSubNames: string[] = [];

          if (Array.isArray(rawSubs)) {
            rawSubs.forEach((subItem: any) => {
              const subId = typeof subItem === 'string'
                ? subItem.trim()
                : (subItem?.subServiceId || subItem?.subService?.id || subItem?.id || '');
              if (subId) {
                rowSubIds.push(subId);
                const subName = typeof subItem === 'object' && subItem !== null
                  ? (subItem?.subService?.name || subItem?.subService?.codeValue || subItem?.name || subItem?.codeValue || subItem?.subServiceName || subItem?.displayName || '')
                  : '';
                rowSubNames.push(subName || subId);
              }
            });
          } else if (rawSubs) {
            const normalized = this.normalizeIdArray(rawSubs);
            normalized.forEach(subId => {
              rowSubIds.push(subId);
              const subName = typeof rawSubs === 'object' && rawSubs !== null && (rawSubs.id === subId || rawSubs.subServiceId === subId)
                ? (rawSubs?.subService?.name || rawSubs?.name || rawSubs?.codeValue || rawSubs?.subServiceName || rawSubs?.displayName || '')
                : '';
              rowSubNames.push(subName || subId);
            });
          }

          if (rowsByServiceId.has(sId)) {
            const existing = rowsByServiceId.get(sId)!;
            const mergedIds = Array.from(new Set([...existing.subServiceId, ...rowSubIds]));
            const mergedNames = Array.from(new Set([...existing.subServiceNames, ...rowSubNames]));
            rowsByServiceId.set(sId, {
              ...existing,
              serviceName: existing.serviceName || sDisplay || sId,
              subServiceId: mergedIds,
              subServiceNames: mergedNames,
              subServicesDisplay: mergedNames.join(', ')
            });
          } else {
            rowsByServiceId.set(sId, {
              id: s?.id,
              serviceId: sId,
              serviceName: sDisplay || sId,
              subServiceId: rowSubIds,
              subServiceNames: rowSubNames,
              subServicesDisplay: rowSubNames.join(', ')
            });
          }
        });

        parsedTableRows.push(...Array.from(rowsByServiceId.values()));
      }

      const rootSubServices = data.subServices ?? data.subServiceList ?? data.shipperSubServices;
      if (Array.isArray(rootSubServices) && rootSubServices.length > 0) {
        rootSubServices.forEach((sub: any) => {
          const parentServiceId = sub?.serviceMasterId || sub?.serviceId || sub?.subService?.serviceMasterId;
          const subId = typeof sub === 'string' ? sub.trim() : (sub?.subServiceId || sub?.subService?.id || sub?.id || '');
          const subName = typeof sub === 'object' && sub !== null
            ? (sub?.subService?.name || sub?.name || sub?.codeValue || sub?.subServiceName || sub?.displayName || '')
            : '';
          if (parentServiceId && subId) {
            const targetRow = parsedTableRows.find(r => r.serviceId === parentServiceId);
            if (targetRow && !targetRow.subServiceId.includes(subId)) {
              targetRow.subServiceId.push(subId);
              targetRow.subServiceNames.push(subName || subId);
              targetRow.subServicesDisplay = targetRow.subServiceNames.join(', ');
            }
          }
        });
      }

      this.servicesTableData = parsedTableRows;
      this.syncFormServiceControls();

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
        serviceId: this.servicesTableData.map(s => s.serviceId),
        subServiceId: Array.from(new Set(this.servicesTableData.flatMap(s => s.subServiceId))),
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
        this.serviceEntryForm.disable({ emitEvent: false });
        this.contactForm.disable({ emitEvent: false });
      }

      this.resolveServiceTableLabels();
    } finally {
      this.isPopulating = false;
    }

    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  private resolveServiceTableLabels(): void {
    if (!this.servicesTableData.length || this.isDestroyed) return;

    // 1. Resolve missing service names
    const missingServiceIds = this.servicesTableData
      .filter(row => !row.serviceName || row.serviceName === row.serviceId)
      .map(row => row.serviceId);

    if (missingServiceIds.length > 0) {
      const payload: any = {
        filters: missingServiceIds.length === 1 ? { id: missingServiceIds[0] } : { id: { in: missingServiceIds } },
        include: { serviceName: true },
        limit: Math.max(50, missingServiceIds.length)
      };

      this.globalService.getService(payload).subscribe({
        next: (res: any) => {
          if (this.isDestroyed) return;
          const transformed = this.serviceResponseTransform(res);
          if (Array.isArray(transformed) && transformed.length > 0) {
            const lookup = new Map<string, string>();
            transformed.forEach((t: any) => {
              if (t.id) {
                lookup.set(t.id, t.displayName || t.nameCode || t.id);
              }
            });
            this.servicesTableData = this.servicesTableData.map(row => {
              if (lookup.has(row.serviceId)) {
                return { ...row, serviceName: lookup.get(row.serviceId)! };
              }
              return row;
            });
            this.cdr.markForCheck();
          }
        },
        error: () => {}
      });
    }

    // 2. Resolve missing sub-service names
    const allSubIds = Array.from(new Set(this.servicesTableData.flatMap(row => row.subServiceId)));
    const missingSubIds = allSubIds.filter(id => {
      const hasResolvedName = this.servicesTableData.some(row => {
        const idx = row.subServiceId.indexOf(id);
        return idx !== -1 && row.subServiceNames?.[idx] && row.subServiceNames[idx] !== id;
      });
      return !hasResolvedName;
    });

    if (missingSubIds.length > 0) {
      const payload: any = {
        filters: missingSubIds.length === 1 ? { id: missingSubIds[0] } : { id: { in: missingSubIds } },
        select: { id: true, name: true, serviceMasterId: true },
        limit: Math.max(100, missingSubIds.length)
      };

      this.globalService.getSubService(payload).subscribe({
        next: (res: any) => {
          if (this.isDestroyed) return;
          const transformed = this.subServiceResponseTransform(res);
          if (Array.isArray(transformed) && transformed.length > 0) {
            const lookup = new Map<string, string>();
            transformed.forEach((t: any) => {
              if (t.id) {
                lookup.set(t.id, t.name || t.displayName || t.id);
              }
            });
            this.servicesTableData = this.servicesTableData.map(row => {
              const updatedNames = row.subServiceId.map((id, idx) => {
                return lookup.get(id) || row.subServiceNames?.[idx] || id;
              });
              return {
                ...row,
                subServiceNames: updatedNames,
                subServicesDisplay: updatedNames.join(', ')
              };
            });
            this.cdr.markForCheck();
          }
        },
        error: () => {}
      });
    }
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

  onServiceEntrySelect(option: any): void {
    this.selectedServiceEntryOption = option;
    if (this.isPopulating) return;
    this.serviceEntryForm.get('subServiceId')?.reset([]);
    this.selectedSubServiceEntryOptions = [];
    this.cdr.markForCheck();
  }

  onSubServiceEntryValueChange(subServiceIds: any): void {
    if (this.isPopulating) return;
    const normalizedIds: string[] = this.normalizeIdArray(subServiceIds);
    this.serviceEntryForm.get('subServiceId')?.setValue(normalizedIds);
    this.serviceEntryForm.get('subServiceId')?.markAsTouched();
  }

  onSubServiceEntrySelect(options: any[]): void {
    if (this.isPopulating) return;
    this.selectedSubServiceEntryOptions = Array.isArray(options) ? options : [];
  }

  addOrUpdateService(): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      return;
    }
    this.serviceEntryForm.markAllAsTouched();
    if (this.serviceEntryForm.invalid) {
      this.utilityService.showWarn(
        this.t('errorMessages.fillRequiredFields', 'Please select both Service and at least one Sub Service.')
      );
      return;
    }

    const serviceId = this.serviceEntryForm.get('serviceId')?.value;
    const subServiceIds = this.normalizeIdArray(this.serviceEntryForm.get('subServiceId')?.value);

    if (!serviceId || subServiceIds.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.fillRequiredFields', 'Please select both Service and at least one Sub Service.')
      );
      return;
    }

    const duplicateIndex = this.servicesTableData.findIndex(s => s.serviceId === serviceId);
    if (this.editingServiceIndex === null) {
      if (duplicateIndex !== -1) {
        this.utilityService.showWarn(
          this.t(
            'errorMessages.duplicateServiceError',
            'This service has already been added. Please edit the existing entry to change its sub-services.'
          )
        );
        return;
      }
    } else {
      if (duplicateIndex !== -1 && duplicateIndex !== this.editingServiceIndex) {
        this.utilityService.showWarn(
          this.t(
            'errorMessages.duplicateServiceError',
            'Another entry with this service already exists in the table.'
          )
        );
        return;
      }
    }

    const serviceName =
      this.selectedServiceEntryOption?.displayName ||
      this.selectedServiceEntryOption?.nameCode ||
      this.selectedServiceEntryOption?.name ||
      serviceId;

    const subServiceNames = subServiceIds.map(id => {
      const opt = this.selectedSubServiceEntryOptions.find(o => o.id === id);
      return opt?.name || opt?.displayName || id;
    });

    const item: ShipperServiceTableRow = {
      serviceId,
      serviceName,
      subServiceId: subServiceIds,
      subServiceNames,
      subServicesDisplay: subServiceNames.join(', ')
    };

    if (this.editingServiceIndex !== null) {
      const updated = [...this.servicesTableData];
      updated[this.editingServiceIndex] = {
        ...updated[this.editingServiceIndex],
        ...item
      };
      this.servicesTableData = updated;
      this.editingServiceIndex = null;
    } else {
      this.servicesTableData = [...this.servicesTableData, item];
    }

    this.resetServiceEntryForm();
    this.syncFormServiceControls();
    this.cdr.markForCheck();
  }

  editService(row: ShipperServiceTableRow, index: number): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      return;
    }
    this.editingServiceIndex = index;
    this.serviceEntryForm.patchValue({
      serviceId: row.serviceId,
      subServiceId: [...row.subServiceId]
    });
    this.selectedServiceEntryOption = {
      id: row.serviceId,
      displayName: row.serviceName,
      nameCode: row.serviceName
    };
    this.selectedSubServiceEntryOptions = row.subServiceId.map((id, idx) => ({
      id,
      name: row.subServiceNames?.[idx] || id,
      displayName: row.subServiceNames?.[idx] || id,
      serviceMasterId: row.serviceId
    }));
    this.cdr.markForCheck();
  }

  cancelServiceEdit(): void {
    this.editingServiceIndex = null;
    this.resetServiceEntryForm();
  }

  confirmDeleteService(index: number): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      return;
    }
    this.serviceToDeleteIndex = index;
    this.showDeleteServiceDialog = true;
  }

  handleDeleteServiceConfirmed(): void {
    if (this.isReadOnly || !this.isSuperAdmin) {
      return;
    }
    if (this.serviceToDeleteIndex !== null && this.serviceToDeleteIndex >= 0) {
      this.servicesTableData = this.servicesTableData.filter((_, idx) => idx !== this.serviceToDeleteIndex);
      if (this.editingServiceIndex === this.serviceToDeleteIndex) {
        this.cancelServiceEdit();
      }
    }
    this.serviceToDeleteIndex = null;
    this.showDeleteServiceDialog = false;
    this.syncFormServiceControls();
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

  private syncFormServiceControls(): void {
    const serviceIds = this.servicesTableData.map(s => s.serviceId);
    const subServiceIds = Array.from(new Set(this.servicesTableData.flatMap(s => s.subServiceId)));
    this.form?.get('serviceId')?.setValue(serviceIds);
    this.form?.get('subServiceId')?.setValue(subServiceIds);
  }

  hasServiceEntryError(controlName: string, errorName = 'required'): boolean {
    const control = this.serviceEntryForm?.get(controlName);
    return !!(control && control.touched && control.hasError(errorName));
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
      serviceId: [],
      subServiceId: [],
      isActive: true
    });
    this.selectedShipperTypeOption = null;
    this.selectedCountryOption = null;
    this.selectedStateOption = null;
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;
    this.selectedDomainOption = null;
    this.servicesTableData = [];
    this.editingServiceIndex = null;
    this.resetServiceEntryForm();
    this.contacts = [];
    this.editingContactIndex = null;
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

    if (this.servicesTableData.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.atLeastOneServiceRequired', 'Please add at least one service with sub-services.')
      );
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
      services: this.buildServicesPayload(),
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
      },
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
        next: (res: any) => {
          this.isSubmitting = false;
          this.utilityService.showSuccess(this.t('errorMessages.shipperUpdatedSuccess', 'Shipper updated successfully.'));
          const data = res?.data?.data || res?.data;
          if (data && !isExit) {
            this.patchFormValues(data);
          }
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
          const data = res?.data?.data || res?.data;
          const createdId = data?.id;
          if (createdId) {
            this.shipperId = createdId;
            this.addEditType = 'Update';
            if (!isExit && data) {
              this.patchFormValues(data);
            }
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
