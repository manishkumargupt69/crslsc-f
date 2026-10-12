import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { Subject, takeUntil } from 'rxjs';
import { COMPONENT_ENDPOINTS } from '@/apiEndPoint';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { GlobalService } from '../../global.service';

@Component({
  selector: 'app-menu-master-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ButtonModule, CheckboxModule, InputTextModule, LazyDropdownComponent],
  templateUrl: './menu-master-form.component.html',
  styleUrl: './menu-master-form.component.scss'
})
export class MenuMasterFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly globalService = inject(GlobalService);
  private readonly utilityService = inject(UtilityService);
  private readonly destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  form!: FormGroup;
  menuId: string | null = null;
  returnUrl = '/masterData/global/menu-master';
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  private isPopulating = false;
  private initialValue: any = {};

  readonly componentTypeEndpoint = 'quick/search-generalCode';
  readonly componentEndpoint = COMPONENT_ENDPOINTS.GET_ALL;
  readonly componentTypePayload = { filters: { codeType: 'ComponentType' }, sortBy: 'codeValue', sortOrder: 'asc' };

  selectedComponentTypeOption: any = null;
  selectedModuleOption: any = null;
  selectedComponentOption: any = null;
  selectedParentOption: any = null;

  get componentType(): string { return this.form?.get('componentType')?.value || ''; }
  get hasParent(): boolean { return ['Sub-Component', 'Component', 'Sub-Module'].includes(this.componentType); }
  get hasRoute(): boolean { return this.hasParent; }

  get modulePayload(): any {
    const codeType: Record<string, string> = { Module: 'Module', 'Sub-Module': 'Module', Component: 'Sub-Module', 'Sub-Component': 'Component' };
    return this.generalCodePayload(codeType[this.componentType] || 'Module');
  }

  get componentPayload(): any {
    const codeType: Record<string, string> = { Module: 'Module', 'Sub-Module': 'Sub-Module', Component: 'Component', 'Sub-Component': 'Sub-Component' };
    return this.generalCodePayload(codeType[this.componentType] || 'Component');
  }

  get parentPayload(): any {
    const componentType: Record<string, string> = { 'Sub-Module': 'Module', Component: 'Sub-Module', 'Sub-Component': 'Component' };
    return { filters: { componentType: componentType[this.componentType] || '' }, sortBy: 'componentName', sortOrder: 'asc' };
  }

  ngOnInit(): void {
    this.initializeForm();
    const navigation = this.router.getCurrentNavigation();
    const info = navigation?.extras?.info as any;
    const state = window.history.state || {};
    const initialValue = info?.initialValue || state.initialValue || state.row || {};
    this.initialValue = initialValue;
    this.returnUrl = info?.returnUrl || state.returnUrl || this.returnUrl;
    this.isReadOnly = !!info?.viewOnly || !!state.viewOnly;

    if (initialValue?.id) {
      this.menuId = initialValue.id;
      this.addEditType = 'Update';
      this.loadMenuMasterDetail(initialValue);
    }
    if (this.isReadOnly) this.form.disable({ emitEvent: false });
  }

  private loadMenuMasterDetail(fallbackValue: any): void {
    this.globalService.getMenuMasterDetail(this.menuId as string, { include: { parent: { select: { componentName: true } } } }).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: any) => {
        const detail = response?.data?.data || response?.data || fallbackValue;
        this.initialValue = { ...fallbackValue, ...detail };
        this.populateForm(this.initialValue);
      },
      error: () => this.populateForm(fallbackValue)
    });
  }

  private initializeForm(): void {
    this.form = this.fb.group({
      componentType: ['', Validators.required], moduleName: ['', Validators.required], componentName: ['', Validators.required],
      orderNo: [null, [Validators.required, Validators.min(0)]], parentId: [''], routeLink: [''], icon: ['', Validators.required],
      description: ['', Validators.required], mobile: [false], mobileRouteLink: [''], mobileIcon: [''], web: [true], bulkUpload: [false]
    });

    this.form.get('componentType')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
      if (!this.isPopulating) {
        this.form.patchValue({ moduleName: '', componentName: '', parentId: '' }, { emitEvent: false });
        this.selectedModuleOption = null;
        this.selectedComponentOption = null;
        this.selectedParentOption = null;
      }
      this.updateConditionalValidators();
    });
    this.form.get('mobile')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.updateConditionalValidators());
    this.updateConditionalValidators();
  }

  private generalCodePayload(codeType: string): any {
    return { filters: { codeType: { equals: codeType }, codeValue: { contains: '' } }, sortBy: 'codeValue', sortOrder: 'asc' };
  }

  private updateConditionalValidators(): void {
    if (!this.form) return;
    this.setRequired('parentId', this.hasParent);
    this.setRequired('routeLink', this.hasRoute);
    this.setRequired('mobileRouteLink', this.hasRoute && !!this.form.get('mobile')?.value);
    this.setRequired('mobileIcon', !!this.form.get('mobile')?.value);
  }

  private setRequired(name: string, required: boolean): void {
    const control = this.form.get(name);
    if (!control) return;
    control.setValidators(required ? Validators.required : null);
    control.updateValueAndValidity({ emitEvent: false });
  }

  private populateForm(data: any): void {
    this.isPopulating = true;
    const parent = data.parent || {};
    const parentId = data.parentId ?? parent.id ?? '';
    this.selectedComponentTypeOption = { codeValue: data.componentType };
    this.selectedModuleOption = { codeValue: data.moduleName };
    this.selectedComponentOption = { codeValue: data.componentName };
    this.selectedParentOption = parentId
      ? { id: parentId, componentName: parent.componentName || '' }
      : null;
    this.form.patchValue({
      componentType: data.componentType || '',
      moduleName: data.moduleName || '',
      componentName: data.componentName || '',
      orderNo: data.orderNo ?? null,
      parentId,
      routeLink: data.routeLink || '',
      icon: data.icon || '',
      description: data.description || '',
      mobile: !!data.mobile,
      mobileRouteLink: data.mobileRouteLink || '',
      mobileIcon: data.mobileIcon || '',
      web: data.web !== false,
      bulkUpload: !!data.bulkUpload
    }, { emitEvent: false });
    this.isPopulating = false;
    this.updateConditionalValidators();
  }

  onSubmit(): void {
    if (this.isReadOnly) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const payload = this.removeEmptyValues(this.form.getRawValue());
    const request$ = this.menuId ? this.globalService.updateMenuMaster(this.menuId, payload) : this.globalService.addMenuMaster(payload);
    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => { 
        this.router.navigateByUrl(this.returnUrl); 
      }
    });
  }

  private removeEmptyValues(values: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(
      Object.entries(values).filter(([, value]) => value !== null && value !== undefined && value !== '')
    );
  }

  resetForm(): void {
    if (this.menuId) { this.populateForm(this.initialValue); return; }
    this.form.reset({ mobile: false, web: true, bulkUpload: false });
    this.selectedComponentTypeOption = null; this.selectedModuleOption = null; this.selectedComponentOption = null; this.selectedParentOption = null;
    this.updateConditionalValidators();
  }

  onCancel(): void { this.router.navigateByUrl(this.returnUrl); }
  onComponentTypeSelected(option: any): void { this.selectedComponentTypeOption = option; }
  onModuleSelected(option: any): void { this.selectedModuleOption = option; }
  onComponentSelected(option: any): void { this.selectedComponentOption = option; }
  onParentSelected(option: any): void { this.selectedParentOption = option; }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

}
