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
import { FormFieldComponent, FormShellComponent, PhoneInputComponent } from '@/shared';
import {
  BranchLookupItem,
  CityLookupItem,
  CompanyLookupItem,
  CreateUserPayload,
  DepartmentLookupItem,
  PartyLookupItem,
  PostalCodeLookupItem,
  RoleLookupItem,
  SelectOption,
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
    PhoneInputComponent,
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
  readonly showSuggestionPanel = signal<boolean>(false);
  readonly userIdSuggestions = signal<string[]>([]);
  readonly userIdAvailabilityStatus = signal<'idle' | 'checking' | 'available' | 'taken' | 'error'>('idle');
  private suggestionsGeneratedForName: string | null = null;
  private suggestionsGeneratedForDob: string | null = null;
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

  readonly companyOptions = signal<SelectOption[]>([]);
  branchOptionsByRow: SelectOption[][] = [];
  roleOptionsByRow: SelectOption[][] = [];

  readonly departments = signal<DepartmentLookupItem[]>([]);
  readonly states = signal<StateLookupItem[]>([]);
  readonly cities = signal<CityLookupItem[]>([]);
  readonly postalCodes = signal<PostalCodeLookupItem[]>([]);
  readonly loadingCities = signal<boolean>(false);
  readonly loadingPostalCodes = signal<boolean>(false);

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
      countryId: [''],
      mobile: ['', [Validators.required]],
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
    const group = this.fb.group({
      companyId: [companyId, Validators.required],
      userBranch: [branches],
      userRole: [roles],
    });
    if (this.isReadOnly()) {
      group.disable({ emitEvent: false });
    }
    return group;
  }

  addCompanyRow(data?: any): void {
    const compId = data?.companyId || null;
    const branches = Array.isArray(data?.userBranch) ? data.userBranch : [];
    const roles = Array.isArray(data?.userRole) ? data.userRole : [];

    const group = this.createCompanyGroup(compId, branches, roles);
    this.userCompanyArray.push(group);
    this.branchOptionsByRow.push(data?.initialBranchOptions || []);
    this.roleOptionsByRow.push(data?.initialRoleOptions || []);

    const index = this.userCompanyArray.length - 1;
    this.watchCompanyRow(group);

    if (compId) {
      this.loadBranchOptions(index, branches, compId);
      this.loadRoleOptions(index, roles, compId);
    }
  }

  removeCompanyRow(index: number): void {
    if (this.isReadOnly()) return;
    if (this.userCompanyArray.length > 1) {
      this.userCompanyArray.removeAt(index);
      this.branchOptionsByRow.splice(index, 1);
      this.roleOptionsByRow.splice(index, 1);
      this.form.markAsDirty();
    }
  }

  isDuplicateCompany(companyId: string, currentIndex: number): boolean {
    return this.userCompanyArray.controls.some(
      (ctrl, i) => i !== currentIndex && ctrl.get('companyId')?.value === companyId,
    );
  }

  hasDuplicateCompanies(): boolean {
    const ids = this.userCompanyArray.controls
      .map((c) => c.get('companyId')?.value)
      .filter((id): id is string => !!id);
    return new Set(ids).size !== ids.length;
  }

  private watchCompanyRow(row: AbstractControl): void {
    row.get('companyId')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((compVal: string | null) => {
      const idx = this.userCompanyArray.controls.indexOf(row);
      if (idx === -1) return;

      if (compVal && this.isDuplicateCompany(compVal, idx)) {
        this.messageService.add({
          severity: 'warn',
          summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
          detail: this.translationService.translate(
            'errorMessages.duplicateCompany',
            'Duplicate company assignment is not allowed.',
          ),
        });
        row.get('companyId')?.setValue(null, { emitEvent: false });
        row.get('userBranch')?.setValue([], { emitEvent: false });
        row.get('userRole')?.setValue([], { emitEvent: false });
        this.branchOptionsByRow[idx] = [];
        this.roleOptionsByRow[idx] = [];
        return;
      }

      row.get('userBranch')?.setValue([], { emitEvent: false });
      row.get('userRole')?.setValue([], { emitEvent: false });
      this.branchOptionsByRow[idx] = [];
      this.roleOptionsByRow[idx] = [];

      if (compVal) {
        this.loadBranchOptions(idx, [], compVal);
        this.loadRoleOptions(idx, [], compVal);
      }
    });
  }

  loadBranchOptions(rowIndex: number, selectedValues: string[] = [], companyId?: string): void {
    if (!companyId) return;
    this.usersService.getBranches(companyId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((options) => {
      const existing = this.branchOptionsByRow[rowIndex] || [];
      const map = new Map<string, SelectOption>();
      options.forEach((opt) => map.set(opt.value, opt));
      existing.forEach((opt) => {
        if (!map.has(opt.value)) {
          map.set(opt.value, opt);
        }
      });
      this.branchOptionsByRow[rowIndex] = Array.from(map.values());
      if (selectedValues.length) {
        this.userCompanyArray.at(rowIndex)?.get('userBranch')?.setValue(selectedValues, { emitEvent: false });
      }
    });
  }

  loadRoleOptions(rowIndex: number, selectedValues: string[] = [], companyId?: string): void {
    if (!companyId) return;
    this.usersService.getRoles(companyId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((options) => {
      const existing = this.roleOptionsByRow[rowIndex] || [];
      const map = new Map<string, SelectOption>();
      options.forEach((opt) => map.set(opt.value, opt));
      existing.forEach((opt) => {
        if (!map.has(opt.value)) {
          map.set(opt.value, opt);
        }
      });
      this.roleOptionsByRow[rowIndex] = Array.from(map.values());
      if (selectedValues.length) {
        this.userCompanyArray.at(rowIndex)?.get('userRole')?.setValue(selectedValues, { emitEvent: false });
      }
    });
  }

  onBranchTypeahead(index: number, event: any): void {
    const companyId = this.userCompanyArray.at(index)?.get('companyId')?.value;
    if (!companyId) return;
    const searchTerm = event?.filter || '';
    this.usersService.getBranches(companyId, searchTerm).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((options) => {
      const selected = this.userCompanyArray.at(index)?.get('userBranch')?.value || [];
      const current = this.branchOptionsByRow[index] || [];
      const retained = current.filter((opt) => selected.includes(opt.value));
      const merged = [...retained];
      options.forEach((opt) => {
        if (!merged.some((m) => m.value === opt.value)) {
          merged.push(opt);
        }
      });
      this.branchOptionsByRow[index] = merged;
    });
  }

  onRoleTypeahead(index: number, event: any): void {
    const companyId = this.userCompanyArray.at(index)?.get('companyId')?.value;
    if (!companyId) return;
    const searchTerm = event?.filter || '';
    this.usersService.getRoles(companyId, searchTerm).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((options) => {
      const selected = this.userCompanyArray.at(index)?.get('userRole')?.value || [];
      const current = this.roleOptionsByRow[index] || [];
      const retained = current.filter((opt) => selected.includes(opt.value));
      const merged = [...retained];
      options.forEach((opt) => {
        if (!merged.some((m) => m.value === opt.value)) {
          merged.push(opt);
        }
      });
      this.roleOptionsByRow[index] = merged;
    });
  }

  onCompanyTypeahead(event: any): void {
    const searchTerm = event?.filter || '';
    this.usersService.getCompanies(searchTerm).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((options) => {
      const current = this.companyOptions();
      const merged = [...current];
      options.forEach((opt) => {
        if (!merged.some((m) => m.value === opt.value)) {
          merged.push(opt);
        }
      });
      this.companyOptions.set(merged);
    });
  }

  private ensureOption(target: { update: (fn: (val: SelectOption[]) => SelectOption[]) => void; (): SelectOption[] }, id: string | null, label: string | null): void {
    if (!id) return;
    target.update((list) => {
      if (list.some((o) => o.value === id)) return list;
      return [...list, { label: label || id, value: id }];
    });
  }

  // ── Lookups and Watchers ────────────────────────────────────────────────────

  private loadGlobalLookups(): void {
    this.usersService.getCompanies().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((res) => {
      this.companyOptions.set(res);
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
        this.loadingCities.set(true);
        this.usersService.getCities(stateId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (cities) => {
            this.loadingCities.set(false);
            this.cities.set(cities || []);
          },
          error: () => this.loadingCities.set(false),
        });
      }
    });

    // 3. City ➔ PostalCode cascade
    this.form.get('cityId')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((cityId) => {
      this.form.get('postalCodeId')?.setValue(null, { emitEvent: false });
      this.postalCodes.set([]);
      if (cityId) {
        this.loadingPostalCodes.set(true);
        this.usersService.getPostalCodes(cityId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (codes) => {
            this.loadingPostalCodes.set(false);
            this.postalCodes.set(codes || []);
          },
          error: () => this.loadingPostalCodes.set(false),
        });
      }
    });

    // 4. Custom User ID debounce check (350ms)
    this.form.get('userId')?.valueChanges.pipe(
      debounceTime(350),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((val) => {
      if (!this.isCustomUserId() || this.mode() === 'view') return;
      const candidate = typeof val === 'string' ? val.trim() : '';
      if (!candidate) {
        this.userIdAvailabilityStatus.set('idle');
        return;
      }
      if (candidate.length >= 3) {
        this.verifyCustomUserIdAvailability(candidate);
      }
    });

    // 5. Name or DOB change invalidates suggestions
    this.form.get('name')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.userIdSuggestions.set([]);
      this.suggestionsGeneratedForName = null;
      if (!this.isCustomUserId() && this.mode() === 'add') {
        this.form.get('userId')?.setValue('', { emitEvent: false });
        this.userIdAvailabilityStatus.set('idle');
      }
    });

    this.form.get('dob')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.userIdSuggestions.set([]);
      this.suggestionsGeneratedForDob = null;
      if (!this.isCustomUserId() && this.mode() === 'add') {
        this.form.get('userId')?.setValue('', { emitEvent: false });
        this.userIdAvailabilityStatus.set('idle');
      }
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

      const targetStateId = detail.stateId && !this.form.get('stateId')?.value ? detail.stateId : null;
      const targetCityId = detail.cityId && !this.form.get('cityId')?.value ? detail.cityId : null;
      const targetPostalCodeId = detail.postalCodeId && !this.form.get('postalCodeId')?.value ? detail.postalCodeId : null;

      if (targetStateId) patch['stateId'] = targetStateId;
      if (targetCityId) patch['cityId'] = targetCityId;
      if (targetPostalCodeId) patch['postalCodeId'] = targetPostalCodeId;

      if (targetStateId) {
        this.loadingCities.set(true);
        this.usersService.getCities(targetStateId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (cities) => {
            this.loadingCities.set(false);
            this.cities.set(cities || []);
            if (targetCityId) {
              this.loadingPostalCodes.set(true);
              this.usersService.getPostalCodes(targetCityId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
                next: (postals) => {
                  this.loadingPostalCodes.set(false);
                  this.postalCodes.set(postals || []);
                },
                error: () => this.loadingPostalCodes.set(false),
              });
            }
          },
          error: () => this.loadingCities.set(false),
        });
      }

      this.form.patchValue(patch, { emitEvent: false });
    });
  }

  // ── User ID Suggestions & Availability Management ─────────────────────────

  onUserIdFocus(): void {
    if (this.isReadOnly()) return;
    if (this.isCustomUserId()) return;

    this.showSuggestionPanel.set(true);

    const name = (this.form.get('name')?.value || '').trim();
    const dob = this.form.get('dob')?.value ? new Date(this.form.get('dob')?.value).toISOString() : '';

    const isDirty =
      this.suggestionsGeneratedForName !== name ||
      this.suggestionsGeneratedForDob !== dob;

    if (name && (this.userIdSuggestions().length === 0 || isDirty)) {
      this.generateUserIdSuggestions();
    }
  }

  onUserIdBlur(): void {
    // Delay closing panel slightly so clicks on suggestion buttons register
    setTimeout(() => {
      this.showSuggestionPanel.set(false);
    }, 250);

    if (this.isCustomUserId() && !this.isReadOnly()) {
      const candidate = (this.form.get('userId')?.value || '').trim();
      if (candidate) {
        if (this.mode() === 'edit' && candidate === this.originalUserId) {
          this.userIdAvailabilityStatus.set('available');
          this.clearUserIdErrors();
          return;
        }
        if (this.userIdAvailabilityStatus() !== 'available') {
          this.verifyCustomUserIdAvailability(candidate);
        }
      }
    }
  }

  generateUserIdSuggestions(): void {
    const name = (this.form.get('name')?.value || '').trim();
    if (!name) {
      this.userIdSuggestions.set([]);
      return;
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'user';
    const words: string[] = name.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
    const initials = words.length > 1 ? words.map((w: string) => w[0]).join('').slice(0, 5) : slug.slice(0, 2);

    const dobVal = this.form.get('dob')?.value;
    const d = dobVal ? new Date(dobVal) : null;
    const hasValidDob = d !== null && !isNaN(d.getTime());

    let candidates: string[] = [];
    if (hasValidDob) {
      const DD = String(d!.getDate()).padStart(2, '0');
      const MM = String(d!.getMonth() + 1).padStart(2, '0');
      const YYYY = String(d!.getFullYear());
      const YY = YYYY.slice(-2);
      candidates = [
        `${slug}${DD}${MM}`,
        `${slug}${YY}`,
        `${initials}${DD}${MM}${YY}`,
        `${slug}${MM}${DD}`,
        `${slug}${YYYY}`,
      ];
    } else {
      candidates = [
        `${slug}`,
        `${slug}1`,
        `${slug}01`,
        `${initials}${slug.slice(0, 10)}`,
        `${slug}99`,
        `${slug}100`,
        `${slug}2`,
      ];
    }

    // Deduplicate and filter minimum length
    const uniqueCandidates = Array.from(new Set(candidates.filter((c) => !!c && c.length >= 3)));

    this.suggestionsGeneratedForName = name;
    this.suggestionsGeneratedForDob = hasValidDob ? d!.toISOString() : '';
    this.isCheckingUserId.set(true);
    this.userIdAvailabilityStatus.set('checking');

    this.searchAvailableCandidates(uniqueCandidates, slug);
  }

  private searchAvailableCandidates(initialQueue: string[], slug: string): void {
    const queue = [...initialQueue];
    const available: string[] = [];
    const checked = new Set<string>();
    const MAX_CHECKS = 10;
    let checkCount = 0;
    let suffixCounter = 1;

    const checkNext = () => {
      if (available.length >= 3 || checkCount >= MAX_CHECKS || queue.length === 0) {
        this.isCheckingUserId.set(false);
        this.userIdSuggestions.set(available);

        if (available.length > 0 && !this.isCustomUserId()) {
          // Initially select the first available suggestion
          const first = available[0];
          this.form.get('userId')?.setValue(first);
          this.userIdAvailabilityStatus.set('available');
          this.clearUserIdErrors();
        } else if (available.length === 0) {
          this.userIdAvailabilityStatus.set('idle');
        }
        return;
      }

      const candidate = queue.shift()!;
      if (checked.has(candidate)) {
        checkNext();
        return;
      }

      checked.add(candidate);
      checkCount++;

      if (this.mode() === 'edit' && candidate === this.originalUserId) {
        available.push(candidate);
        checkNext();
        return;
      }

      this.usersService
        .checkUserIdAvailability(candidate)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (isAvail) => {
            if (isAvail) {
              available.push(candidate);
            } else {
              // Try numbered suffix on conflict
              if (queue.length < MAX_CHECKS) {
                queue.push(`${slug}${suffixCounter++}`);
              }
            }
            checkNext();
          },
          error: () => {
            // Do not silently treat error as available
            this.isCheckingUserId.set(false);
            this.userIdAvailabilityStatus.set('error');
            const ctrl = this.form.get('userId');
            ctrl?.setErrors({ ...ctrl?.errors, userIdCheckFailed: true });
          },
        });
    };

    checkNext();
  }

  selectUserIdSuggestion(suggestion: string): void {
    this.form.get('userId')?.setValue(suggestion);
    this.isCustomUserId.set(false);
    this.userIdAvailabilityStatus.set('available');
    this.clearUserIdErrors();
    this.showSuggestionPanel.set(false);
  }

  customizeUserId(): void {
    this.isCustomUserId.set(true);
    this.showSuggestionPanel.set(false);
    const currentVal = (this.form.get('userId')?.value || '').trim();
    if (this.userIdSuggestions().includes(currentVal)) {
      this.form.get('userId')?.setValue('');
      this.userIdAvailabilityStatus.set('idle');
    }
    setTimeout(() => {
      const inputEl = document.getElementById('userId') as HTMLInputElement | null;
      inputEl?.focus();
    }, 50);
  }

  toggleUseSuggested(): void {
    this.isCustomUserId.set(false);
    this.showSuggestionPanel.set(true);
    if (this.userIdSuggestions().length > 0) {
      this.form.get('userId')?.setValue(this.userIdSuggestions()[0]);
      this.userIdAvailabilityStatus.set('available');
      this.clearUserIdErrors();
    } else {
      this.generateUserIdSuggestions();
    }
  }

  verifyCustomUserIdAvailability(candidate: string): void {
    if (!candidate) return;

    if (this.mode() === 'edit' && candidate === this.originalUserId) {
      this.userIdAvailabilityStatus.set('available');
      this.isCheckingUserId.set(false);
      this.clearUserIdErrors();
      return;
    }

    this.isCheckingUserId.set(true);
    this.userIdAvailabilityStatus.set('checking');

    this.usersService
      .checkUserIdAvailability(candidate)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (isAvailable) => {
          this.isCheckingUserId.set(false);
          const ctrl = this.form.get('userId');
          if (!ctrl) return;

          if (isAvailable) {
            this.userIdAvailabilityStatus.set('available');
            this.clearUserIdErrors();
          } else {
            this.userIdAvailabilityStatus.set('taken');
            ctrl.setErrors({ ...ctrl.errors, userIdTaken: true });
          }
        },
        error: () => {
          this.isCheckingUserId.set(false);
          this.userIdAvailabilityStatus.set('error');
          const ctrl = this.form.get('userId');
          if (ctrl) {
            ctrl.setErrors({ ...ctrl.errors, userIdCheckFailed: true });
          }
        },
      });
  }

  private clearUserIdErrors(): void {
    const ctrl = this.form.get('userId');
    if (ctrl?.errors) {
      const errors = { ...ctrl.errors };
      delete errors['userIdTaken'];
      delete errors['userIdCheckFailed'];
      ctrl.setErrors(Object.keys(errors).length ? errors : null);
    }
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
    if (this.originalUserId) {
      this.isCustomUserId.set(true);
      this.userIdAvailabilityStatus.set('available');
    }

    const stateId = user.stateId || user.state?.id;
    const cityId = user.cityId || user.city?.id;
    const postalCodeId = user.postalCodeId || user.postalCode?.id;

    const userVendor = Array.isArray(user.userVendor)
      ? user.userVendor
          .map((v: any) => (typeof v === 'object' ? (v.vendorId || v.vendor?.id || v.id) : v))
          .filter(Boolean)
      : [];

    const userCustomer = Array.isArray(user.userCustomer)
      ? user.userCustomer
          .map((c: any) => (typeof c === 'object' ? (c.customerId || c.customer?.id || c.id) : c))
          .filter(Boolean)
      : [];

    const patch: Record<string, any> = {
      userType: user.userType || 'EMPLOYEE',
      employeeId: user.employeeId || user.employee?.id,
      vendorId: user.vendorId || user.vendor?.id,
      vendorTeamId: user.vendorTeamId,
      driverId: user.driverId || user.driver?.id,
      customerId: user.customerId || user.customer?.id,
      name: user.name || user.fullName || '',
      countryId: user.countryId || '',
      mobile: user.mobile || user.phone || '',
      email: user.email || '',
      userId: user.userId || user.username || '',
      dob: user.dob ? new Date(user.dob) : null,
      departmentId: user.departmentId || user.department?.id,
      stateId,
      cityId,
      postalCodeId,
      userVendor,
      userCustomer,
      isActive: user.isActive ?? true,
    };

    // Seed state in states list if present but not yet loaded
    if (stateId && user.state) {
      const stateName = user.state.nameCode || user.state.name || '';
      if (!this.states().some((s) => s.id === stateId)) {
        this.states.update((list) => [...list, { id: stateId, name: stateName, stateCode: user.state.stateCode || '' }]);
      }
    }

    // Preload cascaded dropdowns and seed existing options if necessary
    if (stateId) {
      this.loadingCities.set(true);
      this.usersService.getCities(stateId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (cities) => {
          this.loadingCities.set(false);
          let currentCities = [...(cities || [])];
          if (cityId && user.city && !currentCities.some((c) => c.id === cityId)) {
            currentCities.push({
              id: cityId,
              name: user.city.name || user.city.nameCode || '',
              nameCode: user.city.nameCode || user.city.name || '',
            });
          }
          this.cities.set(currentCities);

          if (cityId) {
            this.loadingPostalCodes.set(true);
            this.usersService.getPostalCodes(cityId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
              next: (codes) => {
                this.loadingPostalCodes.set(false);
                let currentCodes = [...(codes || [])];
                if (postalCodeId && !currentCodes.some((p) => p.id === postalCodeId)) {
                  const pCode = user.postalCode?.code || '';
                  const pArea = user.postalCode?.area?.name || user.postalCode?.areaName || '';
                  currentCodes.push({
                    id: postalCodeId,
                    code: pCode,
                    name: pArea ? `${pCode} - ${pArea}` : pCode || String(postalCodeId),
                    cityId,
                  });
                }
                this.postalCodes.set(currentCodes);
              },
              error: () => this.loadingPostalCodes.set(false),
            });
          }
        },
        error: () => this.loadingCities.set(false),
      });
    }

    // emitEvent: false prevents stateId / cityId valueChanges from clearing values!
    this.form.patchValue(patch, { emitEvent: false });

    // Patch userCompany FormArray
    if (user.userCompany && Array.isArray(user.userCompany) && user.userCompany.length > 0) {
      this.userCompanyArray.clear();
      this.branchOptionsByRow = [];
      this.roleOptionsByRow = [];
      user.userCompany.forEach((row) => {
        const compId = row.companyId || (row as any)['company']?.id;
        const branchList = Array.isArray(row.userBranch) ? row.userBranch : [];
        const roleList = Array.isArray(row.userRole) ? row.userRole : [];

        const branchIds = branchList
          .map((b: any) => (typeof b === 'object' ? (b.branchId || b.branch?.id || b.id) : b))
          .filter(Boolean);
        const roleIds = roleList
          .map((r: any) => (typeof r === 'object' ? (r.roleId || r.role?.id || r.id) : r))
          .filter(Boolean);

        const initialBranchOptions: SelectOption[] = branchList
          .map((b: any) => ({
            label: b.branch?.nameCode || b.branch?.branchName || b.branch?.name || b.branchId || b,
            value: typeof b === 'object' ? (b.branchId || b.branch?.id || b.id) : b,
            data: b.branch || b,
          }))
          .filter((o) => !!o.value);

        const initialRoleOptions: SelectOption[] = roleList
          .map((r: any) => ({
            label: r.role?.nameCode || r.role?.roleName || r.role?.name || r.roleId || r,
            value: typeof r === 'object' ? (r.roleId || r.role?.id || r.id) : r,
            data: r.role || r,
          }))
          .filter((o) => !!o.value);

        if (compId) {
          const compLabel = (row as any)['company']?.nameCode || (row as any)['company']?.name;
          this.ensureOption(this.companyOptions, compId, compLabel);
        }

        this.addCompanyRow({
          companyId: compId,
          userBranch: branchIds,
          userRole: roleIds,
          initialBranchOptions,
          initialRoleOptions,
        });
      });
    }

    if (this.isReadOnly()) {
      this.form.disable({ emitEvent: false });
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

  onSubmit(andExit: boolean = false): void {
    const userIdCtrl = this.form.get('userId');
    const userIdVal = (userIdCtrl?.value || '').trim();

    if (!userIdVal) {
      userIdCtrl?.setErrors({ required: true });
      userIdCtrl?.markAsTouched();
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Validation Required'),
        detail: this.translationService.translate('errorMessages.required', '{field} is required', {
          field: this.translationService.translate('label.userId', 'User ID'),
        }),
      });
      return;
    }

    if (this.isCheckingUserId()) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Validation in Progress'),
        detail: this.translationService.translate('label.checkingAvailability', 'Checking availability...'),
      });
      return;
    }

    if (userIdCtrl?.hasError('userIdTaken') || this.userIdAvailabilityStatus() === 'taken') {
      userIdCtrl?.setErrors({ ...userIdCtrl.errors, userIdTaken: true });
      userIdCtrl?.markAsTouched();
      this.messageService.add({
        severity: 'error',
        summary: this.translationService.translate('dialogs.errorTitle', 'Validation Error'),
        detail: this.translationService.translate(
          'errorMessages.userIdTaken',
          'This User ID is already taken. Please choose another.',
        ),
      });
      return;
    }

    if (userIdCtrl?.hasError('userIdCheckFailed') || this.userIdAvailabilityStatus() === 'error') {
      userIdCtrl?.setErrors({ ...userIdCtrl.errors, userIdCheckFailed: true });
      userIdCtrl?.markAsTouched();
      this.messageService.add({
        severity: 'error',
        summary: this.translationService.translate('dialogs.errorTitle', 'Validation Error'),
        detail: this.translationService.translate(
          'errorMessages.userIdCheckFailed',
          'Unable to verify User ID availability. Please try again.',
        ),
      });
      return;
    }

    if (this.mode() === 'add' && this.userIdAvailabilityStatus() !== 'available') {
      userIdCtrl?.markAsTouched();
      this.verifyCustomUserIdAvailability(userIdVal);
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Verification Required'),
        detail: this.translationService.translate('label.checkingAvailability', 'Checking User ID availability...'),
      });
      return;
    }

    if (this.hasDuplicateCompanies()) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Validation Error'),
        detail: this.translationService.translate(
          'errorMessages.duplicateCompany',
          'Duplicate company assignment is not allowed.',
        ),
      });
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.userCompanyArray.controls.forEach((c) => c.markAllAsTouched());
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

        if (andExit) {
          void this.router.navigateByUrl(this.returnUrl());
        } else if (!isEdit) {
          const createdId = (res as any)?.data?.id || (res as any)?.data?.data?.id || (res as any)?.id;
          if (createdId) {
            void this.router.navigate(['/settings/users/form', createdId], {
              queryParams: { mode: 'edit' },
            });
          }
        }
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
        countryId: '',
        isActive: true,
      });
      this.userCompanyArray.clear();
      this.branchOptionsByRow = [];
      this.roleOptionsByRow = [];
      this.addCompanyRow();
    } else if (this.currentUserId()) {
      this.loadUserDetail(this.currentUserId()!);
    }
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }
}
