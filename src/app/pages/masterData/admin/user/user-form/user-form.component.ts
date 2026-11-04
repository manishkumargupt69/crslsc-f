import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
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
  imports: [CommonModule, ReactiveFormsModule, primeNgModules, MobileCountryInputComponent],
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

  userForm!: FormGroup;
  branchOptionsByRow: SelectOption[][] = [];
  roleOptionsByRow: SelectOption[][] = [];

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
    this.loadStaticOptions();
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

  private loadStaticOptions(): void {
    this.loadDepartments();
    this.loadCompanies();
    this.loadUserVendorOptions();
    this.loadUserCustomerOptions();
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

    this.userForm.get('countryId')?.valueChanges.subscribe(() => {
      this.userForm.get('stateId')?.setValue(null, { emitEvent: false });
      this.userForm.get('cityId')?.setValue(null, { emitEvent: false });
      this.userForm.get('postalCodeId')?.setValue(null, { emitEvent: false });
      this.cityOptions = [];
      this.postalCodeOptions = [];
      this.loadStates();
    });

    this.userForm.get('stateId')?.valueChanges.subscribe((stateId: string | null) => {
      this.userForm.get('cityId')?.setValue(null, { emitEvent: false });
      this.userForm.get('postalCodeId')?.setValue(null, { emitEvent: false });
      this.cityOptions = [];
      this.postalCodeOptions = [];
      if (stateId) {
        this.loadCities(stateId);
      }
    });

    this.userForm.get('cityId')?.valueChanges.subscribe((cityId: string | null) => {
      this.userForm.get('postalCodeId')?.setValue(null, { emitEvent: false });
      this.postalCodeOptions = [];
      if (cityId) {
        this.loadPostalCodes(cityId);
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
        employee: { select: { id: true, nameCode: true, fullName: true } },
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

    if (normalized?.userType === 'VENDORTEAM' && data?.vendorTeam) {
      this.vendorTeamOptions = [{
        label: data.vendorTeam.nameCode || data.vendorTeam.teamMember || data.vendorTeam.id,
        value: data.vendorTeam.id,
        data: data.vendorTeam
      }];
      if (normalized.vendorTeamId) {
        this.userForm.get('vendorTeamId')?.setValue(normalized.vendorTeamId, { emitEvent: false });
      }
    }

    if (!isExistingRecord) {
      this.loadSelectedEntityContext(normalized);
    } else if (!this.isReadOnly && normalized.stateId) {
      if (normalized.countryId) {
        this.loadStates();
      }
      // In edit mode we only need location option lists once for dropdown editing.
      this.loadCities(normalized.stateId, normalized.cityId, normalized.postalCodeId);
    }

    if (this.isReadOnly) {
      this.userForm.disable({ emitEvent: false });
    }
  }

  private normalizeInitialData(data: any): any {
    return {
      userType: data?.userType || null,
      employeeId: data?.employeeId || data?.employee?.id || null,
      vendorId: data?.vendorId || data?.vendor?.id || data?.userVendor?.[0]?.vendorId || null,
      driverId: data?.driverId || data?.driver?.id || null,
      customerId: data?.customerId || data?.customer?.id || data?.userCustomer?.[0]?.customerId || null,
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
      userVendor: Array.isArray(data?.userVendor) ? data.userVendor.map((item: any) => item?.vendorId || item).filter(Boolean) : [],
      userCustomer: Array.isArray(data?.userCustomer) ? data.userCustomer.map((item: any) => item?.customerId || item).filter(Boolean) : [],
      userCompany: Array.isArray(data?.userCompany)
        ? data.userCompany.map((item: any) => ({
          companyId: item?.companyId || null,
          userBranch: Array.isArray(item?.userBranch) ? item.userBranch.map((branch: any) => branch?.branchId || branch).filter(Boolean) : [],
          userRole: Array.isArray(item?.userRole) ? item.userRole.map((role: any) => role?.roleId || role).filter(Boolean) : []
        }))
        : []
    };
  }

  private createUserCompanyGroup(data?: any): FormGroup {
    return this.fb.group({
      companyId: [data?.companyId || null, Validators.required],
      userBranch: [data?.userBranch || []],
      userRole: [data?.userRole || []]
    });
  }

  addCompanyRow(data?: any): void {
    this.userCompanies.push(this.createUserCompanyGroup(data));
    this.branchOptionsByRow.push([]);
    this.roleOptionsByRow.push([]);
    const rowIndex = this.userCompanies.length - 1;
    this.watchCompanyRow(rowIndex);

    if (data?.companyId) {
      this.loadBranchOptions(rowIndex, data.userBranch, data.companyId || []);
      this.loadRoleOptions(rowIndex, data.userRole, data.companyId || []);
      this.ensureOption(this.companyOptions, data.companyId, null);
    }
  }

  removeCompanyRow(index: number): void {
    this.userCompanies.removeAt(index);
    this.branchOptionsByRow.splice(index, 1);
    this.roleOptionsByRow.splice(index, 1);
  }

  private patchUserCompanies(rows: any[]): void {
    this.userCompanies.clear();
    this.branchOptionsByRow = [];
    this.roleOptionsByRow = [];
    if (!rows.length) {
      this.addCompanyRow();
      return;
    }
    rows.forEach(row => this.addCompanyRow(row));
  }

  private watchCompanyRow(index: number): void {
    const row = this.userCompanies.at(index);
    row.get('companyId')?.valueChanges.subscribe((companyId: string | null) => {
      row.get('userBranch')?.setValue([], { emitEvent: false });
      row.get('userRole')?.setValue([], { emitEvent: false });
      this.branchOptionsByRow[index] = [];
      this.roleOptionsByRow[index] = [];
      if (companyId) {
        this.loadBranchOptions(index, [], companyId);
        this.loadRoleOptions(index, [], companyId);
      }
    });
  }

  onUserTypeChange(): void {
    const userType = this.selectedUserType;
    if (userType === 'VENDOR' || userType === 'VENDORTEAM') {
      this.loadVendorOptions();
      if (userType === 'VENDORTEAM' && this.userForm.get('vendorId')?.value) {
        this.loadVendorTeamOptions(this.userForm.get('vendorId')?.value, this.userForm.get('vendorTeamId')?.value);
      }
    } else if (userType === 'EMPLOYEE') {
      this.loadEmployeeOptions();
    } else if (userType === 'DRIVER') {
      this.loadDriverOptions();
    } else if (userType === 'CUSTOMER') {
      this.loadCustomerOptions();
    }
  }

  onPartySelectionChange(controlName: 'vendorId' | 'employeeId' | 'driverId' | 'customerId'): void {
    const selectedId = this.userForm.get(controlName)?.value;
    if (!selectedId) {
      return;
    }

    if (controlName === 'vendorId') {
      this.loadVendorDetail(selectedId, false);
      this.userForm.patchValue({ userVendor: [selectedId] }, { emitEvent: false });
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
      this.userForm.patchValue({ userCustomer: [selectedId] }, { emitEvent: false });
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
    this.vendorTeamOptions = [];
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
    this.cityOptions = [];
    this.postalCodeOptions = [];
    this.resetUserIdSuggestions();
  }

  private ensureSelectedOptions(source: any, normalized: any): void {
    this.ensureOption(this.departmentOptions, normalized.departmentId, source?.department?.nameCode);
    this.ensureOption(this.stateOptions, normalized.stateId, source?.state?.nameCode);
    this.ensureOption(this.cityOptions, normalized.cityId, source?.city?.name);
    this.ensureOption(this.postalCodeOptions, normalized.postalCodeId, source?.postalCode?.code);
    this.ensureOption(this.vendorOptions, normalized.vendorId, source?.vendor?.nameCode);
    this.ensureOption(this.employeeOptions, normalized.employeeId, source?.employee?.nameCode || source?.employee?.fullName);
    this.ensureOption(this.driverOptions, normalized.driverId, source?.driver?.nameCode || source?.driver?.name);
    this.ensureOption(this.customerOptions, normalized.customerId, source?.customer?.nameCode);
    this.ensureMultiOptions(this.userVendorOptions, source?.userVendor, 'vendorId', 'vendor', 'nameCode');
    this.ensureMultiOptions(this.userCustomerOptions, source?.userCustomer, 'customerId', 'customer', 'nameCode');
  }

  private ensureOption(target: SelectOption[], id: string | null, label: string | null): void {
    if (!id || target.some(option => option.value === id)) {
      return;
    }
    target.push({ label: label || id, value: id });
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
      this.ensureOption(this.vendorOptions, vendor?.id || id, vendor?.nameCode || vendor?.name);
      this.autofillBasicDetails({
        name: vendor?.name || vendor?.nameCode || '',
        countryId: vendor?.countryId || null,
        mobile: vendor?.mobile || '',
        email: vendor?.email || '',
        stateId: vendor?.stateId || null,
        cityId: vendor?.cityId || null,
        postalCodeId: vendor?.postalCodeId || null
      }, preserveExisting);
    });
  }

  private loadEmployeeDetail(id: string, preserveExisting: boolean): void {
    this.configService.detailEmployee(id, {
      include: {
        department: { select: { id: true, nameCode: true } },
      }
    }).subscribe((res: any) => {
      const employee = this.extractApiData(res);
      this.ensureOption(this.employeeOptions, employee?.id || id, employee?.nameCode || employee?.fullName || employee?.firstName);
      const fullName = [employee?.firstName, employee?.middleName, employee?.lastName].filter(Boolean).join(' ').trim();
      this.autofillBasicDetails({
        name: fullName || employee?.fullName || employee?.nameCode || '',
        countryId: employee?.countryId || null,
        mobile: employee?.phoneNumber || employee?.mobile || '',
        email: employee?.email || '',
        dob: employee?.dob || null,
        departmentId: employee?.departmentId || null,
        stateId: employee?.stateId || null,
        cityId: employee?.cityId || null,
        postalCodeId: employee?.postalCodeId || null
      }, preserveExisting);
    });
  }

  private loadDriverDetail(id: string, preserveExisting: boolean): void {
    this.driverService.detailDriver(id, {}).subscribe((res: any) => {
      const driver = this.extractApiData(res);
      this.ensureOption(this.driverOptions, driver?.id || id, driver?.nameCode || driver?.name);
      this.autofillBasicDetails({
        name: driver?.name || driver?.nameCode || '',
        countryId: driver?.countryId || null,
        mobile: driver?.mobile || '',
        dob: driver?.dateOfBirth || null
      }, preserveExisting);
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
      this.ensureOption(this.customerOptions, customer?.id || id, customer?.nameCode || customer?.name);
      this.autofillBasicDetails({
        name: customer?.name || customer?.nameCode || '',
        countryId: customer?.countryId || null,
        mobile: customer?.mobile || '',
        email: customer?.email || '',
        stateId: customer?.stateId || null,
        cityId: customer?.cityId || null,
        postalCodeId: customer?.postalCodeId || null
      }, preserveExisting);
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

    if (patchValue.departmentId) {
      this.ensureOption(this.departmentOptions, patchValue.departmentId, null);
    }
    if (patchValue.stateId) {
      this.ensureOption(this.stateOptions, patchValue.stateId, null);
      this.loadCities(patchValue.stateId, patchValue.cityId, patchValue.postalCodeId);
    }
    if (patchValue.cityId) {
      this.loadPostalCodes(patchValue.cityId, patchValue.postalCodeId);
    }
  }

  private extractApiData(response: any, fallback: any = {}): any {
    return response?.data?.data;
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
    this.branchOptionsByRow = [];
    this.roleOptionsByRow = [];
    this.addCompanyRow();
  }

  private buildPayload(): any {
    const raw = this.userForm.getRawValue();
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
      userVendor: Array.isArray(raw.userVendor) ? raw.userVendor.filter(Boolean) : [],
      userCustomer: Array.isArray(raw.userCustomer) ? raw.userCustomer.filter(Boolean) : [],
      userCompany: (raw.userCompany || []).map((row: any) => ({
        companyId: row.companyId,
        userBranch: Array.isArray(row.userBranch) ? row.userBranch.filter(Boolean) : [],
        userRole: Array.isArray(row.userRole) ? row.userRole.filter(Boolean) : []
      }))
    };

    if (raw.vendorId) payload.vendorId = raw.vendorId;
    if (raw.vendorTeamId) payload.vendorTeamId = raw.vendorTeamId;
    if (raw.employeeId) payload.employeeId = raw.employeeId;
    if (raw.driverId) payload.driverId = raw.driverId;
    if (raw.customerId) payload.customerId = raw.customerId;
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
    this.mapOptions(
      this.accountService.getVendor(this.buildTypeaheadPayload(searchTerm, 'nameCode', {
        sortBy: 'nameCode', sortOrder: 'asc', include: { status: { select: { codeValue: true } } },
        filters: { 'status': { 'codeValue': 'Approved' } }
      })),
      (item) => item?.nameCode || ''
    )
      .subscribe(options => this.vendorOptions = options);
  }

  private loadEmployeeOptions(searchTerm = ''): void {
    this.mapOptions(
      this.configService.getEmployee(this.buildTypeaheadPayload(searchTerm, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' })),
      (item) => item?.nameCode || item?.fullName || ''
    )
      .subscribe(options => this.employeeOptions = options);
  }

  private loadDriverOptions(searchTerm = ''): void {
    this.mapOptions(
      this.fleetService.getDriver(this.buildTypeaheadPayload(searchTerm, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' })),
      (item) => item?.nameCode || item?.name || ''
    )
      .subscribe(options => this.driverOptions = options);
  }

  private loadCustomerOptions(searchTerm = ''): void {
    this.mapOptions(
      this.creditControlService.getCustomer(this.buildTypeaheadPayload(searchTerm, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' })),
      (item) => item?.nameCode || item?.name || ''
    )
      .subscribe(options => this.customerOptions = options);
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

  private loadBranchOptions(rowIndex: number, selectedValues: string[] = [], companyId?: string): void {
    const headers = companyId ? new HttpHeaders({ 'company': companyId }) : undefined;
    this.adminService.getLocationWithCompany({
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }, headers).subscribe((res: any) => {
      this.branchOptionsByRow[rowIndex] = (res?.data?.data || []).map((item: any) => ({
        label: item?.nameCode || item?.branchName || '',
        value: item?.id,
        data: item
      }));
      if (selectedValues.length) {
        this.userCompanies.at(rowIndex).get('userBranch')?.setValue(selectedValues, { emitEvent: false });
      }
    });
  }

  private loadRoleOptions(rowIndex: number, selectedValues: string[] = [], companyId?: string): void {
    const headers = companyId ? new HttpHeaders({ 'company': companyId }) : undefined;
    this.userService.getRoleWithCompany({
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }, headers).subscribe((res: any) => {
      this.roleOptionsByRow[rowIndex] = (res?.data?.data || []).map((item: any) => ({
        label: item?.nameCode || item?.roleName || '',
        value: item?.id,
        data: item
      }));
      if (selectedValues.length) {
        this.userCompanies.at(rowIndex).get('userRole')?.setValue(selectedValues, { emitEvent: false });
      }
    });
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

  onBranchTypeahead(index: number, event: any): void {
    const companyId = this.userCompanies.at(index).get('companyId')?.value;
    if (!companyId) return;

    const headers = new HttpHeaders({ 'company': companyId });

    this.adminService.getLocationWithCompany({
      filters: {
        companyId: { equals: companyId },
        ...(event?.filter && event.filter.length >= 2 ? { nameCode: { contains: event.filter } } : {})
      },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }, headers).subscribe((res: any) => {
      this.branchOptionsByRow[index] = (res?.data?.data || []).map((item: any) => ({
        label: item?.nameCode || item?.branchName || '',
        value: item?.id,
        data: item
      }));
    });
  }

  onRoleTypeahead(index: number, event: any): void {
    const companyId = this.userCompanies.at(index).get('companyId')?.value;
    if (!companyId) return;

    const headers = new HttpHeaders({ 'company': companyId });

    this.userService.getRoleWithCompany({
      filters: {
        companyId: { equals: companyId },
        ...(event?.filter && event.filter.length >= 2 ? { nameCode: { contains: event.filter } } : {})
      },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }, headers).subscribe((res: any) => {
      this.roleOptionsByRow[index] = (res?.data?.data || []).map((item: any) => ({
        label: item?.nameCode || item?.roleName || '',
        value: item?.id,
        data: item
      }));
    });
  }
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
    const control = this.userCompanies.at(index).get(controlName);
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




