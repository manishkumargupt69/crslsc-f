import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { debounceTime, distinctUntilChanged, filter, switchMap } from 'rxjs';
import {
  ComponentCanDeactivate,
  FormNavigationMode,
  FormNavigationState,
} from '@/core/guards';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { FormFieldComponent, FormShellComponent } from '@/shared';
import {
  BranchLookupItem,
  CityLookupItem,
  CompanyLookupItem,
  CreateUserPayload,
  DepartmentLookupItem,
  PartyLookupItem,
  PostalCodeLookupItem,
  RoleLookupItem,
  StateLookupItem,
  UpdateUserPayload,
  UserItem,
  UserType,
} from './users.models';
import { UsersService } from './users.service';

/**
 * Dedicated User Master Form Screen.
 * Fulfills:
 * - AGENTS.md Rule 3: Reuses <app-form-shell> and <app-form-field>.
 * - TMS Conditional userType party rules (Employee, Vendor, Driver, Customer, VendorTeam).
 * - Automatic prefill from party detail APIs.
 * - UserId generation with 3 suggestion patterns and debounced availability checking.
 * - FormArray for company-scoped branch and role assignments.
 * - Cascading Location lookups: State ➔ City ➔ Postal Code.
 */
@Component({
  selector: 'app-users-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    InputTextModule,
    SelectModule,
    MultiSelectModule,
    DatePickerModule,
    ButtonModule,
    TooltipModule,
    ToggleSwitchModule,
    TranslatePipe,
  ],
  templateUrl: './users-form.component.html',
  styleUrl: './users-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly fb = inject(FormBuilder);
  private readonly usersService = inject(UsersService);
  private readonly messageService = inject(MessageService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translationService = inject(TranslationService);

  readonly mode = signal<FormNavigationMode>('add');
  readonly returnUrl = signal<string>('/settings/users');
  readonly currentUserId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly isCheckingUserId = signal<boolean>(false);

  // ── User ID Mode & Suggestions ──────────────────────────────────────────────
  readonly isCustomUserId = signal<boolean>(false);
  readonly userIdSuggestions = signal<string[]>([]);
  private originalUserId: string | null = null;

  // ── Lookup Collections ──────────────────────────────────────────────────────
  readonly userTypes: { label: string; value: UserType }[] = [
    { label: 'Employee', value: 'EMPLOYEE' },
    { label: 'Vendor', value: 'VENDOR' },
    { label: 'Vendor Team', value: 'VENDORTEAM' },
    { label: 'Driver', value: 'DRIVER' },
    { label: 'Customer', value: 'CUSTOMER' },
  ];

  readonly partyOptions = signal<PartyLookupItem[]>([]);
  readonly vendorOptions = signal<PartyLookupItem[]>([]);
  readonly vendorTeamOptions = signal<PartyLookupItem[]>([]);
  readonly customerOptions = signal<PartyLookupItem[]>([]);

  readonly companies = signal<CompanyLookupItem[]>([]);
  readonly companyBranchesMap = signal<Map<string, BranchLookupItem[]>>(new Map());
  readonly companyRolesMap = signal<Map<string, RoleLookupItem[]>>(new Map());

  readonly departments = signal<DepartmentLookupItem[]>([]);
  readonly states = signal<StateLookupItem[]>([]);
  readonly cities = signal<CityLookupItem[]>([]);
  readonly postalCodes = signal<PostalCodeLookupItem[]>([]);

  form!: FormGroup;

  readonly isReadOnly = computed(() => this.mode() === 'view');
  readonly pageTitle = computed(() => this.translationService.translate('label.user', 'User'));

  get userCompanyArray(): FormArray {
    return this.form.get('userCompany') as FormArray;
  }

  ngOnInit(): void {
    this.initForm();
    this.loadGlobalLookups();
    this.setupCascadesAndWatchers();
    this.extractNavigationState();
  }

  canDeactivate(): boolean {
    if (this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }
    return !this.form.dirty;
  }

  private initForm(): void {
    this.form = this.fb.group({
      userType: ['EMPLOYEE', [Validators.required]],
      employeeId: [null],
      vendorId: [null],
      vendorTeamId: [null],
      driverId: [null],
      customerId: [null],
      name: ['', [Validators.required, Validators.maxLength(150)]],
      countryId: ['IN'],
      mobile: ['', [Validators.required, Validators.pattern('^[0-9]{10,12}$')]],
      email: ['', [Validators.required, Validators.email]],
      userId: ['', [Validators.required, Validators.maxLength(50)]],
      dob: [null],
      pwdHash: ['', [Validators.required, Validators.minLength(6)]],
      departmentId: [null, [Validators.required]],
      stateId: [null, [Validators.required]],
      cityId: [null, [Validators.required]],
      postalCodeId: [null, [Validators.required]],
      userVendor: [[]],
      userCustomer: [[]],
      userCompany: this.fb.array([]),
      isActive: [true],
    });

    // Start with 1 blank company assignment row
    this.addCompanyRow();
  }

  // ── Company Assignment FormArray Methods ────────────────────────────────────

  createCompanyGroup(companyId = '', branches: string[] = [], roles: string[] = []): FormGroup {
    return this.fb.group({
      companyId: [companyId, Validators.required],
      userBranch: [branches],
      userRole: [roles],
    });
  }

  addCompanyRow(): void {
    const group = this.createCompanyGroup();
    this.userCompanyArray.push(group);

    // Watch company selection to reload branches and roles for this company
    const index = this.userCompanyArray.length - 1;
    group.get('companyId')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((compVal) => {
      group.get('userBranch')?.setValue([]);
      group.get('userRole')?.setValue([]);
      if (compVal) {
        this.loadCompanyScopedLookups(compVal);
      }
    });
  }

  removeCompanyRow(index: number): void {
    if (this.userCompanyArray.length > 1) {
      this.userCompanyArray.removeAt(index);
    }
  }

  getBranchesForCompany(companyId: string): BranchLookupItem[] {
    return this.companyBranchesMap().get(companyId) ?? [];
  }

  getRolesForCompany(companyId: string): RoleLookupItem[] {
    return this.companyRolesMap().get(companyId) ?? [];
  }

  private loadCompanyScopedLookups(companyId: string): void {
    if (!companyId) return;

    if (!this.companyBranchesMap().has(companyId)) {
      this.usersService.getBranches(companyId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((branches) => {
        this.companyBranchesMap.update((map) => {
          const next = new Map(map);
          next.set(companyId, branches);
          return next;
        });
      });
    }

    if (!this.companyRolesMap().has(companyId)) {
      this.usersService.getRoles(companyId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((roles) => {
        this.companyRolesMap.update((map) => {
          const next = new Map(map);
          next.set(companyId, roles);
          return next;
        });
      });
    }
  }

  // ── Lookups and Watchers ────────────────────────────────────────────────────

  private loadGlobalLookups(): void {
    this.usersService.getCompanies().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((res) => {
      this.companies.set(res);
      if (res.length > 0 && this.mode() === 'add') {
        const firstCompId = res[0].id;
        if (this.userCompanyArray.length > 0 && !this.userCompanyArray.at(0).get('companyId')?.value) {
          this.userCompanyArray.at(0).get('companyId')?.setValue(firstCompId);
        }
      }
    });

    this.usersService.getDepartments().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((res) => {
      this.departments.set(res);
    });

    this.usersService.getStates().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((res) => {
      this.states.set(res);
    });

    this.usersService.getParties('VENDOR').pipe(takeUntilDestroyed(this.destroyRef)).subscribe((res) => {
      this.vendorOptions.set(res);
    });

    this.usersService.getParties('CUSTOMER').pipe(takeUntilDestroyed(this.destroyRef)).subscribe((res) => {
      this.customerOptions.set(res);
    });

    this.loadPartiesForType(this.form.get('userType')?.value);
  }

  private setupCascadesAndWatchers(): void {
    // 1. UserType conditional rules
    this.form.get('userType')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((type: UserType) => {
      this.handleUserTypeChange(type);
    });

    // 2. State ➔ City cascade
    this.form.get('stateId')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((stateId) => {
      this.form.get('cityId')?.setValue(null, { emitEvent: false });
      this.form.get('postalCodeId')?.setValue(null, { emitEvent: false });
      this.cities.set([]);
      this.postalCodes.set([]);
      if (stateId) {
        this.usersService.getCities(stateId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((cities) => {
          this.cities.set(cities);
        });
      }
    });

    // 3. City ➔ PostalCode cascade
    this.form.get('cityId')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((cityId) => {
      this.form.get('postalCodeId')?.setValue(null, { emitEvent: false });
      this.postalCodes.set([]);
      if (cityId) {
        this.usersService.getPostalCodes(cityId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((codes) => {
          this.postalCodes.set(codes);
        });
      }
    });

    // 4. Custom User ID debounce check (400ms)
    this.form.get('userId')?.valueChanges.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      filter((val) => typeof val === 'string' && val.trim().length >= 3),
      switchMap((candidate) => {
        if (this.mode() === 'edit' && candidate === this.originalUserId) {
          return [true];
        }
        this.isCheckingUserId.set(true);
        return this.usersService.checkUserIdAvailability(candidate);
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((isAvailable) => {
      this.isCheckingUserId.set(false);
      const ctrl = this.form.get('userId');
      if (!isAvailable) {
        ctrl?.setErrors({ userIdTaken: true });
        this.generateUserIdSuggestions();
      } else {
        if (ctrl?.hasError('userIdTaken')) {
          const errors = { ...ctrl.errors };
          delete errors['userIdTaken'];
          ctrl.setErrors(Object.keys(errors).length ? errors : null);
        }
      }
    });

    // 5. Name or DOB change resets suggestions
    this.form.get('name')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.userIdSuggestions.set([]);
    });
    this.form.get('dob')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.userIdSuggestions.set([]);
    });

    // 6. Party selection autofill listeners
    const partyFields = ['employeeId', 'vendorId', 'vendorTeamId', 'driverId', 'customerId'];
    partyFields.forEach((field) => {
      this.form.get(field)?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((partyId) => {
        if (partyId) {
          const type = this.form.get('userType')?.value as UserType;
          this.autofillFromParty(type, partyId);
        }
      });
    });

    // Vendor ID change filters Vendor Team
    this.form.get('vendorId')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((vId) => {
      if (this.form.get('userType')?.value === 'VENDORTEAM') {
        this.form.get('vendorTeamId')?.setValue(null);
        if (vId) {
          this.usersService.getParties('VENDORTEAM', vId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((teams) => {
            this.vendorTeamOptions.set(teams);
          });
        }
      }
    });
  }

  private handleUserTypeChange(type: UserType): void {
    // Clear all party selections
    this.form.patchValue({
      employeeId: null,
      vendorId: null,
      vendorTeamId: null,
      driverId: null,
      customerId: null,
    }, { emitEvent: false });

    // Apply strict validators per type
    this.form.get('employeeId')?.clearValidators();
    this.form.get('vendorId')?.clearValidators();
    this.form.get('vendorTeamId')?.clearValidators();
    this.form.get('driverId')?.clearValidators();
    this.form.get('customerId')?.clearValidators();

    switch (type) {
      case 'EMPLOYEE':
        this.form.get('employeeId')?.setValidators([Validators.required]);
        break;
      case 'VENDOR':
        this.form.get('vendorId')?.setValidators([Validators.required]);
        break;
      case 'VENDORTEAM':
        this.form.get('vendorId')?.setValidators([Validators.required]);
        this.form.get('vendorTeamId')?.setValidators([Validators.required]);
        break;
      case 'DRIVER':
        this.form.get('driverId')?.setValidators([Validators.required]);
        break;
      case 'CUSTOMER':
        this.form.get('customerId')?.setValidators([Validators.required]);
        break;
    }

    ['employeeId', 'vendorId', 'vendorTeamId', 'driverId', 'customerId'].forEach((f) =>
      this.form.get(f)?.updateValueAndValidity({ emitEvent: false }),
    );

    this.loadPartiesForType(type);
  }

  private loadPartiesForType(type: UserType): void {
    if (type === 'VENDORTEAM') {
      const vId = this.form.get('vendorId')?.value;
      if (vId) {
        this.usersService.getParties('VENDORTEAM', vId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((teams) => {
          this.vendorTeamOptions.set(teams);
        });
      }
      return;
    }

    this.usersService.getParties(type).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((res) => {
      this.partyOptions.set(res);
    });
  }

  private autofillFromParty(type: UserType, partyId: string): void {
    this.usersService.getPartyDetail(type, partyId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((detail) => {
      if (!detail) return;

      const patch: Record<string, any> = {};
      if (detail.name && !this.form.get('name')?.value) patch['name'] = detail.name;
      if (detail.email && !this.form.get('email')?.value) patch['email'] = detail.email;
      if (detail.mobile && !this.form.get('mobile')?.value) patch['mobile'] = detail.mobile;
      if (detail.dob && !this.form.get('dob')?.value) patch['dob'] = new Date(detail.dob);
      if (detail.departmentId && !this.form.get('departmentId')?.value) patch['departmentId'] = detail.departmentId;
      if (detail.stateId && !this.form.get('stateId')?.value) patch['stateId'] = detail.stateId;
      if (detail.cityId && !this.form.get('cityId')?.value) patch['cityId'] = detail.cityId;
      if (detail.postalCodeId && !this.form.get('postalCodeId')?.value) patch['postalCodeId'] = detail.postalCodeId;

      this.form.patchValue(patch);
    });
  }

  // ── User ID Suggestions Generator ──────────────────────────────────────────

  generateUserIdSuggestions(): void {
    const name = (this.form.get('name')?.value || '').trim();
    if (!name) return;

    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15);
    if (!slug) return;

    const dobVal = this.form.get('dob')?.value;
    const dob = dobVal ? new Date(dobVal) : new Date();
    const day = String(dob.getDate()).padStart(2, '0');
    const month = String(dob.getMonth() + 1).padStart(2, '0');
    const fullYear = String(dob.getFullYear());
    const shortYear = fullYear.slice(-2);

    const candidates = [
      `${slug}${day}${month}`,
      `${slug}${shortYear}`,
      `${slug[0] || 'u'}${day}${month}${shortYear}`,
      `${slug}${month}${day}`,
      `${slug}${fullYear}`,
      `${slug}1`,
      `${slug}2`,
    ];

    // Filter to top 3 candidates and check availability
    const uniqueCandidates = Array.from(new Set(candidates)).slice(0, 5);
    const available: string[] = [];

    // Parallel checks
    let pending = uniqueCandidates.length;
    uniqueCandidates.forEach((c) => {
      this.usersService.checkUserIdAvailability(c).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((avail) => {
        if (avail && available.length < 3) {
          available.push(c);
        }
        pending--;
        if (pending === 0 || available.length === 3) {
          this.userIdSuggestions.set(available.length > 0 ? available : [candidates[0], candidates[1], candidates[2]]);
        }
      });
    });
  }

  selectUserIdSuggestion(suggestion: string): void {
    this.form.get('userId')?.setValue(suggestion);
    this.isCustomUserId.set(false);
  }

  toggleCustomUserId(): void {
    this.isCustomUserId.set(true);
  }

  // ── Navigation State & Data Hydration ───────────────────────────────────────

  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const navState = (nav?.extras?.info ?? nav?.extras?.state) as
      | FormNavigationState<UserItem>
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as FormNavigationState<UserItem> | null;

    const state = navState ?? historyState ?? {};
    const info = (state as any).info ?? state;

    const routeId = this.route.snapshot.paramMap.get('id');
    const queryMode = this.route.snapshot.queryParamMap.get('mode') as FormNavigationMode | null;

    if (queryMode) {
      this.mode.set(queryMode);
    } else if (info.mode) {
      this.mode.set(info.mode);
    } else if (info.viewOnly) {
      this.mode.set('view');
    } else if (routeId) {
      this.mode.set('edit');
    }

    if (info.returnUrl) {
      this.returnUrl.set(info.returnUrl);
    }

    const effectiveId = routeId ?? info.id ?? (info.initialValue as any)?.id ?? null;
    if (effectiveId) {
      this.currentUserId.set(String(effectiveId));
      this.loadUserDetail(String(effectiveId), info.initialValue);
    }

    if (this.mode() === 'edit' || this.mode() === 'view') {
      // Password is not required or sent on update
      this.form.get('pwdHash')?.clearValidators();
      this.form.get('pwdHash')?.updateValueAndValidity({ emitEvent: false });
    }

    if (this.mode() === 'view') {
      this.form.disable();
    }
  }

  private loadUserDetail(id: string, fallback?: UserItem): void {
    this.usersService.getUserById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        const data = (res as any)?.data?.data ?? (res as any)?.data ?? res;
        this.patchUserData(data || fallback);
      },
      error: () => {
        if (fallback) {
          this.patchUserData(fallback);
        }
      },
    });
  }

  private patchUserData(user: UserItem): void {
    if (!user) return;

    this.originalUserId = user.userId || user.username || null;

    const patch: Record<string, any> = {
      userType: user.userType || 'EMPLOYEE',
      employeeId: user.employeeId || user.employee?.id,
      vendorId: user.vendorId || user.vendor?.id,
      vendorTeamId: user.vendorTeamId,
      driverId: user.driverId || user.driver?.id,
      customerId: user.customerId || user.customer?.id,
      name: user.name || user.fullName || '',
      countryId: user.countryId || 'IN',
      mobile: user.mobile || user.phone || '',
      email: user.email || '',
      userId: user.userId || user.username || '',
      dob: user.dob ? new Date(user.dob) : null,
      departmentId: user.departmentId || user.department?.id,
      stateId: user.stateId || user.state?.id,
      cityId: user.cityId || user.city?.id,
      postalCodeId: user.postalCodeId || user.postalCode?.id,
      userVendor: user.userVendor || [],
      userCustomer: user.userCustomer || [],
      isActive: user.isActive ?? true,
    };

    this.form.patchValue(patch);

    // Patch userCompany FormArray
    if (user.userCompany && Array.isArray(user.userCompany) && user.userCompany.length > 0) {
      this.userCompanyArray.clear();
      user.userCompany.forEach((row) => {
        const compId = row.companyId || (row as any)['company']?.id;
        const branches = Array.isArray(row.userBranch)
          ? row.userBranch.map((b: any) => (typeof b === 'object' ? b.id : b))
          : [];
        const roles = Array.isArray(row.userRole)
          ? row.userRole.map((r: any) => (typeof r === 'object' ? r.id : r))
          : [];

        this.userCompanyArray.push(this.createCompanyGroup(compId, branches, roles));
        if (compId) {
          this.loadCompanyScopedLookups(compId);
        }
      });
    }

    if (this.mode() === 'view') {
      this.form.disable();
    }
  }

  // ── Form Actions ────────────────────────────────────────────────────────────

  private buildPayload(): CreateUserPayload {
    const raw = this.form.getRawValue();
    const type = raw.userType as UserType;

    const payload: CreateUserPayload = {
      userType: type,
      name: (raw.name || '').trim(),
      email: (raw.email || '').trim(),
      userId: (raw.userId || '').trim(),
      countryId: raw.countryId,
      mobile: (raw.mobile || '').trim(),
      departmentId: raw.departmentId,
      stateId: raw.stateId,
      cityId: raw.cityId,
      postalCodeId: raw.postalCodeId,
      userVendor: raw.userVendor && raw.userVendor.length > 0 ? raw.userVendor : undefined,
      userCustomer: raw.userCustomer && raw.userCustomer.length > 0 ? raw.userCustomer : undefined,
      userCompany: (raw.userCompany as any[])
        .filter((c) => !!c.companyId)
        .map((c) => ({
          companyId: c.companyId,
          userBranch: Array.isArray(c.userBranch) ? c.userBranch : [],
          userRole: Array.isArray(c.userRole) ? c.userRole : [],
        })),
      isActive: raw.isActive ?? true,
    };

    if (raw.dob) {
      payload.dob = new Date(raw.dob).toISOString();
    }

    // Party references conditionally added
    switch (type) {
      case 'EMPLOYEE':
        payload.employeeId = raw.employeeId;
        break;
      case 'VENDOR':
        payload.vendorId = raw.vendorId;
        break;
      case 'VENDORTEAM':
        payload.vendorId = raw.vendorId;
        payload.vendorTeamId = raw.vendorTeamId;
        break;
      case 'DRIVER':
        payload.driverId = raw.driverId;
        break;
      case 'CUSTOMER':
        payload.customerId = raw.customerId;
        break;
    }

    if (this.mode() === 'add') {
      payload.pwdHash = raw.pwdHash;
    }

    return payload;
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Validation Error'),
        detail: this.translationService.translate(
          'errorMessages.fillAllFields',
          'Please fill all required fields before submitting',
        ),
      });
      return;
    }

    this.isSubmitting.set(true);
    const payload = this.buildPayload();
    const isEdit = this.mode() === 'edit' && !!this.currentUserId();

    const req$ = isEdit
      ? this.usersService.updateUser(this.currentUserId()!, payload as UpdateUserPayload)
      : this.usersService.createUser(payload);

    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.form.markAsPristine();

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail:
            res?.message ||
            this.translationService.translate(
              isEdit ? 'common.updatedSuccessfully' : 'common.createdSuccessfully',
              'User saved successfully',
            ),
        });

        void this.router.navigateByUrl(this.returnUrl());
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail:
            err?.error?.message ||
            this.translationService.translate('common.somethingWentWrong', 'Failed to save user'),
        });
      },
    });
  }

  onReset(): void {
    if (this.mode() === 'add') {
      this.form.reset({
        userType: 'EMPLOYEE',
        countryId: 'IN',
        isActive: true,
      });
      this.userCompanyArray.clear();
      this.addCompanyRow();
    } else if (this.currentUserId()) {
      this.loadUserDetail(this.currentUserId()!);
    }
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }
}
