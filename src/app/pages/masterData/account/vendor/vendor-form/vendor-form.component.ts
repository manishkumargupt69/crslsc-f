import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  AbstractControl
} from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { PasswordModule } from 'primeng/password';

import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import { MobileCountryInputComponent } from '@/shared/components/mobile-country-input/mobile-country-input.component';

import { AccountService } from '../../account.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import {
  QUICK_CODE_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  STATE_ENDPOINTS,
  CITY_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  ROLE_ENDPOINTS,
  LOCATION_ENDPOINTS,
  ACCOUNT_MASTER_ENDPOINTS,
  PAYMENT_TERMS_ENDPOINTS
} from '@/apiEndPoint';

export interface VendorBankDetail {
  id?: string;
  bankNameId: string;
  bankNameLabel?: string;
  ifscCode: string;
  accountNumber: string;
  branchName: string;
}

export interface VendorBranch {
  id?: string;
  branchName: string;
  contactPerson?: string;
  email: string;
  mobile: string;
  stateId: string;
  stateLabel?: string;
  stateCode?: string;
  gstNo?: string;
  gstVerified: boolean;
}

@Component({
  selector: 'app-vendor-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    CheckboxModule,
    ButtonModule,
    TableModule,
    TooltipModule,
    PasswordModule,
    LazyDropdownComponent,
    LazyMultiselectDropdownComponent,
    MobileCountryInputComponent
  ],
  templateUrl: './vendor-form.component.html',
  styleUrl: './vendor-form.component.scss'
})
export class VendorFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly accountService = inject(AccountService);
  private readonly utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private readonly destroy$ = new Subject<void>();
  private readonly navigationInfo: any;

  form!: FormGroup;
  bankForm!: FormGroup;
  branchForm!: FormGroup;

  isEditMode = false;
  isViewMode = false;
  isSubmitting = false;
  showSubmitButton = true;
  editId: string | null = null;
  readonly returnUrl = '/masterData/account/vendor';

  // Bank details & Vendor branches state
  bankDetailsList: VendorBankDetail[] = [];
  vendorBranchesList: VendorBranch[] = [];
  isBankFormOpen = false;
  editingBankIndex: number | null = null;
  isBranchFormOpen = false;
  editingBranchIndex: number | null = null;
  bankDetailsError = false;

  // Selected Option Data for Lazy Dropdowns (prevents blank display before search)
  selectedVendorTypesData: any[] = [];
  selectedAssociatedBranchesData: any[] = [];
  selectedAccountData: any = null;
  selectedPaymentTermData: any = null;
  selectedRoleData: any = null;
  selectedCountryData: any = null;
  selectedStateData: any = null;
  selectedCityData: any = null;
  selectedPostalCodeData: any = null;
  selectedVendorRatingData: any = null;

  // Sub-form selected options
  selectedBankOptionData: any = null;
  selectedBranchStateOptionData: any = null;

  // Endpoints & Payloads
  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly countryEndpoint = COUNTRY_ENDPOINTS.GET_ALL;
  readonly stateEndpoint = STATE_ENDPOINTS.GET_ALL;
  readonly cityEndpoint = CITY_ENDPOINTS.GET_ALL;
  readonly postalCodeEndpoint = POSTALCODE_ENDPOINTS.GET_ALL;
  readonly roleEndpoint = ROLE_ENDPOINTS.GET_ALL;
  readonly locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  readonly accountMasterEndpoint = ACCOUNT_MASTER_ENDPOINTS.GET_ALL;
  readonly paymentTermEndpoint = PAYMENT_TERMS_ENDPOINTS.GET_ALL;

  readonly vendorTypesPayload = {
    filters: { codeType: 'VendorType' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly bankPayload = {
    filters: { codeType: 'Bank' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly vendorRatingPayload = {
    filters: { codeType: 'VendorRating' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly countryPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  readonly branchStatePayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: {
      nameCode: true,
      id: true,
      stateCode: true
    }
  };

  statePayload: any = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: {
      nameCode: true,
      id: true,
      stateCode: true
    }
  };

  cityPayload: any = {
    sortBy: 'name',
    sortOrder: 'asc'
  };

  postalCodePayload: any = {
    include: { area: { orderBy: { code: 'asc' } } },
    sortBy: ''
  };

  readonly rolePayload = {
    select: { nameCode: true, id: true },
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  readonly associatedBranchesPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  readonly accountMasterPayload = {
    page: 1,
    limit: 50,
    sortBy: 'accountLedgerName',
    sortOrder: 'asc'
  };

  readonly paymentTermPayload = {
    sortBy: 'name',
    sortOrder: 'asc'
  };

  readonly postalCodeResponseTransform = (response: any) => {
    const areas = response.data?.data?.flatMap((p: any) => p?.area || []) || [];
    return areas.sort((a: { code: string }, b: { code: string }) =>
      a.code.localeCompare(b.code)
    );
  };

  private isHydrating = false;

  constructor() {
    const currentNav = this.router.getCurrentNavigation();
    this.navigationInfo =
      currentNav?.extras?.info ||
      window.history.state?.info ||
      window.history.state ||
      {};
  }

  ngOnInit(): void {
    this.determineModeAndId();
    this.buildMainForm();
    this.buildBankForm();
    this.buildBranchForm();
    this.setupFieldListeners();

    if (this.editId) {
      this.loadVendorDetail(this.editId);
    } else if (this.navigationInfo.initialValue && Object.keys(this.navigationInfo.initialValue).length > 0) {
      this.patchDetailData(this.navigationInfo.initialValue);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private determineModeAndId(): void {
    const info = this.navigationInfo || {};
    this.isViewMode = !!info.viewOnly;
    this.showSubmitButton = info.options?.showSubmitButton !== undefined
      ? !!info.options.showSubmitButton
      : true;


    const paramId = this.activatedRoute.snapshot.paramMap.get('id');
    const queryMode = this.activatedRoute.snapshot.queryParamMap.get('mode');
    if (queryMode === 'view') {
      this.isViewMode = true;
    }

    this.editId = paramId || info.initialValue?.id || null;
    this.isEditMode = !!this.editId;
  }

  private buildMainForm(): void {
    this.form = this.fb.group({
      autoCodeGenerated: [true],
      code: [''],
      name: ['', [Validators.required, Validators.pattern('^[A-Za-z0-9\\s&.,-]+$')]],
      vendorTypes: [[], [Validators.required]],
      contactPerson: ['', [Validators.required, Validators.pattern('^[A-Za-z\\s]+$')]],
      mobile: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      accountId: [null],
      paymentTermId: [null, [Validators.required]],
      associatedBranches: [[], [Validators.required]],
      teamPassword: [''],
      roleId: [null, [Validators.required]],

      // Address
      address1: ['', [Validators.required]],
      address2: [''],
      countryId: [null, [Validators.required]],
      stateId: [null, [Validators.required]],
      cityId: [null, [Validators.required]],
      postalCodeId: [null, [Validators.required]],

      // Tax & Registration Details
      panVerified: [false],
      panHolderName: [''],
      panNo: ['', [Validators.required, Validators.pattern('^[A-Z]{5}[0-9]{4}[A-Z]{1}$')]],
      tanNo: ['', [Validators.required, Validators.pattern('^[A-Z]{4}[0-9]{5}[A-Z]{1}$')]],
      aadharPanLinked: [false],
      vendorRatingId: [null],
      tdsApplicable: [false]
    });
  }

  private buildBankForm(): void {
    this.bankForm = this.fb.group({
      bankNameId: [null, [Validators.required]],
      ifscCode: ['', [Validators.required, Validators.pattern('^[A-Z]{4}0[A-Z0-9]{6}$')]],
      accountNumber: ['', [Validators.required, Validators.pattern('^[0-9]{9,18}$')]],
      branchName: ['', [Validators.required]]
    });
  }

  private buildBranchForm(): void {
    this.branchForm = this.fb.group({
      branchName: ['', [Validators.required]],
      contactPerson: [''],
      email: ['', [Validators.required, Validators.pattern('^(?![.])[a-zA-Z0-9._%+-]+(?<![.])@[a-zA-Z0-9-]+(\\.[a-zA-Z0-9-]+)*\\.[a-zA-Z]{2,}$')]],
      mobile: ['', [Validators.required, Validators.pattern('^[6-9]\\d{9}$')]],
      stateId: [null, [Validators.required]],
      gstNo: ['', [Validators.pattern('^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$')]],
      gstVerified: [false]
    });
  }

  private setupFieldListeners(): void {
    // 1. autoCodeGenerated toggle
    this.form.get('autoCodeGenerated')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((auto) => {
        const codeCtrl = this.form.get('code');
        if (auto) {
          codeCtrl?.clearValidators();
          codeCtrl?.setValue('');
        } else {
          codeCtrl?.setValidators([Validators.required]);
        }
        codeCtrl?.updateValueAndValidity();
        this.cdr.markForCheck();
      });

    // 2. Country -> State dependency
    this.form.get('countryId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((countryId) => {
        if (!this.isHydrating) {
          this.form.get('stateId')?.setValue(null);
          this.form.get('cityId')?.setValue(null);
          this.form.get('postalCodeId')?.setValue(null);
          this.selectedStateData = null;
          this.selectedCityData = null;
          this.selectedPostalCodeData = null;
        }
        this.statePayload = {
          sortBy: 'nameCode',
          sortOrder: 'asc',
          filters: countryId ? { countryId: { equals: countryId } } : {},
          select: {
            nameCode: true,
            id: true,
            stateCode: true
          }
        };
        this.cdr.markForCheck();
      });

    // 3. State -> City dependency
    this.form.get('stateId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((stateId) => {
        if (!this.isHydrating) {
          this.form.get('cityId')?.setValue(null);
          this.form.get('postalCodeId')?.setValue(null);
          this.selectedCityData = null;
          this.selectedPostalCodeData = null;
        }
        this.cityPayload = {
          sortBy: 'name',
          sortOrder: 'asc',
          filters: stateId ? { stateId: { equals: stateId } } : {}
        };
        this.cdr.markForCheck();
      });

    // 4. City -> Postal Code dependency
    this.form.get('cityId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((cityId) => {
        if (!this.isHydrating) {
          this.form.get('postalCodeId')?.setValue(null);
          this.selectedPostalCodeData = null;
        }
        this.postalCodePayload = {
          include: { area: { orderBy: { code: 'asc' } } },
          sortBy: '',
          filters: cityId ? { cityId: { equals: cityId } } : {}
        };
        this.cdr.markForCheck();
      });

    // 5. PAN change triggers GST update in open branch form AND all saved branch rows
    this.form.get('panNo')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((panVal) => {
        const pan = (panVal || '').trim().toUpperCase();

        // 1. If branch sub-form is currently open, refresh its gstNo with new PAN
        if (this.isBranchFormOpen && this.selectedBranchStateOptionData?.stateCode) {
          const currentGst = this.branchForm.get('gstNo')?.value || '';
          const updatedGst = this.syncGstPan(this.selectedBranchStateOptionData.stateCode, pan, currentGst);
          this.branchForm.get('gstNo')?.setValue(updatedGst, { emitEvent: false });
        }

        // 2. Also update all saved branches in the table
        if (this.vendorBranchesList.length > 0) {
          this.vendorBranchesList.forEach((branch) => {
            if (branch.stateCode && branch.gstNo) {
              branch.gstNo = this.syncGstPan(branch.stateCode, pan, branch.gstNo);
            }
          });
        }
        this.cdr.markForCheck();
      });
  }

  private loadVendorDetail(id: string): void {
    const payload = {
      include: {
        company: { select: { nameCode: true } },
        postalCode: { select: { code: true } },
        state: { select: { nameCode: true, stateCode: true } },
        city: { select: { name: true } },
        country: { select: { nameCode: true } },
        vendorTypes: {
          include: {
            type: { select: { codeValue: true } }
          }
        },
        associatedBranches: {
          include: { branch: { select: { nameCode: true } } }
        },
        status: { select: { codeValue: true } },
        vendorRating: { select: { codeValue: true } },
        vendorBranches: {
          include: {
            state: { select: { nameCode: true, stateCode: true } }
          }
        },
        bankDetails: {
          include: {
            bankName: { select: { codeValue: true } }
          }
        },
        account: { select: { accountLedgerName: true } },
        paymentTerm: { select: { name: true } },
        role: { select: { nameCode: true } }
      }
    };

    this.accountService.detailVendor(id, payload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || res;
        this.patchDetailData(data);
      },
      error: (err: any) => {
        console.error('Error fetching vendor details', err);
        if (this.navigationInfo.initialValue) {
          this.patchDetailData(this.navigationInfo.initialValue);
        } else {
          this.utilityService.showError(this.t('errorMessages.failedToLoadVendor', 'Failed to load vendor details'));
        }
      }
    });
  }

  private patchDetailData(data: any): void {
    if (!data) return;
    this.isHydrating = true;

    // Seed lazy dropdown data
    this.selectedVendorTypesData = (data.vendorTypes || []).map((vt: any) => ({
      id: vt.typeId,
      codeValue: vt.type?.codeValue || vt.codeValue || vt.typeId
    }));
    const vendorTypeIds = (data.vendorTypes || []).map((vt: any) => vt.typeId || vt.id);

    this.selectedAssociatedBranchesData = (data.associatedBranches || []).map((ab: any) => ({
      id: ab.branchId,
      nameCode: ab.branch?.nameCode || ab.nameCode || ab.branchId
    }));
    const branchIds = (data.associatedBranches || []).map((ab: any) => ab.branchId || ab.id);

    this.selectedAccountData = data.account
      ? { id: data.accountId, accountLedgerName: data.account.accountLedgerName }
      : (data.accountId ? { id: data.accountId, accountLedgerName: data.accountLedgerName } : null);

    this.selectedPaymentTermData = data.paymentTerm
      ? { id: data.paymentTermId, name: data.paymentTerm.name }
      : (data.paymentTermId ? { id: data.paymentTermId, name: data.paymentTermName } : null);

    this.selectedRoleData = data.role
      ? { id: data.roleId, nameCode: data.role.nameCode }
      : (data.roleId ? { id: data.roleId, nameCode: data.roleNameCode } : null);

    this.selectedCountryData = data.country
      ? { id: data.countryId, nameCode: data.country.nameCode }
      : (data.countryId ? { id: data.countryId, nameCode: data.countryNameCode } : null);

    this.selectedStateData = data.state
      ? { id: data.stateId, nameCode: data.state.nameCode, stateCode: data.state.stateCode }
      : (data.stateId ? { id: data.stateId, nameCode: data.stateNameCode } : null);

    this.selectedCityData = data.city
      ? { id: data.cityId, name: data.city.name }
      : (data.cityId ? { id: data.cityId, name: data.cityName } : null);

    this.selectedPostalCodeData = data.postalCode
      ? { id: data.postalCodeId, code: data.postalCode.code }
      : (data.postalCodeId ? { id: data.postalCodeId, code: data.postalCodeValue } : null);

    this.selectedVendorRatingData = data.vendorRating
      ? { id: data.vendorRatingId, codeValue: data.vendorRating.codeValue }
      : (data.vendorRatingId ? { id: data.vendorRatingId, codeValue: data.vendorRatingValue } : null);

    // Update cascading payloads
    if (data.countryId) {
      this.statePayload = {
        sortBy: 'nameCode',
        sortOrder: 'asc',
        filters: { countryId: { equals: data.countryId } },
        select: {
          nameCode: true,
          id: true,
          stateCode: true
        }
      };
    }
    if (data.stateId) {
      this.cityPayload = {
        sortBy: 'name',
        sortOrder: 'asc',
        filters: { stateId: { equals: data.stateId } }
      };
    }
    if (data.cityId) {
      this.postalCodePayload = {
        include: { area: { orderBy: { code: 'asc' } } },
        sortBy: '',
        filters: { cityId: { equals: data.cityId } }
      };
    }

    const autoCode = data.autoCodeGenerated ?? (data.code ? false : true);
    this.form.patchValue({
      autoCodeGenerated: autoCode,
      code: data.code || '',
      name: data.name || '',
      vendorTypes: vendorTypeIds,
      contactPerson: data.contactPerson || '',
      mobile: data.mobile || '',
      email: data.email || '',
      accountId: data.accountId || null,
      paymentTermId: data.paymentTermId || null,
      associatedBranches: branchIds,
      teamPassword: data.teamPassword || '',
      roleId: data.roleId || null,

      address1: data.address1 || '',
      address2: data.address2 || '',
      countryId: data.countryId || null,
      stateId: data.stateId || null,
      cityId: data.cityId || null,
      postalCodeId: data.postalCodeId || null,

      panVerified: !!data.panVerified,
      panHolderName: data.panHolderName || '',
      panNo: data.panNo || '',
      tanNo: data.tanNo || '',
      aadharPanLinked: !!data.aadharPanLinked,
      vendorRatingId: data.vendorRatingId || null,
      tdsApplicable: !!data.tdsApplicable
    });

    // Populate bank details list
    this.bankDetailsList = (data.bankDetails || []).map((b: any) => ({
      id: b.id,
      bankNameId: b.bankNameId,
      bankNameLabel: b.bankName?.codeValue || b.bankNameLabel || '',
      ifscCode: b.ifscCode || '',
      accountNumber: b.accountNumber || '',
      branchName: b.branchName || ''
    }));

    // Populate vendor branches list
    this.vendorBranchesList = (data.vendorBranches || []).map((v: any) => {
      const gst = (v.gstNo || '').trim().toUpperCase();
      const sc = v.state?.stateCode || v.stateCode || (gst.length >= 2 ? gst.substring(0, 2) : '');
      return {
        id: v.id,
        branchName: v.branchName || '',
        contactPerson: v.contactPerson || '',
        email: v.email || '',
        mobile: v.mobile || '',
        stateId: v.stateId || '',
        stateLabel: v.state?.nameCode || v.stateLabel || '',
        stateCode: sc,
        gstNo: gst,
        gstVerified: !!v.gstVerified
      };
    });

    if (this.isViewMode) {
      this.form.disable();
    }

    this.isHydrating = false;
    this.cdr.markForCheck();
  }

  // ------------------------------------------------------------------ Bank Form Methods
  openBankForm(): void {
    if (this.isViewMode) return;
    this.bankForm.reset();
    this.selectedBankOptionData = null;
    this.editingBankIndex = null;
    this.isBankFormOpen = true;
    this.cdr.markForCheck();
  }

  cancelBankForm(): void {
    this.bankForm.reset();
    this.selectedBankOptionData = null;
    this.editingBankIndex = null;
    this.isBankFormOpen = false;
    this.cdr.markForCheck();
  }

  onBankOptionSelect(option: any): void {
    this.selectedBankOptionData = option;
  }

  saveBankDetail(): void {
    if (this.bankForm.invalid) {
      this.bankForm.markAllAsTouched();
      return;
    }
    const val = this.bankForm.getRawValue();
    const bankLabel = this.selectedBankOptionData?.codeValue || val.bankNameLabel || 'Bank';
    const item: VendorBankDetail = {
      id: this.editingBankIndex !== null ? this.bankDetailsList[this.editingBankIndex]?.id : undefined,
      bankNameId: val.bankNameId,
      bankNameLabel: bankLabel,
      ifscCode: (val.ifscCode || '').toUpperCase().trim(),
      accountNumber: (val.accountNumber || '').trim(),
      branchName: (val.branchName || '').trim()
    };

    if (this.editingBankIndex !== null) {
      this.bankDetailsList[this.editingBankIndex] = item;
    } else {
      this.bankDetailsList.push(item);
    }

    this.cancelBankForm();
    this.bankDetailsError = false;
    this.cdr.markForCheck();
  }

  editBankDetail(index: number): void {
    if (this.isViewMode) return;
    const item = this.bankDetailsList[index];
    if (!item) return;

    this.editingBankIndex = index;
    this.selectedBankOptionData = item.bankNameLabel ? { id: item.bankNameId, codeValue: item.bankNameLabel } : null;
    this.bankForm.patchValue({
      bankNameId: item.bankNameId,
      ifscCode: item.ifscCode,
      accountNumber: item.accountNumber,
      branchName: item.branchName
    });
    this.isBankFormOpen = true;
    this.cdr.markForCheck();
  }

  deleteBankDetail(index: number): void {
    if (this.isViewMode) return;
    this.bankDetailsList.splice(index, 1);
    this.cdr.markForCheck();
  }

  get currentPan(): string {
    return (this.form?.get('panNo')?.value || '').trim().toUpperCase();
  }

  get branchStateCode(): string {
    return this.selectedBranchStateOptionData?.stateCode || '';
  }

  // ------------------------------------------------------------------ Branch Form Methods
  openBranchForm(): void {
    if (this.isViewMode) return;
    this.branchForm.reset({ gstVerified: false, gstNo: '' });
    this.selectedBranchStateOptionData = null;
    this.editingBranchIndex = null;
    this.isBranchFormOpen = true;
    this.cdr.markForCheck();
  }

  cancelBranchForm(): void {
    this.branchForm.reset({ gstVerified: false, gstNo: '' });
    this.selectedBranchStateOptionData = null;
    this.editingBranchIndex = null;
    this.isBranchFormOpen = false;
    this.cdr.markForCheck();
  }

  onBranchStateSelect(option: any): void {
    this.selectedBranchStateOptionData = option;
    const stateCode = option?.stateCode || '';
    const pan = this.currentPan;
    const currentGst = (this.branchForm.get('gstNo')?.value || '').trim().toUpperCase();

    if (stateCode && pan.length === 10) {
      const prefix = `${stateCode}${pan}`;
      if (!currentGst) {
        this.branchForm.get('gstNo')?.setValue(prefix);
      } else if (currentGst.length > 12) {
        const suffix = currentGst.substring(12);
        this.branchForm.get('gstNo')?.setValue(`${prefix}${suffix}`);
      }
    }
    this.cdr.markForCheck();
  }

  syncGstPan(stateCode: string, pan: string, currentGst: string): string {
    const sc = (stateCode || '').trim();
    const cleanPan = (pan || '').trim().toUpperCase();
    const raw = (currentGst || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

    if (!sc || sc.length !== 2 || cleanPan.length !== 10) {
      return raw.slice(0, 15);
    }

    const prefix = `${sc}${cleanPan}`;
    if (!raw) {
      return prefix;
    }

    if (raw.length > 12) {
      const suffix = raw.substring(12);
      return `${prefix}${suffix}`.slice(0, 15);
    }

    return prefix;
  }

  onGstInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input) return;
    const clean = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
    this.branchForm.get('gstNo')?.setValue(clean, { emitEvent: false });
    input.value = clean;
  }

  saveBranchDetail(): void {
    if (this.branchForm.invalid) {
      this.branchForm.markAllAsTouched();
      return;
    }
    const val = this.branchForm.getRawValue();
    const stateLabel = this.selectedBranchStateOptionData?.nameCode || val.stateLabel || 'State';
    const stateCode = this.selectedBranchStateOptionData?.stateCode || val.stateCode || '';
    const finalGst = (val.gstNo || '').trim().toUpperCase();

    const item: VendorBranch = {
      id: this.editingBranchIndex !== null ? this.vendorBranchesList[this.editingBranchIndex]?.id : undefined,
      branchName: (val.branchName || '').trim(),
      contactPerson: (val.contactPerson || '').trim(),
      email: (val.email || '').trim(),
      mobile: (val.mobile || '').trim(),
      stateId: val.stateId,
      stateLabel: stateLabel,
      stateCode: stateCode,
      gstNo: finalGst,
      gstVerified: !!val.gstVerified
    };

    if (this.editingBranchIndex !== null) {
      this.vendorBranchesList[this.editingBranchIndex] = item;
    } else {
      this.vendorBranchesList.push(item);
    }

    this.cancelBranchForm();
    this.cdr.markForCheck();
  }

  editBranchDetail(index: number): void {
    if (this.isViewMode) return;
    const item = this.vendorBranchesList[index];
    if (!item) return;

    this.editingBranchIndex = index;
    this.selectedBranchStateOptionData = item.stateLabel
      ? { id: item.stateId, nameCode: item.stateLabel, stateCode: item.stateCode }
      : null;

    this.branchForm.patchValue({
      branchName: item.branchName,
      contactPerson: item.contactPerson,
      email: item.email,
      mobile: item.mobile,
      stateId: item.stateId,
      gstNo: item.gstNo || '',
      gstVerified: item.gstVerified
    });

    this.isBranchFormOpen = true;
    this.cdr.markForCheck();
  }

  deleteBranchDetail(index: number): void {
    if (this.isViewMode) return;
    this.vendorBranchesList.splice(index, 1);
    this.cdr.markForCheck();
  }

  // ------------------------------------------------------------------ Input Transformations
  onUppercaseInput(control: AbstractControl | null, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input || !control) return;
    const upper = input.value.toUpperCase();
    if (control.value !== upper) {
      control.setValue(upper, { emitEvent: false });
    }
  }

  onFirstLetterUpperInput(control: AbstractControl | null, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input || !control) return;
    const val = input.value;
    if (!val) return;
    const transformed = val.charAt(0).toUpperCase() + val.slice(1);
    if (control.value !== transformed) {
      control.setValue(transformed, { emitEvent: false });
    }
  }

  onNumbersOnlyInput(control: AbstractControl | null, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input || !control) return;
    const digits = input.value.replace(/\D/g, '');
    if (control.value !== digits) {
      control.setValue(digits, { emitEvent: false });
    }
  }

  // ------------------------------------------------------------------ Submission
  onSubmit(isSubmit = false, saveAndStay = false): void {
    if (this.isSubmitting || this.isViewMode) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.pleaseFillRequiredFields', 'Please fill all required fields correctly.')
      );
      return;
    }

    if (this.bankDetailsList.length === 0) {
      this.bankDetailsError = true;
      this.utilityService.showWarn(
        this.t('errorMessages.bankDetailsMandatory', 'Bank details are mandatory to fill.')
      );
      return;
    }
    this.bankDetailsError = false;

    const formVal = this.form.getRawValue();

    const payload: any = {
      name: formVal.name?.trim(),
      contactPerson: formVal.contactPerson?.trim(),
      mobile: formVal.mobile?.trim(),
      email: formVal.email?.trim(),
      autoCodeGenerated: !!formVal.autoCodeGenerated,
      accountId: formVal.accountId || null,
      paymentTermId: formVal.paymentTermId,
      roleId: formVal.roleId,
      address1: formVal.address1?.trim(),
      address2: formVal.address2?.trim() || null,
      countryId: formVal.countryId,
      stateId: formVal.stateId,
      cityId: formVal.cityId,
      postalCodeId: formVal.postalCodeId,
      panVerified: !!formVal.panVerified,
      panHolderName: formVal.panHolderName?.trim() || null,
      panNo: formVal.panNo?.trim().toUpperCase(),
      tanNo: formVal.tanNo?.trim().toUpperCase(),
      aadharPanLinked: !!formVal.aadharPanLinked,
      vendorRatingId: formVal.vendorRatingId || null,
      tdsApplicable: !!formVal.tdsApplicable,
      vendorTypes: Array.isArray(formVal.vendorTypes)
        ? formVal.vendorTypes.map((v: any) => (typeof v === 'object' ? v.id || v.typeId : v)).filter(Boolean)
        : [],
      associatedBranches: Array.isArray(formVal.associatedBranches)
        ? formVal.associatedBranches.map((v: any) => (typeof v === 'object' ? v.id || v.branchId : v)).filter(Boolean)
        : [],
      bankDetails: this.bankDetailsList.map((b) => ({
        ...(b.id ? { id: b.id } : {}),
        bankNameId: b.bankNameId,
        ifscCode: (b.ifscCode || '').trim().toUpperCase(),
        accountNumber: (b.accountNumber || '').trim(),
        branchName: (b.branchName || '').trim()
      })),
      vendorBranches: this.vendorBranchesList.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        branchName: (v.branchName || '').trim(),
        contactPerson: (v.contactPerson || '').trim() || null,
        email: (v.email || '').trim(),
        mobile: (v.mobile || '').trim(),
        stateId: v.stateId,
        gstNo: (v.gstNo || '').trim().toUpperCase() || null,
        gstVerified: !!v.gstVerified
      }))
    };

    if (!formVal.autoCodeGenerated && formVal.code) {
      payload.code = formVal.code.trim().toUpperCase();
    }
    if (formVal.teamPassword) {
      payload.teamPassword = formVal.teamPassword;
    }

    if (isSubmit) {
      payload.submit = true;
    }

    this.isSubmitting = true;
    this.cdr.markForCheck();

    if (this.editId) {
      payload.id = this.editId;
      this.accountService.updateVendor(this.editId, payload).subscribe({
        next: (res: any) => {
          this.isSubmitting = false;
          const msg = res?.message || (isSubmit
            ? this.t('info.vendorSubmitted', 'Vendor submitted successfully')
            : this.t('info.vendorUpdated', 'Vendor updated successfully'));
          this.utilityService.showSuccess(msg);
          this.router.navigate([this.returnUrl]);
        },
        error: (err: any) => {
          this.isSubmitting = false;
          const defaultError = isSubmit
            ? this.t('errorMessages.failedToSubmitVendor', 'Failed to submit vendor')
            : this.t('errorMessages.failedToUpdateVendor', 'Failed to update vendor');
          const apiMessage = Array.isArray(err?.error?.message)
            ? err.error.message.join(', ')
            : err?.error?.message || defaultError;
          this.utilityService.showError(apiMessage);
          this.cdr.markForCheck();
        }
      });
    } else {
      this.accountService.addVendor(payload).subscribe({
        next: (res: any) => {
          this.isSubmitting = false;
          const msg = res?.message || (isSubmit
            ? this.t('info.vendorSubmitted', 'Vendor submitted successfully')
            : this.t('info.vendorAdded', 'Vendor added successfully'));
          this.utilityService.showSuccess(msg);
          if (saveAndStay) {
            this.form.reset({ autoCodeGenerated: true });
            this.bankDetailsList = [];
            this.vendorBranchesList = [];
            this.selectedVendorTypesData = [];
            this.selectedAssociatedBranchesData = [];
            this.selectedAccountData = null;
            this.selectedPaymentTermData = null;
            this.selectedRoleData = null;
            this.selectedCountryData = null;
            this.selectedStateData = null;
            this.selectedCityData = null;
            this.selectedPostalCodeData = null;
            this.selectedVendorRatingData = null;
            this.cdr.markForCheck();
          } else {
            this.router.navigate([this.returnUrl]);
          }
        },
        error: (err: any) => {
          this.isSubmitting = false;
          const defaultError = isSubmit
            ? this.t('errorMessages.failedToSubmitVendor', 'Failed to submit vendor')
            : this.t('errorMessages.failedToAddVendor', 'Failed to add vendor');
          const apiMessage = Array.isArray(err?.error?.message)
            ? err.error.message.join(', ')
            : err?.error?.message || defaultError;
          this.utilityService.showError(apiMessage);
          this.cdr.markForCheck();
        }
      });
    }
  }

  onReset(): void {
    if (this.editId) {
      this.cancelBankForm();
      this.cancelBranchForm();
      this.loadVendorDetail(this.editId);
    } else if (this.navigationInfo.initialValue && Object.keys(this.navigationInfo.initialValue).length > 0) {
      this.cancelBankForm();
      this.cancelBranchForm();
      this.patchDetailData(this.navigationInfo.initialValue);
    } else {
      this.form.reset({ autoCodeGenerated: true });
      this.bankDetailsList = [];
      this.vendorBranchesList = [];
      this.selectedVendorTypesData = [];
      this.selectedAssociatedBranchesData = [];
      this.selectedAccountData = null;
      this.selectedPaymentTermData = null;
      this.selectedRoleData = null;
      this.selectedCountryData = null;
      this.selectedStateData = null;
      this.selectedCityData = null;
      this.selectedPostalCodeData = null;
      this.selectedVendorRatingData = null;
      this.cancelBankForm();
      this.cancelBranchForm();
      this.bankDetailsError = false;
      this.cdr.markForCheck();
    }
  }

  onCancel(): void {
    this.router.navigate([this.returnUrl]);
  }
}

