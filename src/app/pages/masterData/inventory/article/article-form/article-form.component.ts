import {
  Component,
  OnInit,
  OnDestroy,
  ViewEncapsulation,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  signal,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  FormArray,
  ReactiveFormsModule,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { DividerModule } from 'primeng/divider';

import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import {
  SortableFilterTableComponent,
  SortableFilterColumn,
} from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { InventoryService } from '../../inventory.service';
import {
  COUNTRY_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
} from '@/apiEndPoint';

// Custom cross-field validator for volume group
function volumeMismatchValidator(group: AbstractControl): ValidationErrors | null {
  const without = group.get('volumeWithoutPacking')?.value;
  const withPacking = group.get('volumeWithPacking')?.value;
  if (without != null && withPacking != null && Number(withPacking) < Number(without)) {
    return { volumeMismatch: true };
  }
  return null;
}

@Component({
  selector: 'app-article-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    CheckboxModule,
    ButtonModule,
    TooltipModule,
    DividerModule,
    LazyDropdownComponent,
    LazyMultiselectDropdownComponent,
    SortableFilterTableComponent,
  ],
  templateUrl: './article-form.component.html',
  styleUrl: './article-form.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ArticleFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly inventoryService = inject(InventoryService);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly destroy$ = new Subject<void>();
  private readonly navigationInfo: any;

  form!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  private editId: string | null = null;
  private returnUrl = '/masterData/inventory/article';

  // Inline packing materials edit state
  editingRowIndex = signal<number | null>(null);
  editRowForm: FormGroup | null = null;
  isAddingNewRow = signal(false);

  // Seeded selected options for lazy dropdowns
  selectedCategoryOption: any = null;
  selectedLocationOption: any = null;
  selectedUsedInOption: any = null;
  selectedDimensionUomOption: any = null;
  selectedVolumeUomOption: any = null;
  selectedSkillOptions: any[] = [];

  // Per-packing-row seeded options
  packingRowCountryOptions: { [index: number]: any } = {};
  packingRowItemOptions: { [index: number]: any } = {};
  editRowCountryOption: any = null;
  editRowItemOption: any = null;

  // API Endpoints
  readonly categoryEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly locationEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly skillsEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly usedInEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly countryEndpoint = COUNTRY_ENDPOINTS.GET_ALL;
  readonly itemEndpoint = 'item/search-item';
  readonly uomEndpoint = 'uom/search-uom';

  get categoryPayload() { return { filters: { codeType: 'ArticleCategory' }, sortBy: 'codeValue', sortOrder: 'asc' }; }
  get locationPayload() { return { filters: { codeType: 'ArticleLocation' }, sortBy: 'codeValue', sortOrder: 'asc' }; }
  get skillsPayload() { return { filters: { codeType: 'ArticleSkill' }, sortBy: 'codeValue', sortOrder: 'asc', select: { codeValue: true, id: true } }; }
  get usedInPayload() { return { filters: { codeType: 'ArticleUsedIn' }, sortBy: 'codeValue', sortOrder: 'asc' }; }
  get countryPayload() { return { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } }; }
  get itemPayload() {
    return {
      filters: {
        goodsService: {
          codeValue: 'Goods',
        },
      },
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { id: true, nameCode: true, weightuom: true },
    };
  }
  get dimensionUomPayload() {
    return { filters: { type: { codeValue: 'Area' } }, sortBy: 'options', sortOrder: 'asc', select: { id: true, typeId: true, description: true, type: { select: { codeType: true, id: true } }, options: true, optionDetails: true } };
  }
  get volumeUomPayload() {
    return { filters: { type: { codeValue: 'Volume' } }, sortBy: 'options', sortOrder: 'asc', select: { id: true, typeId: true, description: true, type: { select: { codeType: true, id: true } }, options: true, optionDetails: true } };
  }

  readonly uomResponseTransform = (response: any): any[] =>
    (response.data?.data?.flatMap((i: any) => i.optionDetails || []) || [])
      .map((o: any) => ({ label: o.aliasName || o.value, value: o.value }))
      .sort((a: any, b: any) => a.label.localeCompare(b.label));

  @ViewChild(SortableFilterTableComponent) sortableTable?: SortableFilterTableComponent;

  packingColumns: SortableFilterColumn[] = [];
  packingTableRows: any[] = [];

  private initPackingColumns(): void {
    this.packingColumns = [
      { key: 'itemName', header: this.t('label.item', 'Item'), minWidth: '220px', sortable: true, filterable: true },
      { key: 'consigneeCountryName', header: this.t('label.consigneeCountry', 'Consignee Country'), minWidth: '200px', sortable: true, filterable: true },
      { key: 'requiredUom', header: this.t('label.itemUom', 'Item UOM'), width: '120px', sortable: true, filterable: true },
      { key: 'requiredQty', header: this.t('label.requiredQty', 'Required Qty'), width: '130px', sortable: true, filterable: true },
      { key: 'remarks', header: this.t('label.remarks', 'Remarks'), minWidth: '160px', sortable: true, filterable: true },
    ];
  }

  updatePackingTableRows(): void {
    this.packingTableRows = this.packingMaterials.controls.map((ctrl, i) => {
      const v = ctrl.getRawValue();
      return {
        consigneeCountryName: this.packingRowCountryOptions[i]?.nameCode || v.consigneeCountryName || '',
        itemName: this.packingRowItemOptions[i]?.nameCode || v.itemName || '',
        requiredUom: v.requiredUom || '',
        requiredQty: v.requiredQty ?? '',
        remarks: v.remarks || '',
      };
    });
    this.cdr.markForCheck();
  }

  constructor() {
    const currentNavigation = this.router.getCurrentNavigation();
    this.navigationInfo =
      currentNavigation?.extras?.info ||
      window.history.state?.info ||
      window.history.state ||
      {};
  }

  ngOnInit(): void {
    this.initPackingColumns();
    this.buildForm();
    this.hydrateFromNavigation();
    this.form.get('deinstallationRequired')!.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.cdr.markForCheck());
    this.form.get('installationRequired')!.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.cdr.markForCheck());
  }

  private hydrateFromNavigation(): void {
    const info = this.navigationInfo ?? {};
    const initialValue =
      info['initialValue'] ||
      info['row'] ||
      window.history.state?.info?.initialValue ||
      window.history.state?.initialValue ||
      window.history.state?.row ||
      {};

    this.isReadOnly = !!info['viewOnly'] || !!window.history.state?.info?.viewOnly || !!window.history.state?.viewOnly;
    this.returnUrl = info['returnUrl'] || window.history.state?.info?.returnUrl || window.history.state?.returnUrl || this.returnUrl;
    this.editId =
      this.activatedRoute.snapshot.paramMap.get('id') ||
      this.activatedRoute.snapshot.queryParamMap.get('id') ||
      initialValue?.id ||
      null;

    if (this.editId) {
      this.addEditType = 'Update';
      if (initialValue && Object.keys(initialValue).length > 1) {
        this.patchForm(initialValue);
      }
      this.loadDetail(this.editId);
    } else {
      this.addEditType = 'Save';
      if (this.isReadOnly) {
        this.form.disable({ emitEvent: false });
      }
    }
  }

  private loadDetail(id: string): void {
    const fullPayload = {
      include: {
        articleCategory: { select: { id: true, codeValue: true } },
        articleLocation: { select: { id: true, codeValue: true } },
        usedIn: { select: { id: true, codeValue: true } },
        skills: {
          include: {
            skill: { select: { id: true, codeValue: true } }
          }
        },
        packingMaterials: {
          include: {
            item: { select: { id: true, nameCode: true, weightuom: true } },
            consigneeCountry: { select: { id: true, nameCode: true } }
          }
        }
      }
    };

    this.inventoryService.detailArticle(id, fullPayload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || res || {};
        this.patchForm(data);
      },
      error: (err: any) => {
        console.warn('Detail with full include failed, retrying with standard include...', err);
        const fallbackPayload = {
          include: {
            articleCategory: { select: { codeValue: true } },
            articleLocation: { select: { codeValue: true } },
            usedIn: { select: { codeValue: true } },
            skills: {
              include: {
                skill: { select: { codeValue: true } }
              }
            },
            packingMaterials: {
              include: {
                item: { select: { nameCode: true, weightuom: true } }
              }
            }
          }
        };
        this.inventoryService.detailArticle(id, fallbackPayload).subscribe({
          next: (res2: any) => {
            const data2 = res2?.data?.data || res2?.data || res2 || {};
            this.patchForm(data2);
          },
          error: (err2: any) => {
            console.error('Error loading article detail', err2);
            if (this.isReadOnly) {
              this.form.disable({ emitEvent: false });
            }
            this.cdr.markForCheck();
          }
        });
      }
    });
  }

  private buildForm(): void {
    this.form = this.fb.group({
      articleCategoryId: [null, Validators.required],
      articleName: ['', Validators.required],
      articleLocationId: [null, Validators.required],
      weightKg: [null, [Validators.required, Validators.min(0)]],
      pieces: [null, [Validators.required, Validators.min(1)]],
      skills: [[]],
      remarks: [''],
      articleDescription: [''],
      usedInId: [null, Validators.required],
      dimensionLength: [null, [Validators.required, Validators.min(0)]],
      dimensionWidth: [null, [Validators.required, Validators.min(0)]],
      dimensionHeight: [null, [Validators.required, Validators.min(0)]],
      dimensionUom: [null],
      volumeGroup: this.fb.group(
        { volumeWithoutPacking: [null, [Validators.required, Validators.min(0)]], volumeWithPacking: [null, [Validators.required, Validators.min(0)]], volumeUom: [null] },
        { validators: volumeMismatchValidator }
      ),
      deinstallationRequired: [false],
      installationRequired: [false],
      isActive: [false],
      fragile: [false],
      cratingRequired: [false],
      deinstallationEffortHrs: [null, Validators.min(0)],
      deinstallationCost: [null, Validators.min(0)],
      installationCostPerUnit: [null, Validators.min(0)],
      installationEffortHrs: [null, Validators.min(0)],
      packingMaterials: this.fb.array([]),
    });
  }

  get packingMaterials(): FormArray { return this.form.get('packingMaterials') as FormArray; }
  get volumeGroup(): FormGroup { return this.form.get('volumeGroup') as FormGroup; }
  get showDeinstallFields(): boolean { return !!this.form.get('deinstallationRequired')?.value; }
  get showInstallFields(): boolean { return !!this.form.get('installationRequired')?.value; }

  private patchForm(data: any): void {
    if (!data) return;
    this.selectedCategoryOption = data.articleCategory
      ? { id: data.articleCategoryId || data.articleCategory?.id, codeValue: data.articleCategory?.codeValue }
      : null;
    this.selectedLocationOption = data.articleLocation
      ? { id: data.articleLocationId || data.articleLocation?.id, codeValue: data.articleLocation?.codeValue }
      : null;
    this.selectedUsedInOption = data.usedIn
      ? { id: data.usedInId || data.usedIn?.id, codeValue: data.usedIn?.codeValue }
      : null;

    this.selectedDimensionUomOption = data.dimensionUom
      ? { label: data.dimensionUom, value: data.dimensionUom }
      : null;

    const volumeUomVal = data.volumeUom ?? data.volumeGroup?.volumeUom;
    this.selectedVolumeUomOption = volumeUomVal
      ? { label: volumeUomVal, value: volumeUomVal }
      : null;

    const skillIds = (data.skills || []).map((s: any) =>
      typeof s === 'object' && s !== null ? (s.skillId || s.id) : s
    );
    this.selectedSkillOptions = (data.skills || [])
      .filter((s: any) => typeof s === 'object' && s !== null)
      .map((s: any) => ({
        id: s.skillId || s.id,
        codeValue: s.skill?.codeValue || s.codeValue || ''
      }));

    this.form.patchValue({
      articleCategoryId: data.articleCategoryId ?? null,
      articleName: data.articleName ?? '',
      articleLocationId: data.articleLocationId ?? null,
      weightKg: data.weightKg ?? null,
      pieces: data.pieces ?? null,
      skills: skillIds,
      remarks: data.remarks ?? '',
      articleDescription: data.articleDescription ?? '',
      usedInId: data.usedInId ?? null,
      dimensionLength: data.dimensionLength ?? null,
      dimensionWidth: data.dimensionWidth ?? null,
      dimensionHeight: data.dimensionHeight ?? null,
      dimensionUom: data.dimensionUom ?? null,
      volumeGroup: {
        volumeWithoutPacking: data.volumeWithoutPacking ?? data.volumeGroup?.volumeWithoutPacking ?? null,
        volumeWithPacking: data.volumeWithPacking ?? data.volumeGroup?.volumeWithPacking ?? null,
        volumeUom: volumeUomVal ?? null
      },
      deinstallationRequired: data.deinstallationRequired ?? false,
      installationRequired: data.installationRequired ?? false,
      isActive: data.isActive ?? false,
      fragile: data.fragile ?? false,
      cratingRequired: data.cratingRequired ?? false,
      deinstallationEffortHrs: data.deinstallationEffortHrs ?? null,
      deinstallationCost: data.deinstallationCost ?? null,
      installationCostPerUnit: data.installationCostPerUnit ?? null,
      installationEffortHrs: data.installationEffortHrs ?? null,
    }, { emitEvent: false });

    // Clear and rebuild packingMaterials array
    while (this.packingMaterials.length) {
      this.packingMaterials.removeAt(0);
    }
    this.packingRowCountryOptions = {};
    this.packingRowItemOptions = {};

    if (Array.isArray(data.packingMaterials)) {
      data.packingMaterials.forEach((row: any, i: number) => {
        this.packingMaterials.push(this.buildPackingRowGroup(row));
        const countryName = row.consigneeCountry?.nameCode || row.country?.nameCode || row.consigneeCountryName || '';
        if (row.consigneeCountryId) {
          this.packingRowCountryOptions[i] = { id: row.consigneeCountryId, nameCode: countryName };
        }
        const itemName = row.item?.nameCode || row.itemName || '';
        const itemUom = row.requiredUom || row.item?.weightuom || '';
        if (row.itemId) {
          this.packingRowItemOptions[i] = { id: row.itemId, nameCode: itemName, weightuom: itemUom };
        }
      });
    }

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
    }

    this.updatePackingTableRows();
    this.cdr.markForCheck();
  }

  private buildPackingRowGroup(row: any = {}): FormGroup {
    const countryName = row.consigneeCountry?.nameCode || row.country?.nameCode || row.consigneeCountryName || '';
    const itemName = row.item?.nameCode || row.itemName || '';
    const itemUom = row.requiredUom || row.item?.weightuom || '';
    return this.fb.group({
      id: [row.id ?? null],
      consigneeCountryId: [row.consigneeCountryId ?? null],
      consigneeCountryName: [countryName],
      itemId: [row.itemId ?? null, Validators.required],
      itemName: [itemName],
      requiredUom: [{ value: itemUom, disabled: true }],
      requiredQty: [row.requiredQty ?? null, [Validators.required, Validators.min(1)]],
      remarks: [row.remarks ?? ''],
    });
  }

  // Packing Materials Inline Edit
  startEditRow(origIdx: number): void {
    if (this.isReadOnly) return;
    if (this.editingRowIndex() !== null) {
      this.utilityService.showWarn(this.t('errorMessages.confirmOrCancelEdit', 'Please confirm or cancel the current row edit before continuing.'));
      return;
    }
    const ctrl = this.packingMaterials.at(origIdx);
    const rawVal = ctrl.getRawValue();
    this.editRowForm = this.buildPackingRowGroup(rawVal);
    this.editRowCountryOption = this.packingRowCountryOptions[origIdx] || (rawVal.consigneeCountryId ? { id: rawVal.consigneeCountryId, nameCode: rawVal.consigneeCountryName } : null);
    this.editRowItemOption = this.packingRowItemOptions[origIdx] || (rawVal.itemId ? { id: rawVal.itemId, nameCode: rawVal.itemName, weightuom: rawVal.requiredUom } : null);
    this.editingRowIndex.set(origIdx);
    this.isAddingNewRow.set(false);
    this.cdr.markForCheck();
  }

  addPackingRow(): void {
    if (this.isReadOnly) return;
    if (this.editingRowIndex() !== null) {
      this.utilityService.showWarn(this.t('errorMessages.confirmOrCancelEdit', 'Please confirm or cancel the current row edit before adding another.'));
      return;
    }
    this.sortableTable?.clearAllFilters();
    const newGroup = this.buildPackingRowGroup({});
    this.packingMaterials.push(newGroup);
    const newIdx = this.packingMaterials.length - 1;
    this.editRowForm = this.buildPackingRowGroup({});
    this.editRowCountryOption = null;
    this.editRowItemOption = null;
    this.isAddingNewRow.set(true);
    this.editingRowIndex.set(newIdx);
    this.updatePackingTableRows();
  }

  confirmEdit(): void {
    if (!this.editRowForm) return;
    this.editRowForm.markAllAsTouched();
    if (this.editRowForm.invalid) { this.cdr.markForCheck(); return; }
    const rawValue = this.editRowForm.getRawValue();
    const idx = this.editingRowIndex();
    if (idx !== null && idx >= 0 && idx < this.packingMaterials.length) {
      this.packingMaterials.at(idx).patchValue(rawValue, { emitEvent: false });
      if (this.editRowCountryOption) {
        this.packingRowCountryOptions[idx] = this.editRowCountryOption;
      } else {
        delete this.packingRowCountryOptions[idx];
      }
      if (this.editRowItemOption) {
        this.packingRowItemOptions[idx] = this.editRowItemOption;
      } else {
        delete this.packingRowItemOptions[idx];
      }
    }
    this.clearEditState();
    this.updatePackingTableRows();
  }

  cancelEdit(): void {
    if (this.isAddingNewRow()) {
      const idx = this.editingRowIndex();
      if (idx !== null && idx >= 0 && idx < this.packingMaterials.length) {
        this.packingMaterials.removeAt(idx);
        delete this.packingRowCountryOptions[idx];
        delete this.packingRowItemOptions[idx];
      }
    }
    this.clearEditState();
    this.updatePackingTableRows();
  }

  deletePackingRow(origIdx: number): void {
    if (this.isReadOnly) return;
    if (this.editingRowIndex() === origIdx) {
      this.cancelEdit();
      return;
    }
    if (this.editingRowIndex() !== null) {
      this.utilityService.showWarn(this.t('errorMessages.confirmOrCancelEdit', 'Please confirm or cancel the current row edit before deleting.'));
      return;
    }
    const newCountry: typeof this.packingRowCountryOptions = {};
    const newItem: typeof this.packingRowItemOptions = {};
    this.packingMaterials.controls.forEach((_, i) => {
      if (i < origIdx) { newCountry[i] = this.packingRowCountryOptions[i]; newItem[i] = this.packingRowItemOptions[i]; }
      else if (i > origIdx) { newCountry[i - 1] = this.packingRowCountryOptions[i]; newItem[i - 1] = this.packingRowItemOptions[i]; }
    });
    this.packingRowCountryOptions = newCountry;
    this.packingRowItemOptions = newItem;
    this.packingMaterials.removeAt(origIdx);
    this.updatePackingTableRows();
  }

  private clearEditState(): void {
    this.editRowForm = null;
    this.editRowCountryOption = null;
    this.editRowItemOption = null;
    this.editingRowIndex.set(null);
    this.isAddingNewRow.set(false);
  }

  onEditRowCountryChange(value: any): void { this.editRowForm?.get('consigneeCountryId')?.setValue(value); this.editRowForm?.get('consigneeCountryId')?.markAsTouched(); }
  onEditRowCountrySelect(opt: any): void { this.editRowCountryOption = opt; this.editRowForm?.get('consigneeCountryName')?.setValue(opt?.nameCode || ''); }
  onEditRowItemChange(value: any): void { this.editRowForm?.get('itemId')?.setValue(value); this.editRowForm?.get('itemId')?.markAsTouched(); }
  onEditRowItemSelect(opt: any): void {
    this.editRowItemOption = opt;
    this.editRowForm?.get('itemName')?.setValue(opt?.nameCode || '');
    this.editRowForm?.get('requiredUom')?.setValue(opt?.weightuom || '');
  }

  onCategoryChange(value: any): void { this.form.get('articleCategoryId')?.setValue(value); }
  onCategorySelect(opt: any): void { this.selectedCategoryOption = opt; }
  onLocationChange(value: any): void { this.form.get('articleLocationId')?.setValue(value); }
  onLocationSelect(opt: any): void { this.selectedLocationOption = opt; }
  onUsedInChange(value: any): void { this.form.get('usedInId')?.setValue(value); }
  onUsedInSelect(opt: any): void { this.selectedUsedInOption = opt; }
  onDimensionUomChange(value: any): void { this.form.get('dimensionUom')?.setValue(value); }
  onDimensionUomSelect(opt: any): void { this.selectedDimensionUomOption = opt; }
  onVolumeUomChange(value: any): void { this.volumeGroup.get('volumeUom')?.setValue(value); }
  onVolumeUomSelect(opt: any): void { this.selectedVolumeUomOption = opt; }

  // Skills multi-select
  onSkillsChange(values: any[]): void {
    this.form.get('skills')?.setValue(values || []);
    this.form.get('skills')?.markAsTouched();
    this.cdr.markForCheck();
  }

  onSkillsSelect(options: any[]): void {
    this.selectedSkillOptions = options || [];
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.editRowForm) {
      this.utilityService.showWarn(this.t('errorMessages.confirmOrCancelEdit', 'Please confirm or cancel the row edit before saving.'));
      return;
    }
    if (this.form.invalid) { this.cdr.markForCheck(); return; }
    this.saveOrUpdate();
  }

  private buildPayload(): any {
    const v = this.form.getRawValue();
    const vg = v.volumeGroup;
    return {
      articleCategoryId: v.articleCategoryId,
      articleName: v.articleName,
      articleLocationId: v.articleLocationId,
      weightKg: v.weightKg,
      pieces: v.pieces,
      skills: (v.skills || []).map((s: any) => ({
        skillId: typeof s === 'object' && s !== null ? (s.skillId || s.id) : s
      })),
      remarks: v.remarks,
      articleDescription: v.articleDescription,
      usedInId: v.usedInId,
      dimensionLength: v.dimensionLength,
      dimensionWidth: v.dimensionWidth,
      dimensionHeight: v.dimensionHeight,
      dimensionUom: v.dimensionUom,
      volumeWithoutPacking: vg.volumeWithoutPacking,
      volumeWithPacking: vg.volumeWithPacking,
      volumeUom: vg.volumeUom,
      deinstallationRequired: v.deinstallationRequired,
      installationRequired: v.installationRequired,
      isActive: v.isActive,
      fragile: v.fragile,
      cratingRequired: v.cratingRequired,
      ...(v.deinstallationRequired ? { deinstallationEffortHrs: v.deinstallationEffortHrs, deinstallationCost: v.deinstallationCost } : {}),
      ...(v.installationRequired ? { installationCostPerUnit: v.installationCostPerUnit, installationEffortHrs: v.installationEffortHrs } : {}),
      packingMaterials: (this.packingMaterials.controls as FormGroup[]).map(g => {
        const r = g.getRawValue();
        return { ...(r.id ? { id: r.id } : {}), consigneeCountryId: r.consigneeCountryId, itemId: r.itemId, requiredUom: r.requiredUom, requiredQty: r.requiredQty, remarks: r.remarks || '' };
      }),
    };
  }

  private saveOrUpdate(): void {
    const payload = this.buildPayload();
    if (this.editId) {
      this.inventoryService.updateArticle(this.editId, payload).subscribe({
        next: () => { this.utilityService.showSuccess(this.t('common.updatedSuccessfully', 'Updated successfully')); this.navigateBack(); },
        error: () => this.cdr.markForCheck(),
      });
    } else {
      this.inventoryService.addArticle(payload).subscribe({
        next: () => { this.utilityService.showSuccess(this.t('common.savedSuccessfully', 'Saved successfully')); this.navigateBack(); },
        error: () => this.cdr.markForCheck(),
      });
    }
  }

  onCancel(): void { this.navigateBack(); }

  onReset(): void {
    if (this.isReadOnly) return;
    this.form.reset({ articleCategoryId: null, articleName: '', articleLocationId: null, weightKg: null, pieces: null, skills: [], remarks: '', articleDescription: '', usedInId: null, dimensionLength: null, dimensionWidth: null, dimensionHeight: null, dimensionUom: null, volumeGroup: { volumeWithoutPacking: null, volumeWithPacking: null, volumeUom: null }, deinstallationRequired: false, installationRequired: false, isActive: false, fragile: false, cratingRequired: false, deinstallationEffortHrs: null, deinstallationCost: null, installationCostPerUnit: null, installationEffortHrs: null });
    while (this.packingMaterials.length) this.packingMaterials.removeAt(0);
    this.clearEditState();
    this.selectedCategoryOption = null; this.selectedLocationOption = null; this.selectedUsedInOption = null;
    this.selectedDimensionUomOption = null; this.selectedVolumeUomOption = null; this.selectedSkillOptions = [];
    this.packingRowCountryOptions = {}; this.packingRowItemOptions = {};
    this.cdr.markForCheck();
  }

  private navigateBack(): void { this.router.navigateByUrl(this.returnUrl); }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }
}