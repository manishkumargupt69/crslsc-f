import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, firstValueFrom, map, Observable } from 'rxjs';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { ConfigService } from '@/pages/master/config/config.service';
import { AccountService } from '@/pages/masterData/account/account.service';
import { ProcurementService } from '@/pages/procurement/procurement.service';
import { MobileCountryInputComponent } from '@/shared/components/mobile-country-input/mobile-country-input.component';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import {
  LOCATION_ENDPOINTS,
  ROLE_ENDPOINTS,
  EMPLOYEE_ENDPOINTS,
  VENDOR_ENDPOINTS,
  VENDOR_TEAMS_ENDPOINTS,
  DRIVER_MASTER_ENDPOINTS,
  CUSTOMER_ENDPOINTS,
  DEPARTMENT_ENDPOINTS,
  COMPANY_ENDPOINTS,
  STATE_ENDPOINTS,
  CITY_ENDPOINTS,
  POSTALCODE_ENDPOINTS
} from '@/apiEndPoint';
import { HttpHeaders } from '@angular/common/http';
import { CreditControlService } from '@/pages/masterData/creditControl/credit-control.service';
import { FleetService } from '@/pages/masterData/fleet/fleet.service';
import { DriverService } from '@/pages/masterData/fleet/driver/driver.service';
import { AdminService } from '@/pages/masterData/admin/admin.service';
import { UserService } from '../user.service';
import { GlobalService } from '@/pages/masterData/global/global.service';
import { OperationService } from '@/pages/masterData/operation/operation.service';
import { GeoService } from '@/pages/operations/geo/geo.service';

interface SelectOption {
  label: string;
  value: string;
  data?: any;
}

type UserType = 'VENDOR' | 'CUSTOMER' | 'EMPLOYEE' | 'DRIVER' | 'VENDORTEAM';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, primeNgModules, MobileCountryInputComponent, LazyDropdownComponent, LazyMultiselectDropdownComponent],
  templateUrl: './user-form.component.html',
  styleUrl: './user-form.component.scss'
})
export class UserFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private userService = inject(UserService);
  private globalService = inject(GlobalService)
  private adminService = inject(AdminService);
  private accountService = inject(AccountService);
  private creditControlService = inject(CreditControlService);
  private fleetService = inject(FleetService);
  private driverService = inject(DriverService);
  private procurementService = inject(ProcurementService);
  private configService = inject(ConfigService);
  private operationService = inject(OperationService);
  private geoService = inject(GeoService);
  private utilityService = inject(UtilityService);
  private cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly userTypeOptions: SelectOption[] = [
    { label: this.t('label.vendor', 'Vendor'), value: 'VENDOR' },
    { label: this.t('label.customer', 'Customer'), value: 'CUSTOMER' },
    { label: this.t('label.employee', 'Employee'), value: 'EMPLOYEE' },
    { label: this.t('label.driver', 'Driver'), value: 'DRIVER' },
    { label: this.t('label.vendorTeam', 'Vendor Team'), value: 'VENDORTEAM' }
  ];

  readonly allowedLoginOptions: { label: string; value: boolean }[] = [
    { label: this.t('label.yes', 'Yes'), value: true },
    { label: this.t('label.no', 'No'), value: false }
  ];

  readonly branchEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  readonly roleEndpoint = ROLE_ENDPOINTS.GET_ALL;
  userForm!: FormGroup;
  branchPayloadByRow: any[] = [];
  branchHeadersByRow: any[] = [];
  branchSelectedOptionsByRow: any[][] = [];
  rolePayloadByRow: any[] = [];
  roleHeadersByRow: any[] = [];
  roleSelectedOptionsByRow: any[][] = [];

  readonly employeeEndpoint = EMPLOYEE_ENDPOINTS.GET_ALL;
  readonly employeePayload = { sortBy: 'nameCode', sortOrder: 'asc' };
  employeeSelectedOption: any = null;

  readonly vendorEndpoint = VENDOR_ENDPOINTS.GET_ALL;
  readonly vendorPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    include: { status: { select: { codeValue: true } } },
    filters: { status: { codeValue: 'Approved' } }
  };
  vendorSelectedOption: any = null;
  activeSingleVendorId: string | null = null;

  readonly vendorTeamEndpoint = VENDOR_TEAMS_ENDPOINTS.GET_ALL;
  vendorTeamPayload: any = { sortBy: 'nameCode', sortOrder: 'asc' };
  vendorTeamSelectedOption: any = null;

  readonly driverEndpoint = DRIVER_MASTER_ENDPOINTS.GET_ALL;
  readonly driverPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
  driverSelectedOption: any = null;

  readonly customerEndpoint = CUSTOMER_ENDPOINTS.GET_ALL;
  readonly customerPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
  customerSelectedOption: any = null;
  activeSingleCustomerId: string | null = null;

  readonly departmentEndpoint = DEPARTMENT_ENDPOINTS.GET_ALL;
  readonly departmentPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
  departmentSelectedOption: any = null;

  readonly companyEndpoint = COMPANY_ENDPOINTS.GET_ALL;
  readonly companyPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
  companySelectedOptionByRow: any[] = [];

  readonly stateEndpoint = STATE_ENDPOINTS.GET_ALL;
  statePayload: any = { sortBy: 'nameCode', sortOrder: 'asc' };
  stateSelectedOption: any = null;

  readonly cityEndpoint = CITY_ENDPOINTS.GET_ALL;
  cityPayload: any = { sortBy: 'name', sortOrder: 'asc' };
  citySelectedOption: any = null;

  readonly postalCodeEndpoint = POSTALCODE_ENDPOINTS.GET_ALL;
  postalCodePayload: any = { include: { area: { orderBy: { code: 'asc' } } } };
  readonly postalCodeResponseTransform = (res: any) => (res?.data?.data || []).flatMap((item: any) => item?.area || []);
  postalCodeSelectedOption: any = null;

  readonly userVendorPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    include: { status: { select: { codeValue: true } } },
    filters: { status: { codeValue: 'Approved' } }
  };
  userVendorSelectedOptions: any[] = [];

  readonly userCustomerPayload = { page: 1, limit: 50, sortBy: 'nameCode', sortOrder: 'asc' };
  userCustomerSelectedOptions: any[] = [];

  departmentOptions: SelectOption[] = [];
  stateOptions: SelectOption[] = [];
  cityOptions: SelectOption[] = [];
  postalCodeOptions: SelectOption[] = [];
  vendorOptions: SelectOption[] = [];
  vendorTeamOptions: SelectOption[] = [];
  employeeOptions: SelectOption[] = [];
  driverOptions: SelectOption[] = [];
  customerOptions: SelectOption[] = [];
  userVendorOptions: SelectOption[] = [];
  userCustomerOptions: SelectOption[] = [];
  companyOptions: SelectOption[] = [];
  userIdSuggestions: string[] = [];
  userIdMode: 'suggested' | 'custom' = 'suggested';
  userIdSuggestionVisible = false;
  verifyingUserId = false;
  userIdVerified = false;

  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  loading = false;
  private returnUrl = '/masterData/admin/user';
  userId: string | null = null;
  initialUserId: string = '';
  private suppressUserTypeReset = false;
  private readonly navigationInfo: any;

  constructor() {
    const currentNavigation = this.router.getCurrentNavigation();
    this.navigationInfo =
      currentNavigation?.extras?.info ||
      window.history.state?.info ||
      window.history.state ||
      {};
  }

  ngOnInit(): void {
    this.buildForm();
    this.setupFormSubscriptions();
    this.hydrateFromNavigation();
  }

  get userCompanies(): FormArray<FormGroup> {
    return this.userForm.get('userCompany') as FormArray<FormGroup>;
  }

  get selectedUserType(): UserType | null {
    return this.userForm.get('userType')?.value || null;
  }

  private buildForm(): void {
    this.userForm = this.fb.group({
      userType: [null, Validators.required],
      employeeId: [null],
      vendorId: [null],
      vendorTeamId: [null],
      driverId: [null],
      customerId: [null],
      name: ['', Validators.required],
      countryId: [null],
      mobile: [''],
      email: ['', [Validators.required, Validators.email]],
      userId: ['', Validators.required],
      dob: [null],
      pwdHash: ['', Validators.required],
      allowedLogin: [true, Validators.required],
      departmentId: [null, Validators.required],
      stateId: [null, Validators.required],
      cityId: [null, Validators.required],
      postalCodeId: [null, Validators.required],
      userVendor: [[]],
      userCustomer: [[]],
      userCompany: this.fb.array<FormGroup>([])
    });
  }

  private setupFormSubscriptions(): void {
    this.userForm.get('userType')?.valueChanges.subscribe((userType: UserType | null) => {
      this.applyUserTypeValidators(userType);
      if (this.suppressUserTypeReset) {
        return;
      }
      this.clearPartySelections();
      this.vendorTeamOptions = [];
      this.userForm.get('vendorTeamId')?.setValue(null, { emitEvent: false });
      this.clearAutofillFields();
    });

    this.userForm.get('countryId')?.valueChanges.subscribe((countryId: string | null) => {
      this.userForm.get('stateId')?.setValue(null, { emitEvent: false });
      this.userForm.get('cityId')?.setValue(null, { emitEvent: false });
      this.userForm.get('postalCodeId')?.setValue(null, { emitEvent: false });
      this.stateSelectedOption = null;
      this.citySelectedOption = null;
      this.postalCodeSelectedOption = null;
      this.statePayload = countryId
        ? { filters: { countryId: { equals: countryId } }, sortBy: 'nameCode', sortOrder: 'asc' }
        : { sortBy: 'nameCode', sortOrder: 'asc' };
      this.cdr.markForCheck();
    });

    this.userForm.get('stateId')?.valueChanges.subscribe((stateId: string | null) => {
      this.userForm.get('cityId')?.setValue(null, { emitEvent: false });
      this.userForm.get('postalCodeId')?.setValue(null, { emitEvent: false });
      this.citySelectedOption = null;
      this.postalCodeSelectedOption = null;
      this.cityPayload = stateId
        ? { filters: { stateId: { equals: stateId } }, sortBy: 'name', sortOrder: 'asc' }
        : { sortBy: 'name', sortOrder: 'asc' };
      this.cdr.markForCheck();
    });

    this.userForm.get('cityId')?.valueChanges.subscribe((cityId: string | null) => {
      this.userForm.get('postalCodeId')?.setValue(null, { emitEvent: false });
      this.postalCodeSelectedOption = null;
      this.postalCodePayload = cityId
        ? { filters: { cityId: { equals: cityId } }, include: { area: { orderBy: { code: 'asc' } } } }
        : { include: { area: { orderBy: { code: 'asc' } } } };
      this.cdr.markForCheck();
    });

    this.userForm.get('vendorId')?.valueChanges.subscribe((vendorId: string | null) => {
      if (this.selectedUserType === 'VENDORTEAM') {
        this.vendorTeamPayload = vendorId
          ? { filters: { vendorId: { equals: vendorId } }, sortBy: 'nameCode', sortOrder: 'asc' }
          : { sortBy: 'nameCode', sortOrder: 'asc' };
        this.cdr.markForCheck();
      }
    });

    this.userForm.get('name')?.valueChanges.subscribe(() => {
      this.resetUserIdSuggestions();
    });

    this.userForm.get('dob')?.valueChanges.subscribe(() => {
      this.resetUserIdSuggestions();
    });

    this.userForm.get('userId')?.valueChanges.pipe(
      debounceTime(400),
      distinctUntilChanged()
    ).subscribe((val: string) => {
      if (!this.isReadOnly && (this.userIdMode === 'custom' || !this.userId)) {
        void this.verifyCustomUserId();
      }
    });
  }

  private hydrateFromNavigation(): void {
    const info = this.navigationInfo ?? {};
    const initialValue =
      info['initialValue'] ||
      info['row'] ||
      window.history.state?.initialValue ||
      window.history.state?.row ||
      {};

    this.isReadOnly = !!info['viewOnly'];
    this.returnUrl = info['returnUrl'] || this.returnUrl;
    this.userId = initialValue?.id || null;
    this.addEditType = this.userId ? 'Update' : 'Save';

    if (this.userId) {
      this.initializeExistingUser(initialValue);
      return;
    }

    this.initializeNewUser();
  }

  private initializeExistingUser(initialValue: any): void {
    this.userForm.get('pwdHash')?.clearValidators();
    this.userForm.get('pwdHash')?.updateValueAndValidity({ emitEvent: false });

    if (this.isReadOnly) {
      this.userForm.disable({ emitEvent: false });
    }

    if (initialValue && Object.keys(initialValue).length > 0 && initialValue.userCompany) {
      this.patchForm(initialValue);
    }

    this.loadUserDetail(this.userId as string, initialValue);
  }

  private initializeNewUser(): void {
    this.userIdMode = 'suggested';
    this.addCompanyRow();
  }

  private loadUserDetail(id: string, fallbackData: any): void {
    this.loading = true;
    this.userService.detailUser(id, {
      include: {
        vendorTeam: { select: { id: true, nameCode: true } },
        company: { select: { nameCode: true } },
        postalCode: { select: { code: true } },
        state: { select: { nameCode: true } },
        city: { select: { name: true } },
        department: { select: { nameCode: true } },
        country: true,
        employee: { select: { id: true, employeeCode: true, nameCode: true, fullName: true } },
        vendor: { select: { id: true, nameCode: true } },
        driver: { select: { id: true, nameCode: true, name: true } },
        customer: { select: { id: true, nameCode: true } },
        userVendor: { select: { vendorId: true, vendor: { select: { id: true, nameCode: true } } } },
        userCustomer: { select: { customerId: true, customer: { select: { id: true, nameCode: true } } } },
        userCompany: {
          select: {
            companyId: true,
            company: { select: { id: true, nameCode: true, name: true } },
            userBranch: { select: { branchId: true, branch: { select: { id: true, nameCode: true, branchName: true } } } },
            userRole: { select: { roleId: true, role: { select: { id: true, nameCode: true, roleName: true } } } }
          }
        }
      }
    }).subscribe({
      next: (res: any) => {
        this.loading = false;
        this.patchForm(this.extractApiData(res, fallbackData));
      },
      error: () => {
        this.loading = false;
        this.patchForm(fallbackData || {});
      }
    });
  }

  private patchForm(data: any): void {
    const normalized = this.normalizeInitialData(data);
    this.activeSingleVendorId = normalized.vendorId || null;
    this.activeSingleCustomerId = normalized.customerId || null;
    const isExistingRecord = !!this.userId;

    this.initialUserId = (normalized.userId || '').trim();
    this.suppressUserTypeReset = true;
    this.userForm.patchValue(normalized, { emitEvent: false });
    this.suppressUserTypeReset = false;

    if (isExistingRecord) {
      this.userIdMode = 'custom';
      this.userIdVerified = true;
      this.clearUserIdAvailabilityError();
      this.userForm.get('pwdHash')?.clearValidators();
      this.userForm.get('pwdHash')?.updateValueAndValidity({ emitEvent: false });
    } else {
      this.userIdMode = normalized.userId ? 'custom' : 'suggested';
      this.userIdVerified = !!normalized.userId;
    }

    this.applyUserTypeValidators(normalized.userType);
    this.patchUserCompanies(normalized.userCompany || []);
    this.ensureSelectedOptions(data, normalized);
    this.extractSelectedOptionData(data, normalized);

    if (normalized?.userVendor?.length) {
      this.ensureUserVendorSelectedOptions(normalized.userVendor);
    }
    if (normalized?.userCustomer?.length) {
      this.ensureUserCustomerSelectedOptions(normalized.userCustomer);
    }

    if (!isExistingRecord) {
      this.loadSelectedEntityContext(normalized);
    } else {
      if (normalized?.userType === 'EMPLOYEE' && normalized?.employeeId && (!this.employeeSelectedOption?.nameCode || this.employeeSelectedOption.nameCode === normalized.employeeId)) {
        this.loadEmployeeDetail(normalized.employeeId, true);
      } else if ((normalized?.userType === 'VENDOR' || normalized?.userType === 'VENDORTEAM') && normalized?.vendorId && (!this.vendorSelectedOption?.nameCode || this.vendorSelectedOption.nameCode === normalized.vendorId)) {
        this.loadVendorDetail(normalized.vendorId, true);
      } else if (normalized?.userType === 'DRIVER' && normalized?.driverId && (!this.driverSelectedOption?.nameCode || this.driverSelectedOption.nameCode === normalized.driverId)) {
        this.loadDriverDetail(normalized.driverId, true);
      } else if (normalized?.userType === 'CUSTOMER' && normalized?.customerId && (!this.customerSelectedOption?.nameCode || this.customerSelectedOption.nameCode === normalized.customerId)) {
        this.loadCustomerDetail(normalized.customerId, true);
      }
    }

    if (this.isReadOnly) {
      this.userForm.disable({ emitEvent: false });
    }
  }

  private normalizeInitialData(data: any): any {
    const userCompanyRows: any[] = [];
    if (Array.isArray(data?.userCompany)) {
      const companyMap = new Map<string, any>();
      data.userCompany.forEach((item: any) => {
        const compId = item?.companyId || null;
        const branchIds = Array.isArray(item?.userBranch)
          ? item.userBranch.map((branch: any) => (typeof branch === 'object' ? branch?.branchId || branch?.branch?.id || branch?.id : branch)).filter(Boolean)
          : (item?.userBranch ? [typeof item.userBranch === 'object' ? item.userBranch?.branchId || item.userBranch?.id : item.userBranch] : []);
        const branchDataList = Array.isArray(item?.userBranch)
          ? item.userBranch
            .map((branch: any) => {
              const id = branch?.branchId || branch?.branch?.id || branch?.id || (typeof branch === 'string' ? branch : null);
              const nameCode = branch?.branch?.nameCode || branch?.nameCode || branch?.branch?.branchName || branch?.branchName || id;
              const branchName = branch?.branch?.branchName || branch?.branchName || nameCode;
              return id ? { id, nameCode, branchName } : null;
            })
            .filter(Boolean)
          : [];
        const roleIds = Array.isArray(item?.userRole)
          ? item.userRole.map((role: any) => (typeof role === 'object' ? role?.roleId || role?.role?.id || role?.id : role)).filter(Boolean)
          : (item?.userRole ? [typeof item.userRole === 'object' ? item.userRole?.roleId || item.userRole?.id : item.userRole] : []);
        const roleDataList = Array.isArray(item?.userRole)
          ? item.userRole
            .map((role: any) => {
              const id = role?.roleId || role?.role?.id || role?.id || (typeof role === 'string' ? role : null);
              const nameCode = role?.role?.nameCode || role?.nameCode || role?.role?.roleName || role?.roleName || id;
              const roleName = role?.role?.roleName || role?.roleName || nameCode;
              return id ? { id, nameCode, roleName } : null;
            })
            .filter(Boolean)
          : [];

        if (compId) {
          if (companyMap.has(compId)) {
            const existing = companyMap.get(compId);
            branchIds.forEach((b: any) => {
              if (!existing.userBranch.includes(b)) existing.userBranch.push(b);
            });
            branchDataList.forEach((bd: any) => {
              if (!existing.userBranchData.some((m: any) => m.id === bd.id)) existing.userBranchData.push(bd);
            });
            roleIds.forEach((r: any) => {
              if (!existing.userRole.includes(r)) existing.userRole.push(r);
            });
            roleDataList.forEach((rd: any) => {
              if (!existing.userRoleData.some((m: any) => m.id === rd.id)) existing.userRoleData.push(rd);
            });
            if (!existing.company && item?.company) {
              existing.company = item.company;
            }
          } else {
            const newEntry = {
              companyId: compId,
              company: item?.company || null,
              userBranch: [...new Set(branchIds)],
              userBranchData: branchDataList,
              userRole: [...new Set(roleIds)],
              userRoleData: roleDataList
            };
            companyMap.set(compId, newEntry);
            userCompanyRows.push(newEntry);
          }
        } else {
          userCompanyRows.push({
            companyId: null,
            company: null,
            userBranch: branchIds,
            userBranchData: branchDataList,
            userRole: roleIds,
            userRoleData: roleDataList
          });
        }
      });
    }

    const userVendorIds = Array.isArray(data?.userVendor)
      ? data.userVendor.map((item: any) => (typeof item === 'object' ? item?.vendorId || item?.id : item)).filter(Boolean)
      : [];
    const directVendorId = data?.vendorId || data?.vendor?.id || null;
    const resolvedVendorId = directVendorId || userVendorIds[0] || null;
    if (resolvedVendorId && !userVendorIds.includes(resolvedVendorId)) {
      userVendorIds.unshift(resolvedVendorId);
    }

    const userCustomerIds = Array.isArray(data?.userCustomer)
      ? data.userCustomer.map((item: any) => (typeof item === 'object' ? item?.customerId || item?.id : item)).filter(Boolean)
      : [];
    const directCustomerId = data?.customerId || data?.customer?.id || null;
    const resolvedCustomerId = directCustomerId || userCustomerIds[0] || null;
    if (resolvedCustomerId && !userCustomerIds.includes(resolvedCustomerId)) {
      userCustomerIds.unshift(resolvedCustomerId);
    }

    return {
      userType: data?.userType || null,
      employeeId: data?.employeeId || data?.employee?.id || null,
      vendorId: resolvedVendorId,
      driverId: data?.driverId || data?.driver?.id || null,
      customerId: resolvedCustomerId,
      vendorTeamId: data?.vendorTeamId || null,
      name: data?.name || '',
      countryId: data?.countryId || null,
      mobile: data?.mobile || data?.phoneNumber || '',
      email: data?.email || '',
      userId: data?.userId || '',
      dob: this.toDateValue(data?.dob || data?.dateOfBirth),
      pwdHash: '',
      allowedLogin: data?.allowedLogin !== undefined && data?.allowedLogin !== null ? Boolean(data?.allowedLogin) : true,
      departmentId: data?.departmentId || null,
      stateId: data?.stateId || null,
      cityId: data?.cityId || null,
      postalCodeId: data?.postalCodeId || null,
      userVendor: userVendorIds,
      userCustomer: userCustomerIds,
      userCompany: userCompanyRows
    };
  }

  buildBranchPayload(companyId?: string | null): any {
    return {
      ...(companyId ? { filters: { companyId: { equals: companyId } } } : {}),
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
  }

  buildBranchHeaders(companyId?: string | null): Record<string, string> {
    return companyId ? { company: companyId } : {};
  }

  private isClient1001(): boolean {
    try {
      const userData = JSON.parse(localStorage.getItem('userData') || '{}');
      return Number(userData?.clientId) === 1001;
    } catch {
      return false;
    }
  }

  buildRolePayload(companyId?: string | null): any {
    return {
      ...(companyId && !this.isClient1001() ? { filters: { companyId: { equals: companyId } } } : {}),
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
  }

  buildRoleHeaders(companyId?: string | null): Record<string, string> {
    return companyId ? { company: companyId } : {};
  }

  private extractBranchSelectedOptions(data?: any): any[] {
    if (!data) return [];
    if (Array.isArray(data.userBranchData) && data.userBranchData.length) {
      return data.userBranchData;
    }
    if (Array.isArray(data.userBranch)) {
      return data.userBranch
        .map((branch: any) => {
          if (typeof branch === 'string') {
            return { id: branch, nameCode: branch };
          }
          const id = branch?.branchId || branch?.branch?.id || branch?.id;
          const nameCode = branch?.branch?.nameCode || branch?.nameCode || branch?.branch?.branchName || branch?.branchName || id;
          const branchName = branch?.branch?.branchName || branch?.branchName || nameCode;
          return id ? { id, nameCode, branchName } : null;
        })
        .filter(Boolean);
    }
    return [];
  }

  private extractRoleSelectedOptions(data?: any): any[] {
    if (!data) return [];
    if (Array.isArray(data.userRoleData) && data.userRoleData.length) {
      return data.userRoleData;
    }
    if (Array.isArray(data.userRole)) {
      return data.userRole
        .map((role: any) => {
          if (typeof role === 'string') {
            return { id: role, nameCode: role };
          }
          const id = role?.roleId || role?.role?.id || role?.id;
          const nameCode = role?.role?.nameCode || role?.nameCode || role?.role?.roleName || role?.roleName || id;
          const roleName = role?.role?.roleName || role?.roleName || nameCode;
          return id ? { id, nameCode, roleName } : null;
        })
        .filter(Boolean);
    }
    return [];
  }

  private ensureBranchSelectedOptions(rowIndex: number, companyId?: string | null, selectedBranches: any[] = []): void {
    if (!companyId || !selectedBranches.length) return;
    const branchIds = selectedBranches
      .map((b: any) => (typeof b === 'string' ? b : b?.branchId || b?.branch?.id || b?.id))
      .filter(Boolean);
    if (!branchIds.length) return;

    const current = this.branchSelectedOptionsByRow[rowIndex] || [];
    const needsFetch = branchIds.some(id => {
      const match = current.find((m: any) => m?.id === id);
      return !match || !match.nameCode || match.nameCode === id;
    });
    if (!needsFetch) return;

    const headers = new HttpHeaders({ company: companyId });
    this.adminService.getLocationWithCompany({
      filters: {
        companyId: { equals: companyId }
      },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }, headers).subscribe({
      next: (res: any) => {
        const allBranches = (res?.data?.data || []).map((item: any) => ({
          id: item?.id,
          nameCode: item?.nameCode || item?.branchName || item?.id,
          branchName: item?.branchName || item?.nameCode
        }));
        const matching = allBranches.filter((item: any) => branchIds.includes(item.id));
        if (matching.length) {
          const merged = [...(this.branchSelectedOptionsByRow[rowIndex] || [])];
          matching.forEach((f: any) => {
            const idx = merged.findIndex((m: any) => m?.id === f.id);
            if (idx >= 0) {
              merged[idx] = f;
            } else {
              merged.push(f);
            }
          });
          this.branchSelectedOptionsByRow[rowIndex] = merged;
          this.cdr.markForCheck();
        }
      },
      error: () => { }
    });
  }

  private ensureRoleSelectedOptions(rowIndex: number, companyId?: string | null, selectedRoles: any[] = []): void {
    if (!companyId || !selectedRoles.length) return;
    const roleIds = selectedRoles
      .map((r: any) => (typeof r === 'string' ? r : r?.roleId || r?.role?.id || r?.id))
      .filter(Boolean);
    if (!roleIds.length) return;

    const current = this.roleSelectedOptionsByRow[rowIndex] || [];
    const needsFetch = roleIds.some(id => {
      const match = current.find((m: any) => m?.id === id);
      return !match || !match.nameCode || match.nameCode === id;
    });
    if (!needsFetch) return;

    const headers = new HttpHeaders({ company: companyId });
    this.userService.getRoleWithCompany({
      filters: {
        companyId: { equals: companyId }
      },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }, headers).subscribe({
      next: (res: any) => {
        const allRoles = (res?.data?.data || []).map((item: any) => ({
          id: item?.id,
          nameCode: item?.nameCode || item?.roleName || item?.id,
          roleName: item?.roleName || item?.nameCode
        }));
        const matching = allRoles.filter((item: any) => roleIds.includes(item.id));
        if (matching.length) {
          const merged = [...(this.roleSelectedOptionsByRow[rowIndex] || [])];
          matching.forEach((f: any) => {
            const idx = merged.findIndex((m: any) => m?.id === f.id);
            if (idx >= 0) {
              merged[idx] = f;
            } else {
              merged.push(f);
            }
          });
          this.roleSelectedOptionsByRow[rowIndex] = merged;
          this.cdr.markForCheck();
        }
      },
      error: () => { }
    });
  }

  private createUserCompanyGroup(data?: any): FormGroup {
    const rawCompId = data?.companyId ?? (data?.company?.id || null);
    const companyId = typeof rawCompId === 'object' ? (rawCompId?.id || rawCompId?.companyId || null) : rawCompId;
    return this.fb.group({
      companyId: [companyId || null, Validators.required],
      userBranch: [data?.userBranch || []],
      userRole: [data?.userRole || []]
    });
  }

  addCompanyRow(data?: any): void {
    const rowGroup = this.createUserCompanyGroup(data);
    this.userCompanies.push(rowGroup);
    const rowIndex = this.userCompanies.length - 1;
    const comp = data?.company;
    const rawCompId = data?.companyId ?? (data?.company?.id || null);
    const companyId = typeof rawCompId === 'object' ? (rawCompId?.id || rawCompId?.companyId || null) : rawCompId;
    const compOption = companyId
      ? {
        id: companyId,
        nameCode: comp?.nameCode || comp?.name || companyId,
        name: comp?.name || comp?.nameCode || ''
      }
      : null;
    this.companySelectedOptionByRow.push(compOption);
    this.companySelectedOptionByRow = [...this.companySelectedOptionByRow];

    this.branchPayloadByRow.push(this.buildBranchPayload(companyId));
    this.branchHeadersByRow.push(this.buildBranchHeaders(companyId));
    const selectedBranches = this.extractBranchSelectedOptions(data);
    this.branchSelectedOptionsByRow.push(selectedBranches);

    this.rolePayloadByRow.push(this.buildRolePayload(companyId));
    this.roleHeadersByRow.push(this.buildRoleHeaders(companyId));
    const selectedRoles = this.extractRoleSelectedOptions(data);
    this.roleSelectedOptionsByRow.push(selectedRoles);

    this.watchCompanyRow(rowGroup);

    if (companyId) {
      this.ensureOption(this.companyOptions, companyId, compOption?.nameCode);
      this.ensureCompanySelectedOption(rowIndex, companyId);
      if (data?.userBranch?.length) {
        this.ensureBranchSelectedOptions(rowIndex, companyId, data.userBranch);
      }
      if (data?.userRole?.length) {
        this.ensureRoleSelectedOptions(rowIndex, companyId, data.userRole);
      }
    }
  }

  private ensureCompanySelectedOption(rowIndex: number, companyId?: string | null): void {
    if (!companyId) return;
    const current = this.companySelectedOptionByRow[rowIndex];
    if (current && current.nameCode && current.nameCode !== companyId) {
      return;
    }
    this.adminService.getCompany({
      filters: { id: { equals: companyId } },
      limit: 1
    }).subscribe({
      next: (res: any) => {
        const item = res?.data?.data?.[0];
        if (item) {
          const compData = {
            id: item.id,
            nameCode: item.nameCode || item.name || item.id,
            name: item.name
          };
          this.companySelectedOptionByRow[rowIndex] = compData;
          this.ensureOption(this.companyOptions, item.id, compData.nameCode);
          this.cdr.markForCheck();
        }
      },
      error: () => { }
    });
  }

  private ensureUserVendorSelectedOptions(vendorIds: string[]): void {
    if (!vendorIds?.length) return;
    const current = this.userVendorSelectedOptions || [];
    const missingIds = vendorIds.filter(id => {
      const match = current.find((m: any) => m?.id === id);
      return !match || !match.nameCode || match.nameCode === id;
    });
    if (!missingIds.length) return;

    this.accountService.getVendor({
      filters: { id: { in: missingIds } },
      limit: missingIds.length
    }).subscribe({
      next: (res: any) => {
        const items = res?.data?.data || [];
        if (items.length) {
          const merged = [...(this.userVendorSelectedOptions || [])];
          items.forEach((item: any) => {
            const opt = { id: item.id, nameCode: item.nameCode || item.name || item.id };
            const idx = merged.findIndex((m: any) => m?.id === item.id);
            if (idx >= 0) {
              merged[idx] = opt;
            } else {
              merged.push(opt);
            }
          });
          this.userVendorSelectedOptions = merged;
          if (this.vendorSelectedOption && missingIds.includes(this.vendorSelectedOption.id)) {
            const match = items.find((item: any) => item.id === this.vendorSelectedOption.id);
            if (match) {
              this.vendorSelectedOption = { id: match.id, nameCode: match.nameCode || match.name || match.id };
            }
          }
          this.cdr.markForCheck();
        }
      },
      error: () => { }
    });
  }

  private ensureUserCustomerSelectedOptions(customerIds: string[]): void {
    if (!customerIds?.length) return;
    const current = this.userCustomerSelectedOptions || [];
    const missingIds = customerIds.filter(id => {
      const match = current.find((m: any) => m?.id === id);
      return !match || !match.nameCode || match.nameCode === id;
    });
    if (!missingIds.length) return;

    this.creditControlService.getCustomer({
      filters: { id: { in: missingIds } },
      limit: missingIds.length
    }).subscribe({
      next: (res: any) => {
        const items = res?.data?.data || [];
        if (items.length) {
          const merged = [...(this.userCustomerSelectedOptions || [])];
          items.forEach((item: any) => {
            const opt = { id: item.id, nameCode: item.nameCode || item.name || item.id };
            const idx = merged.findIndex((m: any) => m?.id === item.id);
            if (idx >= 0) {
              merged[idx] = opt;
            } else {
              merged.push(opt);
            }
          });
          this.userCustomerSelectedOptions = merged;
          if (this.customerSelectedOption && missingIds.includes(this.customerSelectedOption.id)) {
            const match = items.find((item: any) => item.id === this.customerSelectedOption.id);
            if (match) {
              this.customerSelectedOption = { id: match.id, nameCode: match.nameCode || match.name || match.id };
            }
          }
          this.cdr.markForCheck();
        }
      },
      error: () => { }
    });
  }

  private extractCompanyId(valueOrOption: any): string | null {
    if (!valueOrOption) return null;
    if (typeof valueOrOption === 'string') return valueOrOption;
    if (typeof valueOrOption === 'object') {
      return valueOrOption.id || valueOrOption.companyId || valueOrOption.value || null;
    }
    return String(valueOrOption);
  }

  onCompanyChange(index: number, value: any): void {
    const row = this.userCompanies.at(index);
    const compId = this.extractCompanyId(value);
    if (row) {
      if (row.get('companyId')?.value !== compId) {
        row.get('companyId')?.setValue(compId);
      }
      row.get('companyId')?.markAsDirty();
      row.get('companyId')?.markAsTouched();
      row.get('companyId')?.updateValueAndValidity();
    }
    if (!compId) {
      this.companySelectedOptionByRow[index] = null;
      this.companySelectedOptionByRow = [...this.companySelectedOptionByRow];
    }
    this.cdr.markForCheck();
  }

  onCompanySelect(index: number, option: any): void {
    const row = this.userCompanies.at(index);
    const compId = this.extractCompanyId(option);
    if (row) {
      if (row.get('companyId')?.value !== compId) {
        row.get('companyId')?.setValue(compId);
      }
      row.get('companyId')?.markAsDirty();
      row.get('companyId')?.markAsTouched();
      row.get('companyId')?.updateValueAndValidity();
    }
    this.companySelectedOptionByRow[index] = option ? {
      id: compId,
      nameCode: option.nameCode || option.name || compId,
      name: option.name || option.nameCode || ''
    } : null;
    this.companySelectedOptionByRow = [...this.companySelectedOptionByRow];
    this.cdr.markForCheck();
  }

  onBranchChange(index: number, values: any[]): void {
    const row = this.userCompanies.at(index);
    if (row) {
      const normalizedValues = Array.isArray(values)
        ? values.map((b: any) => (typeof b === 'object' ? b?.branchId || b?.branch?.id || b?.id : b)).filter(Boolean)
        : [];
      row.get('userBranch')?.setValue(normalizedValues);
      row.get('userBranch')?.markAsDirty();
      this.cdr.markForCheck();
    }
  }

  onBranchSelect(index: number, options: any[]): void {
    this.branchSelectedOptionsByRow[index] = Array.isArray(options) ? options : [];
    this.cdr.markForCheck();
  }

  onRoleChange(index: number, values: any[]): void {
    const row = this.userCompanies.at(index);
    if (row) {
      const normalizedValues = Array.isArray(values)
        ? values.map((r: any) => (typeof r === 'object' ? r?.roleId || r?.role?.id || r?.id : r)).filter(Boolean)
        : [];
      row.get('userRole')?.setValue(normalizedValues);
      row.get('userRole')?.markAsDirty();
      this.cdr.markForCheck();
    }
  }

  onRoleSelect(index: number, options: any[]): void {
    this.roleSelectedOptionsByRow[index] = Array.isArray(options) ? options : [];
    this.cdr.markForCheck();
  }

  onUserVendorChange(values: any[]): void {
    const normalizedValues = Array.isArray(values)
      ? values.map((v: any) => (typeof v === 'object' ? v?.vendorId || v?.id : v)).filter(Boolean)
      : [];
    this.userForm.get('userVendor')?.setValue(normalizedValues);
    this.userForm.get('userVendor')?.markAsDirty();

    if (this.selectedUserType === 'VENDOR' || this.selectedUserType === 'VENDORTEAM') {
      const currentVendorId = this.userForm.get('vendorId')?.value;
      if (normalizedValues.length > 0) {
        if (!currentVendorId || !normalizedValues.includes(currentVendorId)) {
          const newPrimaryId = normalizedValues[0];
          this.activeSingleVendorId = newPrimaryId;
          this.userForm.get('vendorId')?.setValue(newPrimaryId);
          this.userForm.get('vendorId')?.markAsDirty();
          this.loadVendorDetail(newPrimaryId, false);
        }
      } else {
        this.activeSingleVendorId = null;
        this.userForm.get('vendorId')?.setValue(null);
        this.vendorSelectedOption = null;
      }
    }

    this.cdr.markForCheck();
  }

  onUserVendorSelect(options: any[]): void {
    this.userVendorSelectedOptions = Array.isArray(options) ? options : [];
    if (this.selectedUserType === 'VENDOR' || this.selectedUserType === 'VENDORTEAM') {
      const currentVendorId = this.userForm.get('vendorId')?.value;
      if (currentVendorId) {
        const match = this.userVendorSelectedOptions.find((o: any) => o.id === currentVendorId);
        if (match) {
          this.vendorSelectedOption = match;
        }
      } else if (this.userVendorSelectedOptions.length > 0) {
        this.vendorSelectedOption = this.userVendorSelectedOptions[0];
      }
    }
    this.cdr.markForCheck();
  }

  onSingleVendorSelect(option: any): void {
    const previousId = this.activeSingleVendorId || this.vendorSelectedOption?.id || this.userForm.get('vendorId')?.value || null;
    const newId = option?.id || null;
    const vendorOpt = option?.id ? { id: option.id, nameCode: option.nameCode || option.name || option.id } : null;

    this.activeSingleVendorId = newId;
    this.vendorSelectedOption = vendorOpt;

    this.replaceSingleVendorInMulti(previousId, newId, vendorOpt);
  }

  private replaceSingleVendorInMulti(previousId: string | null, newId: string | null, vendorOpt: any): void {
    let currentVendors = Array.isArray(this.userForm.get('userVendor')?.value)
      ? [...this.userForm.get('userVendor')?.value]
      : [];
    let currentSelected = [...(this.userVendorSelectedOptions || [])];

    if (!newId) {
      if (previousId) {
        currentVendors = currentVendors.filter(id => id !== previousId);
        currentSelected = currentSelected.filter((opt: any) => opt?.id !== previousId);
      }
    } else {
      const opt = vendorOpt || { id: newId, nameCode: newId };
      if (previousId && currentVendors.includes(previousId)) {
        const prevIdx = currentVendors.indexOf(previousId);
        currentVendors[prevIdx] = newId;
        currentVendors = currentVendors.filter((id, idx) => currentVendors.indexOf(id) === idx);
      } else if (!currentVendors.includes(newId)) {
        currentVendors.push(newId);
      }

      if (previousId && currentSelected.some((o: any) => o?.id === previousId)) {
        const prevOptIdx = currentSelected.findIndex((o: any) => o?.id === previousId);
        currentSelected[prevOptIdx] = opt;
        currentSelected = currentSelected.filter((o, idx) => currentSelected.findIndex(item => item.id === o.id) === idx);
      } else {
        const optIdx = currentSelected.findIndex((o: any) => o?.id === newId);
        if (optIdx >= 0) {
          currentSelected[optIdx] = opt;
        } else {
          currentSelected.push(opt);
        }
      }
    }

    this.userForm.get('userVendor')?.setValue(currentVendors);
    this.userForm.get('userVendor')?.markAsDirty();
    this.userVendorSelectedOptions = currentSelected;
    this.cdr.markForCheck();
  }

  onUserCustomerChange(values: any[]): void {
    const normalizedValues = Array.isArray(values)
      ? values.map((c: any) => (typeof c === 'object' ? c?.customerId || c?.id : c)).filter(Boolean)
      : [];
    this.userForm.get('userCustomer')?.setValue(normalizedValues);
    this.userForm.get('userCustomer')?.markAsDirty();

    if (this.selectedUserType === 'CUSTOMER') {
      const currentCustomerId = this.userForm.get('customerId')?.value;
      if (normalizedValues.length > 0) {
        if (!currentCustomerId || !normalizedValues.includes(currentCustomerId)) {
          const newPrimaryId = normalizedValues[0];
          this.activeSingleCustomerId = newPrimaryId;
          this.userForm.get('customerId')?.setValue(newPrimaryId);
          this.userForm.get('customerId')?.markAsDirty();
          this.loadCustomerDetail(newPrimaryId, false);
        }
      } else {
        this.activeSingleCustomerId = null;
        this.userForm.get('customerId')?.setValue(null);
        this.customerSelectedOption = null;
      }
    }

    this.cdr.markForCheck();
  }

  onUserCustomerSelect(options: any[]): void {
    this.userCustomerSelectedOptions = Array.isArray(options) ? options : [];
    if (this.selectedUserType === 'CUSTOMER') {
      const currentCustomerId = this.userForm.get('customerId')?.value;
      if (currentCustomerId) {
        const match = this.userCustomerSelectedOptions.find((o: any) => o.id === currentCustomerId);
        if (match) {
          this.customerSelectedOption = match;
        }
      } else if (this.userCustomerSelectedOptions.length > 0) {
        this.customerSelectedOption = this.userCustomerSelectedOptions[0];
      }
    }
    this.cdr.markForCheck();
  }

  onSingleCustomerSelect(option: any): void {
    const previousId = this.activeSingleCustomerId || this.customerSelectedOption?.id || this.userForm.get('customerId')?.value || null;
    const newId = option?.id || null;
    const customerOpt = option?.id ? { id: option.id, nameCode: option.nameCode || option.name || option.id } : null;

    this.activeSingleCustomerId = newId;
    this.customerSelectedOption = customerOpt;

    this.replaceSingleCustomerInMulti(previousId, newId, customerOpt);
  }

  private replaceSingleCustomerInMulti(previousId: string | null, newId: string | null, customerOpt: any): void {
    let currentCustomers = Array.isArray(this.userForm.get('userCustomer')?.value)
      ? [...this.userForm.get('userCustomer')?.value]
      : [];
    let currentSelected = [...(this.userCustomerSelectedOptions || [])];

    if (!newId) {
      if (previousId) {
        currentCustomers = currentCustomers.filter(id => id !== previousId);
        currentSelected = currentSelected.filter((opt: any) => opt?.id !== previousId);
      }
    } else {
      const opt = customerOpt || { id: newId, nameCode: newId };
      if (previousId && currentCustomers.includes(previousId)) {
        const prevIdx = currentCustomers.indexOf(previousId);
        currentCustomers[prevIdx] = newId;
        currentCustomers = currentCustomers.filter((id, idx) => currentCustomers.indexOf(id) === idx);
      } else if (!currentCustomers.includes(newId)) {
        currentCustomers.push(newId);
      }

      if (previousId && currentSelected.some((o: any) => o?.id === previousId)) {
        const prevOptIdx = currentSelected.findIndex((o: any) => o?.id === previousId);
        currentSelected[prevOptIdx] = opt;
        currentSelected = currentSelected.filter((o, idx) => currentSelected.findIndex(item => item.id === o.id) === idx);
      } else {
        const optIdx = currentSelected.findIndex((o: any) => o?.id === newId);
        if (optIdx >= 0) {
          currentSelected[optIdx] = opt;
        } else {
          currentSelected.push(opt);
        }
      }
    }

    this.userForm.get('userCustomer')?.setValue(currentCustomers);
    this.userForm.get('userCustomer')?.markAsDirty();
    this.userCustomerSelectedOptions = currentSelected;
    this.cdr.markForCheck();
  }

  removeCompanyRow(index: number): void {
    this.userCompanies.removeAt(index);
    this.companySelectedOptionByRow.splice(index, 1);
    this.branchPayloadByRow.splice(index, 1);
    this.branchHeadersByRow.splice(index, 1);
    this.branchSelectedOptionsByRow.splice(index, 1);
    this.rolePayloadByRow.splice(index, 1);
    this.roleHeadersByRow.splice(index, 1);
    this.roleSelectedOptionsByRow.splice(index, 1);

    this.companySelectedOptionByRow = [...this.companySelectedOptionByRow];
    this.branchPayloadByRow = [...this.branchPayloadByRow];
    this.branchHeadersByRow = [...this.branchHeadersByRow];
    this.branchSelectedOptionsByRow = [...this.branchSelectedOptionsByRow];
    this.rolePayloadByRow = [...this.rolePayloadByRow];
    this.roleHeadersByRow = [...this.roleHeadersByRow];
    this.roleSelectedOptionsByRow = [...this.roleSelectedOptionsByRow];
    this.cdr.markForCheck();
  }

  private patchUserCompanies(rows: any[]): void {
    this.userCompanies.clear();
    this.companySelectedOptionByRow = [];
    this.branchPayloadByRow = [];
    this.branchHeadersByRow = [];
    this.branchSelectedOptionsByRow = [];
    this.rolePayloadByRow = [];
    this.roleHeadersByRow = [];
    this.roleSelectedOptionsByRow = [];
    if (!rows.length) {
      this.addCompanyRow();
      return;
    }
    rows.forEach(row => this.addCompanyRow(row));
  }

  private watchCompanyRow(row: FormGroup): void {
    row.get('companyId')?.valueChanges.subscribe((companyId: string | null) => {
      const index = this.userCompanies.controls.indexOf(row);
      if (index === -1) return;
      if (!companyId) {
        this.companySelectedOptionByRow[index] = null;
        this.companySelectedOptionByRow = [...this.companySelectedOptionByRow];
      }
      row.get('userBranch')?.setValue([], { emitEvent: false });
      row.get('userRole')?.setValue([], { emitEvent: false });
      this.branchSelectedOptionsByRow[index] = [];
      this.branchSelectedOptionsByRow = [...this.branchSelectedOptionsByRow];
      this.branchPayloadByRow[index] = this.buildBranchPayload(companyId);
      this.branchPayloadByRow = [...this.branchPayloadByRow];
      this.branchHeadersByRow[index] = this.buildBranchHeaders(companyId);
      this.branchHeadersByRow = [...this.branchHeadersByRow];
      this.roleSelectedOptionsByRow[index] = [];
      this.roleSelectedOptionsByRow = [...this.roleSelectedOptionsByRow];
      this.rolePayloadByRow[index] = this.buildRolePayload(companyId);
      this.rolePayloadByRow = [...this.rolePayloadByRow];
      this.roleHeadersByRow[index] = this.buildRoleHeaders(companyId);
      this.roleHeadersByRow = [...this.roleHeadersByRow];
      this.cdr.markForCheck();
    });
  }

  onUserTypeChange(): void {
    const userType = this.selectedUserType;
    if (userType === 'VENDOR' || userType === 'VENDORTEAM') {
      this.loadVendorOptions();
      const currentVendorId = this.userForm.get('vendorId')?.value;
      const userVendorList = this.userForm.get('userVendor')?.value;
      if (!currentVendorId && Array.isArray(userVendorList) && userVendorList.length > 0) {
        const firstVendorId = userVendorList[0];
        this.activeSingleVendorId = firstVendorId;
        this.userForm.get('vendorId')?.setValue(firstVendorId);
        const match = this.userVendorSelectedOptions?.find((o: any) => o.id === firstVendorId);
        if (match) {
          this.vendorSelectedOption = match;
        }
        this.loadVendorDetail(firstVendorId, false);
      } else if (currentVendorId) {
        this.activeSingleVendorId = currentVendorId;
        const currentVendors = Array.isArray(userVendorList) ? [...userVendorList] : [];
        if (!currentVendors.includes(currentVendorId)) {
          currentVendors.push(currentVendorId);
          this.userForm.get('userVendor')?.setValue(currentVendors);
        }
      }
      if (userType === 'VENDORTEAM' && this.userForm.get('vendorId')?.value) {
        this.loadVendorTeamOptions(this.userForm.get('vendorId')?.value, this.userForm.get('vendorTeamId')?.value);
      }
    } else if (userType === 'EMPLOYEE') {
      this.loadEmployeeOptions();
    } else if (userType === 'DRIVER') {
      this.loadDriverOptions();
    } else if (userType === 'CUSTOMER') {
      this.loadCustomerOptions();
      const currentCustomerId = this.userForm.get('customerId')?.value;
      const userCustomerList = this.userForm.get('userCustomer')?.value;
      if (!currentCustomerId && Array.isArray(userCustomerList) && userCustomerList.length > 0) {
        const firstCustomerId = userCustomerList[0];
        this.activeSingleCustomerId = firstCustomerId;
        this.userForm.get('customerId')?.setValue(firstCustomerId);
        const match = this.userCustomerSelectedOptions?.find((o: any) => o.id === firstCustomerId);
        if (match) {
          this.customerSelectedOption = match;
        }
        this.loadCustomerDetail(firstCustomerId, false);
      } else if (currentCustomerId) {
        this.activeSingleCustomerId = currentCustomerId;
        const currentCustomers = Array.isArray(userCustomerList) ? [...userCustomerList] : [];
        if (!currentCustomers.includes(currentCustomerId)) {
          currentCustomers.push(currentCustomerId);
          this.userForm.get('userCustomer')?.setValue(currentCustomers);
        }
      }
    }
  }

  onPartySelectionChange(controlName: 'vendorId' | 'employeeId' | 'driverId' | 'customerId'): void {
    const selectedId = this.userForm.get(controlName)?.value;
    if (!selectedId) {
      return;
    }

    if (controlName === 'vendorId') {
      this.loadVendorDetail(selectedId, false);
      if (this.selectedUserType === 'VENDORTEAM') {
        this.userForm.get('vendorTeamId')?.setValue(null, { emitEvent: false });
        this.vendorTeamOptions = [];
        this.loadVendorTeamOptions(selectedId);
      }
    } else if (controlName === 'employeeId') {
      this.loadEmployeeDetail(selectedId, false);
    } else if (controlName === 'driverId') {
      this.loadDriverDetail(selectedId, false);
    } else {
      this.loadCustomerDetail(selectedId, false);
    }
  }

  private loadSelectedEntityContext(normalized: any): void {
    if (normalized?.userType === 'VENDOR' && normalized?.vendorId) {
      this.loadVendorOptions();
      this.loadVendorDetail(normalized.vendorId, true);
      return;
    }

    if (normalized?.userType === 'EMPLOYEE' && normalized?.employeeId) {
      this.loadEmployeeOptions();
      this.loadEmployeeDetail(normalized.employeeId, true);
      return;
    }

    if (normalized?.userType === 'DRIVER' && normalized?.driverId) {
      this.loadDriverOptions();
      this.loadDriverDetail(normalized.driverId, true);
      return;
    }

    if (normalized?.userType === 'CUSTOMER' && normalized?.customerId) {
      this.loadCustomerOptions();
      this.loadCustomerDetail(normalized.customerId, true);
      return;
    }

    if (normalized?.userType === 'VENDORTEAM' && normalized?.vendorId) {
      this.loadVendorOptions();
      this.loadVendorDetail(normalized.vendorId, true);
      this.loadVendorTeamOptions(normalized.vendorId, normalized.vendorTeamId);
      return;
    }
  }

  private applyUserTypeValidators(userType: UserType | null): void {
    ['employeeId', 'vendorId', 'vendorTeamId', 'driverId', 'customerId'].forEach(name => {
      this.userForm.get(name)?.clearValidators();
    });

    if (userType === 'EMPLOYEE') {
      this.userForm.get('employeeId')?.setValidators([Validators.required]);
    }
    if (userType === 'VENDOR') {
      this.userForm.get('vendorId')?.setValidators([Validators.required]);
    }
    if (userType === 'VENDORTEAM') {
      this.userForm.get('vendorId')?.setValidators([Validators.required]);
      this.userForm.get('vendorTeamId')?.setValidators([Validators.required]);
    }
    if (userType === 'DRIVER') {
      this.userForm.get('driverId')?.setValidators([Validators.required]);
    }
    if (userType === 'CUSTOMER') {
      this.userForm.get('customerId')?.setValidators([Validators.required]);
    }

    ['employeeId', 'vendorId', 'driverId', 'customerId'].forEach(name => {
      this.userForm.get(name)?.updateValueAndValidity({ emitEvent: false });
    });
  }

  private clearPartySelections(): void {
    ['employeeId', 'vendorId', 'vendorTeamId', 'driverId', 'customerId'].forEach(name => {
      this.userForm.get(name)?.setValue(null, { emitEvent: false });
    });
    this.employeeSelectedOption = null;
    this.vendorSelectedOption = null;
    this.activeSingleVendorId = null;
    this.vendorTeamSelectedOption = null;
    this.driverSelectedOption = null;
    this.customerSelectedOption = null;
    this.activeSingleCustomerId = null;
    this.vendorTeamOptions = [];
    this.cdr.markForCheck();
  }

  private clearAutofillFields(): void {
    this.userForm.patchValue({
      name: '',
      countryId: null,
      mobile: '',
      email: '',
      dob: null,
      departmentId: null,
      stateId: null,
      cityId: null,
      postalCodeId: null
    }, { emitEvent: false });
    this.departmentSelectedOption = null;
    this.stateSelectedOption = null;
    this.citySelectedOption = null;
    this.postalCodeSelectedOption = null;
    this.cityOptions = [];
    this.postalCodeOptions = [];
    this.resetUserIdSuggestions();
    this.cdr.markForCheck();
  }

  private extractSelectedOptionData(source: any, normalized: any): void {
    if (normalized?.employeeId) {
      const label = this.resolveEmployeeLabel(source?.employee, source?.name);
      this.employeeSelectedOption = { id: normalized.employeeId, nameCode: label || normalized.employeeId };
    } else {
      this.employeeSelectedOption = null;
    }

    if (normalized?.vendorId) {
      const v = source?.vendor;
      const label = v?.nameCode || v?.name || (normalized.userType === 'VENDOR' ? source?.name : null);
      this.vendorSelectedOption = { id: normalized.vendorId, nameCode: label || normalized.vendorId };
      this.activeSingleVendorId = normalized.vendorId;
      this.vendorTeamPayload = {
        filters: { vendorId: { equals: normalized.vendorId } },
        sortBy: 'nameCode',
        sortOrder: 'asc'
      };
    } else {
      this.vendorSelectedOption = null;
      this.activeSingleVendorId = null;
      this.vendorTeamPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
    }

    if (normalized?.vendorTeamId) {
      const vt = source?.vendorTeam;
      const label = vt?.nameCode || vt?.teamMember || (normalized.userType === 'VENDORTEAM' ? source?.name : null);
      this.vendorTeamSelectedOption = { id: normalized.vendorTeamId, nameCode: label || normalized.vendorTeamId };
    } else {
      this.vendorTeamSelectedOption = null;
    }

    if (normalized?.driverId) {
      const d = source?.driver;
      const label = d?.nameCode || d?.name || (normalized.userType === 'DRIVER' ? source?.name : null);
      this.driverSelectedOption = { id: normalized.driverId, nameCode: label || normalized.driverId };
    } else {
      this.driverSelectedOption = null;
    }

    if (normalized?.customerId) {
      const c = source?.customer;
      const label = c?.nameCode || c?.name || (normalized.userType === 'CUSTOMER' ? source?.name : null);
      this.customerSelectedOption = { id: normalized.customerId, nameCode: label || normalized.customerId };
      this.activeSingleCustomerId = normalized.customerId;
    } else {
      this.customerSelectedOption = null;
      this.activeSingleCustomerId = null;
    }

    if (normalized?.departmentId) {
      const dept = source?.department;
      this.departmentSelectedOption = { id: normalized.departmentId, nameCode: dept?.nameCode || normalized.departmentId };
    } else {
      this.departmentSelectedOption = null;
    }

    if (normalized?.stateId) {
      const st = source?.state;
      this.stateSelectedOption = { id: normalized.stateId, nameCode: st?.nameCode || normalized.stateId };
      if (normalized.countryId) {
        this.statePayload = { filters: { countryId: { equals: normalized.countryId } }, sortBy: 'nameCode', sortOrder: 'asc' };
      }
    } else {
      this.stateSelectedOption = null;
    }

    if (normalized?.cityId) {
      const ct = source?.city;
      this.citySelectedOption = { id: normalized.cityId, name: ct?.name || ct?.nameCode || normalized.cityId };
      if (normalized.stateId) {
        this.cityPayload = { filters: { stateId: { equals: normalized.stateId } }, sortBy: 'name', sortOrder: 'asc' };
      }
    } else {
      this.citySelectedOption = null;
    }

    if (normalized?.postalCodeId) {
      const pc = source?.postalCode;
      this.postalCodeSelectedOption = { id: normalized.postalCodeId, code: pc?.code || normalized.postalCodeId };
      if (normalized.cityId) {
        this.postalCodePayload = { filters: { cityId: { equals: normalized.cityId } }, include: { area: { orderBy: { code: 'asc' } } } };
      }
    } else {
      this.postalCodeSelectedOption = null;
    }

    const userVendorList: any[] = [];
    if (Array.isArray(source?.userVendor) && source.userVendor.length) {
      source.userVendor.forEach((uv: any) => {
        const v = uv.vendor || uv;
        const id = uv.vendorId || v.id || (typeof uv === 'string' ? uv : null);
        const nameCode = v.nameCode || v.name || id;
        if (id && !userVendorList.some((o: any) => o.id === id)) {
          userVendorList.push({ id, nameCode });
        }
      });
    }
    if (normalized?.vendorId && !userVendorList.some((o: any) => o.id === normalized.vendorId)) {
      userVendorList.unshift(this.vendorSelectedOption || { id: normalized.vendorId, nameCode: normalized.vendorId });
    }
    this.userVendorSelectedOptions = userVendorList;
    if (normalized?.vendorId) {
      const match = userVendorList.find((o: any) => o.id === normalized.vendorId);
      if (match && (!this.vendorSelectedOption || !this.vendorSelectedOption.nameCode || this.vendorSelectedOption.nameCode === normalized.vendorId)) {
        this.vendorSelectedOption = match;
      }
    }

    const userCustomerList: any[] = [];
    if (Array.isArray(source?.userCustomer) && source.userCustomer.length) {
      source.userCustomer.forEach((uc: any) => {
        const c = uc.customer || uc;
        const id = uc.customerId || c.id || (typeof uc === 'string' ? uc : null);
        const nameCode = c.nameCode || c.name || id;
        if (id && !userCustomerList.some((o: any) => o.id === id)) {
          userCustomerList.push({ id, nameCode });
        }
      });
    }
    if (normalized?.customerId && !userCustomerList.some((o: any) => o.id === normalized.customerId)) {
      userCustomerList.unshift(this.customerSelectedOption || { id: normalized.customerId, nameCode: normalized.customerId });
    }
    this.userCustomerSelectedOptions = userCustomerList;
    if (normalized?.customerId) {
      const match = userCustomerList.find((o: any) => o.id === normalized.customerId);
      if (match && (!this.customerSelectedOption || !this.customerSelectedOption.nameCode || this.customerSelectedOption.nameCode === normalized.customerId)) {
        this.customerSelectedOption = match;
      }
    }

    this.cdr.markForCheck();
  }

  private ensureSelectedOptions(source: any, normalized: any): void {
    this.ensureOption(this.departmentOptions, normalized.departmentId, source?.department?.nameCode);
    this.ensureOption(this.stateOptions, normalized.stateId, source?.state?.nameCode);
    this.ensureOption(this.cityOptions, normalized.cityId, source?.city?.name);
    this.ensureOption(this.postalCodeOptions, normalized.postalCodeId, source?.postalCode?.code);
    this.ensureOption(this.vendorOptions, normalized.vendorId, source?.vendor?.nameCode || source?.vendor?.name);
    this.ensureOption(this.employeeOptions, normalized.employeeId, this.resolveEmployeeLabel(source?.employee, source?.name));
    this.ensureOption(this.driverOptions, normalized.driverId, source?.driver?.nameCode || source?.driver?.name);
    this.ensureOption(this.customerOptions, normalized.customerId, source?.customer?.nameCode || source?.customer?.name);
    this.ensureMultiOptions(this.userVendorOptions, source?.userVendor, 'vendorId', 'vendor', 'nameCode');
    this.ensureMultiOptions(this.userCustomerOptions, source?.userCustomer, 'customerId', 'customer', 'nameCode');
  }

  private resolveEmployeeLabel(emp: any, fallbackName?: string): string | null {
    if (!emp) {
      return fallbackName || null;
    }
    if (typeof emp === 'string') {
      return emp;
    }
    if (emp.nameCode) {
      return emp.nameCode;
    }
    const fullName = [emp.firstName, emp.middleName, emp.lastName].filter(Boolean).join(' ').trim();
    const name = fullName || emp.fullName || emp.name || fallbackName || '';
    if (emp.employeeCode && name) {
      return `${name} (${emp.employeeCode})`;
    }
    if (emp.employeeCode) {
      return emp.employeeCode;
    }
    if (name) {
      return name;
    }
    return null;
  }

  private ensureOption(target: SelectOption[], id: string | null, label: string | null): void {
    if (!id) {
      return;
    }
    const existingIndex = target.findIndex(option => option.value === id);
    if (existingIndex > -1) {
      if (label && label !== id && target[existingIndex].label !== label) {
        target[existingIndex] = { ...target[existingIndex], label };
        this.refreshOptionTarget(target);
      }
      return;
    }
    target.push({ label: label || id, value: id });
    this.refreshOptionTarget(target);
  }

  private refreshOptionTarget(target: SelectOption[]): void {
    if (target === this.employeeOptions) {
      this.employeeOptions = [...this.employeeOptions];
    } else if (target === this.vendorOptions) {
      this.vendorOptions = [...this.vendorOptions];
    } else if (target === this.driverOptions) {
      this.driverOptions = [...this.driverOptions];
    } else if (target === this.customerOptions) {
      this.customerOptions = [...this.customerOptions];
    } else if (target === this.departmentOptions) {
      this.departmentOptions = [...this.departmentOptions];
    } else if (target === this.stateOptions) {
      this.stateOptions = [...this.stateOptions];
    } else if (target === this.cityOptions) {
      this.cityOptions = [...this.cityOptions];
    } else if (target === this.postalCodeOptions) {
      this.postalCodeOptions = [...this.postalCodeOptions];
    } else if (target === this.companyOptions) {
      this.companyOptions = [...this.companyOptions];
    }
    this.cdr.markForCheck();
  }

  private ensureMultiOptions(target: SelectOption[], rows: any[], idKey: string, nestedKey: string, labelKey: string): void {
    if (!Array.isArray(rows)) {
      return;
    }
    rows.forEach((row: any) => {
      const id = row?.[idKey];
      if (!id || target.some(option => option.value === id)) {
        return;
      }
      target.push({
        label: row?.[nestedKey]?.[labelKey] || row?.label || id,
        value: id,
        data: row?.[nestedKey] || row
      });
    });
  }

  private loadVendorDetail(id: string, preserveExisting: boolean): void {
    this.accountService.detailVendor(id, {
      include: {
        state: { select: { id: true, nameCode: true } },
        city: { select: { id: true, name: true } },
        postalCode: { select: { id: true, code: true } }
      }
    }).subscribe((res: any) => {
      const vendor = this.extractApiData(res);
      if (vendor) {
        const vendorOpt = { id: vendor.id || id, nameCode: vendor.nameCode || vendor.name || vendor.id };
        this.vendorSelectedOption = vendorOpt;
        const currentVendorIds = Array.isArray(this.userForm.get('userVendor')?.value)
          ? this.userForm.get('userVendor')?.value
          : [];
        if (currentVendorIds.includes(vendorOpt.id)) {
          const currentOpts = [...(this.userVendorSelectedOptions || [])];
          const idx = currentOpts.findIndex((o: any) => o?.id === vendorOpt.id);
          if (idx >= 0) {
            currentOpts[idx] = vendorOpt;
          } else {
            currentOpts.push(vendorOpt);
          }
          this.userVendorSelectedOptions = currentOpts;
        }
      }
      this.ensureOption(this.vendorOptions, vendor?.id || id, vendor?.nameCode || vendor?.name);
      this.autofillBasicDetails({
        name: vendor?.name || vendor?.nameCode || '',
        countryId: vendor?.countryId || null,
        mobile: vendor?.mobile || '',
        email: vendor?.email || '',
        stateId: vendor?.stateId || null,
        state: vendor?.state,
        cityId: vendor?.cityId || null,
        city: vendor?.city,
        postalCodeId: vendor?.postalCodeId || null,
        postalCode: vendor?.postalCode
      }, preserveExisting);
      this.cdr.markForCheck();
    });
  }

  private loadEmployeeDetail(id: string, preserveExisting: boolean): void {
    this.configService.detailEmployee(id, {
      include: {
        department: { select: { id: true, nameCode: true } },
      }
    }).subscribe((res: any) => {
      const employee = this.extractApiData(res);
      const employeeLabel = this.resolveEmployeeLabel(employee);
      if (employee) {
        this.employeeSelectedOption = { id: employee.id || id, nameCode: employeeLabel || employee.id };
      }
      this.ensureOption(this.employeeOptions, employee?.id || id, employeeLabel);
      const fullName = [employee?.firstName, employee?.middleName, employee?.lastName].filter(Boolean).join(' ').trim();
      this.autofillBasicDetails({
        name: fullName || employee?.fullName || employee?.nameCode || '',
        countryId: employee?.countryId || null,
        mobile: employee?.phoneNumber || employee?.mobile || '',
        email: employee?.email || '',
        dob: employee?.dob || null,
        departmentId: employee?.departmentId || null,
        department: employee?.department,
        stateId: employee?.stateId || null,
        cityId: employee?.cityId || null,
        postalCodeId: employee?.postalCodeId || null
      }, preserveExisting);
      this.cdr.markForCheck();
    });
  }

  private loadDriverDetail(id: string, preserveExisting: boolean): void {
    this.driverService.detailDriver(id, {}).subscribe((res: any) => {
      const driver = this.extractApiData(res);
      if (driver) {
        this.driverSelectedOption = { id: driver.id || id, nameCode: driver.nameCode || driver.name };
      }
      this.ensureOption(this.driverOptions, driver?.id || id, driver?.nameCode || driver?.name);
      this.autofillBasicDetails({
        name: driver?.name || driver?.nameCode || '',
        countryId: driver?.countryId || null,
        mobile: driver?.mobile || '',
        dob: driver?.dateOfBirth || null
      }, preserveExisting);
      this.cdr.markForCheck();
    });
  }

  private loadCustomerDetail(id: string, preserveExisting: boolean): void {
    this.creditControlService.detailCustomer(id, {
      include: {
        state: { select: { id: true, nameCode: true } },
        city: { select: { id: true, name: true } },
        postalCode: { select: { id: true, code: true } }
      }
    }).subscribe((res: any) => {
      const customer = this.extractApiData(res);
      if (customer) {
        const customerOpt = { id: customer.id || id, nameCode: customer.nameCode || customer.name || customer.id };
        this.customerSelectedOption = customerOpt;
        const currentCustomerIds = Array.isArray(this.userForm.get('userCustomer')?.value)
          ? this.userForm.get('userCustomer')?.value
          : [];
        if (currentCustomerIds.includes(customerOpt.id)) {
          const currentOpts = [...(this.userCustomerSelectedOptions || [])];
          const idx = currentOpts.findIndex((o: any) => o?.id === customerOpt.id);
          if (idx >= 0) {
            currentOpts[idx] = customerOpt;
          } else {
            currentOpts.push(customerOpt);
          }
          this.userCustomerSelectedOptions = currentOpts;
        }
      }
      this.ensureOption(this.customerOptions, customer?.id || id, customer?.nameCode || customer?.name);
      this.autofillBasicDetails({
        name: customer?.name || customer?.nameCode || '',
        countryId: customer?.countryId || null,
        mobile: customer?.mobile || '',
        email: customer?.email || '',
        stateId: customer?.stateId || null,
        state: customer?.state,
        cityId: customer?.cityId || null,
        city: customer?.city,
        postalCodeId: customer?.postalCodeId || null,
        postalCode: customer?.postalCode
      }, preserveExisting);
      this.cdr.markForCheck();
    });
  }

  private loadVendorTeamOptions(vendorId: string, selectedVendorTeamId: string | null = null, searchTerm = ''): void {
    if (!vendorId) {
      this.vendorTeamOptions = [];
      return;
    }

    const payload: any = {
      page: 1,
      limit: 100,
      filters: {
        vendorId: { equals: vendorId },
        ...(selectedVendorTeamId ? { id: { equals: selectedVendorTeamId } } : {})
      },
      ...(searchTerm ? { search: { name: searchTerm } } : {}),
      include: {
        role: { select: { nameCode: true } }
      }
    };

    this.procurementService.getTeam(payload).subscribe((res: any) => {
      const rows = res?.data?.data || [];
      this.vendorTeamOptions = rows.map((item: any) => ({
        label: item.nameCode,
        value: item?.id,
        data: item
      }));

      if (selectedVendorTeamId && this.vendorTeamOptions.some(opt => opt.value === selectedVendorTeamId)) {
        this.userForm.get('vendorTeamId')?.setValue(selectedVendorTeamId, { emitEvent: false });
        const selected = this.vendorTeamOptions.find(opt => opt.value === selectedVendorTeamId);
        this.patchVendorTeamSelection(selected?.data, true);
      } else if (selectedVendorTeamId && rows.length === 1) {
        this.userForm.get('vendorTeamId')?.setValue(rows[0]?.id, { emitEvent: false });
      }
    });
  }

  onVendorTeamSelectionChange(): void {
    const selectedId = this.userForm.get('vendorTeamId')?.value;
    if (!selectedId) {
      return;
    }

    const selected = this.vendorTeamOptions.find(option => option.value === selectedId);
    if (selected) {
      this.patchVendorTeamSelection(selected.data, false);
    }
  }

  private patchVendorTeamSelection(team: any, preserveExisting: boolean): void {
    if (!team) {
      return;
    }

    const displayName = team?.nameCode;
    this.autofillBasicDetails({
      name: displayName || '',
      countryId: team?.countryId || null,
      mobile: team?.mobile || '',
      email: team?.email || '',
      dob: team?.dob || null
    }, preserveExisting);
  }

  private autofillBasicDetails(value: any, preserveExisting: boolean): void {
    const currentValue = this.userForm.getRawValue();
    const patchValue: any = {
      name: preserveExisting && currentValue?.name ? currentValue.name : (value?.name || ''),
      countryId: preserveExisting && currentValue?.countryId
        ? currentValue.countryId
        : (value?.countryId || currentValue?.countryId || null),
      mobile: preserveExisting && currentValue?.mobile ? currentValue.mobile : (value?.mobile || ''),
      email: preserveExisting ? (currentValue?.email || '') : (value?.email || ''),
      dob: preserveExisting && currentValue?.dob ? currentValue.dob : this.toDateValue(value?.dob),
      departmentId: preserveExisting && currentValue?.departmentId ? currentValue.departmentId : (value?.departmentId || null),
      stateId: preserveExisting && currentValue?.stateId ? currentValue.stateId : (value?.stateId || null),
      cityId: preserveExisting && currentValue?.cityId ? currentValue.cityId : (value?.cityId || null),
      postalCodeId: preserveExisting && currentValue?.postalCodeId ? currentValue.postalCodeId : (value?.postalCodeId || null)
    };

    this.userForm.patchValue(patchValue, { emitEvent: false });

    if (patchValue.countryId) {
      this.statePayload = { filters: { countryId: { equals: patchValue.countryId } }, sortBy: 'nameCode', sortOrder: 'asc' };
    }
    if (patchValue.departmentId) {
      this.ensureOption(this.departmentOptions, patchValue.departmentId, null);
      if (value?.department) {
        this.departmentSelectedOption = { id: patchValue.departmentId, nameCode: value.department.nameCode || patchValue.departmentId };
      }
    }
    if (patchValue.stateId) {
      this.ensureOption(this.stateOptions, patchValue.stateId, null);
      this.cityPayload = { filters: { stateId: { equals: patchValue.stateId } }, sortBy: 'name', sortOrder: 'asc' };
      if (value?.state) {
        this.stateSelectedOption = { id: patchValue.stateId, nameCode: value.state.nameCode || patchValue.stateId };
      }
      this.loadCities(patchValue.stateId, patchValue.cityId, patchValue.postalCodeId);
    }
    if (patchValue.cityId) {
      this.postalCodePayload = { filters: { cityId: { equals: patchValue.cityId } }, include: { area: { orderBy: { code: 'asc' } } } };
      if (value?.city) {
        this.citySelectedOption = { id: patchValue.cityId, name: value.city.name || value.city.nameCode || patchValue.cityId };
      }
      this.loadPostalCodes(patchValue.cityId, patchValue.postalCodeId);
    }
    if (patchValue.postalCodeId && value?.postalCode) {
      this.postalCodeSelectedOption = { id: patchValue.postalCodeId, code: value.postalCode.code || patchValue.postalCodeId };
    }
    this.cdr.markForCheck();
  }

  private extractApiData(response: any, fallback: any = {}): any {
    return response?.data?.data ?? response?.data ?? fallback;
  }

  async onUserIdFocus(): Promise<void> {
    if (this.isReadOnly) {
      return;
    }

    this.userIdSuggestionVisible = true;
    this.userIdMode = this.userIdMode || 'suggested';

    if (this.userIdSuggestions.length >= 3) {
      return;
    }

    this.userIdSuggestions = await this.generateUserIdSuggestions();

    if (this.userIdMode === 'suggested' && this.userIdSuggestions.length) {
      const currentValue = this.userForm.get('userId')?.value;
      const nextValue = this.userIdSuggestions.includes(currentValue) ? currentValue : this.userIdSuggestions[0];
      this.applySuggestedUserId(nextValue);
    }
  }

  selectUserIdSuggestion(userId: string): void {
    this.userIdMode = 'suggested';
    this.applySuggestedUserId(userId);
    this.userIdSuggestionVisible = false;
  }

  useCustomUserId(): void {
    this.userIdMode = 'custom';
    this.userIdVerified = false;
    if (this.userIdSuggestions.includes(this.userForm.get('userId')?.value)) {
      this.userForm.get('userId')?.setValue('', { emitEvent: false });
    }
    this.userForm.get('userId')?.markAsUntouched();
    this.clearUserIdAvailabilityError();
  }

  async verifyCustomUserId(): Promise<void> {
    if (this.isReadOnly || this.userIdMode !== 'custom') {
      return;
    }

    const control = this.userForm.get('userId');
    const value = ((control?.value || '') as string).trim();

    if (!control) {
      return;
    }

    control.setValue(value, { emitEvent: false });
    control.markAsTouched();

    if (!value) {
      this.userIdVerified = false;
      control.setErrors({ ...(control.errors || {}), required: true });
      return;
    }

    const isAvailable = await this.isUserIdAvailable(value);
    if (!isAvailable) {
      this.userIdVerified = false;
      control.setErrors({ ...(control.errors || {}), userIdTaken: true });
      const freshSuggestions = await this.generateUserIdSuggestions();
      this.userIdSuggestions = freshSuggestions;
      return;
    }

    this.userIdVerified = true;
    this.clearUserIdAvailabilityError();
    this.userIdSuggestionVisible = false;
  }

  private async generateUserIdSuggestions(): Promise<string[]> {
    const rawName = (this.userForm.get('name')?.value || '').trim();
    const dobValue = this.userForm.get('dob')?.value;
    const slug = this.slugifyUserId(rawName || 'user');
    const initials = rawName
      .split(/\s+/)
      .filter(Boolean)
      .map((part: string) => part[0])
      .join('')
      .toLowerCase();
    const dateBits = this.getDobParts(dobValue);

    const baseCandidates = [
      `${slug}${dateBits.dd}${dateBits.mm}`,
      `${slug}${dateBits.yy}`,
      `${initials || slug.slice(0, 3)}${dateBits.dd}${dateBits.mm}${dateBits.yy}`,
      `${slug}${dateBits.mm}${dateBits.dd}`,
      `${slug}${dateBits.yyyy}`
    ]
      .map(candidate => this.slugifyUserId(candidate))
      .filter(Boolean);

    const uniqueBaseCandidates = Array.from(new Set(baseCandidates));
    const suggestions: string[] = [];

    for (const baseCandidate of uniqueBaseCandidates) {
      let suffix = 0;
      while (suggestions.length < 3 && suffix < 50) {
        const candidate = suffix === 0 ? baseCandidate : `${baseCandidate}${suffix}`;
        if (!suggestions.includes(candidate) && await this.isUserIdAvailable(candidate)) {
          suggestions.push(candidate);
        }
        suffix++;
      }

      if (suggestions.length >= 3) {
        break;
      }
    }

    let fallbackCounter = 1;
    while (suggestions.length < 3 && fallbackCounter < 200) {
      const fallbackCandidate = `${slug}${dateBits.dd || '01'}${dateBits.mm || '01'}${fallbackCounter}`;
      if (!suggestions.includes(fallbackCandidate) && await this.isUserIdAvailable(fallbackCandidate)) {
        suggestions.push(fallbackCandidate);
      }
      fallbackCounter++;
    }

    return suggestions.slice(0, 3);
  }

  private applySuggestedUserId(value: string): void {
    const control = this.userForm.get('userId');
    if (!control) {
      return;
    }
    control.setValue(value, { emitEvent: false });
    control.markAsTouched();
    this.userIdVerified = true;
    this.clearUserIdAvailabilityError();
  }

  private async isUserIdAvailable(value: string): Promise<boolean> {
    const candidateValue = (value || '').trim();
    if (!candidateValue) {
      return false;
    }

    if (this.userId && candidateValue.toLowerCase() === this.initialUserId.toLowerCase()) {
      return true;
    }

    this.verifyingUserId = true;
    try {
      const res = await firstValueFrom(this.adminService.getUser({
        page: 1,
        limit: 10,
        filters: {
          userId: { equals: candidateValue }
        }
      }));

      const rows = res?.data?.data || [];
      return !rows.some((row: any) => row?.userId === candidateValue && row?.id !== this.userId);
    } catch (err) {
      console.warn('Error checking user ID availability', err);
      return true;
    } finally {
      this.verifyingUserId = false;
    }
  }

  private slugifyUserId(value: string): string {
    return (value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 20);
  }

  private getDobParts(value: any): { dd: string; mm: string; yy: string; yyyy: string } {
    const date = this.toDateValue(value);
    if (!date) {
      return { dd: '', mm: '', yy: '', yyyy: '' };
    }

    const dd = `${date.getDate()}`.padStart(2, '0');
    const mm = `${date.getMonth() + 1}`.padStart(2, '0');
    const yyyy = `${date.getFullYear()}`;
    const yy = yyyy.slice(-2);
    return { dd, mm, yy, yyyy };
  }

  private clearUserIdAvailabilityError(): void {
    const control = this.userForm.get('userId');
    if (!control?.errors?.['userIdTaken']) {
      return;
    }

    const { userIdTaken, ...remainingErrors } = control.errors || {};
    control.setErrors(Object.keys(remainingErrors).length ? remainingErrors : null);
  }

  private resetUserIdSuggestions(): void {
    if (this.isReadOnly) {
      return;
    }

    this.userIdSuggestions = [];
    this.userIdSuggestionVisible = false;
    this.userIdVerified = false;

    if (this.userIdMode === 'suggested') {
      this.userForm.get('userId')?.setValue('', { emitEvent: false });
      this.userForm.get('userId')?.markAsPristine();
      this.userForm.get('userId')?.markAsUntouched();
    }
  }

  async onSubmit(): Promise<void> {
    if (this.userId) {
      this.userIdVerified = true;
      this.clearUserIdAvailabilityError();
      const pwdControl = this.userForm.get('pwdHash');
      if (!pwdControl?.value) {
        pwdControl?.clearValidators();
        pwdControl?.updateValueAndValidity({ emitEvent: false });
      }
    } else if (!this.isReadOnly && this.userIdMode === 'suggested' && !this.userIdVerified) {
      const control = this.userForm.get('userId');
      control?.markAsTouched();
      control?.setErrors({ ...(control.errors || {}), required: true });
    }

    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      this.userCompanies.controls.forEach(row => row.markAllAsTouched());
      this.utilityService.showError(
        this.t('errorMessages.pleaseFillRequiredFields', 'Please fill all required fields correctly.')
      );
      return;
    }

    const payload = this.buildPayload();
    this.loading = true;

    const request$ = this.userId
      ? this.userService.updateUser(this.userId, payload)
      : this.userService.addUser(payload);

    request$.subscribe({
      next: (res: any) => {
        this.loading = false;
        this.utilityService.showSuccess(
          res?.data?.message ||
          res?.message ||
          this.t(
            this.userId ? 'common.userUpdatedSuccessfully' : 'common.userCreatedSuccessfully',
            this.userId ? 'User updated successfully' : 'User created successfully'
          )
        );
        this.onCancel();
      },
      error: (err: any) => {
        this.loading = false;
        this.utilityService.showError(
          err?.error?.message ||
          this.t(
            this.userId ? 'common.userUpdateFailed' : 'common.userCreateFailed',
            this.userId ? 'Failed to update user.' : 'Failed to create user.'
          )
        );
      }
    });
  }

  onCancel(): void {
    this.router.navigate(['/masterData/admin/user']);
  }

  onReset(): void {
    if (this.userId) {
      this.loadUserDetail(this.userId, {});
      return;
    }
    this.userForm.reset({
      allowedLogin: true,
      userVendor: [],
      userCustomer: []
    });
    this.userCompanies.clear();
    this.branchPayloadByRow = [];
    this.branchHeadersByRow = [];
    this.branchSelectedOptionsByRow = [];
    this.rolePayloadByRow = [];
    this.roleHeadersByRow = [];
    this.roleSelectedOptionsByRow = [];
    this.addCompanyRow();
  }

  private buildPayload(): any {
    const raw = this.userForm.getRawValue();

    const userVendorPayload = Array.isArray(raw.userVendor)
      ? raw.userVendor.map((v: any) => (typeof v === 'object' ? v?.vendorId || v?.id : v)).filter(Boolean)
      : (raw.userVendor ? [typeof raw.userVendor === 'object' ? raw.userVendor?.vendorId || raw.userVendor?.id : raw.userVendor] : []);
    if (raw.vendorId && !userVendorPayload.includes(raw.vendorId)) {
      userVendorPayload.unshift(raw.vendorId);
    }

    const userCustomerPayload = Array.isArray(raw.userCustomer)
      ? raw.userCustomer.map((c: any) => (typeof c === 'object' ? c?.customerId || c?.id : c)).filter(Boolean)
      : (raw.userCustomer ? [typeof raw.userCustomer === 'object' ? raw.userCustomer?.customerId || raw.userCustomer?.id : raw.userCustomer] : []);
    if (raw.customerId && !userCustomerPayload.includes(raw.customerId)) {
      userCustomerPayload.unshift(raw.customerId);
    }

    const payload: any = {
      userType: raw.userType,
      name: raw.name?.trim(),
      countryId: raw.countryId,
      mobile: raw.mobile,
      email: raw.email?.trim(),
      userId: raw.userId?.trim(),
      departmentId: raw.departmentId,
      stateId: raw.stateId,
      cityId: raw.cityId,
      postalCodeId: raw.postalCodeId,
      allowedLogin: typeof raw.allowedLogin === 'boolean' ? raw.allowedLogin : (raw.allowedLogin !== null && raw.allowedLogin !== undefined ? Boolean(raw.allowedLogin) : true),
      userVendor: userVendorPayload,
      userCustomer: userCustomerPayload,
      userCompany: (raw.userCompany || []).map((row: any) => ({
        companyId: typeof row.companyId === 'object' ? (row.companyId?.id || row.companyId?.companyId || null) : row.companyId,
        userBranch: Array.isArray(row.userBranch)
          ? row.userBranch.map((b: any) => (typeof b === 'object' ? b?.branchId || b?.branch?.id || b?.id : b)).filter(Boolean)
          : (row.userBranch ? [typeof row.userBranch === 'object' ? row.userBranch?.branchId || row.userBranch?.id : row.userBranch] : []),
        userRole: Array.isArray(row.userRole)
          ? row.userRole.map((r: any) => (typeof r === 'object' ? r?.roleId || r?.role?.id || r?.id : r)).filter(Boolean)
          : (row.userRole ? [typeof row.userRole === 'object' ? row.userRole?.roleId || row.userRole?.id : row.userRole] : [])
      }))
    };

    const resolvedVendorId = raw.vendorId || ((raw.userType === 'VENDOR' || raw.userType === 'VENDORTEAM') ? userVendorPayload[0] : null);
    if (resolvedVendorId) payload.vendorId = resolvedVendorId;
    if (raw.vendorTeamId) payload.vendorTeamId = raw.vendorTeamId;
    if (raw.employeeId) payload.employeeId = raw.employeeId;
    if (raw.driverId) payload.driverId = raw.driverId;
    const resolvedCustomerId = raw.customerId || (raw.userType === 'CUSTOMER' ? userCustomerPayload[0] : null);
    if (resolvedCustomerId) payload.customerId = resolvedCustomerId;
    if (raw.dob) payload.dob = new Date(raw.dob).toISOString();
    if (!this.userId && raw.pwdHash) payload.pwdHash = raw.pwdHash;

    Object.keys(payload).forEach(key => {
      const value = payload[key];
      if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
        delete payload[key];
      }
    });

    return payload;
  }

  private mapOptions(response$: Observable<any>, labelResolver: (item: any) => string): Observable<SelectOption[]> {
    return response$.pipe(
      map((res: any) => (res?.data?.data || []).map((item: any) => ({
        label: labelResolver(item),
        value: item?.id,
        data: item
      })))
    );
  }

  private loadDepartments(searchTerm = ''): void {
    this.mapOptions(
      this.globalService.getDepartment(this.buildTypeaheadPayload(searchTerm, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' })),
      (item) => item?.nameCode || ''
    )
      .subscribe(options => this.departmentOptions = options);
  }

  loadStates(searchTerm = ''): void {
    const countryId = this.userForm?.get('countryId')?.value;
    if (!countryId) {
      this.stateOptions = [];
      return;
    }

    this.mapOptions(
      this.operationService.getState(this.buildTypeaheadPayload(searchTerm, 'nameCode', {
        sortBy: 'nameCode',
        sortOrder: 'asc',
        filters: { countryId: { equals: countryId } }
      })),
      (item) => item?.nameCode || ''
    )
      .subscribe(options => {
        this.stateOptions = options;
        const currentStateId = this.userForm.get('stateId')?.value;
        if (currentStateId) {
          this.ensureOption(this.stateOptions, currentStateId, null);
        }
      });
  }

  private loadCities(stateId: string, selectedCityId?: string | null, selectedPostalCodeId?: string | null): void {
    this.operationService.getCity({
      filters: { stateId: { equals: stateId } },
      sortBy: 'name',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.cityOptions = (res?.data?.data || []).map((item: any) => ({
        label: item?.name || item?.nameCode || '',
        value: item?.id,
        data: item
      }));
      if (selectedCityId) {
        this.userForm.get('cityId')?.setValue(selectedCityId, { emitEvent: false });
        this.loadPostalCodes(selectedCityId, selectedPostalCodeId || null);
      }
    });
  }

  private loadPostalCodes(cityId: string, selectedPostalCodeId?: string | null): void {
    this.geoService.getPostalCode({
      filters: { cityId: { equals: cityId } },
      include: { area: { orderBy: { code: 'asc' } } }
    }).subscribe((res: any) => {
      const areas = (res?.data?.data || []).flatMap((item: any) => item?.area || []);
      this.postalCodeOptions = areas.map((item: any) => ({
        label: item?.code || '',
        value: item?.id,
        data: item
      }));
      if (selectedPostalCodeId) {
        this.userForm.get('postalCodeId')?.setValue(selectedPostalCodeId, { emitEvent: false });
      }
    });
  }

  private loadVendorOptions(searchTerm = ''): void {
    const currentVendorId = this.userForm.get('vendorId')?.value;
    const currentOption = this.vendorOptions.find(opt => opt.value === currentVendorId);

    this.mapOptions(
      this.accountService.getVendor(this.buildTypeaheadPayload(searchTerm, 'nameCode', {
        sortBy: 'nameCode', sortOrder: 'asc', include: { status: { select: { codeValue: true } } },
        filters: { 'status': { 'codeValue': 'Approved' } }
      })),
      (item) => item?.nameCode || item?.name || ''
    )
      .subscribe(options => {
        this.vendorOptions = options;
        if (currentVendorId && !this.vendorOptions.some(opt => opt.value === currentVendorId)) {
          if (currentOption) {
            this.vendorOptions = [currentOption, ...this.vendorOptions];
          } else {
            this.ensureOption(this.vendorOptions, currentVendorId, null);
          }
        }
        this.cdr.markForCheck();
      });
  }

  private loadEmployeeOptions(searchTerm = ''): void {
    const currentEmployeeId = this.userForm.get('employeeId')?.value;
    const currentOption = this.employeeOptions.find(opt => opt.value === currentEmployeeId);

    this.mapOptions(
      this.configService.getEmployee(this.buildTypeaheadPayload(searchTerm, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' })),
      (item) => this.resolveEmployeeLabel(item) || item?.nameCode || item?.fullName || item?.employeeCode || ''
    )
      .subscribe(options => {
        this.employeeOptions = options;
        if (currentEmployeeId && !this.employeeOptions.some(opt => opt.value === currentEmployeeId)) {
          if (currentOption) {
            this.employeeOptions = [currentOption, ...this.employeeOptions];
          } else {
            this.ensureOption(this.employeeOptions, currentEmployeeId, null);
          }
        }
        this.cdr.markForCheck();
      });
  }

  private loadDriverOptions(searchTerm = ''): void {
    const currentDriverId = this.userForm.get('driverId')?.value;
    const currentOption = this.driverOptions.find(opt => opt.value === currentDriverId);

    this.mapOptions(
      this.fleetService.getDriver(this.buildTypeaheadPayload(searchTerm, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' })),
      (item) => item?.nameCode || item?.name || ''
    )
      .subscribe(options => {
        this.driverOptions = options;
        if (currentDriverId && !this.driverOptions.some(opt => opt.value === currentDriverId)) {
          if (currentOption) {
            this.driverOptions = [currentOption, ...this.driverOptions];
          } else {
            this.ensureOption(this.driverOptions, currentDriverId, null);
          }
        }
        this.cdr.markForCheck();
      });
  }

  private loadCustomerOptions(searchTerm = ''): void {
    const currentCustomerId = this.userForm.get('customerId')?.value;
    const currentOption = this.customerOptions.find(opt => opt.value === currentCustomerId);

    this.mapOptions(
      this.creditControlService.getCustomer(this.buildTypeaheadPayload(searchTerm, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' })),
      (item) => item?.nameCode || item?.name || ''
    )
      .subscribe(options => {
        this.customerOptions = options;
        if (currentCustomerId && !this.customerOptions.some(opt => opt.value === currentCustomerId)) {
          if (currentOption) {
            this.customerOptions = [currentOption, ...this.customerOptions];
          } else {
            this.ensureOption(this.customerOptions, currentCustomerId, null);
          }
        }
        this.cdr.markForCheck();
      });
  }

  private loadCompanies(searchTerm = ''): void {
    this.mapOptions(
      this.adminService.getCompany(this.buildTypeaheadPayload(searchTerm, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' })),
      (item) => item?.nameCode || item?.name || ''
    )
      .subscribe(options => this.companyOptions = options);
  }

  private loadUserVendorOptions(searchTerm = ''): void {
    this.mapOptions(
      this.accountService.getVendor(this.buildTypeaheadPayload(searchTerm, 'nameCode', {
        sortBy: 'nameCode', sortOrder: 'asc', include: { status: { select: { codeValue: true } } },
        filters: { 'status': { 'codeValue': 'Approved' } }
      })),
      (item) => item?.nameCode || ''
    )
      .subscribe(options => this.userVendorOptions = options);
  }

  private loadUserCustomerOptions(searchTerm = ''): void {
    this.mapOptions(
      this.creditControlService.getCustomer(this.buildTypeaheadPayload(searchTerm, 'nameCode', { page: 1, limit: 50, sortBy: 'nameCode', sortOrder: 'asc' })),
      (item) => item?.nameCode || item?.name || ''
    )
      .subscribe(options => this.userCustomerOptions = options);
  }

  onVendorTypeahead(event: any): void { this.loadVendorOptions(event?.filter ?? ''); }
  onEmployeeTypeahead(event: any): void { this.loadEmployeeOptions(event?.filter ?? ''); }
  onDriverTypeahead(event: any): void { this.loadDriverOptions(event?.filter ?? ''); }
  onCustomerTypeahead(event: any): void { this.loadCustomerOptions(event?.filter ?? ''); }
  onDepartmentTypeahead(event: any): void { this.loadDepartments(event?.filter ?? ''); }
  onStateTypeahead(event: any): void { this.loadStates(event?.filter ?? ''); }
  onUserVendorTypeahead(event: any): void { this.loadUserVendorOptions(event?.filter ?? ''); }
  onUserCustomerTypeahead(event: any): void { this.loadUserCustomerOptions(event?.filter ?? ''); }
  onCompanyTypeahead(event: any): void { this.loadCompanies(event?.filter ?? ''); }
  onVendorTeamTypeahead(event: any): void { this.loadVendorTeamOptions(this.userForm.get('vendorId')?.value, null, event?.filter ?? ''); }

  private toDateValue(value: any): Date | null {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }

  hasError(controlName: string, errorKey?: string): boolean {
    const control = this.userForm.get(controlName);
    if (!control || !(control.touched || control.dirty)) return false;
    return errorKey ? !!control.errors?.[errorKey] : control.invalid;
  }

  rowHasError(index: number, controlName: string): boolean {
    const control = this.userCompanies.at(index)?.get(controlName);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  trackByIndex(index: number): number {
    return index;
  }

  private buildTypeaheadPayload(searchTerm: string, field: string, payload: any): any {
    if (searchTerm && searchTerm.length > 0 && searchTerm.length < 2) {
      return payload;
    }

    if (!searchTerm || searchTerm.length < 2) {
      return payload;
    }

    return {
      ...payload,
      filters: {
        ...(payload?.filters || {}),
        [field]: { contains: searchTerm }
      }
    };
  }
}




