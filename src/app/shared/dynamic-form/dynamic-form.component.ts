import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, Output, EventEmitter, OnInit, OnChanges, OnDestroy, SimpleChanges, ViewChild, ElementRef, inject, signal, WritableSignal } from '@angular/core';
import { FormBuilder, FormGroup, FormControl, FormArray, Validators, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { FormErrorPipe } from '../form-error.pipe';
import { InputTransformDirective } from '../directives/input-transform.directive';
import { DynamicOptionsService } from '../services/dynamic-options.service';
import { MultiSelect } from 'primeng/multiselect';
import { AutoComplete } from 'primeng/autocomplete';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { Subject } from 'rxjs';
import { InputTextModule } from 'primeng/inputtext';
import { InputTextarea } from 'primeng/inputtextarea';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { CalendarModule } from 'primeng/calendar';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFieldConfigService } from '../services/master-field-config.service';
import { ButtonGroupModule } from 'primeng/buttongroup';
import { UtilityService } from '@/layout/service/utility.service';
import { ProcurementService } from '@/pages/procurement/procurement.service';
import { CommonFunctionService } from '../services/common-function.service';
import { TabViewModule } from 'primeng/tabview';
import { FileUploadComponent } from '../components/file-upload';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { primeNgModules } from '@/importPrimeNg';
import { MobileCountryInputComponent } from '../components/mobile-country-input/mobile-country-input.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { RoleMenuMappingComponent } from '@/pages/masterData/global/role-menu-mapping/role-menu-mapping.component';
import { ApiClientService } from '@/core/api/api-client.service';
import { merge } from 'rxjs';
import { EMPTY } from 'rxjs';
function volumePackingValidator(group: AbstractControl): ValidationErrors | null {
  const form = group as FormGroup;
  const errors: ValidationErrors = {};

  // Volume validation
  const withoutPacking = form.get('volumeWithoutPacking');
  const withPacking = form.get('volumeWithPacking');

  if (withoutPacking && withPacking) {
    const val1 = withoutPacking.value;
    const val2 = withPacking.value;

    if (val1 != null && val2 != null && val1 > val2) {
      withPacking.setErrors({ volumeMismatch: true });
      errors['volumeMismatch'] = true;
    } else {
      // Only clear if no other error exists
      if (withPacking.hasError('volumeMismatch')) {
        const otherErrors = { ...withPacking.errors };
        delete otherErrors['volumeMismatch'];
        if (Object.keys(otherErrors).length === 0) {
          withPacking.setErrors(null);
        } else {
          withPacking.setErrors(otherErrors);
        }
      }
    }
  }

  // Internal vs External dimensions validation
  const dimensionPairs = [
    { internal: 'internalLength', external: 'externalLength' },
    { internal: 'internalWidth', external: 'externalWidth' },
    { internal: 'internalHeight', external: 'externalHeight' }
  ];

  dimensionPairs.forEach(pair => {
    const internalControl = form.get(pair.internal);
    const externalControl = form.get(pair.external);

    if (internalControl && externalControl) {
      const internalValue = internalControl.value;
      const externalValue = externalControl.value;

      // Only validate if both values exist and are numbers
      if (internalValue != null && externalValue != null &&
        !isNaN(Number(internalValue)) && !isNaN(Number(externalValue))) {

        if (Number(internalValue) > Number(externalValue)) {
          // Set error on internal field
          const currentErrors = { ...internalControl.errors };
          currentErrors['dimensionMismatch'] = {
            message: `${pair.internal.replace('internal', 'Internal')} cannot be greater than ${pair.external.replace('external', 'External')}`,
            externalValue: externalValue
          };
          internalControl.setErrors(currentErrors);

          // Add to overall form errors
          errors[`${pair.internal}_mismatch`] = true;
        } else {
          // Clear dimension mismatch error if it exists
          if (internalControl.hasError('dimensionMismatch')) {
            const currentErrors = { ...internalControl.errors };
            delete currentErrors['dimensionMismatch'];
            if (Object.keys(currentErrors).length === 0) {
              internalControl.setErrors(null);
            } else {
              internalControl.setErrors(currentErrors);
            }
          }
        }
      }
    }
  });

  return Object.keys(errors).length > 0 ? errors : null;
}


interface FieldConfig {
  name: string;
  [key: string]: any;
}

interface FieldGroup {
  group: string;
  fields: FieldConfig[];
  [key: string]: any;
}

interface FieldUpdate {
  group: string;
  fields: string[];
  changes: Record<string, any>;
}

@Component({
  selector: 'app-dynamic-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, ReactiveFormsModule,
    InputTextModule, InputTextarea, DropdownModule,
    CheckboxModule, RadioButtonModule, CalendarModule,
    PasswordModule, ButtonModule, FormErrorPipe,
    InputTransformDirective, ButtonGroupModule,
    MultiSelect, AutoComplete, TableModule, TooltipModule, ConfirmDialogModule, DialogModule, FileUploadComponent, primeNgModules, RoleMenuMappingComponent, MobileCountryInputComponent, TabViewModule
  ],
  providers: [ConfirmationService],
  templateUrl: './dynamic-form.component.html',
  styleUrls: ['./dynamic-form.component.scss']
})
export class DynamicFormComponent implements OnInit, OnChanges, OnDestroy {
  private _shipPointNameManualEditSub: any;
  private _shipPointNameAutoFillSub: any;
  private _shipPointNameManualEdit = false;
  private _isAutoFillingName = false;
  private _shipPointNameAutoFillActivated = true;
  private _shipPointInitialSignature = '';
  isInitialPageLoad: boolean = true;
  filterStates: Record<string, WritableSignal<boolean>> = {};
  showRoleDialog = false;
  clientRolePayload: any = null;
  private roleDialogClosingByAction = false;
  tabularCellViewDialogVisible = false;
  tabularCellViewDialogHeaderKey = '';
  tabularCellViewDialogHeaderFallback = '';
  tabularCellViewDialogContent = '';

  // Tab/List layout mode for tabular fields
  tabularViewMode: 'tabs' | 'list' = 'tabs';

  toggleTabularViewMode() {
    this.tabularViewMode = this.tabularViewMode === 'tabs' ? 'list' : 'tabs';
    this.requestViewUpdate();
  }

  getVisibleTabularFields(): any[] {
    return (this.flattenedFields || []).filter(f => this.isTabularField(f) && this.isTabularFieldVisible(f));
  }

  // --- Location Search (for location-search field type) ---
  locationSearchSuggestions: { [fieldName: string]: any[] } = {};
  locationSearchLoading: { [fieldName: string]: boolean } = {};
  private _locationSearchSubjects: { [fieldName: string]: Subject<string> } = {};

  private setupFullNameAutoFill() {
    if (!this.form) return;

    // employee master - fullName
    if (this.master === 'employee') {
      const firstNameCtrl = this.form.get('firstName');
      const middleNameCtrl = this.form.get('middleName');
      const lastNameCtrl = this.form.get('lastName');
      const fullNameCtrl = this.form.get('fullName');
      if (!firstNameCtrl || !lastNameCtrl || !fullNameCtrl) return;
      const updateFullName = () => {
        const first = firstNameCtrl.value ? String(firstNameCtrl.value).trim() : '';
        const middle = middleNameCtrl ? String(middleNameCtrl.value || '').trim() : '';
        const last = lastNameCtrl.value ? String(lastNameCtrl.value).trim() : '';
        let fullName = '';
        if (first && last && middle) fullName = `${first} ${middle} ${last}`;
        else if (first && last) fullName = `${first} ${last}`;
        else if (first) fullName = first;
        else if (last) fullName = last;
        fullNameCtrl.setValue(fullName, { emitEvent: false });
      };
      firstNameCtrl.valueChanges.subscribe(updateFullName);
      if (middleNameCtrl) middleNameCtrl.valueChanges.subscribe(updateFullName);
      lastNameCtrl.valueChanges.subscribe(updateFullName);
      updateFullName();
    }
  }
  // Helper for viewOnly dropdown display
  getDropdownDisplayValue(field: any): string {
    const value = this.form?.get(field.name)?.value;
    const options = this.getFieldOptions(field.name);
    const labelKey = this.resolveOptionLabel(field);
    const valueKey = this.resolveOptionValue(field);
    if (!options || options.length === 0) return '-';
    if (value === undefined || value === null || value === '') return '-';
    const found = options.find((opt: any) => (opt[valueKey] ?? opt['value']) === value);
    return found ? (found[labelKey] ?? found['label'] ?? value) : '-';
  }

  // Helper for viewOnly multi-select display
  getMultiSelectDisplayValue(field: any): string[] {
    const value = this.form?.get(field.name)?.value;
    const options = this.getFieldOptions(field.name);
    const labelKey = this.resolveOptionLabel(field);
    const valueKey = this.resolveOptionValue(field);
    if (!options || options.length === 0 || !Array.isArray(value) || value.length === 0) return [];
    return value.map((v: any) => {
      const found = options.find((opt: any) => (opt[valueKey] ?? opt['value']) === v);
      return found ? (found[labelKey] ?? found['label'] ?? v) : '-';
    });
  }
  @Input() viewOnly: boolean = false;
  /**
   * Auto-fill GST in the gstDetail tabular form (add/edit row form) when main PAN and tabular stateId are set
   */
  private setupgstDetailTabularFormGSTAutoFill() {
    // For company master with gstDetail or vendorBranches tabular field
    if (!this.form) return;
    const mainPanControl = this.form.get('panNo');
    // Helper to get state code from stateId only
    const getStateCode = (stateId: string) => {
      const stateOpt = this.fieldOptions['stateId']?.find((s: any) => s.id === stateId);
      return stateOpt?.stateCode || '';
    };

    // Setup GST autofill for a given tabular form name (if present)
    const setupForTabular = (tabularName: string) => {
      const tabularForm = this.tabularForms[tabularName];
      if (!tabularForm) return;
      const updateTabularGST = () => {
        // Try to get PAN from tabular form first, else from main form
        let pan = tabularForm.get('panNo')?.value;
        if (!pan && mainPanControl) pan = mainPanControl.value;
        pan = pan ? String(pan).toUpperCase() : '';
        // Only use stateId
        const stateId = tabularForm.get('stateId')?.value;
        const gstControl = tabularForm.get('gstNo');
        if (!pan || pan.length < 10 || !stateId || !gstControl) return;
        const stateCode = getStateCode(stateId);
        const prefix = `${stateCode}${pan}`;
        // If already a full GST, do not overwrite
        if (gstControl.value && gstControl.value.length === 15) {
          return;
        }
        // Only set prefix if gstNo is empty or matches prefix
        if (!gstControl.value || gstControl.value === prefix) {
          gstControl.setValue(prefix, { emitEvent: false });
        }
      };
      // Listen to both PAN in tabular and main form
      if (mainPanControl) mainPanControl.valueChanges.subscribe(() => updateTabularGST());
      if (tabularForm.get('panNo')) tabularForm.get('panNo')?.valueChanges.subscribe(() => updateTabularGST());
      // Listen to stateId changes only
      if (tabularForm.get('stateId')) tabularForm.get('stateId')?.valueChanges.subscribe(() => updateTabularGST());
    };

    // Apply to both gstDetail and vendorBranches if present
    ['gstDetail', 'vendorBranches'].forEach(setupForTabular);
  }
  /**
   * Auto-fill GST in gstDetail tabular rows when main PAN and row stateId are set
   */
  private setupgstDetailGSTAutoFill() {
    // Only for company master with gstDetail tabular field
    if (!this.form || !this.tabularFieldData['gstDetail']) {
      return;
    }
    const mainPanControl = this.form.get('panNo');
    // Helper to get state code from stateId or gstStateId
    const getStateCode = (stateId: string) => {
      const stateOpt = this.fieldOptions['stateId']?.find((s: any) => s.id === stateId) ||
        this.fieldOptions['gstStateId']?.find((s: any) => s.id === stateId);
      return stateOpt?.stateCode || '';
    };

    // Function to update GST for all rows
    const updateAllRowsGST = () => {
      const rows = this.tabularFieldData['gstDetail'] || [];
      rows.forEach((row: any, idx: number) => {
        // Try to get PAN from row first, else from main form
        let pan = row.panNo;
        if (!pan && mainPanControl) pan = mainPanControl.value;
        pan = pan ? String(pan).toUpperCase() : '';
        // Support both stateId and gstStateId
        const stateId = row.stateId || row.gstStateId;
        if (!pan || pan.length < 10 || !stateId) return;
        const stateCode = getStateCode(stateId);
        const prefix = `${stateCode}${pan}`;
        // If already a full GST, do not overwrite
        if (row.gstNo && row.gstNo.length === 15) {
          return;
        }
        // Only set prefix if gstNo is empty or matches prefix
        if (!row.gstNo || row.gstNo === prefix) {
          row.gstNo = prefix;
        }
      });
    };
    this._gstDetailAutoFillUpdateFn = updateAllRowsGST;

    // Listen for PAN changes in main form
    if (mainPanControl) mainPanControl.valueChanges.subscribe(() => {
      updateAllRowsGST();
    });

    // Attach listeners for current/new rows.
    const attachRowListeners = () => {
      const rows = this.tabularFieldData['gstDetail'] || [];
      rows.forEach((row: any) => {
        if (!row || row._gstStateListener) {
          return;
        }
        Object.defineProperty(row, '_gstStateListener', {
          value: true,
          enumerable: false
        });
        // Use getter/setter for row-level reactive updates.
        let _stateId = row.stateId;
        let _gstStateId = row.gstStateId;
        let _panNo = row.panNo;
        Object.defineProperty(row, 'stateId', {
          get() { return _stateId; },
          set(val) {
            _stateId = val;
            updateAllRowsGST();
          },
          configurable: true,
          enumerable: true
        });
        Object.defineProperty(row, 'gstStateId', {
          get() { return _gstStateId; },
          set(val) {
            _gstStateId = val;
            updateAllRowsGST();
          },
          configurable: true,
          enumerable: true
        });
        Object.defineProperty(row, 'panNo', {
          get() { return _panNo; },
          set(val) {
            _panNo = val;
            updateAllRowsGST();
          },
          configurable: true,
          enumerable: true
        });
      });
    };
    this._gstDetailAttachListenersFn = attachRowListeners;
    attachRowListeners();
    updateAllRowsGST();
  }
  // Helper to attach tabular field name to column for typeahead
  addTabularFieldName(column: any, fieldName: string) {
    return { ...column, _tabularFieldName: fieldName };
  }
  // Returns true if a tabular column should be visible in the current mode
  isTabularColumnVisible(column: any): boolean {
    if (column?.hidden) return false;
    if (this.isAddMode && column?.showInAdd === false) return false;
    if (!this.isAddMode && column?.showInEdit === false) return false;
    if (column?.showWhen && this.form) {
      return this.evaluateShowWhen(column.showWhen, this.form.getRawValue());
    }
    return true;
  }

  // Returns true if a tabular field should be rendered based on hidden/showWhen conditions
  isTabularFieldVisible(field: any): boolean {
    if (!field) {
      return true;
    }

    if (field.hidden) {
      return false;
    }

    if (!field.showWhen || !this.form) {
      return true;
    }

    return this.evaluateShowWhen(field.showWhen, this.form.getRawValue());
  }
  hideUpdateRfqButton = false;
  sendToVendorDisabled = false;
  sentToVendorMap: { [key: string]: boolean } = {};

  /**
   * Handler for Send to Vendor button click in tabular row
   * Calls API directly (no event emission)
   */
  private procurementService = inject(ProcurementService);
  private translation = inject(TranslationService);
  private apiClient = inject(ApiClientService);

  onSendToVendor(item: any) {
    this.sendToVendorDisabled = true;
    this.hideUpdateRfqButton = true;
    const rfqId = item?.RFQId || item?.rfqId || item?.id;
    const vendorId = item?.vendorId || item?.vendor?.id || item?.vendorID;
    if (!rfqId || !vendorId) {
      this.utilityService.showWarn('Missing RFQ or Vendor ID.');
      this.sendToVendorDisabled = false;
      return;
    }
    const payload = { vendorIds: [vendorId] };
    this.procurementService.sendToVendor(rfqId, payload).subscribe({
      next: () => {
        // Mark as sent
        item.sentToVendor = true;
        this.sentToVendorMap[vendorId] = true;
        this.utilityService.showSuccess(
          this.translation.translate('common.sentToVendorSuccessfully', 'Sent to vendor successfully.')
        );
        this.sendToVendorDisabled = false;
      },
      error: () => {
        this.utilityService.showError(
          this.translation.translate('errorMessages.sendToVendorFailed', 'Failed to send to vendor.')
        );
        this.sendToVendorDisabled = false;
      }
    });
  }
  /**
   * Typeahead handler for select/multi-select dropdowns. Fetches options from API as user types.
   */


  buildNestedFilter(field: string, searchTerm: string, isArray = false): Record<string, any> {
    const value = { contains: searchTerm };

    // Normal field
    if (!field.includes('.')) {
      return { [field]: value };
    }

    const parts = field.split('.');

    const nestedFilter = parts
      .slice(isArray ? 1 : 0)
      .reduceRight(
        (acc, key) => ({ [key]: acc }),
        value as Record<string, any>
      );

    return isArray
      ? {
        [parts[0]]: {
          some: nestedFilter
        }
      }
      : nestedFilter;
  }

  onDropdownTypeahead(event: any, field: any) {
    const searchTerm = event?.filter ?? '';
    // If searchTerm is empty, show all options (no filter)
    if (searchTerm.length === 0) {
      if (field?.options?.type === 'dynamic' && field?.options?.endpoint) {
        const optionsConfig = { ...field.options, payload: { ...(field.options.payload || {}) } };
        let data = {
          field: field,
          rowData: this.initialValue
        }
        this.dynamicOptionsService.getOptions(optionsConfig, data).subscribe((options: any[]) => {
          const key = field?._tabularFieldName ? `tabular_${field._tabularFieldName}_${field.name}` : field.name;
          const merged = this.mergeSelectedOptions(field, options, key);
          this.fieldOptions[key] = this.mergeTabularRowOptions(key, merged, field);
        });
      } else if (field?.options?.type === 'dependent' && field?.options?.parentField) {
        // Support object or string for parentField
        let parentFieldConfig = field.options.parentField;
        let parentFieldName = typeof parentFieldConfig === 'object' && parentFieldConfig !== null
          ? parentFieldConfig.field
          : parentFieldConfig;
        let parentFilterKey = typeof parentFieldConfig === 'object' && parentFieldConfig !== null
          ? parentFieldConfig.mapTo || parentFieldConfig.field
          : parentFieldConfig;
        // Use parentKey if present
        if (field.options && field.options.parentKey) {
          parentFilterKey = field.options.parentKey;
        }

        const parentValue = this.form.get(parentFieldName)?.value;
        if (parentValue) {
          // Always use 'codeType' as parent filter key for moduleName/componentName in 'component' master
          let parentField = field.options.parentField;
          if ((field.name === 'moduleName' || field.name === 'componentName') && this.master === 'component') {
            parentFilterKey = 'codeType';
          }
          if (field.name === 'moduleName') parentField = null;
          if (field?.options?.removeParentFieldFromPayload) parentField = null;
          let payload = { ...(field.options.payload || {}) };
          payload.filters = payload.filters || {};
          const isFlat = field.options?.flatFilter === true || field.options?.parentField?.flatFilter === true;
          if (isFlat) {
            payload.filters[parentFilterKey] = parentValue;
          } else {
            payload.filters[parentFilterKey] = { equals: parentValue };
          }
          const optionsConfig = { ...field.options, payload };
          const parentFieldKey = typeof parentField === 'object' && parentField !== null
            ? parentField.mapTo || parentField.field
            : parentField;
          this.dynamicOptionsService.getDependentOptions(optionsConfig, parentValue, parentFieldKey)
            .subscribe((options: any[]) => {
              const key = field?._tabularFieldName ? `tabular_${field._tabularFieldName}_${field.name}` : field.name;
              const merged = this.mergeSelectedOptions(field, options, key);
              this.fieldOptions[key] = this.mergeTabularRowOptions(key, merged, field);
            });
        }
      } else if (field?.name) {
        this.fieldOptions[field.name] = this.mergeSelectedOptions(field, [], field.name);
        this.fieldOptionsLoaded[field.name] = false;
      }
      return;
    }
    // If only one character, do not hit API, just clear options
    if (searchTerm.length === 1) {
      if (field?.name) {
        const key = field?._tabularFieldName ? `tabular_${field._tabularFieldName}_${field.name}` : field.name;
        const merged = this.mergeSelectedOptions(field, [], key);
        this.fieldOptions[key] = this.mergeTabularRowOptions(key, merged, field);
        this.fieldOptionsLoaded[field.name] = false;
      }
      return;
    }

    // Only hit API if more than 1 character is typed
    if (field?.options?.type === 'dynamic' && field?.options?.endpoint) {
      const filterKey = field?.options?.searchPayloadKey || field?.options?.optionLabel || this.resolveOptionLabel(field) || 'name';
      const filter = this.buildNestedFilter(filterKey, searchTerm, field?.options?.isSearchPayloadkeyArray);
      const basePayload = field.options.payload || {};
      const mergedFilters = {
        ...(basePayload.filters || {}),
        ...filter
      };
      const optionsConfig = {
        ...field.options,
        payload: {
          ...basePayload,
          filters: mergedFilters
        }
      };
      this.dynamicOptionsService.getOptions(optionsConfig).subscribe((options: any[]) => {
        const key = field?._tabularFieldName ? `tabular_${field._tabularFieldName}_${field.name}` : field.name;
        const merged = this.mergeSelectedOptions(field, options, key);
        this.fieldOptions[key] = this.mergeTabularRowOptions(key, merged, field);
      });
    } else if (field?.options?.type === 'dependent' && field?.options?.parentField) {
      // Support object or string for parentField
      let parentFieldConfig = field.options.parentField;
      let parentFieldName = typeof parentFieldConfig === 'object' && parentFieldConfig !== null
        ? parentFieldConfig.field
        : parentFieldConfig;
      let parentFilterKey = typeof parentFieldConfig === 'object' && parentFieldConfig !== null
        ? parentFieldConfig.mapTo || parentFieldConfig.field
        : parentFieldConfig;
      // Use parentKey if present
      if (field.options && field.options.parentKey) {
        parentFilterKey = field.options.parentKey;
      }
      // Check if this is a tabular field (column)
      let parentValue;
      if (field._tabularFieldName) {
        // Get parent value from tabular form
        const tabularForm = this.tabularForms[field._tabularFieldName];
        parentValue = tabularForm?.get(parentFieldName)?.value;
      } else {
        // Get parent value from main form
        parentValue = this.form.get(parentFieldName)?.value;
      }
      if (parentValue) {
        // Hardcode payload for parentId and moduleName in component master
        if (this.master === 'component' && (field.name === 'parentId' || field.name === 'moduleName')) {
          let payload: any = {};
          const dynamicEndpoints = field.options.dynamicEndpoints || {};
          const endpointConfig = dynamicEndpoints[parentValue];
          let parentField = field.options.parentField;
          if (endpointConfig && endpointConfig.payload) {
            // For parentId: filter by componentType, value from config; search by componentName
            // For moduleName: filter by codeType, value from config; search by codeValue
            if (field.name === 'moduleName') {
              parentField = null; // no parentField filtering for moduleName
              const configCodeType = endpointConfig.payload.filters?.codeType?.equals;
              payload.filters = {
                codeType: { equals: configCodeType }
              };
              if (searchTerm && searchTerm.length > 1) {
                payload.filters.codeValue = { contains: searchTerm };
              }
            } else if (field.name === 'parentId') {
              parentField = null;
              const configComponentType = endpointConfig.payload.filters?.componentType?.equals;
              payload.filters = {
                componentType: { equals: configComponentType }
              };
              if (searchTerm && searchTerm.length > 1) {
                payload.filters.componentName = { contains: searchTerm };
              }
            }
            // Add sortBy and sortOrder if present in endpointConfig.payload
            if (endpointConfig.payload.sortBy) payload.sortBy = endpointConfig.payload.sortBy;
            if (endpointConfig.payload.sortOrder) payload.sortOrder = endpointConfig.payload.sortOrder;
          }
          const optionsConfig = {
            endpoint: endpointConfig?.endpoint || field.options.endpoint,
            optionLabel: endpointConfig?.optionLabel || field.options.optionLabel,
            optionValue: endpointConfig?.optionValue || field.options.optionValue,
            payload
          };
          const parentFieldKey = typeof parentField === 'object' && parentField !== null
            ? parentField.mapTo || parentField.field
            : parentField;
          this.dynamicOptionsService.getDependentOptions(optionsConfig, parentValue, parentFieldKey)
            .subscribe((options: any[]) => {
              const key = field?._tabularFieldName ? `tabular_${field._tabularFieldName}_${field.name}` : field.name;
              const merged = this.mergeSelectedOptions(field, options, key);
              this.fieldOptions[key] = this.mergeTabularRowOptions(key, merged, field);
            });
        } else {
          // ...existing code for other dependent fields...
          const filterKey = field?.options?.searchPayloadKey || field?.options?.optionLabel || this.resolveOptionLabel(field) || 'name';
          let payload = { ...(field.options.payload || {}) };
          payload.filters = payload.filters || {};
          let parentField = field.options.parentField;
          if ((field.name === 'moduleName' || field.name === 'componentName') && this.master === 'component') {
            parentFilterKey = 'codeType';
          }
          if (field.name === 'moduleName') parentField = null;
          if (field?.options?.removeParentFieldFromPayload) parentField = null;
          const isFlat = field.options?.flatFilter === true || field.options?.parentField?.flatFilter === true;
          if (isFlat) {
            payload.filters[parentFilterKey] = parentValue;
          } else {
            payload.filters[parentFilterKey] = { equals: parentValue };
          }

          if (field?.options?.searchPayloadKey && field?.options?.searchPayloadType) {
            let filter = this.buildNestedFilter(field?.options?.searchPayloadKey, searchTerm, field?.options?.isSearchPayloadkeyArray);
            payload.filters = { ...payload.filters, ...filter };
          } else {
            payload.filters[filterKey] = { contains: searchTerm };
          }

          const optionsConfig = { ...field.options, payload };
          const parentFieldKey = typeof parentField === 'object' && parentField !== null
            ? parentField.mapTo || parentField.field
            : parentField;
          this.dynamicOptionsService.getDependentOptions(optionsConfig, parentValue, parentFieldKey)
            .subscribe((options: any[]) => {
              const key = field?._tabularFieldName ? `tabular_${field._tabularFieldName}_${field.name}` : field.name;
              const merged = this.mergeSelectedOptions(field, options, key);
              this.fieldOptions[key] = this.mergeTabularRowOptions(key, merged, field);
            });
        }
      }
    }
  }


  /**
   * Helper: Always return string property name for optionLabel/optionValue for PrimeNG
   * If config has function, fallback to a default property (e.g. 'name' or 'code')
   */
  resolveOptionLabel(field: any): string {
    // Handle dynamicEndpoints (for dependent fields like geo in zone/subzone)
    if (field?.options?.dynamicEndpoints && field?.parentFieldValue) {
      const config = field.options.dynamicEndpoints[field.parentFieldValue];
      if (config && config.optionLabel) return config.optionLabel;
    }
    const label = field?.options?.optionLabel;
    if (typeof label === 'string') return label;
    // fallback: if function, use 'code' or 'name' or 'label' if present in first option
    const opts = this.getFieldOptions(field?.name);
    if (opts && opts.length > 0) {
      if ('code' in opts[0]) return 'code';
      if ('name' in opts[0]) return 'name';
      if ('label' in opts[0]) return 'label';
    }
    return '';
  }

  resolveOptionValue(field: any): string {
    // Handle dynamicEndpoints (for dependent fields like geo in zone/subzone)
    if (field?.options?.dynamicEndpoints && field?.parentFieldValue) {
      const config = field.options.dynamicEndpoints[field.parentFieldValue];
      if (config && config.optionValue) return config.optionValue;
    }
    const value = field?.options?.optionValue;
    if (typeof value === 'string') return value;
    // fallback: if function, use 'id' or 'code' or 'value' if present in first option
    const opts = this.getFieldOptions(field?.name);
    if (opts && opts.length > 0) {
      if ('id' in opts[0]) return 'id';
      if ('code' in opts[0]) return 'code';
      if ('value' in opts[0]) return 'value';
    }
    return '';
  }
  // TrackBy function for tabular rows to force re-render on _rowId change
  trackByRowId(index: number, item: any) {
    return item._rowId || index;
  }
  // Store base values for incDecKey fields (dynamic, config-driven)
  incDecBase: { [key: string]: number } = {};
  // Helper to get allowed min/max for any incDecKey field (dynamic)
  getIncDecMinMax(field: any): { min: number | null, max: number | null } {
    if (field?.config?.incDecKey && typeof this.incDecBase[field.name] === 'number') {
      const percent = field.config.incDecKey.percent ?? 10;
      const base = this.incDecBase[field.name];
      return {
        min: base * (1 - percent / 100),
        max: base * (1 + percent / 100)
      };
    }
    return { min: null, max: null };
  }
  tHrsBase: number | null = null;
  // Prevent manual typing in t_hrs except arrow keys
  onTHrsKeydown(event: KeyboardEvent) {
    const allowed = ["ArrowUp", "ArrowDown", "Tab", "Shift", "Control", "Alt", "Meta"];
    if (allowed.includes(event.key)) return;
    event.preventDefault();
  }

  @Input() fields: any[] = [];
  @Input() initialValue: any = {};
  @Input() submitLabel: string = 'Save';
  @Input() cancelLabel: string = 'Cancel';
  @Input() showCancel: boolean = true;
  @Input() showReset: boolean = true;
  @Input() resetLabel: string = 'Reset';
  @Input() master: string = ''; // Added master input
  @Input() returnUrl: string = ''; // Added returnUrl input
  @Input() isAddMode: boolean = false; // Added isAddMode input
  @Input() isEditMode: boolean = false; // Added isEditMode input
  @Input() isDeleteMode: boolean = false; // Added isDeleteMode input
  @Input() isViewMode: boolean = false; // Added isViewMode input
  @Input() isReadOnly: boolean = false; // Added isReadOnly input
  @Input() isTabular: boolean = false; // Added isTabular input
  @Input() tabularData: any[] = []; // Added tabularData input
  @Input() tabularColumns: any[] = []; // Added tabularColumns input
  @Input() tabularAddLabel: string = 'Add'; // Added tabularAddLabel input
  @Input() tabularEditLabel: string = 'Edit'; // Added tabularEditLabel input
  @Input() tabularDeleteLabel: string = 'Delete'; // Added tabularDeleteLabel input
  @Input() tabularViewLabel: string = 'View'; // Added tabularViewLabel input
  @Input() tabularAddButton: boolean = true; // Added tabularAddButton input
  @Input() tabularEditButton: boolean = true; // Added tabularEditButton input
  @Input() tabularDeleteButton: boolean = true; // Added tabularDeleteButton input
  @Input() tabularViewButton: boolean = true; // Added tabularViewButton input
  @Input() tabularAddButtonLabel: string = 'Add New'; // Added tabularAddButtonLabel input
  @Input() tabularEditButtonLabel: string = 'Edit'; // Added tabularEditButtonLabel input
  @Input() tabularDeleteButtonLabel: string = 'Delete'; // Added tabularDeleteButtonLabel input
  @Input() tabularViewButtonLabel: string = 'View Details'; // Added tabularViewButtonLabel input

  @Output() formSubmit = new EventEmitter<any>();
  @Output() formSaveAndStay = new EventEmitter<any>();
  @Output() submitConfirmed = new EventEmitter<any>();
  @Input() showSubmitButton: boolean = false;
  @Output() formCancel = new EventEmitter<any>();
  @Output() tabularAdd = new EventEmitter<any>(); // Added tabularAdd output
  @Output() tabularEdit = new EventEmitter<any>(); // Added tabularEdit output
  @Output() tabularDelete = new EventEmitter<any>(); // Added tabularDelete output
  @Output() tabularView = new EventEmitter<any>(); // Added tabularView output

  @ViewChild('formElement') formElement!: ElementRef;
  private readonly cdr = inject(ChangeDetectorRef);
  private utilityService = inject(UtilityService);

  private requestViewUpdate(): void {
    this.cdr.markForCheck();
  }

  // For Submit Button Handlers
  isSubmitDialogVisible = false;
  onSubmitDialogYes() {
    this.isSubmitDialogVisible = false;
    const payload = { ...this.getFormValueForSubmit(), submit: true };
    this.submitConfirmed.emit(payload);
  }
  onSubmitDialogNo() {
    this.isSubmitDialogVisible = false;
  }
  getFormValueForSubmit() {
    const rawValue = this.form.getRawValue();
    if (this.tabularFieldData && typeof this.tabularFieldData === 'object' && !Array.isArray(this.tabularFieldData)) {
      const updatedTabularData = this.convertDatesToISO(this.tabularFieldData);
      Object.keys(updatedTabularData).forEach(key => {
        rawValue[key] = updatedTabularData[key];
      });
    }
    // Remove all fields with blank string, null, or undefined values
    Object.keys(rawValue).forEach(key => {
      const val = rawValue[key];
      if (val === null || val === '' || typeof val === 'undefined') {
        delete rawValue[key];
      }
    });
    return rawValue;
  }

  convertDatesToISO(data: any): any {
    if (Array.isArray(data)) {
      return data.map(item => this.convertDatesToISO(item));
    }
    if (data !== null && typeof data === 'object') {
      Object.keys(data).forEach(key => {
        const value = data[key];
        if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/.test(value)) {
          data[key] = new Date(value.replace(' ', 'T')).toISOString();
        } else {
          this.convertDatesToISO(value);
        }
      });
    }
    return data;
  }

  form!: FormGroup;
  fieldOptions: { [key: string]: any[] } = {};
  private initialFieldOptions: { [key: string]: any[] } = {};
  fieldOptionsLoading: { [key: string]: boolean } = {}; // Prevent duplicate API calls
  fieldOptionsLoaded: { [key: string]: boolean } = {}; // Prevent re-fetch loop on empty API response
  private isSubmitting = false;
  private subscriptions: any[] = [];
  tabularVisibility: { [key: string]: boolean } = {};

  // Tabular data properties
  tabularForm!: FormGroup;
  isAddingNewItem: boolean = false;
  tempTabularData: any[] = [];

  // New properties for integrated tabular fields
  tabularFields: any[] = [];
  tabularFieldData: { [key: string]: any[] } = {};

  // Tabular form management
  tabularForms: { [key: string]: FormGroup } = {};
  editingIndex: number = -1;
  editingFieldName: string = '';
  tabularFormSubscriptions: Map<string, any> = new Map();
  // Tabular field dependencies
  tabularDependencies: Map<string, any> = new Map();
  formGroup: any;
  cityOptions: any;
  visibleFlatFields: any[] = [];
  private flattenedFieldsCache: any[] = [];
  private visibilityDependencyFields: string[] = [];
  private hasShowWhenRules = false;
  private lastVisibilitySignature = '';
  private readonly defaultResponsiveClass = 'col-span-12';

  constructor(
    private fb: FormBuilder,
    private dynamicOptionsService: DynamicOptionsService,
    private masterFieldConfigService: MasterFieldConfigService,
    private confirmationService: ConfirmationService,
    private commonFunctionService: CommonFunctionService,
    private http: HttpClient


  ) {
  }
  // --- GST Calculation State Cache ---
  private _gstListenerControls = new Set<any>();  // Keeps track of which controls already have listeners
  private _gstDetailAutoFillUpdateFn: (() => void) | null = null;
  private _gstDetailAttachListenersFn: (() => void) | null = null;
  private _isCompanyStorageListenerAttached = false;
  private _storageChangeHandler?: (event: StorageEvent) => void;

  private applySelectedCompanyForOwnOwnership(): void {
    const ownershipControl = this.form?.get('ownershipType');
    const companyControl = this.form?.get('companyId');
    if (!companyControl || !ownershipControl) {
      return;
    }

    const ownershipValue = ownershipControl.value;
    const storedCompanyId = localStorage.getItem('selectCompanyId');
    const storedCompanyName = localStorage.getItem('selectedCompany') || '';

    if (ownershipValue === 'Own' && storedCompanyId) {
      if (companyControl.value !== storedCompanyId) {
        companyControl.setValue(storedCompanyId, { emitEvent: false });
      }

      const fieldsToSearch = this.fields?.[0]?.group ? this.flattenGroupedFields(this.fields, true) : this.fields;
      const fieldDef = fieldsToSearch?.find((f: any) => f.name === 'companyId');
      const optionValueKey = fieldDef?.options?.optionValue || 'id';
      const optionLabelKey = fieldDef?.options?.optionLabel || 'name';
      const existingOptions = this.fieldOptions['companyId'] || [];
      const alreadyIncluded = existingOptions.some((opt: any) => opt?.[optionValueKey] === storedCompanyId);

      if (!alreadyIncluded) {
        const selectedOption: any = { [optionValueKey]: storedCompanyId, [optionLabelKey]: storedCompanyName || storedCompanyId };
        this.fieldOptions['companyId'] = [selectedOption, ...existingOptions];
      }
      return;
    }

    if (companyControl.value) {
      companyControl.setValue('', { emitEvent: false });
    }
  }


  updateNestedFields<T extends FieldGroup[]>(
    config: T,
    updates: FieldUpdate[]
  ): T {

    updates.forEach(({ group, fields, changes }) => {

      // Find required group
      const groupConfig = config.find(
        item => item.group === group
      );

      if (!groupConfig?.fields?.length) {
        return;
      }

      // Find required fields
      groupConfig.fields.forEach(field => {

        if (!fields.includes(field.name)) {
          return;
        }

        // Apply all requested changes
        Object.entries(changes).forEach(([path, value]) => {

          const keys = path.split(".");
          let current: any = field;

          // Navigate/create nested objects
          for (let i = 0; i < keys.length - 1; i++) {

            const key = keys[i];

            if (
              current[key] === null ||
              current[key] === undefined ||
              typeof current[key] !== "object"
            ) {
              current[key] = {};
            }

            current = current[key];
          }

          // Set final value
          current[keys[keys.length - 1]] = value;
        });
      });
    });

    return config;
  }

  ngOnInit() {
    this.isInitialPageLoad = false;
    this.initializeTabularFields();
    this.buildForm();
    this.form.get('ownershipType')?.valueChanges.subscribe(() => this.applySelectedCompanyForOwnOwnership());
    if (this.master === 'api') {
      this.setupApiFullUrlAutoFill();
    }
    if (this.master === 'product-model') {
      this.form.get('noOfTyresWithoutStephne')?.valueChanges.subscribe(() => this.computeTotalTyres());
      this.form.get('noOfStephne')?.valueChanges.subscribe(() => this.computeTotalTyres());
      this.computeTotalTyres();
    }
    setTimeout(() => this.setupShipPointNameAutoFill(), 0);
    this.setupFullNameAutoFill();
    this.setupTyreItemAutoFill();
    setTimeout(() => this.setupgstDetailTabularFormGSTAutoFill(), 500);
    setTimeout(() => this.setupgstDetailGSTAutoFill(), 500);
    this.loadDynamicOptions();
    this.setupDependentFields();
    // Deferred retry: MobileCountryInputComponent fetches countries asynchronously and sets
    // countryId with { emitEvent: false }, so valueChanges never fires. After ~600 ms the
    // country API has usually resolved; we re-check every dependent field whose parent now
    // has a value but whose options are still empty and load them.
    setTimeout(() => this.retriggerDependentOptionsForPrefill(), 600);
    this.loadGetFields();
    this.setupSyncFields();
    this.setupGeoAutoFill();
    this.setupTemplateAutoFill();
    this.setupLinkedFieldHandlers();
    this.form.valueChanges.subscribe(() => {
      this.updateDynamicValidators();
    });
    if (
      (this.form.get('fromDate') && this.form.get('toDate')) ||
      (this.form.get('startDate') && this.form.get('endDate'))
    ) {
      this.form.setValidators(this.dateRangeValidator.bind(this));
      this.form.updateValueAndValidity();
    }
    // Unified GST update logic
    const updateGstFromStateAndPan = () => {
      const stateId = this.form.get('stateId')?.value;
      const panNo = this.form.get('panNo')?.value;
      const gstControl = this.form.get('gstNo');

      if (!stateId || !panNo || !gstControl) return;

      const selectedState = this.fieldOptions['stateId']?.find((s: any) => s.id === stateId);
      if (!selectedState) return;

      const stateCode = selectedState.stateCode || '';
      const panUpper = panNo.toUpperCase();

      const currentGst = gstControl.value || '';
      const oldSuffix = currentGst.slice(-3); // preserve last 3 characters (user input)
      const newGst = `${stateCode}${panUpper}${oldSuffix}`;

      if (gstControl.value !== newGst) {
        gstControl.setValue(newGst, { emitEvent: false });
      }
    };
    this.form.get('stateId')?.valueChanges.subscribe(updateGstFromStateAndPan);
    this.form.get('panNo')?.valueChanges.subscribe(updateGstFromStateAndPan);
    this.setupSyncFields();
    this.setupLinkedFieldHandlers();
    this.setupSyncFields();
    this.setupFieldSync();
    this.setupTemplateAutoFill();
    this.updateDynamicValidators();
    if (this.fields) {
      const fileUploadField = this.fields.find(f => f.config?.type === 'file-upload');
      if (fileUploadField && fileUploadField.config.fetchEndpoint && this.initialValue?.id) {
        const url = `${environment.baseUrls.api}${fileUploadField.config.fetchEndpoint}/${this.initialValue.id}`;
        const payload = fileUploadField.config.fetchPayload || {};
        // Use POST and send payload as body
        this.http.post(url, payload).subscribe({
          next: (response: any) => {
            // Prefer attachments if present, fallback to documents, from response.data.data
            const filesArr = response.data?.data?.attachments || response.data?.data?.documents || [];
            this.form.get(fileUploadField.name)?.setValue(filesArr);
            // Debug: Immediately log the value in the form control after setting
            const currentVal = this.form.get(fileUploadField.name)?.value;
            this.requestViewUpdate();
          },
          error: (err) => {
            this.requestViewUpdate();
          }
        });
      }
    }
    if (!this.initialValue?.id && this.master === 'ship-point' && this.initialValue?.typeId && this.initialValue?.customerId) {
      this.fields = this.updateNestedFields(this.fields, [
        {
          group: "group.basicInformation",
          fields: ["typeId", "customerId"],
          changes: {
            "config.editable": false
          }
        },
      ]);
      this.cdr.markForCheck();
    }
    this.requestViewUpdate();
  }

  dateRangeValidator(control: AbstractControl): ValidationErrors | null {
    const formGroup = control as FormGroup;
    // Try to find a valid date field pair
    let from = formGroup.get('fromDate');
    let to = formGroup.get('toDate');
    if (!from || !to) {
      from = formGroup.get('startDate');
      to = formGroup.get('endDate');
    }
    if (from && to) {
      const error = this.commonFunctionService.validateDateRange(from.value, to.value);
      if (error) {
        // Set error on the end date field (toDate or endDate)
        to.setErrors({ ...(to.errors || {}), endDateBeforeStartDate: true });
        // Optionally clear error on from field
        if (from.errors && from.errors['endDateBeforeStartDate']) {
          const { endDateBeforeStartDate, ...rest } = from.errors;
          from.setErrors(Object.keys(rest).length ? rest : null);
        }
        return null; // Don't set group error, error is on control
      } else {
        // Clear error if valid
        if (to.errors && to.errors['endDateBeforeStartDate']) {
          const { endDateBeforeStartDate, ...rest } = to.errors;
          to.setErrors(Object.keys(rest).length ? rest : null);
        }
      }
    }
    return null;

  }
  ngOnChanges(changes: SimpleChanges) {
    if (this.isInitialPageLoad) {
      return;
    }

    if ((changes['fields'] || changes['initialValue']) && this.master) {
      this.initializeTabularFields();
      this.buildForm();
      this.initializeVisibilityTracking();
      this.loadDynamicOptions();
      this.setupDependentFields();
      setTimeout(() => this.retriggerDependentOptionsForPrefill(), 600);
      this.loadGetFields();
      this.setupGeoAutoFill();
      this.setupSyncFields();
      this.updateDynamicValidators();
      this.refreshRenderedFieldState();
      this.lastVisibilitySignature = this.createVisibilitySignature(this.form.getRawValue());
      // If master or fields change, re-setup ship-point name auto-fill
      if (this.master === 'ship-point' && this.form) {
        setTimeout(() => this.setupShipPointNameAutoFill(), 0);
      }
      if (this.master === 'tyre-item' && this.form) {
        this.setupTyreItemAutoFill();
      }
    } else if (changes['master'] && this.master) {
      this.initializeVisibilityTracking();
      this.setupFieldSync();
      this.updateDynamicValidators();
      this.refreshRenderedFieldState();
      this.lastVisibilitySignature = this.createVisibilitySignature(this.form.getRawValue());
    }

    this.requestViewUpdate();
  }

  ngOnDestroy(): void {
    this._shipPointNameAutoFillSub?.unsubscribe?.();
    this._shipPointNameManualEditSub?.unsubscribe?.();
    if (this._storageChangeHandler) {
      window.removeEventListener('storage', this._storageChangeHandler);
    }
    this.subscriptions.forEach(sub => sub?.unsubscribe?.());
    this.tabularFormSubscriptions.forEach(sub => sub?.unsubscribe?.());
    // Clean up location-search subjects
    Object.values(this._locationSearchSubjects).forEach(sub => sub?.complete?.());
    this._locationSearchSubjects = {};
  }

  private setupTyreItemAutoFill() {
    if (this.master !== 'tyre-item' || !this.form) return;

    const subGroupCtrl = this.form.get('itemSubGroupId');
    const makeCtrl = this.form.get('makeId');
    const modelCtrl = this.form.get('modelId');
    const metalTypeCtrl = this.form.get('metalTypeId');
    const descriptionCtrl = this.form.get('description');

    const itemCodeCtrl = this.form.get('itemCode');
    const itemNameCtrl = this.form.get('itemName');

    if (!itemCodeCtrl || !itemNameCtrl) return;

    const getOptionLabel = (fieldName: string, value: any, labelKey: string): string => {
      if (!value) return '';
      const options = this.fieldOptions[fieldName] || this.getFieldOptions(fieldName) || [];
      const field = this.fields.find(f => f.name === fieldName);
      const optionValueKey = field?.options?.optionValue || 'id';
      let found = options.find((o: any) => o[optionValueKey] === value || o.id === value || o.value === value);
      if (found) {
        return found[labelKey] || found.label || '';
      }
      if (this.initialValue) {
        if (fieldName === 'itemSubGroupId' && this.initialValue.itemSubGroup && this.initialValue.itemSubGroupId === value) {
          return this.initialValue.itemSubGroup.itemSubGroupName || '';
        }
        if (fieldName === 'makeId') {
          const makeObj = this.initialValue.oem || this.initialValue.make;
          if (makeObj && this.initialValue.makeId === value) {
            return makeObj.nameCode || makeObj.name || '';
          }
        }
        if (fieldName === 'modelId') {
          const modelObj = this.initialValue.productModel || this.initialValue.model;
          if (modelObj && this.initialValue.modelId === value) {
            return modelObj.modelName || modelObj.name || '';
          }
        }
        if (fieldName === 'metalTypeId' && this.initialValue.metalType && this.initialValue.metalTypeId === value) {
          return this.initialValue.metalType.codeValue || '';
        }
      }
      return '';
    };

    const updateTyreItemFields = () => {
      const subGroupValue = subGroupCtrl?.value;
      const makeValue = makeCtrl?.value;
      const modelValue = modelCtrl?.value;
      const metalTypeValue = metalTypeCtrl?.value;
      const descriptionValue = descriptionCtrl?.value ? String(descriptionCtrl.value).trim() : '';

      const subGroupLabel = getOptionLabel('itemSubGroupId', subGroupValue, 'itemSubGroupName');
      const makeLabel = getOptionLabel('makeId', makeValue, 'nameCode');

      let modelLabel = '';
      let sizeValue = '';
      if (modelValue) {
        const modelOptions = this.fieldOptions['modelId'] || this.getFieldOptions('modelId') || [];
        const field = this.fields.find(f => f.name === 'modelId');
        const optionValueKey = field?.options?.optionValue || 'id';
        const foundModel = modelOptions.find((o: any) => o[optionValueKey] === modelValue || o.id === modelValue || o.value === modelValue);
        if (foundModel) {
          modelLabel = foundModel.modelName || foundModel.label || '';
          sizeValue = foundModel.size || '';
        } else if (this.initialValue) {
          const modelObj = this.initialValue.productModel || this.initialValue.model;
          if (modelObj && this.initialValue.modelId === modelValue) {
            modelLabel = modelObj.modelName || modelObj.name || '';
            sizeValue = modelObj.size || '';
          }
        }
      }

      const metalTypeLabel = getOptionLabel('metalTypeId', metalTypeValue, 'codeValue');

      const codeParts = [subGroupLabel, makeLabel, modelLabel, sizeValue, metalTypeLabel]
        .map(val => String(val || '').trim())
        .filter(Boolean);

      let itemCode = codeParts.join('-');
      itemCode = itemCode
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '-')
        .replace(/-+/g, '-');
      itemCode = codeParts.length > 0 ? itemCode.replace(/^-+|-+$/g, '') : '';

      let itemName = itemCode;
      if (descriptionValue) {
        itemName = itemCode ? `${itemCode} - ${descriptionValue}` : descriptionValue;
      }

      if (itemCodeCtrl.value !== itemCode) {
        itemCodeCtrl.setValue(itemCode, { emitEvent: false });
      }
      if (itemNameCtrl.value !== itemName) {
        itemNameCtrl.setValue(itemName, { emitEvent: false });
      }
    };

    const valueChanges$ = [
      subGroupCtrl?.valueChanges,
      makeCtrl?.valueChanges,
      modelCtrl?.valueChanges,
      metalTypeCtrl?.valueChanges,
      descriptionCtrl?.valueChanges
    ].filter(Boolean);

    const sub = merge(...valueChanges$).subscribe(() => {
      updateTyreItemFields();
    });

    this.subscriptions.push(sub);
    if (!itemCodeCtrl.value && !itemNameCtrl.value) {
      updateTyreItemFields();
    }
  }


  clearFormControls(form: FormGroup, keys: string[]): void {
    keys.forEach(key => {
      const control = form.get(key);

      if (!control) return;

      if (control instanceof FormArray) {
        control.clear(); // Makes it []
      } else if (control instanceof FormControl) {
        control.setValue(null);
      } else if (control instanceof FormGroup) {
        // Optional: reset all controls inside nested FormGroup
        Object.keys(control.controls).forEach(childKey => {
          const childControl = control.get(childKey);
          if (childControl instanceof FormControl) {
            childControl.setValue(null);
          } else if (childControl instanceof FormArray) {
            childControl.clear();
          }
        });
      }
    });
  }

  private setupShipPointNameAutoFill() {
    if (this.master !== 'ship-point' || !this.form) return;
    // Unsubscribe previous if any
    if (this._shipPointNameAutoFillSub) this._shipPointNameAutoFillSub.unsubscribe();

    this.clearFormControls(this.form, ['additionalName', 'dealerName']);

    const dealerNameCtrl = this.form.get('dealerName');
    const additionalNameCtrl = this.form.get('additionalName');
    const customerIdCtrl = this.form.get('customerId');
    const stateIdCtrl = this.form.get('stateId');
    const cityIdCtrl = this.form.get('cityId');
    const postalCodeIdCtrl = this.form.get('postalCodeId');
    const nameCtrl = this.form.get('name');
    if ((!dealerNameCtrl && !customerIdCtrl && !additionalNameCtrl) || !stateIdCtrl || !cityIdCtrl || !postalCodeIdCtrl || !nameCtrl) {
      return;
    }

    const getSignature = (): string => {
      const customerId = customerIdCtrl?.value ?? '';
      const cityId = cityIdCtrl?.value ?? '';
      const postalCodeId = postalCodeIdCtrl?.value ?? '';
      return `${customerId}|${cityId}|${postalCodeId}`;
    };

    // Reset manual-edit flag on each setup so stale state from a previous form
    // instance does not block auto-fill in a freshly opened add/edit session.
    this._shipPointNameManualEdit = false;

    // In edit mode (isAddMode = false) with a saved name, defer auto-fill until
    // the user actually changes one of the name-driving fields (customer / city /
    // postal code).  Use !isAddMode because isEditMode is not forwarded from
    // MasterFormComponent.
    const isShipPointEditPrefill = !this.isAddMode && !!this.initialValue?.name;
    this._shipPointNameAutoFillActivated = !isShipPointEditPrefill;
    this._shipPointInitialSignature = getSignature();

    // Prevent duplicate subscriptions
    if (this._shipPointNameManualEditSub) this._shipPointNameManualEditSub.unsubscribe?.();
    this._shipPointNameManualEditSub = nameCtrl.valueChanges.subscribe(val => {
      if (val && val.length > 0 && !this._isAutoFillingName) {
        this._shipPointNameManualEdit = true;
      }
    });

    // Helper to get optionLabel for dropdowns robustly
    const getOptionLabel = (fieldName: string, value: any): string => {
      if (!value) return '';
      if (typeof value === 'object') {
        if (fieldName === 'customerId') {
          return value?.name || value?.nameCode || value?.code || value?.label || value?.value || '';
        }
        return value?.nameCode || value?.name || value?.code || value?.label || value?.value || '';
      }
      const field = this.fields.find(f => f.name === fieldName);
      const optionsFromField = this.fieldOptions[fieldName] || this.getFieldOptions(fieldName) || [];
      const optionsFromInitial = this.initialValue?.[`${fieldName}Options`] || [];
      const options = [...optionsFromField, ...optionsFromInitial];
      const optionValueKey = field?.options?.optionValue || field?.config?.optionValue || 'id';
      const optLabel = fieldName === 'postalCodeId' ? 'code' : (field?.options?.optionLabel || field?.config?.optionLabel || 'label');
      let found = options.find((o: any) => {
        return o?.[optionValueKey] == value || o?.value == value || o?.id == value || o?.[optLabel] == value;
      });
      if (!found && typeof value === 'string') {
        found = options.find((o: any) => String(o?.[optionValueKey]) === value || String(o?.value) === value || String(o?.id) === value);
      }
      if (!found) {
        if (fieldName === 'customerId') {
          const initialCustomer = this.initialValue?.customer;
          const initialCustomerId = this.initialValue?.customerId;
          if (initialCustomer && (initialCustomer.id == value || initialCustomer.value == value || initialCustomerId == value)) {
            return initialCustomer?.name || initialCustomer?.nameCode || initialCustomer?.label || '';
          }
          return '';
        }
        return value;
      }
      if (fieldName === 'customerId') {
        return found?.name || found?.nameCode || found?.label || '';
      }
      return found?.[optLabel] || found?.label || found?.nameCode || found?.name || '';
    };

    const updateShipPointName = () => {
      if (this._shipPointNameManualEdit) return;
      // Prefer customer label if present, else dealer/additional name.
      let firstLabel = '';
      if (customerIdCtrl && customerIdCtrl.value) {
        firstLabel = getOptionLabel('customerId', customerIdCtrl.value);
      }
      if (!firstLabel && dealerNameCtrl && dealerNameCtrl.value) {
        firstLabel = dealerNameCtrl.value;
      }
      if (!firstLabel && additionalNameCtrl && additionalNameCtrl.value) {
        firstLabel = additionalNameCtrl.value;
      }

      const cityLabel = getOptionLabel('cityId', cityIdCtrl.value);
      const postalLabel = getOptionLabel('postalCodeId', postalCodeIdCtrl.value);
      const joined = [firstLabel, cityLabel, postalLabel].filter(Boolean).join(' - ');

      this._isAutoFillingName = true;
      nameCtrl.setValue(joined, { emitEvent: false });
      this._isAutoFillingName = false;
    };

    if (this._shipPointNameAutoFillActivated) {
      updateShipPointName();
    }

    // Subscribe only to ship-point name-driving fields.
    const customerChanges$ = customerIdCtrl?.valueChanges ?? EMPTY;
    const cityChanges$ = cityIdCtrl?.valueChanges ?? EMPTY;
    const postalChanges$ = postalCodeIdCtrl?.valueChanges ?? EMPTY;

    this._shipPointNameAutoFillSub = merge(
      customerChanges$,
      cityChanges$,
      postalChanges$
    ).subscribe(() => {
      const currentSignature = getSignature();
      if (!this._shipPointNameAutoFillActivated) {
        if (currentSignature === this._shipPointInitialSignature) {
          return;
        }
        this._shipPointNameAutoFillActivated = true;
      }
      updateShipPointName();
    });
  }
  private setupFieldSync() {
    if (!this.fields || !Array.isArray(this.fields)) return;

    // Flatten fields if grouped
    const fieldsToProcess = this.fields[0]?.group
      ? this.flattenGroupedFields(this.fields, true)
      : this.fields;

    fieldsToProcess.forEach(field => {
      if (!field.syncConfig) return;

      const { sourceFields, prefixBuilder } = field.syncConfig;
      const targetControl = this.form.get(field.name); // field itself is target
      if (!targetControl) return;

      // Prefix builder function
      const getPrefix = () => {
        if (prefixBuilder === 'gstPrefix') {
          const stateId = this.form.get('stateId')?.value;
          const panNo = this.form.get('panNo')?.value;

          if (!stateId || !panNo || panNo.length < 10) return '';

          const selectedState = this.fieldOptions['stateId']?.find(
            (s: any) => s.id === stateId
          );
          if (!selectedState) return '';

          const stateCode = selectedState.stateCode || '';
          return `${stateCode}${panNo.substring(0, 10).toUpperCase()}`;
        }
        // Add more builders here if needed
        return '';
      };

      // Enforce prefix + suffix
      const enforcePrefix = (rawVal: string | null) => {
        const prefix = getPrefix();
        if (!prefix) return;
        // Take everything after prefix (not just last 3 chars)
        const suffix = (rawVal ?? '').slice(prefix.length).toUpperCase().slice(-3);
        const corrected = `${prefix}${suffix}`;
        if (targetControl.value !== corrected) {
          targetControl.setValue(corrected, { emitEvent: false });
        }
      };

      // Subscribe to source fields changes
      sourceFields.forEach((f: string) => {
        this.form.get(f)?.valueChanges.subscribe(() =>
          enforcePrefix(targetControl.value)
        );
      });

      // Also enforce on the field itself
      targetControl.valueChanges.subscribe(val => enforcePrefix(val));
    });
  }
  private cleanupSubscriptions() {
    // Clean up all existing subscriptions
    this.subscriptions.forEach(sub => {
      if (sub && !sub.closed) {
        sub.unsubscribe();
      }
    });
    this.subscriptions = [];
  }

  // --- Location Search (debounced, for location-search field type) ---

  /**
   * Called by p-autocomplete's (completeMethod) event.
   * Sets up a per-field debounced Subject and calls the location API.
   * field.config.latField / field.config.lngField specify sibling control names for lat/lng.
   */
  onLocationSearch(event: any, field: any): void {
    const query: string = event?.query ?? '';
    const fieldName: string = field?.name;
    if (!fieldName) return;

    if (!this._locationSearchSubjects[fieldName]) {
      this._locationSearchSubjects[fieldName] = new Subject<string>();
      this._locationSearchSubjects[fieldName]
        .pipe(
          debounceTime(400),
          distinctUntilChanged()
        )
        .subscribe((q: string) => {
          if (!q || q.trim().length < 2) {
            this.locationSearchSuggestions[fieldName] = [];
            this.locationSearchLoading[fieldName] = false;
            this.requestViewUpdate();
            return;
          }
          this.locationSearchLoading[fieldName] = true;
          this.requestViewUpdate();
          const url = `${environment.baseUrls.api}public/getLocation`;
          this.http.post<any>(url, { address: q }).subscribe({
            next: (res: any) => {
              const suggestions = res?.data ? [res.data] : [];
              this.locationSearchSuggestions[fieldName] = suggestions;
              this.locationSearchLoading[fieldName] = false;
              this.requestViewUpdate();
            },
            error: () => {
              this.locationSearchSuggestions[fieldName] = [];
              this.locationSearchLoading[fieldName] = false;
              this.requestViewUpdate();
            }
          });
        });
    }

    this._locationSearchSubjects[fieldName].next(query);
  }

  /**
   * Called when user selects a location suggestion.
   * Sets ormPlace to formattedAddress and patches hidden lat/lng fields.
   */
  onLocationSelect(event: any, field: any): void {
    if (!event || !field?.name) return;

    // PrimeNG autocomplete event contains the selected object in event.value
    const selectedItem = event?.value || event;
    const formattedAddress: string = selectedItem?.formattedAddress ?? '';
    const lat = selectedItem?.location?.lat ?? null;
    const lng = selectedItem?.location?.lng ?? null;

    // Set the display value
    this.form.get(field.name)?.setValue(formattedAddress, { emitEvent: true });

    // Patch hidden lat/lng sibling fields if configured
    const latField: string = field.config?.latField;
    const lngField: string = field.config?.lngField;
    if (latField && this.form.get(latField) !== null) {
      this.form.get(latField)?.setValue(lat, { emitEvent: true });
    }
    if (lngField && this.form.get(lngField) !== null) {
      this.form.get(lngField)?.setValue(lng, { emitEvent: true });
    }

    this.form.get(field.name)?.markAsDirty();
    this.form.get(field.name)?.markAsTouched();

    this.requestViewUpdate();
  }

  /**
   * Returns the display label for a location suggestion in p-autocomplete.
   */
  getLocationSuggestionLabel(item: any): string {
    return item?.formattedAddress ?? '';
  }

  // buildForm() {
  //   const group: { [key: string]: FormControl } = {};

  //   if (!this.fields || !Array.isArray(this.fields)) return;

  //   // 🔄 Flatten fields (if grouped)
  //   const fieldsToProcess = this.fields?.[0]?.group
  //     ? this.flattenGroupedFields(this.fields, true)
  //     : this.fields;

  //   for (const field of fieldsToProcess) {
  //     if (!field?.name || typeof field !== 'object') continue;

  //     // Patch minDate for date fields ONLY if config.minDate is exactly new Date()
  //     if (field?.config?.type === 'date') {
  //       if (field.config.minDate instanceof Date && field.config.minDate.toDateString() === new Date().toDateString()) {
  //         const initialDate = this.initialValue?.[field.name];
  //         if (initialDate) {
  //           const today = new Date();
  //           const oldDate = new Date(initialDate);
  //           field.config.minDate = oldDate < today ? oldDate : today;
  //         } else {
  //           field.config.minDate = new Date();
  //         }
  //       }
  //     }

  //     // Handle tabular fields separately
  //     if (field.config?.type === 'tabular') {
  //       const minRows = field.config?.tabular?.minRows || 1;
  //       const formArray = this.fb.array([], [Validators.minLength(minRows)]);
  //       // You can store tabular separately if needed
  //       continue;
  //     }

  //     // Set initial value
  //     const value =
  //       this.initialValue?.[field.name] ??
  //       field.defaultValue ??
  //       (field.config?.type === 'checkbox' ? false :
  //         field.config?.type === 'multi-select' ? [] : '');

  //     // 🔄 Use full FormControl so we can enable/disable later
  //     const control = new FormControl({ value, disabled: false }, this.buildValidators(field));
  //     group[field.name] = control;
  //   }

  //   // Add distanceRouteKmValidator for transport-route only
  //   const validators = [volumePackingValidator];
  //   if (this.master === 'transport-route') {
  //     validators.push(distanceRouteKmValidator);
  //   }
  //   this.form = this.fb.group(group, { validators });


  //   // Hardcoded validation for transport-route: if tabularFieldData['via'] has entries, only LAST entry's 'to' must match main form's toGeoName
  //   if (this.master === 'transport-route') {
  //     this.form.setValidators([
  //       ...((this.form.validator ? [this.form.validator] : [])),
  //       (group: AbstractControl) => {
  //         const mainToGeoName = group.get('toGeoName')?.value;
  //         const tabularData = this.tabularFieldData['via'] || [];
  //         if (tabularData.length > 0) {
  //           const lastRow = tabularData[tabularData.length - 1];
  //           // Normalize both values: trim and lowercase for case-insensitive comparison
  //           const mainToNorm = (mainToGeoName || '').toString().trim().toLowerCase();
  //           const lastToNorm = (lastRow?.to || '').toString().trim().toLowerCase();
  //           if (mainToNorm && lastToNorm && mainToNorm !== lastToNorm) {
  //             return { tabularToGeoNameMismatch: true };
  //           }
  //         }
  //         return null;
  //       }
  //     ]);
  //     this.form.updateValueAndValidity();
  //   }
  //   // ✅ Patch initial values again to be sure all controls get correct value
  //   const preparedValue = this.prepareInitialValueForPatch(this.initialValue || {});

  //   // Special handling for multiselect fields before patch
  //   const multiSelectFields = fieldsToProcess.filter(f => f?.config?.type === 'multi-select');
  //   if (multiSelectFields.length > 0) {
  //     multiSelectFields.forEach(field => {
  //       if (preparedValue[field.name]) {
  //         // Get the current value
  //         const currentValue = preparedValue[field.name];

  //         // Ensure value is array
  //         const valueArray = Array.isArray(currentValue) ? currentValue : [currentValue];

  //         // Extract IDs with consistent logic
  //         preparedValue[field.name] = valueArray.map((item: any) => {
  //           if (typeof item === 'string') return item;
  //           return item?.id ?? item?.[field.options?.optionValue || 'id'] ?? item;
  //         }).filter(id => id); // Remove any undefined values


  //       }
  //     });
  //   }

  //   this.form.patchValue(preparedValue, { emitEvent: false });

  //   // 🔍 Force patch into disabled controls if needed
  //   Object.entries(this.initialValue || {}).forEach(([key, val]) => {
  //     const ctrl = this.form.get(key);
  //     if (ctrl && ctrl.disabled && ctrl.value !== val) {
  //       ctrl.setValue(val, { emitEvent: false });
  //     }
  //   });

  //   // 🔹 Normalize dates
  //   for (const field of fieldsToProcess) {
  //     const ctrl = this.form.get(field.name);
  //     const val = ctrl?.value;
  //     if (field.config?.type === 'date') {
  //       if (val && (typeof val === 'string' || typeof val === 'number')) {
  //         const parsed = new Date(val);
  //         if (!isNaN(parsed.getTime())) {
  //           ctrl?.setValue(parsed, { emitEvent: false });
  //         }
  //       }
  //     }
  //   }

  //   // Volume logic (unchanged)
  //   const lengthControl = this.form.get('dimensionLength');
  //   const widthControl = this.form.get('dimensionWidth');
  //   const heightControl = this.form.get('dimensionHeight');
  //   const volumeCalculatedControl = this.form.get('volumeCalculated');

  //   if (volumeCalculatedControl) volumeCalculatedControl.disable();

  //   if (lengthControl && widthControl && heightControl && volumeCalculatedControl) {
  //     this.form?.valueChanges?.subscribe(() => {
  //       const length = parseFloat(lengthControl?.value) || 0;
  //       const width = parseFloat(widthControl?.value) || 0;
  //       const height = parseFloat(heightControl?.value) || 0;
  //       const volume = length * width * height;

  //       if (volumeCalculatedControl?.value !== volume) {
  //         volumeCalculatedControl?.setValue(volume, { emitEvent: false });
  //       }
  //     });

  //     const length = parseFloat(lengthControl?.value) || 0;
  //     const width = parseFloat(widthControl?.value) || 0;
  //     const height = parseFloat(heightControl?.value) || 0;
  //     const volume = length * width * height;
  //     volumeCalculatedControl?.setValue(volume, { emitEvent: false });
  //   }
  // }
  buildForm() {
    const group: { [key: string]: FormControl } = {};

    if (!this.fields || !Array.isArray(this.fields)) return;

    // 🔄 Flatten fields (if grouped)
    const fieldsToProcess = this.fields?.[0]?.group
      ? this.flattenGroupedFields(this.fields, true)
      : this.fields;

    // Collect all inBetweenDate configs for group-level validation
    const inBetweenDateConfigs: any[] = [];

    for (const field of fieldsToProcess) {
      if (!field?.name || typeof field !== 'object') continue;

      // Patch minDate for date fields ONLY if config.minDate is exactly new Date()
      if (field?.config?.type === 'date' || field?.config?.type === 'dateTime') {
        if (field.config.minDate instanceof Date && field.config.minDate.toDateString() === new Date().toDateString()) {
          const initialDate = this.initialValue?.[field.name];
          if (initialDate) {
            const today = new Date();
            const oldDate = new Date(initialDate);
            field.config.minDate = oldDate < today ? oldDate : today;
          } else {
            field.config.minDate = new Date();
          }
        }
      }

      // Handle tabular fields separately
      if (field.config?.type === 'tabular') {
        const minRows = field.config?.tabular?.minRows || 1;
        const formArray = this.fb.array([], [Validators.minLength(minRows)]);
        // You can store tabular separately if needed
        continue;
      }

      // Set initial value
      const value =
        this.initialValue?.[field.name] ??
        field.defaultValue ??
        (field.config?.type === 'checkbox' ? false :
          field.config?.type === 'multi-select' ? [] : '');

      // 🔄 Use full FormControl so we can enable/disable later
      const control = new FormControl({ value, disabled: false }, this.buildValidators(field));
      group[field.name] = control;

      if (field.config?.type === 'mobile') {
        const countryControlName = this.getMobileCountryPartnerFieldName(field);
        if (countryControlName && !group[countryControlName]) {
          const countryValue =
            this.initialValue?.[countryControlName] ??
            field.config?.countryDefaultValue ??
            null;
          group[countryControlName] = new FormControl({ value: countryValue, disabled: false });
        }
      }

      // Collect inBetweenDate configs for group-level validation
      if (field.inBetweenDate) {
        inBetweenDateConfigs.push({ ...field.inBetweenDate, fieldName: field.name });
      }
    }

    // Add distanceRouteKmValidator for transport-route only
    const validators = [volumePackingValidator];
    if (this.master === 'transport-route') {
      validators.push(distanceRouteKmValidator);
    }

    // Add new group-level inBetweenDateGroupValidator if any configs present
    if (inBetweenDateConfigs.length > 0) {
      validators.push(this.inBetweenDateGroupValidator(inBetweenDateConfigs));
    }

    this.form = this.fb.group(group, { validators });

    // Hardcoded validation for transport-route: if tabularFieldData['via'] has entries, only LAST entry's 'to' must match main form's toGeoName
    if (this.master === 'transport-route') {
      this.form.setValidators([
        ...((this.form.validator ? [this.form.validator] : [])),
        (group: AbstractControl) => {
          const mainToGeoName = group.get('toGeoName')?.value;
          const tabularData = this.tabularFieldData['via'] || [];
          if (tabularData.length > 0) {
            const lastRow = tabularData[tabularData.length - 1];
            // Normalize both values: trim and lowercase for case-insensitive comparison
            const mainToNorm = (mainToGeoName || '').toString().trim().toLowerCase();
            const lastToNorm = (lastRow?.to || '').toString().trim().toLowerCase();
            if (mainToNorm && lastToNorm && mainToNorm !== lastToNorm) {
              return { tabularToGeoNameMismatch: true };
            }
          }
          return null;
        }
      ]);
      this.form.updateValueAndValidity();
    }
    // ✅ Patch initial values again to be sure all controls get correct value
    const preparedValue = this.prepareInitialValueForPatch(this.initialValue || {});

    // Special handling for multiselect fields before patch
    const multiSelectFields = fieldsToProcess.filter(f => f?.config?.type === 'multi-select');
    if (multiSelectFields.length > 0) {
      multiSelectFields.forEach(field => {
        if (preparedValue[field.name]) {
          // Get the current value
          const currentValue = preparedValue[field.name];

          // Ensure value is array
          const valueArray = Array.isArray(currentValue) ? currentValue : [currentValue];

          // Extract IDs with consistent logic
          preparedValue[field.name] = valueArray.map((item: any) => {
            if (typeof item === 'string') return item;
            return item?.id ?? item?.[field.options?.optionValue || 'id'] ?? item;
          }).filter(id => id); // Remove any undefined values
        }
      });
    }


    this.form.patchValue(preparedValue, { emitEvent: false });

    // 🔍 Force patch into disabled controls if needed
    Object.entries(this.initialValue || {}).forEach(([key, val]) => {
      const ctrl = this.form.get(key);
      if (ctrl && ctrl.disabled && ctrl.value !== val) {
        ctrl.setValue(val, { emitEvent: false });
      }
    });

    // 🔹 Normalize dates
    for (const field of fieldsToProcess) {
      const ctrl = this.form.get(field.name);
      const val = ctrl?.value;
      if (field.config?.type === 'date' || field.config?.type === 'dateTime') {
        if (val && (typeof val === 'string' || typeof val === 'number')) {
          const parsed = new Date(val);
          if (!isNaN(parsed.getTime())) {
            ctrl?.setValue(parsed, { emitEvent: false });
          }
        }
      }
    }

    // Ensure all group-level validators (like inBetweenDate) run after patching
    this.form.updateValueAndValidity();

    // Volume logic (unchanged)
    const lengthControl = this.form.get('dimensionLength');
    const widthControl = this.form.get('dimensionWidth');
    const heightControl = this.form.get('dimensionHeight');
    const volumeCalculatedControl = this.form.get('volumeCalculated');

    if (volumeCalculatedControl) volumeCalculatedControl.disable();

    if (lengthControl && widthControl && heightControl && volumeCalculatedControl) {
      this.form?.valueChanges?.subscribe(() => {
        const length = parseFloat(lengthControl?.value) || 0;
        const width = parseFloat(widthControl?.value) || 0;
        const height = parseFloat(heightControl?.value) || 0;
        const volume = length * width * height;

        if (volumeCalculatedControl?.value !== volume) {
          volumeCalculatedControl?.setValue(volume, { emitEvent: false });
        }
      });

      const length = parseFloat(lengthControl?.value) || 0;
      const width = parseFloat(widthControl?.value) || 0;
      const height = parseFloat(heightControl?.value) || 0;
      const volume = length * width * height;
      volumeCalculatedControl?.setValue(volume, { emitEvent: false });
    }
  }
  private inBetweenDateGroupValidator(configs: any[]): ValidatorFn {
    return (group: AbstractControl): ValidationErrors | null => {
      // Find the main form if context: 'main' is used
      // Assumes 'this.form' is the main form group
      const mainForm = (this as any).form as FormGroup | undefined;
      let hasError = false;
      const errors: any = {};
      configs.forEach(cfg => {
        let min, max;
        // If context is 'main', get min/max from main form, else from current group
        if (cfg.context === 'main' && mainForm) {
          min = mainForm.get(cfg.minField)?.value;
          max = mainForm.get(cfg.maxField)?.value;
        } else {
          min = group.get(cfg.minField)?.value;
          max = group.get(cfg.maxField)?.value;
        }
        const value = group.get(cfg.fieldName)?.value;
        if (min !== undefined && value !== undefined && value < min) {
          hasError = true;
          errors[cfg.fieldName] = { inBetweenDateMin: true };
          group.get(cfg.fieldName)?.setErrors({ ...(group.get(cfg.fieldName)?.errors || {}), inBetweenDateMin: true });
        } else if (max !== undefined && value !== undefined && value > max) {
          hasError = true;
          errors[cfg.fieldName] = { inBetweenDateMax: true };
          group.get(cfg.fieldName)?.setErrors({ ...(group.get(cfg.fieldName)?.errors || {}), inBetweenDateMax: true });
        } else {
          // Clear previous errors if valid
          const ctrl = group.get(cfg.fieldName);
          if (ctrl?.errors) {
            const { inBetweenDateMin, inBetweenDateMax, ...rest } = ctrl.errors;
            ctrl.setErrors(Object.keys(rest).length ? rest : null);
          }
        }
      });
      return hasError ? errors : null;
    };
  }
  onSubmit() {
    if (this.isSubmitting) {
      return;
    }

    if (!this.form || this.form.disabled) {
      return;
    }

    const isFormValid = this.form.valid;
    const hasValidTabularData = this.hasValidTabularData();

    if (!isFormValid && !hasValidTabularData) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.master === 'client' && !this.clientRolePayload && ((this.commonFunctionService.getCurrentUserClientId() === 1000) || this.commonFunctionService.getCurrentUserClientId() === 1001)) {
      this.isSubmitting = false;
      this.showRoleDialog = true;
      return;
    }

    if (this.master === 'client' && this.clientRolePayload && ((this.commonFunctionService.getCurrentUserClientId() === 1000) || this.commonFunctionService.getCurrentUserClientId() === 1001)) {
      this.isSubmitting = false;
      this.showRoleDialog = true;
    }

    this.isSubmitting = true;


    const rawMainFormValue = this.form.getRawValue();
    this.form.disable({ emitEvent: false });

    // Flatten fields for processing (assumes flattenGroupedFields returns flat array of fields)
    const fieldsToProcess: any[] = this.fields?.[0]?.group
      ? this.flattenGroupedFields(this.fields)
      : this.fields;

    // Detect file-upload fields
    const fileUploadFields = fieldsToProcess.filter(f => f.config?.type === 'file-upload' || f.config?.type === 'file');

    // Transform main form values based on field config dynamically
    const transformedMainFormValue = Object.entries(rawMainFormValue).reduce((acc, [key, value]) => {
      const field = fieldsToProcess?.find(f => f.name === key);
      const fieldType = field?.config?.type;

      const isEmpty = value === null || value === undefined || value === '';
      const isNumericTextWithCommas =
        field?.transformType === 'number-with-commas' ||
        field?.config?.validations?.pattern === '^[0-9,]*$';

      // ✅ Skip values that are null, undefined, 0, empty string, or empty array
      const shouldSkip =
        value === null ||
        value === undefined ||
        value === 0 ||
        value === '' ||
        (Array.isArray(value) && value.length === 0);

      if (shouldSkip && this.isAddMode) {
        return acc; // skip this field in the final payload
      }

      if (fieldType === 'checkbox') {
        acc[key] = value === true;
      } else if (isEmpty) {
        if (fieldType === 'number') {
          acc[key] = 0;
        } else if (isNumericTextWithCommas) {
          acc[key] = null;
        } else {
          acc[key] = null;
        }
      } else {
        if (fieldType === 'number') {
          acc[key] = Number(value);
        } else if (isNumericTextWithCommas) {
          const numeric = Number(String(value).replace(/,/g, ''));
          acc[key] = isNaN(numeric) ? null : numeric;
        } else if (fieldType === 'date' || fieldType === 'dateTime' || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value))) {
          // Ensure dates are in ISO format
          try {
            if (value instanceof Date) {
              acc[key] = value.toISOString();
            } else {
              const date = new Date(String(value));
              if (!isNaN(date.getTime())) {
                acc[key] = date.toISOString();
              } else {
                acc[key] = value;
              }
            }
          } catch (e) {
            acc[key] = value;
          }
        } else {
          acc[key] = value;
        }
      }

      return acc;
    }, {} as any);

    // Preserve original data for updates
    const originalData = this.initialValue || {};

    // Get all form fields and include them in the payload
    const flattenedFormFields = this.flattenGroupedFields(this.fields);
    const formFields = flattenedFormFields
      .map(field => field.name);
    const additionalPayloadKeys = this.getAdditionalPayloadKeys(flattenedFormFields);

    // Process original data - handle dates and strip nested objects
    const convertedOriginalData = Object.entries(originalData).reduce((acc, [key, value]) => {
      // Skip null or undefined values
      if (this.isAddMode && (value === null || value === undefined)) {
        return acc;
      }

      // Handle dates
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
        try {
          const date = new Date(value.replace(' ', 'T'));
          if (!isNaN(date.getTime())) {
            acc[key] = date.toISOString();
            return acc;
          }
        } catch (e) {
          // If date conversion fails, continue with normal processing
        }
      }

      // Handle nested objects - if there's an ID field, use only that
      if (typeof value === 'object' && !Array.isArray(value) && value !== null) {
        // If the key ends with 'Id', keep the original value
        if (key.endsWith('Id')) {
          acc[key] = value;
        } else {
          // For nested objects (like articleCategory), only keep their ID
          const idField = key + 'Id';
          const objValue = value as { id?: string };
          if (objValue.id && !acc[idField]) {
            acc[idField] = objValue.id;
          }
        }
      } else {
        // For non-objects (including arrays), keep as is
        acc[key] = value;
      }
      return acc;
    }, {} as any);

    // Combine the data first
    let finalPayload = {
      // Keep processed original data
      ...transformedMainFormValue,  // Add form changes
    };
    // Filter: only allow fields present in form config (plus id) for all masters
    const allowedKeys = Array.from(new Set(
      (this.fields?.[0]?.group
        ? this.flattenGroupedFields(this.fields)
        : this.fields)
        .filter((field: any) => {
          if (field?.config?.type === 'get') {
            return field?.config?.includeInPayload === true || field?.config?.sendInPayload === true;
          }
          return true;
        })
        .map((f: any) => f.name)
        .concat(additionalPayloadKeys)
    ));
    finalPayload = Object.keys(finalPayload)
      .filter(key => allowedKeys.includes(key) || key === 'id') // always allow id for update
      .reduce((acc, key) => {
        acc[key] = finalPayload[key];
        return acc;
      }, {} as any);
    // Ensure ID is never overwritten
    if (originalData.id) {
      finalPayload.id = originalData.id;
    }

    // Clean the payload by removing null, undefined, empty strings, and empty arrays
    if (this.isAddMode) {
      finalPayload = Object.entries(finalPayload).reduce((acc, [key, value]) => {
        // Skip empty values
        if (value === null ||
          value === undefined ||
          value === '' ||
          (Array.isArray(value) && value.length === 0)) {
          return acc;
        }
        // Keep non-empty values
        acc[key] = value;
        return acc;
      }, {} as any);
    }


    // Now combine tabular data dynamically
    if (this.tabularFields?.length) {
      this.tabularFields.forEach(tabularField => {
        const fieldName = tabularField?.name;
        const tabularValue = this.tabularFieldData?.[fieldName];

        // Inject tabular data into payload if valid array
        if (Array.isArray(tabularValue) && tabularValue.length > 0) {
          // Only include fields defined in tabular config columns
          const columns = tabularField?.config?.tabular?.columns?.map((col: any) => col.name) || [];
          const normalizedTabular = tabularValue.map(row => {
            const newRow: any = {};
            columns.forEach((key: string) => {
              let value = row[key];
              // Convert date values to ISO string
              if (
                value &&
                (value instanceof Date ||
                  (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)))
              ) {
                try {
                  const date = value instanceof Date ? value : new Date(value);
                  if (!isNaN(date.getTime())) {
                    value = date.toISOString();
                  }
                } catch {
                  // leave value as is
                }
              }
              newRow[key] = value;

            });
            return newRow;
          });
          finalPayload[fieldName] = normalizedTabular;
        } else if (Array.isArray(tabularValue) && tabularValue.length === 0) {
          finalPayload[fieldName] = [];
        }
      });
    }

    if (this.master === 'client' && this.clientRolePayload && ((this.commonFunctionService.getCurrentUserClientId() === 1000) || this.commonFunctionService.getCurrentUserClientId() === 1001)) {
      finalPayload.components = this.clientRolePayload.components;
    }

    // Process multiselect fields in the final payload
    const allFields = this.flattenGroupedFields(this.fields);
    allFields?.forEach(field => {
      if (field?.config?.type === 'multi-select' && finalPayload[field.name]) {
        // Ensure multiselect values are proper IDs
        const value = finalPayload[field.name];
        if (Array.isArray(value)) {
          finalPayload[field.name] = value.map((item: any) => {
            if (typeof item === 'string') return item;
            return item?.id ?? item?.[field.options?.optionValue || 'id'] ?? item;
          }).filter(id => id);
        }
      }
    });

    // Special formatting for transport-route payload
    if (this.master === 'transport-route') {
      // Move fromGoogleLocLatitude/Longitude and toGoogleLocLatitude/Longitude into fromGoogleLoc/toGoogleLoc
      const fromGoogleLoc = {} as any;
      const toGoogleLoc = {} as any;
      if (finalPayload.fromGoogleLocLatitude !== undefined && finalPayload.fromGoogleLocLongitude !== undefined) {
        fromGoogleLoc.latitude = finalPayload.fromGoogleLocLatitude;
        fromGoogleLoc.longitude = finalPayload.fromGoogleLocLongitude;
        delete finalPayload.fromGoogleLocLatitude;
        delete finalPayload.fromGoogleLocLongitude;
        finalPayload.fromGoogleLoc = fromGoogleLoc;
      }
      if (finalPayload.toGoogleLocLatitude !== undefined && finalPayload.toGoogleLocLongitude !== undefined) {
        toGoogleLoc.latitude = finalPayload.toGoogleLocLatitude;
        toGoogleLoc.longitude = finalPayload.toGoogleLocLongitude;
        delete finalPayload.toGoogleLocLatitude;
        delete finalPayload.toGoogleLocLongitude;
        finalPayload.toGoogleLoc = toGoogleLoc;
      }
      // Remove any extra fields from via array, keep only from, to, kilometers
      if (Array.isArray(finalPayload.via)) {
        finalPayload.via = finalPayload.via.map((v: any) => ({
          from: v.from,
          to: v.to,
          kilometers: v.kilometers
        }));
      }

      // Ensure routeKm is an integer if present
      if (finalPayload.routeKm !== undefined) {
        finalPayload.routeKm = parseInt(finalPayload.routeKm, 10);
        if (isNaN(finalPayload.routeKm)) delete finalPayload.routeKm;
      }
    }
    // If file-upload fields exist, build FormData and emit
    if (fileUploadFields.length > 0) {
      const formData = new FormData();
      const payloadForJson = { ...finalPayload };
      let fileAppended = false;
      let filesToSend: any[] = [];

      fileUploadFields.forEach(field => {
        const docs = rawMainFormValue[field.name];
        delete payloadForJson[field.name];
        if (Array.isArray(docs)) {
          docs.forEach((doc: any) => {
            const originalFile = doc?.originalFile instanceof File
              ? doc.originalFile
              : null;

            if (originalFile) {
              const uniqueId = doc.id;
              const fileName = originalFile.name ? `${uniqueId}_${originalFile.name}` : originalFile.name;
              formData.append('files', originalFile, fileName);
              filesToSend.push(originalFile);
              fileAppended = true;

              const meta: any = {
                uniqueId,
                id: doc.id || null,
                name: doc.name || originalFile.name,
                size: originalFile.size,
                type: originalFile.type,
                lastModified: originalFile.lastModified,
                documentType: doc.documentType || '',
                documentNumber: doc.documentNumber || '',
                description: doc.description || '',
                objectUrl: doc.objectURL,
                originalFile: doc.originalFile
              };
              if (doc.attachmentUrl) {
                meta.attachmentUrl = doc.attachmentUrl;
              }
              if (doc.signedUrl) {
                meta.signedUrl = doc.signedUrl;
              }

              formData.append('filesMeta', JSON.stringify(meta));
            }
          });
        }
      });

      formData.append('data', JSON.stringify(payloadForJson));
      // formData.append('filesInfo', JSON.stringify(filesInfo));
      if (this.isSaveAndStay) {
        this.formSaveAndStay.emit(formData);
      } else {
        this.formSubmit.emit(formData);
      }
    } else {
      if (this.isSaveAndStay) {
        this.formSaveAndStay.emit(finalPayload);
      } else {
        this.formSubmit.emit(finalPayload);
      }
    }

    // Re-enable form after short delay
    setTimeout(() => {
      this.isSubmitting = false;
      this.form.enable({ emitEvent: false });
      if (this.isSaveAndStay) {
        this.isSaveAndStay = false;
        // Reset is now triggered by the parent only on API success,
        // so the form data is preserved when there is an error.
      }
    }, 1000);
  }
  private generateFileUploadId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  }

  onFilesChange(fieldName: string, files: any[]) {
    const value = Array.isArray(files)
      ? files.map(file => {
        const originalFile = file instanceof File
          ? file
          : file.originalFile instanceof File
            ? file.originalFile
            : file.file instanceof File
              ? file.file
              : file.fileUpload instanceof File
                ? file.fileUpload
                : null;

        const id = file.id || file.uniqueId || file.documentNumber || file.name || this.generateFileUploadId();

        return {
          ...file,
          id,
          name: file.name || originalFile?.name || file.documentName || file.documentNumber || 'Document',
          size: originalFile?.size ?? file.size ?? 0,
          type: originalFile?.type ?? file.type ?? '',
          lastModified: originalFile?.lastModified ?? file.lastModified ?? Date.now(),
          originalFile,
          documentType: file.documentType || '',
          documentNumber: file.documentNumber || file.documentName || file.name || '',
          description: file.description || '',
          attachmentUrl: file.attachmentUrl || file.signedUrl || file.url || file.attachmentUrl,
          signedUrl: file.signedUrl || ''
        };
      })
      : [];

    // Only update the form control if the value is actually different
    const currentValue = this.form.get(fieldName)?.value || [];
    const isDifferent =
      value.length !== currentValue.length ||
      value.some((v, i) => {
        const c = currentValue[i];
        return !c || v.documentNumber !== c.documentNumber || v.documentType !== c.documentType || v.description !== c.description || v.id !== c.id || v.size !== c.size;
      });
    if (isDifferent) {
      this.form.get(fieldName)?.setValue(value);
    }
  }

  private refreshRenderedFieldState(): void {
    if (!this.fields?.length) {
      this.visibleFlatFields = [];
      this.flattenedFieldsCache = [];
      return;
    }

    const flattened = this.fields[0]?.group
      ? this.flattenGroupedFields(this.fields, true)
      : this.fields;

    this.prepareRenderMetadata(flattened);
    this.flattenedFieldsCache = flattened;

    if (this.fields[0]?.group) {
      this.fields.forEach((group: any) => {
        group._visibleFields = this.computeVisibleFields(group?.fields || []);
      });
      this.visibleFlatFields = [];
      return;
    }

    this.visibleFlatFields = this.computeVisibleFields(this.fields);
  }

  private prepareRenderMetadata(fields: any[]): void {
    if (!Array.isArray(fields)) {
      return;
    }

    fields.forEach((field: any) => this.prepareFieldRenderMetadata(field));
  }

  private prepareFieldRenderMetadata(field: any, optionsKey?: string): void {
    if (!field || typeof field !== 'object') {
      return;
    }

    if (!field._responsiveColClass) {
      field._responsiveColClass = this.getResponsiveColClass(field);
    }

    if (!('_isRequired' in field)) {
      field._isRequired = field.config?.validations?.required === true || field?.validations?.required === true;
    }

    if (field.config?.type === 'select' || field.config?.type === 'multi-select' || field.type === 'select' || field.type === 'multi-select') {
      field._resolvedOptionLabel = this.computeResolvedOptionLabel(field, optionsKey);
      field._resolvedOptionValue = this.computeResolvedOptionValue(field, optionsKey);
    }
  }

  private computeResolvedOptionLabel(field: any, optionsKey?: string): string {
    if (field?.options?.dynamicEndpoints && field?.parentFieldValue) {
      const config = field.options.dynamicEndpoints[field.parentFieldValue];
      if (config?.optionLabel) {
        return config.optionLabel;
      }
    }

    if (typeof field?.options?.optionLabel === 'string' && field.options.optionLabel) {
      return field.options.optionLabel;
    }

    const key = optionsKey || field?.name;
    const opts = this.fieldOptions[key] || [];
    if (opts.length > 0) {
      if ('code' in opts[0]) return 'code';
      if ('name' in opts[0]) return 'name';
      if ('label' in opts[0]) return 'label';
    }

    return 'label';
  }

  private computeResolvedOptionValue(field: any, optionsKey?: string): string {
    if (field?.options?.dynamicEndpoints && field?.parentFieldValue) {
      const config = field.options.dynamicEndpoints[field.parentFieldValue];
      if (config?.optionValue) {
        return config.optionValue;
      }
    }

    if (typeof field?.options?.optionValue === 'string' && field.options.optionValue) {
      return field.options.optionValue;
    }

    const key = optionsKey || field?.name;
    const opts = this.fieldOptions[key] || [];
    if (opts.length > 0) {
      if ('id' in opts[0]) return 'id';
      if ('code' in opts[0]) return 'code';
      if ('value' in opts[0]) return 'value';
    }

    return 'id';
  }

  private initializeVisibilityTracking(): void {
    const fieldsToInspect = this.fields?.[0]?.group
      ? this.flattenGroupedFields(this.fields, true)
      : (this.fields || []);

    const dependencies = new Set<string>();
    fieldsToInspect.forEach((field: any) => this.collectShowWhenDependencies(field?.showWhen, dependencies));

    this.visibilityDependencyFields = Array.from(dependencies);
    this.hasShowWhenRules = this.visibilityDependencyFields.length > 0;
    this.lastVisibilitySignature = this.createVisibilitySignature(this.form?.getRawValue?.() || {});
  }

  private collectShowWhenDependencies(condition: any, dependencies: Set<string>): void {
    if (!condition || typeof condition !== 'object') {
      return;
    }

    if (typeof condition.field === 'string') {
      dependencies.add(condition.field);
    }

    ['anyOf', 'allOf', 'noneOf'].forEach((key) => {
      const nestedConditions = condition[key];
      if (Array.isArray(nestedConditions)) {
        nestedConditions.forEach((nested) => this.collectShowWhenDependencies(nested, dependencies));
      }
    });
  }

  private createVisibilitySignature(formValue: any): string {
    if (!this.hasShowWhenRules) {
      return '';
    }

    return this.visibilityDependencyFields
      .map((fieldName) => `${fieldName}:${JSON.stringify(formValue?.[fieldName] ?? null)}`)
      .join('|');
  }

  private shouldRecalculateVisibility(formValue: any): boolean {
    if (!this.hasShowWhenRules) {
      return false;
    }

    const signature = this.createVisibilitySignature(formValue);
    if (signature === this.lastVisibilitySignature) {
      return false;
    }

    this.lastVisibilitySignature = signature;
    return true;
  }

  private computeVisibleFields(fields: any[]) {
    if (!this.form) return fields;
    const formValue = this.form.getRawValue();
    // Only hide from UI, not from form group
    return fields.filter(field => {
      // Hide the fields on the basis of mode (add/edit/view)
      if (field?.config?.hideInAddMode && this.isAddMode) return false;
      if (field?.config?.hideInEditMode && this.isEditMode) return false;
      if (field?.config?.hideInViewMode && this.isViewMode) return false;
      if (field.hide === true) return false; // Hide from UI only
      if (!field.showWhen) return true;
      const isVisible = this.evaluateShowWhen(field.showWhen, formValue);
      // If field is a dropdown and just became visible, trigger dynamic options load
      if (isVisible && field.config?.type === 'select' && field.options?.type === 'dynamic') {
        const key = field._tabularFieldName ? `tabular_${field._tabularFieldName}_${field.name}` : field.name;
        // Only load if not already loaded or loading
        // Note: if API returns [], treat it as loaded to avoid an infinite refetch loop during change detection.
        if (!this.fieldOptionsLoaded[key] && !this.fieldOptionsLoading[key]) {
          this.fieldOptionsLoading[key] = true;
          let data = {
            field: field,
            rowData: this.initialValue
          }
          this.dynamicOptionsService.getOptions(field.options, data).subscribe((options: any[]) => {
            this.fieldOptions[key] = options;
            this.fieldOptionsLoaded[key] = true;
            this.fieldOptionsLoading[key] = false;
            this.requestViewUpdate();
          }, () => {
            this.fieldOptionsLoading[key] = false;
            this.requestViewUpdate();
          });
        }
      }
      return isVisible;
    });
  }

  getVisibleFields(fields: any[]) {
    if (!this.form) return fields;
    const formValue = this.form.getRawValue();
    // Only hide from UI, not from form group
    return fields.filter(field => {
      // Hide the fields on the basis of mode (add/edit/view)
      if (field?.config?.hideInAddMode && this.isAddMode) return false;
      if (field?.config?.hideInEditMode && this.isEditMode) return false;
      if (field?.config?.hideInViewMode && this.isViewMode) return false;
      if (field.hide === true) return false; // Hide from UI only
      if (!field.showWhen) return true;
      const isVisible = this.evaluateShowWhen(field.showWhen, formValue);
      // If field is a dropdown and just became visible, trigger dynamic options load
      if (isVisible && field.config?.type === 'select' && (field.options?.type === 'dynamic' || field.options?.type === 'static')) {
        const key = field._tabularFieldName ? `tabular_${field._tabularFieldName}_${field.name}` : field.name;
        // Only load if not already loaded or loading
        if (!this.fieldOptionsLoaded[key] && !this.fieldOptionsLoading[key]) {
          this.fieldOptionsLoading[key] = true;
          let data = {
            field: field,
            rowData: this.initialValue
          }
          this.dynamicOptionsService.getOptions(field.options, data).subscribe((options: any[]) => {
            this.fieldOptions[key] = options;
            this.initialFieldOptions[key] = options;
            this.fieldOptionsLoaded[key] = true;
            this.fieldOptionsLoading[key] = false;
            this.requestViewUpdate();
          }, () => {
            this.fieldOptionsLoading[key] = false;
            this.requestViewUpdate();
          });
        }
      }
      return isVisible;
    });
  }

  isGroupVisible(group: any): boolean {
    if (!group) return true;

    if (group?.hideInAddMode && this.isAddMode) return false;
    if (group?.hideInEditMode && this.isEditMode) return false;
    if (group?.hideInViewMode && this.isViewMode) return false;
    if (group?.hidden) return false;

    if (group?.showWhen && this.form) {
      return this.evaluateShowWhen(group.showWhen, this.form.getRawValue());
    }

    return true;
  }

  updateDynamicValidators() {
    if (!this.form) return;

    const formValue = this.form.getRawValue();

    // Get all fields (flatten if needed)
    const fieldsToProcess: any[] = this.fields?.[0]?.group
      ? this.flattenGroupedFields(this.fields, true)
      : this.fields;

    fieldsToProcess.forEach((field: any) => {
      const control = this.form.get(field.name);
      if (!control) return;

      // Determine if field should be visible using evaluateShowWhen()
      const isVisible = field.showWhen
        ? this.evaluateShowWhen(field.showWhen, formValue)
        : true;


      if (isVisible) {
        const validators = this.buildValidators(field);
        control.setValidators(validators);
        // Prevent statusId from being enabled in add mode only for master === 'rfq'
        if ((field.config?.editable === false)
        ) {
          control.disable({ emitEvent: false });
        }
        else {
          control.enable({ emitEvent: false });
        }

        // Repatch initial value in edit mode when field with showWhen becomes visible
        if (field.showWhen && this.isEditMode && this.initialValue && this.initialValue[field.name] !== undefined) {
          const patchVal = this.initialValue[field.name];
          if ((control.value === null || control.value === undefined || control.value === '') && patchVal !== null && patchVal !== undefined) {
            control.setValue(patchVal, { emitEvent: false });
          }
        }
      } else {
        control.clearValidators();
        control.setValue(null, { emitEvent: false });
        control.disable({ emitEvent: false });
      }

      control.updateValueAndValidity({ emitEvent: false });
    });



    // Extra: log all controls
    Object.keys(this.form.controls).forEach(name => {
      const ctrl = this.form.get(name);
    });
  }

  onCancel() { this.formCancel.emit('true'); }
  onReset() {
    this.form.reset();
    if (this.tabularFields && this.tabularFields.length > 0) {
      this.tabularFields.forEach(tabularField => {
        const fieldName = tabularField.name;
        this.tabularFieldData[fieldName] = [];
        this.syncFormArrayWithTabularData(fieldName);
        if (this.tabularForms[fieldName]) {
          this.resetTabularForm(fieldName);
        }
      });
    }
    this.editingIndexMap = {};
    this.editingIndex = -1;
    this.editingFieldName = '';
  }

  private isSaveAndStay = false;
  onSaveAndStay() {
    this.isSaveAndStay = true;
    this.onSubmit();
  }

  isRequired(field: any) {
    // Handle both regular fields and tabular field columns
    if (field.config?.validations?.required === true) {
      return true;
    }
    // For tabular field columns, check if they have validations
    if (field?.validations?.required === true) {
      return true;
    }
    return false;
  }

  getMobileCountryPartnerFieldName(field: any): string {
    const explicitName =
      field?.config?.countryControlName ||
      field?.countryControlName ||
      field?.config?.countryFieldName ||
      field?.countryFieldName;

    if (explicitName) {
      return explicitName;
    }

    if (this.form?.get('countryId') || this.initialValue?.countryId !== undefined) {
      return 'countryId';
    }

    if (this.form?.get('countryCode') || this.initialValue?.countryCode !== undefined) {
      return 'countryCode';
    }

    return `${field?.name || 'mobile'}CountryId`;
  }

  getMobileFieldLabelFallback(field: any): string {
    return field?.labelFallback || field?.mobileLabelFallback || field?.placeholder || 'Mobile';
  }

  getMobileCountryPlaceholderFallback(field: any): string {
    return field?.countryPlaceholderFallback || field?.config?.countryPlaceholderFallback || 'Select country';
  }

  getMobileNumberPlaceholderFallback(field: any): string {
    return field?.mobilePlaceholderFallback || field?.config?.mobilePlaceholderFallback || field?.placeholder || 'Enter mobile number';
  }

  private getAdditionalPayloadKeys(fields: any[]): string[] {
    return fields
      .filter((field: any) => field?.config?.type === 'mobile')
      .map((field: any) => this.getMobileCountryPartnerFieldName(field))
      .filter((key: string | null | undefined): key is string => !!key);
  }

  buildValidators(field: any): any[] {
    const validators: any[] = [];

    // Handle both regular fields and tabular field columns
    let validations = null;

    if (field?.config?.validations) {
      // Regular field structure
      validations = field?.config.validations;
    } else if (field?.validations) {
      // Tabular field column structure
      validations = field?.validations;
    }

    if (validations) {
      if (validations?.required) {
        validators.push(Validators.required);
      }
      if (validations?.pattern) {
        validators.push(Validators.pattern(new RegExp(validations.pattern)));
      }
      if (validations?.minlength) {
        validators.push(Validators.minLength(validations.minlength));
      }
      if (validations?.maxlength) {
        validators.push(Validators.maxLength(validations.maxlength));
      }
      if (validations?.min !== undefined) {
        validators.push(Validators.min(validations.min));
      }
      if (validations?.max !== undefined) {
        validators.push(Validators.max(validations.max));
      }
      if (validations?.email) {
        validators.push(Validators.email);
      }
    }

    // Custom cantSame validator
    if (field?.cantSame) {
      validators.push(this.cantSameValidator(field.name, field.cantSame));
    }

    return validators;
  }

  /**
   * Custom validator to ensure two fields are not the same
   * @param fieldName - The name of the current field
   * @param cantSameField - The name of the field to compare against
   */
  cantSameValidator(fieldName: string, cantSameField: string | string[]) {
    return (control: AbstractControl): ValidationErrors | null => {
      if (!this.form) {
        return null;
      }

      const currentValue = control.value;
      if (!currentValue) {
        return null;
      }

      // Convert to array for unified processing
      const fieldsToCompare = Array.isArray(cantSameField) ? cantSameField : [cantSameField];

      // Normalize current value to array for comparison
      const currentValues = Array.isArray(currentValue) ? currentValue : [currentValue];
      // Check if current value matches any of the comparison fields
      for (const field of fieldsToCompare) {
        const compareControl = this.form.get(field);
        if (!compareControl) {
          continue;
        }

        const compareValue = compareControl.value;
        if (!compareValue) {
          continue;
        }
        // Normalize compare value to array
        const compareValues = Array.isArray(compareValue) ? compareValue : [compareValue];
        // Check for any overlapping values
        const hasOverlap = currentValues.some(cv => compareValues.includes(cv));
        if (hasOverlap) {
          // Find which values overlap for detailed error message
          const overlappingValues = currentValues.filter(cv => compareValues.includes(cv));
          return {
            cantSame: true,
            matchedField: field,
            overlappingValues: overlappingValues
          };
        }
      }
      return null;
    };
  }

  getFormControl(fieldName: string): FormControl | null {
    return this.form.get(fieldName) as FormControl;
  }


  onNumberInput(event: any, field: any) {
    const input = event.target as HTMLInputElement;
    const originalValue = input.value;
    const cursorPosition = input.selectionStart || 0;

    let value = originalValue;

    // Sanitize input: allow only digits and dot if step is 'any', else only digits
    if (field.config?.step === 'any') {
      value = value.replace(/[^0-9.]/g, '');
      const parts = value.split('.');
      if (parts.length > 2) {
        value = parts[0] + '.' + parts.slice(1).join('');
      }
      if (parts[1]?.length > 2) {
        value = parts[0] + '.' + parts[1].substring(0, 2);
      }
    } else {
      value = value.replace(/[^0-9]/g, '');
    }

    // Update the value in control and input
    if (value !== originalValue) {
      const diff = originalValue.length - value.length;
      const newCursorPos = cursorPosition - diff;
      const control = this.form.get(field.name);
      if (control) {
        control.setValue(value, { emitEvent: false });
      }
      setTimeout(() => {
        input.setSelectionRange(newCursorPos, newCursorPos);
      });
    }

    // Dynamic incDecKey logic: apply ±N% restriction for any field with config.incDecKey
    if (field?.config?.incDecKey && field?.config?.type === 'number' && typeof this.incDecBase?.[field.name] === 'number') {
      let numValue = parseFloat(input.value);
      const percent = field.config.incDecKey.percent ?? 10;
      const base = this.incDecBase[field.name];
      const min = base * (1 - percent / 100);
      const max = base * (1 + percent / 100);
      let blocked = false;
      if (!isNaN(numValue)) {
        if (numValue < min) {
          numValue = Math.round(min); blocked = true;
        } else if (numValue > max) {
          numValue = Math.round(max); blocked = true;
        }
        if (blocked) {
          input.value = numValue.toString();
          const control = this.form.get(field.name);
          control?.setValue(numValue, { emitEvent: false });
        }
      }
    }
  }
  onNumberKeydown(event: KeyboardEvent, field: any): void {
    // Dynamic incDecKey: block arrow keys and manual entry outside allowed range for any field with config.incDecKey
    if (field?.config?.incDecKey && field?.config?.type === 'number' && typeof this.incDecBase?.[field.name] === 'number' && event) {
      const input = event.target as HTMLInputElement;
      const percent = field.config.incDecKey.percent ?? 10;
      const base = this.incDecBase[field.name];
      const min = base * (1 - percent / 100);
      const max = base * (1 + percent / 100);
      const currentValue = parseFloat(input.value);
      if (typeof min === 'number' && typeof max === 'number') {
        if (event.key === 'ArrowUp' && currentValue >= max) {
          event.preventDefault();
        }
        if (event.key === 'ArrowDown' && currentValue <= min) {
          event.preventDefault();
        }
      }
    }
    // If decimals are not allowed and user presses '.', prevent it
    if (field.config?.step !== 'any' && event.key === '.') {
      event.preventDefault();
    }
  }

  prepareInitialValueForPatch(data: any) {

    const patchedData = { ...data };

    // Get all fields (flatten if grouped)
    const fieldsToProcess = this.fields?.[0]?.group
      ? this.flattenGroupedFields(this.fields)
      : this.fields;

    // Log any multiselect fields we find

    fieldsToProcess?.forEach(field => {
      if (field?.config?.type === 'multi-select' && patchedData[field.name]) {
        // If the value is already an array of IDs, keep it as is
        if (Array.isArray(patchedData[field.name]) &&
          (patchedData[field.name].length === 0 || typeof patchedData[field.name][0] !== 'object')) {
          return;
        }

        // Transform array of objects to array of IDs
        if (Array.isArray(patchedData[field.name])) {
          patchedData[field.name] = patchedData[field.name].map((item: any) => {
            if (typeof item === 'string') return item;
            // Handle both instruction mapping and direct instruction objects
            return item?.id ?? item?.[field.options?.optionValue || 'id'] ?? item;

          });
        }
        // If single value, convert to array
        else if (patchedData[field.name]) {
          const value = patchedData[field.name];
          patchedData[field.name] = [typeof value === 'string' ? value : (value.id)];
        }

      }
    });

    return patchedData;
  }

  loadDynamicOptions() {
    // Handle both grouped and flat field structures
    let fieldsToProcess: any[] = [];
    if (this.fields && this.fields.length > 0 && this.fields[0].group) {
      // Grouped structure - flatten for processing
      fieldsToProcess = this.flattenGroupedFields(this.fields);
    } else {
      // Flat structure
      fieldsToProcess = this.fields;
    }



    // Store initial values for multiselect fields to restore after options load
    const multiSelectInitialValues: { [key: string]: any[] } = {};
    fieldsToProcess?.forEach(field => {
      if (field?.config?.type === 'multi-select' && this.initialValue[field.name]) {
        const value = this.initialValue[field.name];
        if (Array.isArray(value)) {
          multiSelectInitialValues[field.name] = value;
        } else if (value) {
          multiSelectInitialValues[field.name] = [value];
        }
      }
    }); fieldsToProcess.forEach(field => {
      if (
        (field.config?.type === 'select' || field.config?.type === 'multi-select') &&
        field.options
      ) {
        if (field.options.type !== 'dependent') {
          // Only load options if we don't already have them and no in-flight request
          if ((!this.fieldOptions[field.name] || this.fieldOptions[field.name].length === 0) && !this.fieldOptionsLoading[field.name]) {
            this.fieldOptionsLoading[field.name] = true;
            let data = {
              field: field,
              rowData: this.initialValue
            }
            this.dynamicOptionsService.getOptions(field.options, data).subscribe(options => {
              this.fieldOptions[field.name] = options;
              this.initialFieldOptions[field.name] = options;
              this.fieldOptionsLoaded[field.name] = true;
              this.fieldOptionsLoading[field.name] = false;

              if (field.options?.autoSelectFirst && options.length > 0) {
                const valueKey = field.options?.optionValue || 'id';
                const firstValue = options[0]?.[valueKey];
                if (firstValue) {
                  const control = this.form.get(field.name);
                  if (control && !control.value) {
                    control.setValue(firstValue, { emitEvent: true });
                  }
                }
              }

              // For multiselect fields, restore the initial value after options are loaded
              if (field.config?.type === 'multi-select' && this.initialValue[field.name]) {
                const initialValue = this.initialValue[field.name];
                const values = Array.isArray(initialValue) ? initialValue : [initialValue];
                const selectedIds = values.map((item: any) => {
                  if (typeof item === 'string') return item;
                  return item?.id ?? item?.[field.options?.optionValue || 'id'] ?? item;
                }).filter(id => id); // Filter out any undefined values
                setTimeout(() => {
                  const control = this.form.get(field.name);
                  if (control) {
                    control.setValue(selectedIds, { emitEvent: false });
                  }
                  this.requestViewUpdate();
                });
              } else {
                this.requestViewUpdate();
              }
            });
          } else {
            // Also restore value for existing options
            if (field.config?.type === 'multi-select' && this.initialValue[field.name]) {
              const control = this.form.get(field.name);
              if (control) {
                control.setValue(this.initialValue[field.name], { emitEvent: false });
              }
            }
            this.requestViewUpdate();
          }
        }
      }
    });

    // Process tabular field columns
    this.tabularFields.forEach(tabularField => {
      if (tabularField.config?.tabular?.columns) {
        tabularField.config.tabular.columns.forEach((column: any) => {
          if ((column.type === 'select' || column.type === 'multi-select') && column.options) {
            // Skip dependent fields - they will be handled by setupDependentFields
            if (column.options.type === 'dynamic' && column.options.type !== 'dependent') {
              const fieldName = `tabular_${tabularField.name}_${column.name}`;
              // Only load options if we don't already have them
              if (!this.fieldOptions[fieldName] || this.fieldOptions[fieldName].length === 0) {
                let data = {
                  field: column,
                  rowData: this.initialValue
                }
                this.dynamicOptionsService.getOptions(column.options, data).subscribe(options => {
                  this.fieldOptions[fieldName] = options;
                  this.initialFieldOptions[fieldName] = options;
                  this.requestViewUpdate();
                });
              }
            } else if (column.options.type === 'static') {
              const fieldName = `tabular_${tabularField.name}_${column.name}`;
              this.fieldOptions[fieldName] = column.options.data || [];
              this.initialFieldOptions[fieldName] = column.options.data || [];
              this.requestViewUpdate();
            }
          }
        });
      }
    });
  }

  loadGetFields() {
    if (!this.form) return;

    let fieldsToProcess: any[] = [];
    if (this.fields && this.fields.length > 0 && this.fields[0].group) {
      fieldsToProcess = this.flattenGroupedFields(this.fields);
    } else {
      fieldsToProcess = this.fields || [];
    }

    fieldsToProcess.forEach(field => {
      if (
        field.config?.type === 'get' &&
        field.config?.fetchOnLoad === true &&
        field.getData
      ) {
        const { endpoint, payload, responseTransform } = field.getData;
        if (endpoint) {
          this.apiClient.post<any>(endpoint, payload || {}).subscribe({
            next: (res: any) => {
              const control = this.form.get(field.name);
              if (control) {
                const value = responseTransform ? responseTransform(res) : res;
                control.setValue(value, { emitEvent: true });
                this.requestViewUpdate();
              }
            },
            error: (err) => {
              console.error(`Error fetching data for field ${field.name}:`, err);
            }
          });
        }
      }
    });
  }

  setupDependentFields() {

    // Handle both grouped and flat field structures
    let fieldsToProcess: any[] = [];
    if (this.fields && this.fields.length > 0 && this.fields[0].group) {
      // Grouped structure - flatten for processing
      // Use skipShowWhenCheck: true for dependency setup so all dependent fields are processed
      fieldsToProcess = this.flattenGroupedFields(this.fields, true);
    } else {
      // Flat structure
      fieldsToProcess = this.fields;
    }

    // Process main form dependent fields
    fieldsToProcess.forEach(field => {
      if (field.options?.type === 'dependent' && field.options?.parentField) {
        if (field.options?.type === 'dependent' && field.options?.parentField) {
        }
        this.setupDependentField(field);
      }
    });

    // Process tabular form dependent fields
    this.tabularFields?.forEach(tabularField => {
      if (tabularField.config?.tabular?.columns) {
        tabularField.config.tabular.columns.forEach((column: any) => {
          if (column.options?.type === 'dependent' && column.options?.parentField) {
            // For tabular fields, we need to handle dependencies differently
            this.setupTabularDependentField(column, tabularField.name);
          }
        });
      }
    });



    // Setup bidirectional field synchronization for fields with the same syncKey
    this.setupBidirectionalFieldSync(fieldsToProcess);
  }

  /**
   * Re-triggers dependent option loading for all main-form dependent fields whose parent
   * control has a value but whose options have not been populated yet.
   *
   * This is needed because MobileCountryInputComponent resolves countries asynchronously
   * and updates countryId via setValue(..., { emitEvent: false }), which bypasses the
   * valueChanges subscription set up in setupDependentField. The setTimeout in ngOnInit /
   * ngOnChanges ensures this runs after the async country fetch has completed.
   */
  private retriggerDependentOptionsForPrefill(): void {
    if (!this.form || !this.fields) return;
    // In edit mode dependent options are already loaded by setupDependentField from initialValue;
    // running the retrigger there causes unwanted side-effects on the nested chain.
    if (!this.isAddMode) return;

    const fieldsToProcess: any[] = this.fields[0]?.group
      ? this.flattenGroupedFields(this.fields, true)
      : this.fields;

    fieldsToProcess.forEach(field => {
      if (field.options?.type !== 'dependent' || !field.options?.parentField) return;

      const parentFieldName = typeof field.options.parentField === 'object' && field.options.parentField !== null
        ? field.options.parentField.field
        : field.options.parentField;

      const parentControl = this.form.get(parentFieldName);
      const parentValue = parentControl?.value;

      if (parentValue && !this.fieldOptions[field.name]?.length && !this.fieldOptionsLoading[field.name]) {
        // Pass null for childValue so loadDependentOptions only populates the options list
        // without trying to match and potentially blank a prefilled value that is already
        // correctly set by buildForm() from initialValue (e.g. city, pincode in edit mode).
        this.loadDependentOptions(field, parentValue, null);
      }
    });
  }

  /**
   * Setup dependent field for main form fields
   */
  private setupDependentField(field: any) {
    let parentFieldConfig = field.options.parentField;
    let parentFieldName = typeof parentFieldConfig === 'object' && parentFieldConfig !== null
      ? parentFieldConfig.field
      : parentFieldConfig;

    const parentControl = this.form.get(parentFieldName);

    if (parentControl) {
      parentControl.valueChanges.subscribe(parentValue => {
        if (parentValue) {
          let value = parentValue;
          if (field?.options?.parentField?.otherField) {
            let selectedOption = this.fieldOptions[field.options.parentField.field]?.find((option: any) => option.id === value);
            value = selectedOption[field?.options?.parentField?.otherField] || parentValue;
          }
          const currentChildVal = this.form.get(field.name)?.value || null;
          this.fieldOptionsLoading[field.name] = false;
          this.loadDependentOptions(field, value, currentChildVal, '', false, currentChildVal);
        } else {
          this.fieldOptions[field.name] = [];
          this.fieldOptionsLoaded[field.name] = false;
          this.form.get(field.name)?.setValue('', { emitEvent: false });
        }
      });

      const initialParentValue = parentControl.value;
      if (initialParentValue) {
        // Only load dependent options if we don't already have them and no in-flight request.
        // childValue is passed as null so loadDependentOptions never blanks a pre-filled
        // control when the API response doesn't contain a match.
        // selectedChildValue is forwarded to the service so it can be included as an
        // additional filter in the API request — ensuring the backend returns the
        // currently-selected option (same pattern as getOptions for non-dependent fields).
        if ((!this.fieldOptions[field.name]?.length) && !this.fieldOptionsLoading[field.name]) {
          const currentChildValue = this.form.get(field.name)?.value || undefined;
          this.loadDependentOptions(field, initialParentValue, null, '', true, currentChildValue);
        }
      }
    }
  }

  /**
   * Setup dependent field for tabular form columns
   */
  private setupTabularDependentField(column: any, tabularFieldName: string) {
    const parentField = column.options.parentField;

    // Support both string and object: { field: 'workGroupId', mapTo: 'itemWorkGroupMasterId' }
    const parentFieldName: string = typeof parentField === 'object' && parentField !== null
      ? parentField.field
      : parentField;

    // Try to get parentControl from the tabular row (if available)
    let parentControl = null;
    if (this.tabularForms && this.tabularForms[tabularFieldName]) {
      parentControl = this.tabularForms[tabularFieldName].get(parentFieldName);
    }

    if (parentControl) {
      parentControl.valueChanges.subscribe(parentValue => {
        if (parentValue) {
          const fieldName = `tabular_${tabularFieldName}_${column.name}`;
          this.loadDependentOptions(column, parentValue, null, fieldName);
        }
      });
      // Handle initial value
      const initialParentValue = parentControl.value;
      if (initialParentValue) {
        const fieldName = `tabular_${tabularFieldName}_${column.name}`;
        if (!this.fieldOptions[fieldName] || this.fieldOptions[fieldName].length === 0) {
          this.loadDependentOptions(column, initialParentValue, null, fieldName);
        }
      }
    } else {
      // Fallback to main form using resolved string field name
      parentControl = this.form.get(parentFieldName);
      if (parentControl) {
        parentControl.valueChanges.subscribe(parentValue => {
          if (parentValue) {
            const fieldName = `tabular_${tabularFieldName}_${column.name}`;
            this.loadDependentOptions(column, parentValue, null, fieldName);
          }
        });
        // Handle initial value
        const initialParentValue = parentControl.value;
        if (initialParentValue) {
          const fieldName = `tabular_${tabularFieldName}_${column.name}`;
          if (!this.fieldOptions[fieldName] || this.fieldOptions[fieldName].length === 0) {
            this.loadDependentOptions(column, initialParentValue, null, fieldName);
          }
        }
      } else {
        // Parent field is in the same tabular form - set up tabular form dependency
        this.setupTabularFormDependency(column, tabularFieldName, parentFieldName);
      }
    }
  }

  /**
   * Setup dependency between columns in the same tabular form
   */
  private setupTabularFormDependency(column: any, tabularFieldName: string, parentField: string) {
    // Set up the dependency listener on the tabular form
    const tabularField = this.tabularFields.find(f => f.name === tabularFieldName);
    if (tabularField && tabularField.config?.tabular?.columns) {
      const parentColumn = tabularField.config.tabular.columns.find((col: any) => col.name === parentField);
      if (parentColumn) {
        // Store the dependency information
        if (!this.tabularDependencies) {
          this.tabularDependencies = new Map();
        }
        this.tabularDependencies.set(`${tabularFieldName}_${column.name}`, {
          parentField,
          column,
          tabularFieldName
        });

        // Set up the actual dependency listener on the tabular form
        this.setupTabularFormColumnDependency(tabularFieldName, parentField, column);
      }
    }
  }

  /**
   * Set up dependency listener for columns within the same tabular form
   */
  private setupTabularFormColumnDependency(tabularFieldName: string, parentField: string, dependentColumn: any) {
    // Get the tabular form
    const tabularForm = this.tabularForms[tabularFieldName];
    if (!tabularForm) {
      // If form doesn't exist yet, wait for it to be created
      setTimeout(() => {
        this.setupTabularFormColumnDependency(tabularFieldName, parentField, dependentColumn);
      }, 100);
      return;
    }

    // Get the parent field control from the tabular form
    const parentControl = tabularForm.get(parentField);
    if (!parentControl) {
      return;
    }

    // Subscribe to value changes of the parent field in the tabular form
    parentControl.valueChanges.subscribe(parentValue => {
      if (parentValue) {
        const fieldName = `tabular_${tabularFieldName}_${dependentColumn.name}`;
        // Always reload dependent options when parent value changes
        this.loadDependentOptions(dependentColumn, parentValue, null, fieldName);
      } else {
        // Clear options when parent value is empty
        const fieldName = `tabular_${tabularFieldName}_${dependentColumn.name}`;
        this.fieldOptions[fieldName] = [];
        this.fieldOptionsLoaded[fieldName] = false;
      }
    });

    // Handle initial value if it exists
    const initialParentValue = parentControl.value;
    if (initialParentValue) {
      const fieldName = `tabular_${tabularFieldName}_${dependentColumn.name}`;
      if (!this.fieldOptions[fieldName] || this.fieldOptions[fieldName].length === 0) {
        this.loadDependentOptions(dependentColumn, initialParentValue, null, fieldName);
      }
    }
  }

  /**
   * Generic method to setup bidirectional synchronization between fields with the same syncKey
   * This replaces the hardcoded setupUomFieldSync method and works for any fields that need bidirectional sync
   */
  private setupBidirectionalFieldSync(fields: any[]) {
    // Group fields by syncKey
    const syncGroups = new Map<string, string[]>();

    fields.forEach(field => {
      if (field.syncKey && field.syncKey !== '') {
        if (!syncGroups.has(field.syncKey)) {
          syncGroups.set(field.syncKey, []);
        }
        syncGroups.get(field.syncKey)!.push(field.name);
      }
    });

    // Setup bidirectional sync for each group with more than one field
    syncGroups.forEach((fieldNames, syncKey) => {
      if (fieldNames.length > 1) {
        this.setupBidirectionalSyncForGroup(fieldNames, syncKey);
      }
    });
  }

  /**
   * Setup bidirectional synchronization for a group of fields
   */
  private setupBidirectionalSyncForGroup(fieldNames: string[], syncKey: string) {
    const controls = fieldNames.map(name => this.form.get(name)).filter(control => control !== null);

    if (controls.length < 2) {
      return; // Need at least 2 controls for bidirectional sync
    }

    // Setup sync for each control
    controls.forEach((control, index) => {
      if (control) {
        control.valueChanges.subscribe(value => {
          if (value) {
            // Sync this value to all other controls in the group
            controls.forEach((otherControl, otherIndex) => {
              if (otherIndex !== index && otherControl && otherControl?.value !== value) {
                otherControl?.setValue(value);
              }
            });
          }
        });
      }
    });
  }

  removeLastId = (str: string) => str.replace(/Id$/, '');

  loadDependentOptions(field: any, parentValue: string, childValue?: any, fieldName?: string, getOtherField: boolean = true, selectedChildValue?: any) {
    // Resolve the target key early so we can guard against in-flight duplicate calls.
    const earlyTargetKey = fieldName || field?.name;
    if (earlyTargetKey && this.fieldOptionsLoading[earlyTargetKey]) return;
    if (earlyTargetKey) this.fieldOptionsLoading[earlyTargetKey] = true;

    let filterValue = '';
    let payloadKey = 'codeType';

    // Special handling for componentType dependent fields (keep existing logic)
    if (field.options?.parentField === 'componentType') {
      if (field.name === 'moduleName') {
        if (parentValue === 'Sub-Module') {
          filterValue = 'Module';
        } else if (parentValue === 'Component') {
          filterValue = 'Sub-Module';
        } else if (parentValue === 'Sub-Component') {
          filterValue = 'Component';
        } else if (parentValue === 'Module') {
          filterValue = 'Module';
        }
      } else if (field.name === 'componentName') {
        filterValue = parentValue;
      } else if (field.name === 'parentId') {
        payloadKey = 'componentType';
        if (parentValue === 'Sub-Module') {
          filterValue = 'Module';
        } else if (parentValue === 'Component') {
          filterValue = 'Sub-Module';
        } else if (parentValue === 'Sub-Component') {
          filterValue = 'Component';
        } else if (parentValue === 'Module') {
          filterValue = 'Module';
        }
      }
    } else {
      // Support object or string for parentField
      let parentFieldConfig = field.options?.parentField;
      if (typeof parentFieldConfig === 'object' && parentFieldConfig !== null) {
        // New structure: { field: 'permStateId', mapTo: 'stateId' }
        payloadKey = parentFieldConfig.mapTo || parentFieldConfig.field || 'codeType';
        let value = parentValue;
        if (getOtherField && field?.options?.parentField?.otherField && field?.options?.parentField?.field) {
          let selectedOption = this.fieldOptions[field.options.parentField.field]?.find((option: any) => option.id === value);
          const otherfield = this.removeLastId(field?.options?.parentField?.field);
          value = selectedOption?.[field?.options?.parentField?.otherField] || this.initialValue[otherfield][field.options.parentField.otherField] || parentValue;
        }
        filterValue = value;
      } else if (typeof parentFieldConfig === 'string') {
        // Old structure: just the field name
        payloadKey = parentFieldConfig || 'codeType';
        filterValue = parentValue;
      }
      // Use parentKey from options if present
      if (field.options && field.options.parentKey) {
        payloadKey = field.options.parentKey;
      }
    }

    // Check if this field has dynamic endpoints configuration OR endpoint is 'dynamic'
    if (field.options?.dynamicEndpoints || field.options?.endpoint === 'dynamic') {
      // Use the new method for dynamic endpoints
      this.dynamicOptionsService.getDependentOptionsWithDynamicEndpoints(
        field.options,
        filterValue,
        payloadKey,
        parentValue,
        selectedChildValue
      ).subscribe(options => {
        // Use provided fieldName for tabular fields, otherwise use field.name
        const targetFieldName = fieldName || field.name;
        this.fieldOptions[targetFieldName] = options;
        this.fieldOptionsLoaded[targetFieldName] = true;
        this.fieldOptionsLoading[targetFieldName] = false;
        if (field.options?.dynamicEndpoints && parentValue) {
          const dynamicConfig = field.options.dynamicEndpoints[parentValue];
          if (dynamicConfig) {
            field.options.optionLabel = dynamicConfig.optionLabel;
            field.options.optionValue = dynamicConfig.optionValue;
          }
        }

        // For tabular fields, we don't need to set form control values
        if (!fieldName) {
          const control = this.form.get(field?.name);
          if (control && childValue) {
            // Try to find a matching option
            const matchingOption = options?.find(o =>
              o?.id === childValue ||
              o?.codeValue === childValue ||
              o?.value === childValue ||
              o?.componentName === childValue ||
              o?.name === childValue ||
              o?.nameCode === childValue ||
              o?.parentId === childValue  // Add this for parentId field
            );

            if (matchingOption) {
              // For parentId field, we need to set the option's id, not the parentId
              let valueToSet = childValue;
              if (field?.name === 'parentId') {
                valueToSet = matchingOption?.id;
              }

              control?.setValue(valueToSet, { emitEvent: false });
            } else {
              control?.setValue('', { emitEvent: false });
            }
          }
        }
        this.requestViewUpdate();
      });
    } else {
      // Use existing method for regular dependent options
      this.dynamicOptionsService.getDependentOptions(field.options, filterValue, payloadKey, selectedChildValue)
        .subscribe(options => {
          // Use provided fieldName for tabular fields, otherwise use field.name
          const targetFieldName = fieldName || field.name;
          this.fieldOptions[targetFieldName] = options;
          this.fieldOptionsLoaded[targetFieldName] = true;
          this.fieldOptionsLoading[targetFieldName] = false;
          if (!fieldName) {
            const control = this.form.get(field?.name);
            if (control && childValue) {
              // Try to find a matching option
              const matchingOption = options?.find(o =>
                o?.id === childValue ||
                o?.codeValue === childValue ||
                o?.value === childValue ||
                o?.componentName === childValue ||
                o?.name === childValue ||
                o?.parentId === childValue  // Add this for parentId field
              );

              if (matchingOption) {
                // For parentId field, we need to set the option's id, not the parentId
                let valueToSet = childValue;
                if (field?.name === 'parentId') {
                  valueToSet = matchingOption?.id;
                }

                control?.setValue(valueToSet, { emitEvent: false });
              } else {
                control?.setValue('', { emitEvent: false });
              }
            }
          }
          if (field.options?.autoSelectFirst && options.length > 0 && !fieldName) {
            const valueKey = field.options?.optionValue || 'id';
            const firstValue = options[0]?.[valueKey];
            if (firstValue) {
              const control = this.form.get(field.name);
              if (control && !control.value) {
                control.setValue(firstValue, { emitEvent: false });
              }
            }
          }
          this.requestViewUpdate();
        });
    }
  }

  private mergeSelectedOptions(field: any, options: any[], key: string): any[] {
    if (!field || !options) return options || [];

    const fieldType = field.config?.type || field.type;
    if (fieldType !== 'select' && fieldType !== 'multi-select') {
      return options;
    }

    const controlValue = field?._tabularFieldName
      ? this.tabularForms[field._tabularFieldName]?.get(field.name)?.value
      : this.form?.get(field.name)?.value;

    const selectedValues = Array.isArray(controlValue)
      ? controlValue
      : (controlValue !== null && controlValue !== undefined && controlValue !== '' ? [controlValue] : []);

    if (selectedValues.length === 0 || !this.initialFieldOptions[key]) {
      return options;
    }

    const valueKey = this.resolveOptionValue(field) || 'id';
    const currentOptionValues = new Set(options.map(o => (typeof o === 'object' && o !== null) ? o[valueKey] : o));

    const missingSelected = selectedValues.map(val => {
      const lookVal = (typeof val === 'object' && val !== null) ? val[valueKey] : val;
      if (!currentOptionValues.has(lookVal)) {
        return this.initialFieldOptions[key].find(o => {
          const optVal = (typeof o === 'object' && o !== null) ? o[valueKey] : o;
          return optVal === lookVal;
        });
      }
      return null;
    }).filter(Boolean);

    if (missingSelected.length > 0) {
      return [...options, ...missingSelected];
    }

    return options;
  }

  /**
   * When the user types into a tabular dropdown filter, the shared `fieldOptions[key]` array
   * is overwritten with a filtered (or empty) subset. Because every saved table row also reads
   * labels from that same key, their labels disappear and raw IDs are shown instead.
   *
   * This helper re-injects option objects for all IDs currently stored in `tabularFieldData`
   * so that saved row labels stay intact regardless of what has been typed in the filter.
   *
   * @param key          - e.g. `tabular_details_workGroupId`
   * @param newOptions   - the freshly-fetched / filtered options array
   * @param field        - the column config object (must have `_tabularFieldName` for tabular)
   * @returns            - merged options array (newOptions ∪ options needed for saved rows)
   */
  private mergeTabularRowOptions(key: string, newOptions: any[], field: any): any[] {
    // Only applies to tabular columns — no-op for regular form fields
    if (!field?._tabularFieldName) return newOptions;

    const tabularFieldName = field._tabularFieldName as string;
    const columnName = field.name as string;
    const savedRows: any[] = this.tabularFieldData[tabularFieldName] || [];
    if (savedRows.length === 0) return newOptions;

    const valueKey: string = field.options?.optionValue || 'id';
    const knownOptions: any[] = this.initialFieldOptions[key] || [];

    // Build a set of values already present in the new options array
    const existingValues = new Set<any>(
      newOptions.map((o: any) => (o && typeof o === 'object' ? o[valueKey] : o))
    );

    const extras: any[] = [];
    for (const row of savedRows) {
      const rowVal = row[columnName];
      if (rowVal === null || rowVal === undefined || existingValues.has(rowVal)) continue;

      // Look for this value in the initial (full) options snapshot
      const found = knownOptions.find((o: any) =>
        (o && typeof o === 'object' ? o[valueKey] : o) === rowVal
      );
      if (found) {
        extras.push(found);
        existingValues.add(rowVal);
      }
    }

    return extras.length > 0 ? [...newOptions, ...extras] : newOptions;
  }

  getFieldOptions(fieldName: string): any[] {
    return this.fieldOptions[fieldName] || [];
  }

  getGridColumnSpan(field: any): string {
    if (!field?.colClass) return 'span 3';

    const colClass = field?.colClass;

    if (colClass?.includes('col-span-12')) return 'span 12';
    if (colClass?.includes('col-span-6')) return 'span 6';
    if (colClass?.includes('col-span-4')) return 'span 4';
    if (colClass?.includes('col-span-3')) return 'span 3';
    if (colClass?.includes('col-span-2')) return 'span 2';
    if (colClass?.includes('col-span-1')) return 'span 1';

    if (colClass?.includes('w-full')) return 'span 12';
    if (colClass?.includes('w-1/2')) return 'span 6';
    if (colClass?.includes('w-1/3')) return 'span 4';
    if (colClass?.includes('w-1/4')) return 'span 3';

    return 'span 3';
  }


  /**
 * Advanced responsive column class generator
 * Supports custom overrides per field and intelligent defaults
 * 
 * Field can specify custom responsive behavior via:
 * field.responsiveConfig = {
 *   sm: 6,
 *   md: 4,
 *   lg: 3,
 *   xl: 2
 * }
 */
  getResponsiveColClass(field: any): string {
    const base = field?.colClass || 'col-span-12';

    // If field already has custom responsive classes, return as-is
    if (/sm:|md:|lg:|xl:/.test(base)) {
      return base;
    }

    // Check for custom responsive configuration on field
    if (field?.responsiveConfig) {
      const config = field.responsiveConfig;
      const classes = ['col-span-12']; // Default mobile to full width

      if (config.sm) classes.push(`sm:col-span-${config.sm}`);
      if (config.md) classes.push(`md:col-span-${config.md}`);
      if (config.lg) classes.push(`lg:col-span-${config.lg}`);
      if (config.xl) classes.push(`xl:col-span-${config.xl}`);

      return classes.join(' ');
    }

    // Extract base column number
    const colMatch = base.match(/col-span-(\d+)/);
    if (!colMatch) {
      return 'col-span-12 sm:col-span-6 md:col-span-4 lg:col-span-3';
    }

    const colNum = parseInt(colMatch[1], 10);

    // Define responsive breakpoints based on column count
    const getResponsiveBreakpoints = (cols: number): string => {
      // Full width (12)
      if (cols === 12) {
        return 'col-span-12';
      }

      // Very large fields (9-11)
      if (cols >= 9) {
        return `col-span-12 sm:col-span-12 md:col-span-${cols} lg:col-span-${cols} xl:col-span-${cols}`;
      }

      // Large fields (7-8)
      if (cols >= 7) {
        return 'col-span-12 sm:col-span-12 md:col-span-8 lg:col-span-8 xl:col-span-8';
      }

      // Half width (6)
      if (cols === 6) {
        return 'col-span-12 sm:col-span-6 md:col-span-6 lg:col-span-6 xl:col-span-6';
      }

      // Medium fields (5)
      if (cols === 5) {
        return 'col-span-12 sm:col-span-6 md:col-span-6 lg:col-span-4 xl:col-span-4';
      }

      // Standard fields (3-4)
      if (cols >= 3) {
        return `col-span-12 sm:col-span-6 md:col-span-4 lg:col-span-${cols} xl:col-span-${Math.min(cols, 3)}`;
      }

      // Small fields (1-2)
      return 'col-span-12 sm:col-span-6 md:col-span-4 lg:col-span-3 xl:col-span-2';
    };

    return getResponsiveBreakpoints(colNum);
  }



  evaluateShowWhen(condition: any, formValue: any): boolean {

    // Add null check for condition
    if (!condition || typeof condition !== 'object') {
      return true; // Default: show the field if condition cannot be evaluated
    }

    // Add null check for formValue
    if (!formValue || typeof formValue !== 'object') {
      return true; // Default: show the field if formValue cannot be evaluated
    }

    // Validate condition structure
    if ('anyOf' in condition) {
      if (!Array.isArray(condition.anyOf)) {
        return true;
      }
      return condition.anyOf?.some((cond: any) => this.evaluateShowWhen(cond, formValue));
    }

    if ('allOf' in condition) {
      if (!Array.isArray(condition.allOf)) {
        return true;
      }
      return condition.allOf?.every((cond: any) => this.evaluateShowWhen(cond, formValue));
    }

    if ('noneOf' in condition) {
      if (!Array.isArray(condition.noneOf)) {
        return true;
      }
      return condition.noneOf?.every((cond: any) => !this.evaluateShowWhen(cond, formValue));
    }

    if ('isSet' in condition) {
      if (typeof condition.field !== 'string') {
        return true;
      }
      const val = formValue[condition.field];
      // Special handling for arrays: must have at least 1 item
      if (Array.isArray(val)) {
        return val.length > 0;
      }
      // Explicit handling like new function but keep old truthy check for others
      return val !== null && val !== undefined && val !== '' && !!val;
    }

    if ('minLength' in condition) {
      if (typeof condition.field !== 'string' || typeof condition.minLength !== 'number') {
        return true;
      }
      const val = formValue[condition.field];
      return typeof val === 'string' && val.length >= condition.minLength;
    }

    // ✅ THIS is the missing part — check for a specific field value
    if ('field' in condition && 'value' in condition) {
      if (typeof condition.field !== 'string') {
        return true;
      }

      const fieldValue = formValue[condition.field];
      let expectedValue = condition.value;

      // Ressolve label to value if matchByLabel is true
      if (condition.matchByLabel) {
        // Handle both string and array of strings
        if (typeof expectedValue === 'string' || Array.isArray(expectedValue)) {
          const resolvedValue = this.resolveValueFromLabel(condition.field, expectedValue);
          expectedValue = resolvedValue;
        }
      }

      // Additional safety check for field value
      if (fieldValue === undefined || fieldValue === null) {
        return false; // Hide the field if the referenced field has no value
      }

      return Array.isArray(expectedValue)
        ? expectedValue?.includes(fieldValue)
        : expectedValue === fieldValue;
    }

    return true; // Default: show the field if condition cannot be evaluated
  }

  // Resolve optionLabel to optionValue for a given field and label(s) in showWhen condition
  private resolveValueFromLabel(fieldName: string, labelOrLabels: string | string[]): any {
    const key = fieldName;
    const options = this.fieldOptions[key];

    if (!options || !Array.isArray(options)) {

      const currentValue = this.form?.get(fieldName)?.value;
      if (currentValue) {
        return currentValue;
      }

      return labelOrLabels;
    }

    // Find the field definition to get optionLabel and optionValue config
    const field = this.findFieldByName(fieldName);

    if (!field) {
      return labelOrLabels;
    }

    const optionLabelKey = field.options?.optionLabel || 'label';
    const optionValueKey = field.options?.optionValue || 'value';

    // Handle array of labels
    if (Array.isArray(labelOrLabels)) {
      const resolvedValues = labelOrLabels.map(label => {
        const matchedOption = options.find(opt => opt[optionLabelKey] === label);

        if (!matchedOption) {
          return label;
        }

        return matchedOption[optionValueKey];
      });

      return resolvedValues;
    }

    // Handle single label
    const matchedOption = options.find(opt => opt[optionLabelKey] === labelOrLabels);

    if (!matchedOption) {
      return labelOrLabels;
    }

    return matchedOption[optionValueKey];
  }

  private findFieldByName(fieldName: string): any {
    const allFields = this.fields?.[0]?.group
      ? this.flattenGroupedFields(this.fields, true)
      : this.fields;

    return allFields?.find(f => f.name === fieldName);
  }

  getGroupedFields(fields: any[]): any[] {
    // Return grouped fields if available, otherwise return empty array
    if (fields && fields.length > 0 && fields[0].group) {
      return fields;
    }
    return [];
  }
  private flattenGroupedFields(groupedFields: any[], skipShowWhenCheck: boolean = false): any[] {

    // Validate input
    if (!groupedFields || !Array.isArray(groupedFields)) {
      return [];
    }

    const flattened: any[] = [];
    groupedFields.forEach((group, groupIndex) => {

      // Validate group structure
      if (!group || typeof group !== 'object') {
        return;
      }

      if (!group.fields || !Array.isArray(group.fields)) {
        return;
      }

      group?.fields?.forEach((field: any, fieldIndex: number) => {

        // Validate field structure
        if (!field || typeof field !== 'object') {
          return;
        }

        if (!field.hidden) {
          // During initial form building, skip showWhen checks since form is not yet available
          if (skipShowWhenCheck || !field.showWhen || !this.form || this.evaluateShowWhen(field.showWhen, this.form.getRawValue())) {
            flattened.push(field);
          }
        }
      });
    });
    return flattened;
  }
  private setupGeoAutoFill() {
    const locationNameControl = this.form?.get('locationName');

    const safeSet = (key: string, val: any) => {
      const ctrl = this.form.get(key);
      if (ctrl) {
        ctrl.setValue(val ?? '', { emitEvent: true });
        ctrl.updateValueAndValidity({ emitEvent: true });
      }
    };

    const fillFromLocationName = (name: string, latKey: string, lngKey: string, linkKey?: string) => {

      if (!name?.trim()) {
        safeSet(latKey, '');
        safeSet(lngKey, '');
        if (linkKey) safeSet(linkKey, '');
        return;
      }

      this.dynamicOptionsService.getGeoFromLocationName(name).subscribe((res: any) => {

        // Handle different possible response structures
        let lat = '';
        let lng = '';
        let formatted = '';

        if (res?.location?.lat && res?.location?.lng) {
          // Standard structure: res.data.location.lat/lng
          lat = res.location.lat;
          lng = res.location.lng;
          formatted = res.formattedAddress || '';
        } else if (res?.lat && res?.lng) {
          // Alternative structure: res.data.lat/lng
          lat = res.lat;
          lng = res.lng;
          formatted = res.formattedAddress || res.address || '';
        } else if (res?.data?.location?.lat && res?.data?.location?.lng) {
          // Nested structure: res.data.data.location.lat/lng
          lat = res.data.location.lat;
          lng = res.data.location.lng;
          formatted = res.data.formattedAddress || res.data.address || '';
        } else if (res?.data?.lat && res?.data?.lng) {
          // Another alternative: res.data.data.lat/lng
          lat = res.data.lat;
          lng = res.data.lng;
          formatted = res.data.formattedAddress || res.data.address || '';
        }

        safeSet(latKey, lat);
        safeSet(lngKey, lng);

        if (linkKey) {
          let link = '';
          if (lat && lng) link = `https://www.google.com/maps?q=${lat},${lng}`;
          else if (formatted) link = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formatted)}`;
          safeSet(linkKey, link);
        }
      });
    };

    // 👇 Logic for old Location Master
    if (locationNameControl) {
      const sub2 = locationNameControl.valueChanges.pipe(debounceTime(1000)).subscribe(val => {
        fillFromLocationName(val, 'latitude', 'longitude', 'googleLocation');
      });

      this.subscriptions.push(sub2);

      if (locationNameControl.value) {
        fillFromLocationName(locationNameControl.value, 'latitude', 'longitude', 'googleLocation');
      }
    }
  }

  // Helper function to get control by path safely
  getControlByPath(path: string) {
    // This depends on how your form/group is structured
    // Example assuming a nested FormGroup structure:
    const parts = path.split('.');
    let control = this.formGroup; // or whatever your root FormGroup is

    for (const part of parts) {
      if (control && control.get) {
        control = control.get(part);
      } else {
        return null;
      }
    }
    return control;
  }




  private setupSyncFields() {
    // Ensure form is available before processing
    if (!this.form) {
      return;
    }

    // Object to group field names by their syncKey
    const syncGroups: Record<string, string[]> = {};

    // Group fields based on syncKey or synckey (to support both naming conventions)
    this.fields.forEach(f => {
      const key = (f as any)?.syncKey ? (f as any)?.syncKey : (f as any)?.synckey;
      if (key) {
        syncGroups[key] = syncGroups[key] ? syncGroups[key] : [];
        syncGroups[key].push(f.name);
      }
    });

    // For each group of fields sharing the same syncKey
    Object.values(syncGroups).forEach(fieldNames => {
      fieldNames.forEach(sourceName => {
        const sourceControl = this.form.get(sourceName);
        if (!sourceControl) {
          return;
        }

        // Subscribe to value changes of the source field
        const sub = sourceControl.valueChanges.subscribe(value => {
          try {
            // For each other field in the same sync group
            fieldNames.forEach(targetName => {
              if (targetName === sourceName) return; // skip syncing with itself

              const targetControl = this.form.get(targetName);
              if (!targetControl) {
                return;
              }

              // Only update if target value is different from source value
              if (targetControl?.value !== value) {
                const targetField = this.fields.find(f => f?.name === targetName);
                const type = targetField?.config?.type ?? '';

                // Use ternary operator for type check and setValue call
                type === 'select'
                  ? targetControl.setValue(value, { emitEvent: false })
                  : targetControl.setValue(value, { emitEvent: false });
                // In this case both branches do the same but left here for future extension
              }
            });

            // Also sync with tabular forms that have matching syncKey
            this.syncTabularFields(sourceName, value);
          } catch (error) {
          }
        });

        this.subscriptions.push(sub);
      });
    });


  }



  // Sync main form field values with tabular form fields
  private syncTabularFields(sourceFieldName: string, value: any) {
    if (!this.tabularFields || this.tabularFields.length === 0) {
      return;
    }

    this.tabularFields.forEach(tabularField => {
      if (!tabularField.config?.tabular?.columns) {
        return;
      }

      // Find columns in this tabular field that should sync with the source field
      const syncColumns = tabularField.config.tabular.columns.filter((column: any) =>
        column.syncKey === sourceFieldName
      );

      if (syncColumns.length === 0) {
        return;
      }

      const tabularForm = this.tabularForms[tabularField.name];
      if (!tabularForm) {
        return;
      }

      // Get the source field configuration to determine how to display the value
      const sourceField = this.getFieldByName(sourceFieldName);

      // Update all matching columns in the tabular form
      syncColumns.forEach((column: any) => {
        const control = tabularForm.get(column?.name);
        if (control) {
          let displayValue = value;

          // If source field is a select field, get the display value based on optionLabel
          if (sourceField?.config?.type === 'select' && value && this.fieldOptions[sourceFieldName]) {
            const sourceOptions = this.fieldOptions[sourceFieldName];
            const sourceFieldConfig = sourceField?.options || {};
            const optionLabel = sourceFieldConfig?.optionLabel || 'label';
            const optionValue = sourceFieldConfig?.optionValue || 'value';

            const selectedOption = sourceOptions?.find((option: any) => option?.[optionValue] === value);
            if (selectedOption) {
              displayValue = selectedOption?.[optionLabel];
            }
          }

          if (control?.value !== displayValue) {
            control?.setValue(displayValue, { emitEvent: false });
          }
        }
      });

      // Also update existing data in tabularFieldData
      if (this.tabularFieldData[tabularField?.name]) {
        this.tabularFieldData[tabularField?.name] = this.tabularFieldData[tabularField?.name]?.map(item => ({
          ...item,
          ...syncColumns.reduce((acc: any, column: any) => {
            let displayValue = value;

            // If source field is a select field, get the display value
            if (sourceField?.config?.type === 'select' && value && this.fieldOptions[sourceFieldName]) {
              const sourceOptions = this.fieldOptions[sourceFieldName];
              const sourceFieldConfig = sourceField?.options || {};
              const optionLabel = sourceFieldConfig?.optionLabel || 'label';
              const optionValue = sourceFieldConfig?.optionValue || 'value';



              const selectedOption = sourceOptions?.find((option: any) => option?.[optionValue] === value);
              if (selectedOption) {
                displayValue = selectedOption?.[optionLabel];
              }
            }

            acc[column?.name] = displayValue;
            return acc;
          }, {} as any)
        }));
      }
    });
  }

  private flattenObject(obj: Record<string, any>): Record<string, any> {
    if (!obj) return obj;
    Object.keys(obj).forEach((key) => {
      const value = obj[key];
      if (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value)
      ) {
        this.flattenObject(value);
        Object.keys(value).forEach((nestedKey) => {
          obj[nestedKey] = value[nestedKey];
        });
        delete obj[key];
      }
    });
    return obj;
  }



  private handleTabularPrefill(array: any[], fieldName: string, fieldsConfig: any[]) {
    if (array.length === 0 || !fieldName || fieldsConfig.length === 0) {
      return [];
    } else {
      array.forEach(row => {
        row.options = row.options || {};
        fieldsConfig.forEach((col: any) => {
          const optionsKey = `tabular_${fieldName}_${col.name}`;
          let fieldValue = row[col.name];
          const idKey = col.name || 'id';
          const derivedBase = idKey.endsWith('Id') ? idKey.replace(/Id$/, '') : idKey;
          if ((fieldValue === undefined || fieldValue === null || fieldValue === '') && row[derivedBase] && typeof row[derivedBase] === 'object' && row[derivedBase].id) {
            row[col.name] = row[derivedBase].id;
            fieldValue = row[col.name];
          }
          if (fieldValue && Array.isArray(fieldValue) && fieldValue.length > 0) {
            fieldValue.forEach((v: any) => {
              v = this.flattenObject(v);
            });
            row.options[optionsKey] = structuredClone([...fieldValue]);
            const mappingIdKey = col.config?.mappingIdKey || 'id';
            row[col.name] = structuredClone(fieldValue.map((v: any) => v[mappingIdKey] || v.id)) || [];
          } else {
            row.options[optionsKey] = structuredClone([{ ...row[derivedBase], id: fieldValue }]);
          }
        });
      });
      return [...array];
    }
  }

  // Tabular data methods
  private initializeTabularFields() {
    this.tabularFields = [];
    this.tabularFieldData = {};
    this.tabularVisibility = {};
    if (this.fields && this.fields.length > 0) {
      this.findTabularFields(this.fields);

      // Initialize tabular forms for each tabular field
      this.tabularFields.forEach(tabularField => {
        const fieldName = tabularField.name;
        this.tabularForms[fieldName] = this.buildTabularForm(fieldName);

        // Initialize data from initialValue if available
        if (this.initialValue && this.initialValue[fieldName]) {
          this.tabularFieldData[fieldName] = this.handleTabularPrefill([...this.initialValue[fieldName]], fieldName, tabularField.config.tabular.columns) || [];
        } else {
          this.tabularFieldData[fieldName] = [];
        }
        this.tabularVisibility[fieldName] = true;

      });

      // Sync current main form values to tabular forms after initialization
      this.syncCurrentValuesToTabularForms();

      // Setup internal synchronization between fields within tabular forms

      // --- Fix: After patching initial values, trigger dependent options loading and multi-select autofill ---
      // This ensures dependent and multi-select fields show correct display values on update/edit
      setTimeout(() => {
        const fieldsToProcess = this.fields?.[0]?.group
          ? this.flattenGroupedFields(this.fields, true)
          : this.fields;

        fieldsToProcess?.forEach(field => {
          // For dependent fields, trigger loading of options using parent value
          if (field.options?.type === 'dependent') {
            const parentField = field?.options?.parentField;
            if (parentField && typeof parentField === 'string') {
              const parentValue = this.form?.get(parentField)?.value;
              if (parentValue) {
                this.loadDependentOptions(field, parentValue, this.form.get(field.name)?.value, field.name);
              }
            }
          }
          // For multi-selects, patch value after options are loaded
          if (field.config?.type === 'multi-select' && this.initialValue?.[field.name]) {
            // Wait for options to be loaded (simulate async)
            const key = field.name + 'Options';
            if (this.initialValue?.[key]?.length > 0) {
              this.fieldOptions[field.name] = this.initialValue?.[key] || this.fieldOptions[field.name] || [];
            }
            setTimeout(() => {
              this.form.get(field.name)?.patchValue(this.initialValue[field.name], { emitEvent: false });
            }, 200);
          }
        });
      }, 300);
      this.setupTabularFormInternalSync();
    }
  }
  toggleTabularVisibility(fieldName: string): void {
    this.tabularVisibility[fieldName] = !this.tabularVisibility[fieldName];
  }

  // Sync current main form values to all tabular forms
  private syncCurrentValuesToTabularForms() {
    if (!this.form || !this.tabularFields || this.tabularFields.length === 0) {
      return;
    }

    this.tabularFields.forEach(tabularField => {
      if (!tabularField.config?.tabular?.columns) {
        return;
      }

      const tabularForm = this.tabularForms[tabularField.name];
      if (!tabularForm) {
        return;
      }

      // Find columns that should be synchronized
      const syncColumns = tabularField.config.tabular.columns.filter((column: any) =>
        column.syncKey && this.form.get(column.syncKey)
      );

      // Set current values from main form to tabular form
      syncColumns.forEach((column: any) => {
        const mainFormValue = this.form.get(column?.syncKey)?.value;
        if (mainFormValue !== undefined && mainFormValue !== null) {
          const control = tabularForm.get(column?.name);
          if (control) {
            let displayValue = mainFormValue;

            // Get the source field configuration to determine how to display the value
            const sourceField = this.getFieldByName(column?.syncKey);

            // If source field is a select field, get the display value based on optionLabel
            if (sourceField?.config?.type === 'select' && mainFormValue && this.fieldOptions[column?.syncKey]) {
              const sourceOptions = this.fieldOptions[column?.syncKey];
              const sourceFieldConfig = sourceField?.options || {};
              const optionLabel = sourceFieldConfig?.optionLabel || 'label';
              const optionValue = sourceFieldConfig?.optionValue || 'value';

              const selectedOption = sourceOptions?.find((option: any) => option?.[optionValue] === mainFormValue);
              if (selectedOption) {
                displayValue = selectedOption?.[optionLabel];
              }
            }

            control.setValue(displayValue, { emitEvent: false });
          }
        }
      });
    });
  }
  // Setup synchronization between fields within the same tabular form
  private setupTabularFormInternalSync() {
    this.tabularFields.forEach(tabularField => {
      if (!tabularField.config?.tabular?.columns) {
        return;
      }

      // Group columns by syncKey within this tabular form
      const syncGroups = new Map<string, any[]>();

      tabularField.config.tabular.columns.forEach((column: any) => {
        if (column.syncKey) {
          if (!syncGroups.has(column.syncKey)) {
            syncGroups.set(column.syncKey, []);
          }
          syncGroups.get(column.syncKey)!.push(column);
        }
      });

      // Setup bidirectional sync for each group with more than one column
      syncGroups.forEach((columns, syncKey) => {
        if (columns.length > 1) {
          this.setupTabularFormBidirectionalSync(tabularField.name, columns);
        }
      });
    });
  }

  // Setup bidirectional synchronization for columns within the same tabular form
  private setupTabularFormBidirectionalSync(tabularFieldName: string, columns: any[]) {
    const tabularForm = this.tabularForms[tabularFieldName];
    if (!tabularForm) {
      return;
    }

    // Get controls for all columns in the sync group
    const controls = columns.map(column => tabularForm.get(column.name)).filter(control => control !== null);

    if (controls.length < 2) {
      return; // Need at least 2 controls for bidirectional sync
    }

    // Setup sync for each control (using your existing bidirectional pattern)
    controls.forEach((control, index) => {
      if (control) {
        control.valueChanges.subscribe(value => {

          if (value) {
            // Sync this value to all other controls in the group
            controls.forEach((otherControl, otherIndex) => {
              if (otherIndex !== index && otherControl && otherControl?.value !== value) {
                otherControl?.setValue(value, { emitEvent: false });

                // After syncing, trigger dependent field updates for the synced field
                const syncedColumn = columns[otherIndex];
                if (syncedColumn) {
                  // Find dependent columns that depend on this synced field
                  const dependentColumns = this.findDependentColumns(tabularFieldName, syncedColumn.name);
                  dependentColumns.forEach(depColumn => {
                    this.loadDependentOptions(depColumn, value, null, `tabular_${tabularFieldName}_${depColumn.name}`);
                  });
                }
              }
            });

            // Also trigger dependent field updates for the current field that changed
            const currentColumn = columns[index];
            if (currentColumn) {
              const dependentColumns = this.findDependentColumns(tabularFieldName, currentColumn.name);
              dependentColumns.forEach(depColumn => {
                this.loadDependentOptions(depColumn, value, null, `tabular_${tabularFieldName}_${depColumn.name}`);
              });
            }
          }
        });
      }
    });
  }

  // Find columns that depend on a specific parent field
  private findDependentColumns(tabularFieldName: string, parentFieldName: string): any[] {
    const tabularField = this.tabularFields.find(f => f.name === tabularFieldName);
    if (!tabularField?.config?.tabular?.columns) {
      return [];
    }

    return tabularField.config.tabular.columns.filter((column: any) =>
      column.options?.type === 'dependent' && column.options?.parentField === parentFieldName
    );
  }

  // Recursively find tabular fields in nested field structures
  findTabularFields(fields: any[]) {
    if (!fields || !Array.isArray(fields)) return;

    fields.forEach(field => {
      if (field.group && field.fields) {
        // If it's a grouped field, recursively search
        this.findTabularFields(field.fields);
      } else if (field.config && field.config.type === 'tabular') {
        // Found a tabular field
        this.tabularFields.push(field);
      }
    });
  }

  // Initialize tabular data for a specific field
  initializeTabularData(fieldName: string) {
    if (!this.tabularFieldData[fieldName]) {
      this.tabularFieldData[fieldName] = [];
    }
    this.buildTabularForm(fieldName);
  }

  /** 
   * @param fieldName - The name of the tabular field
   * @returns Object with default values for each column
   */
  getTabularFormDefaultValues(fieldName: string): any {
    const field = this.tabularFields.find(f => f.name === fieldName);
    const defaults: any = {};
    if (!field || !field.config?.tabular?.columns) return {};

    // Determine the value for 'from' field
    let fromValue = '';
    if (fieldName === 'via') {
      const tabularData = this.tabularFieldData[fieldName] || [];
      if (tabularData.length === 0) {
        // First row: use main form 'fromGeoName'
        fromValue = this.form?.get('fromGeoName')?.value || '';
      } else {
        // Subsequent rows: use previous row's 'to'
        fromValue = tabularData[tabularData.length - 1]?.to || '';
      }
    }

    for (const column of field.config.tabular.columns) {
      if (column.name === 'from' && fieldName === 'via') {
        defaults[column.name] = fromValue;
      } else {
        switch (column.type) {
          case 'multi-select':
            defaults[column.name] = [];
            break;
          case 'checkbox':
            defaults[column.name] = false;
            break;
          default:
            defaults[column.name] = '';
        }
      }
    }
    return defaults;
  }


  // Build tabular form for a specific field
  private buildTabularForm(fieldName: string): FormGroup {
    const tabularField = this.tabularFields.find(f => f.name === fieldName);
    if (!tabularField || !tabularField.config?.tabular?.columns) {
      return this.fb.group({});
    }

    const formGroup: { [key: string]: any } = {};
    // Collect inBetweenDate configs for this tabular form
    const inBetweenDateConfigs: any[] = [];

    tabularField.config.tabular.columns.forEach((column: any) => {
      const defaultValue = column.type === 'checkbox'
        ? (column.config?.defaultValue ?? false)
        : '';
      // For 'from' and 'to', add custom validator comparing both fields in the tabular form
      if (column.name === 'from' || column.name === 'to') {
        formGroup[column.name] = [defaultValue, [
          (control: AbstractControl) => {
            const group = control.parent as FormGroup;
            if (!group) return null;
            const fromVal = group.get('from')?.value;
            const toVal = group.get('to')?.value;
            if (fromVal && toVal && fromVal === toVal) {
              return { cantSame: true };
            }
            return null;
          }
        ]];
      } else {
        const validators = this.buildValidators(column);
        formGroup[column.name] = [defaultValue, validators];
      }
      // Collect inBetweenDate configs for group-level validation
      if (column.inBetweenDate) {
        inBetweenDateConfigs.push({ ...column.inBetweenDate, fieldName: column.name });
      }
    });

    let groupValidators: any = undefined;
    if (tabularField?.config?.tabular?.groupValidators) {
      const validatorsArray: any[] = [];
      if (inBetweenDateConfigs.length > 0) {
        validatorsArray.push(this.inBetweenDateGroupValidator(inBetweenDateConfigs));
      }
      const customVals = Array.isArray(tabularField.config.tabular.groupValidators)
        ? tabularField.config.tabular.groupValidators
        : [tabularField.config.tabular.groupValidators];
      validatorsArray.push(...customVals);
      groupValidators = validatorsArray;
    } else {
      groupValidators = inBetweenDateConfigs.length > 0 ? this.inBetweenDateGroupValidator(inBetweenDateConfigs) : undefined;
    }

    const form = this.fb.group(formGroup, {
      validators: groupValidators
    });

    // Disable controls based on config.editable
    tabularField.config.tabular.columns.forEach((column: any) => {
      const control = form.get(column.name);
      if (control) {
        if (column.config?.editable === false) {
          control.disable({ emitEvent: false });
        }
      }
    });
    const qtyControl = form.get('qty');
    const unitRateControl = form.get('estimatedCost');
    const amountControl = form.get('totalEstimatedCost');
    if (qtyControl && unitRateControl && amountControl) {
      const updateAmount = () => {
        const qty = Number(qtyControl.value) || 0;
        const rate = Number(unitRateControl.value) || 0;
        const amt = qty * rate;
        amountControl.setValue(amt, { emitEvent: false });
      };
      qtyControl.valueChanges.subscribe(updateAmount);
      unitRateControl.valueChanges.subscribe(updateAmount);

      updateAmount();
    }
    return form;
  }

  editingIndexMap: { [fieldName: string]: number } = {};

  // Handle adding new row to a specific tabular field
  onTabularAdd(fieldName: string) {
    this.editingIndex = -1;
    this.editingFieldName = fieldName;

    // Defensive: ensure tabularFieldData is always an array
    if (!Array.isArray(this.tabularFieldData[fieldName])) {
      this.tabularFieldData[fieldName] = [];
    }

    // Get default values for new row
    const defaultValues = this.getTabularFormDefaultValues(fieldName);
    this.tabularForms[fieldName].reset(defaultValues, { emitEvent: false });

    // Immediately add new row to tabularFieldData
    this.tabularFieldData[fieldName].push({ ...defaultValues });

    // Enable/disable tabular controls based on config.editable
    const tabularField = this.tabularFields.find(f => f.name === fieldName);
    const columns = tabularField?.config?.tabular?.columns || [];
    columns.forEach((col: any) => {
      const control = this.tabularForms[fieldName].get(col.name);
      if (control) {
        if (col.config?.editable === false) {
          control.disable({ emitEvent: false });
        } else {
          control.enable({ emitEvent: false });
        }
      }
    });
  }

  onTabularEdit(item: any, index: number, fieldName: string): void {
    this.setFilter(fieldName, true);
    this.editingIndexMap[fieldName] = index;
    const tabularField = this.tabularFields.find(f => f.name === fieldName);
    const columns = tabularField?.config?.tabular?.columns || [];
    const patchedItem = { ...item };

    // Convert date string to Date object for date columns
    columns.forEach((col: any) => {
      if ((col.type === 'date' || col.type === 'dateTime') && patchedItem[col.name]) {
        const val = patchedItem[col.name];
        if (typeof val === 'string' || typeof val === 'number') {
          const parsed = new Date(val);
          if (!isNaN(parsed.getTime())) {
            patchedItem[col.name] = parsed;
          }
        }
      }
    });

    this.tabularForms[fieldName]?.patchValue(patchedItem, { emitEvent: false });

    // Enable/disable tabular controls based on config.editable
    columns.forEach((col: any) => {
      const control = this.tabularForms[fieldName].get(col.name);
      if (control) {
        if (col.config?.editable === false) {
          control.disable({ emitEvent: false });
        } else {
          control.enable({ emitEvent: false });
        }
      }

      // --- Handle tabularLabelKey: Push history label into options so dropdown can show it ---
      if (col.options?.tabularLabelKey) {
        // Use a simple nested path resolver if it contains dots
        const getNested = (obj: any, path: string) => path.split('.').reduce((acc, key) => acc && acc[key], obj);
        const tabularLabel = getNested(patchedItem, col.options.tabularLabelKey);

        if (patchedItem[col.name] && tabularLabel) {
          const fieldKey = `tabular_${fieldName}_${col.name}`;
          const optionValueKey = col.options?.optionValue || 'value';
          const optionLabelKey = col.options?.optionLabel || 'label';

          let existingOptions = this.fieldOptions[fieldKey] || [];
          const valToMatch = patchedItem[col.name];
          const exists = existingOptions.some((opt: any) => {
            const optVal = opt[optionValueKey];
            return optVal === valToMatch || String(optVal) === String(valToMatch);
          });

          if (!exists) {
            const newOption = {
              [optionValueKey]: valToMatch,
              [optionLabelKey]: tabularLabel
            };
            this.fieldOptions[fieldKey] = [...existingOptions, newOption];
            this.fieldOptions = { ...this.fieldOptions };
          }
        }
      }
    });

    // --- Dependent autofill logic for tabular fields after edit ---
    columns.forEach((col: any) => {
      if (col.options?.type === 'dependent' && col.options?.parentField) {
        const parentFieldName = typeof col.options.parentField === 'object' && col.options.parentField !== null
          ? col.options.parentField.field
          : col.options.parentField;
        const parentValue = this.tabularForms[fieldName]?.get(parentFieldName)?.value || this.form.value[parentFieldName];
        // If childValue is present, use it for autofill
        const childValue = patchedItem[col.name];
        const fieldKey = `tabular_${fieldName}_${col.name}`;
        this.loadDependentOptions(col, parentValue, childValue, fieldKey);
      }
    });
    // --- End dependent autofill logic ---
  }


  // Handle saving tabular data
  // onTabularSave(fieldName: string) {

  //   if (!this.tabularFieldData[fieldName]) {
  //     this.tabularFieldData[fieldName] = [];

  //   }


  //   if (this.tabularForms[fieldName].valid) {
  //     const formValue = this.tabularForms[fieldName]?.value;

  //     const convertedValue = this.convertTabularFormValuesToActualValues(fieldName, formValue);

  //     if (this.editingIndex >= 0) {
  //       const updated = [...this.tabularFieldData[fieldName]];
  //       updated[this.editingIndex] = { ...convertedValue };
  //       this.tabularFieldData[fieldName] = updated;
  //     } else {
  //       this.tabularFieldData[fieldName] = [
  //         ...this.tabularFieldData[fieldName],
  //         { ...convertedValue }
  //       ];
  //     }

  //     // Synchronize FormArray with tabular data
  //     this.syncFormArrayWithTabularData(fieldName);

  //     // Reset form
  //     const defaultValues = this.getTabularFormDefaultValues(fieldName);
  //     this.resetTabularForm(fieldName);
  //     this.editingIndex = -1;
  //     this.editingFieldName = '';

  //     // Trigger change detection for submit button validation
  //     this.triggerValidationUpdate();
  //   } else {
  //     Object.keys(this.tabularForms[fieldName].controls)?.forEach(key => {
  //       const control = this.tabularForms[fieldName].get(key);
  //       if (control) {
  //         control.markAsTouched();
  //       }
  //     });
  //   }
  // }
  onTabularSave(fieldName: string) {
    if (!this.tabularFieldData[fieldName]) {
      this.tabularFieldData[fieldName] = [];
    }

    if (this.tabularForms[fieldName].valid) {
      const formValue = this.tabularForms[fieldName]?.getRawValue();
      const convertedValue = this.convertTabularFormValuesToActualValues(fieldName, formValue);

      // Existing serviceNameId duplicate check (do not remove)
      const tabularField = this.tabularFields.find(f => f.name === fieldName);
      const hasServiceNameColumn = tabularField?.config?.tabular?.columns?.some((col: { name: string }) => col.name === 'serviceNameId');
      const editingIndex = this.editingIndexMap[fieldName];
      if (hasServiceNameColumn) {
        const isDuplicateService = this.tabularFieldData[fieldName].some((row, index) => {
          if (editingIndex !== undefined && editingIndex >= 0 && index === editingIndex) return false;
          return row.serviceNameId === convertedValue.serviceNameId;
        });
        if (isDuplicateService) {
          this.utilityService.showWarn('This service is already added.');
          return;
        }
      }

      // Hardcoded duplicate check for gstDetail and vendorBranches: only check gstNo
      let compareKeys;
      if (fieldName === 'gstDetail' || fieldName === 'vendorBranches') {
        compareKeys = ['gstNo'];
      } else {
        // Enhanced duplicate check: if no unique columns, compare all columns
        const columns = tabularField?.config?.tabular?.columns || [];
        compareKeys = columns.filter((col: any) => col.unique === true).map((col: any) => col.name);
        if (compareKeys.length === 0) {
          // If no unique columns, compare all columns
          compareKeys = columns.map((col: any) => col.name);
        }
      }
      // Function to compare two rows for equality (selected fields only)
      const isDuplicate = (rowA: any, rowB: any) => {
        return compareKeys.length > 0 && compareKeys.every((key: string) => {
          if (Array.isArray(rowA[key]) && Array.isArray(rowB[key])) {
            return JSON.stringify(rowA[key]) === JSON.stringify(rowB[key]);
          }
          if (rowA[key] instanceof Date && rowB[key] instanceof Date) {
            return rowA[key].toISOString() === rowB[key].toISOString();
          }
          return rowA[key] === rowB[key];
        });
      };
      // Exclude current editing index if editing
      const existingRows = this.tabularFieldData[fieldName].filter((row: any, idx: number) => editingIndex === undefined || editingIndex < 0 || idx !== editingIndex);
      const duplicate = existingRows.find(row => isDuplicate(row, convertedValue));
      if (duplicate) {
        this.utilityService.showWarn('Duplicate data is not allowed.');
        return;
      }

      if (editingIndex !== undefined && editingIndex >= 0) {
        // Update the existing entry at the correct index for this form
        const updated = [...this.tabularFieldData[fieldName]];
        updated[editingIndex] = { ...convertedValue };
        this.tabularFieldData[fieldName] = updated;
      } else {
        // Add new entry
        this.tabularFieldData[fieldName] = [
          ...this.tabularFieldData[fieldName],
          { ...convertedValue }
        ];
      }

      // Synchronize FormArray with tabular data
      this.syncFormArrayWithTabularData(fieldName);



      // Reset form and editing index for this specific tabular form
      this.resetTabularForm(fieldName);
      this.editingIndexMap[fieldName] = -1;

      // Optionally reset editingFieldName if you are tracking it
      if (this.editingFieldName === fieldName) {
        this.editingFieldName = '';
      }

      if (fieldName === 'gstDetail') {
        this._gstDetailAttachListenersFn?.();
        this._gstDetailAutoFillUpdateFn?.();
      }
    } else {
      // Mark controls as touched if form invalid
      Object.keys(this.tabularForms[fieldName].controls)?.forEach(key => {
        const control = this.tabularForms[fieldName].get(key);
        if (control) {
          control.markAsTouched();
        }
      });
    }
    // Always trigger validation update after any add/edit
    this.triggerValidationUpdate();
  }



  // reset tabular form fields properly
  private resetTabularForm(fieldName: string): void {
    const form = this.tabularForms[fieldName];
    if (!form) return;

    const defaultValues = this.getTabularFormDefaultValues(fieldName) || {};
    const tabularField = this.tabularFields.find(f => f.name === fieldName);
    const columns = this.getTabularColumns(tabularField || { name: fieldName });

    // Store current values for controls configured with preserveValue
    const preservedValues: { [key: string]: any } = {};
    columns.forEach(col => {
      if (col.preserveValue === true || col.config?.preserveValue === true) {
        preservedValues[col.name] = form.get(col.name)?.value;
      }
    });

    form.patchValue(defaultValues, { emitEvent: false });

    // Explicitly reset multi-select controls and set disabled state based on config, while respecting preserved values
    columns.forEach(col => {
      const control = form.get(col.name);
      const isPreserved = col.preserveValue === true || col.config?.preserveValue === true;

      if (isPreserved && preservedValues[col.name] !== undefined && preservedValues[col.name] !== null) {
        control?.setValue(preservedValues[col.name], { emitEvent: false });
      } else if (col.type === 'multi-select') {
        control?.setValue([], { emitEvent: false });
      }

      if (control) {
        if (col.config?.editable === false) {
          control.disable({ emitEvent: false });
        } else {
          control.enable({ emitEvent: false });
        }
      }
    });

    form.markAsPristine();
    form.markAsUntouched();
  }



  // Manually trigger form validation check
  checkTabularFormValidation(fieldName: string): void {
    const form = this.tabularForms[fieldName];
    if (!form) return;

    // Mark all fields as touched to trigger validation
    Object.keys(form.controls).forEach(key => {
      const control = form.get(key);
      if (control) {
        control.markAsTouched();

      }
    });
  }

  // Handle canceling add/edit
  onTabularCancel(fieldName: string): void {
    this.resetTabularForm(fieldName);
    this.editingIndexMap[fieldName] = -1;
  }


  // Handle deleting row
  onTabularDelete(item: any, index: number, fieldName: string) {
    // Only update tabular input form's 'from' field value inside the confirmation accept callback, after lastToValue is set
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this item?',
      accept: () => {
        if (fieldName === 'via') {
          try {
            // Delete the selected row and all rows below it
            this.tabularFieldData[fieldName].splice(index);
            // Set tabular input form's 'from' field to last VIA 'to' value
            const tabularData = this.tabularFieldData[fieldName];
            let lastToValue = '';
            if (tabularData.length > 0) {
              lastToValue = tabularData[tabularData.length - 1].to || '';
            }
            // Only update the input form, not all table rows
            if (this.tabularForms[fieldName]) {
              const fromControl = this.tabularForms[fieldName].get('from');
              if (fromControl) {
                fromControl.setValue(lastToValue, { emitEvent: true });
              }
            }
            // Force UI update by reassigning array
            this.tabularFieldData[fieldName] = [...tabularData];
          } catch (err) {
          }
        } else {
          // Default: delete only the selected row
          this.tabularFieldData[fieldName].splice(index, 1);
          if (fieldName === 'gstDetail') {
            this._gstDetailAttachListenersFn?.();
            this._gstDetailAutoFillUpdateFn?.();
          }
        }

        // Synchronize FormArray with tabular data
        this.syncFormArrayWithTabularData(fieldName);
        const formArray = this.form.get(fieldName);

        // Always trigger validation update after delete
        this.triggerValidationUpdate();
      }
    });
  }

  // Trigger change detection for validation updates
  private triggerValidationUpdate(): void {
    // Force change detection by triggering a value change on the form
    // This ensures the submit button validation is updated
    setTimeout(() => {
      if (this.form) {
        this.form.updateValueAndValidity({ emitEvent: true });
      }
    }, 0);
  }

  // Handle viewing a row from a specific tabular field
  onTabularView(item: any, index: number, fieldName: string) {
    this.tabularView.emit({ fieldName, data: item, index });
  }

  // Get options for select fields in tabular data
  getTabularFieldOptions(column: any, fieldName: string): any[] {
    const key = `tabular_${fieldName}_${column.name}`;
    let options = this.fieldOptions[key] || [];

    // If this is a dependent field with dynamic endpoints, we need to handle it specially
    if (column.options?.type === 'dependent' && column.options?.dynamicEndpoints) {
      // For now, return the cached options - the dependency should be handled by setupTabularDependentField
      return options;
    }

    return options;
  }

  // Get display value for a table cell
  getTabularFieldValue(item: any, column: any): any {
    if (!item || !column) return '';

    const value = item[column.name];

    // Show label for select and multi-select columns
    if ((column.type === 'select' || column.type === 'multi-select') && column.options) {
      return this.getTabularSelectDisplayValue(item, column);
    }

    return value || '';
  }

  shouldShowTabularCellViewButton(column: any): boolean {
    return column?.config?.cellViewButton === true;
  }

  getTabularCellViewButtonLabelKey(column: any): string {
    return column?.config?.cellViewButtonLabelKey || 'label.view';
  }

  hasTabularCellValue(item: any, column: any): boolean {
    const value = item?.[column?.name];
    if (value === null || value === undefined) return false;
    if (typeof value === 'string') return value.trim().length > 0;
    if (Array.isArray(value)) return value.length > 0;
    return true;
  }

  private stringifyTabularCellValue(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }

  openTabularCellViewDialog(item: any, column: any): void {
    const headerKey = column?.config?.cellViewHeaderKey || '';
    const headerFallback = column?.label || column?.name || '';
    const rawValue = item?.[column?.name];

    this.tabularCellViewDialogHeaderKey = headerKey;
    this.tabularCellViewDialogHeaderFallback = headerFallback;
    this.tabularCellViewDialogContent = this.stringifyTabularCellValue(rawValue);
    this.tabularCellViewDialogVisible = true;
  }

  getTabularSelectDisplayValue(item: any, column: any): string {
    if (!item || !column) return '';

    const rawValue = item[column.name];
    if (rawValue === null || rawValue === undefined) return '';

    const isMulti = Array.isArray(rawValue);

    const getNestedValue = (obj: any, path: any): any => {
      if (!obj || !path) return '';
      if (typeof path === 'function') {
        try { return path(obj); } catch { return ''; }
      }
      if (typeof path !== 'string') return obj[path] ?? '';
      return path.split('.').reduce((acc, key) => acc && acc[key], obj);
    };

    // Try to infer the nested object key (e.g., city, state, postalCode) from column name
    const getNestedObjectLabel = (item: any, column: any): string | undefined => {
      let baseKey = column.name;
      if (baseKey.endsWith('Id')) baseKey = baseKey.slice(0, -2);
      baseKey = baseKey.charAt(0).toLowerCase() + baseKey.slice(1);
      const nestedObj = item[baseKey];
      if (nestedObj && typeof nestedObj === 'object') {
        return (
          nestedObj.nameCode ||
          nestedObj.name ||
          nestedObj.code ||
          nestedObj.codeValue ||
          nestedObj.label ||
          nestedObj.value ||
          undefined
        );
      }
      return undefined;
    };

    const getLabel = (value: any): string => {
      let options: any[] = [];

      if (column.options?.type === 'dynamic' || column.options?.type === 'dependent') {
        const fieldName = this.findTabularFieldNameForColumn(column);
        const optionsKey = `tabular_${fieldName}_${column.name}`;
        options = (column.type === 'multi-select' || column.type === 'select') ? this.fieldOptions[optionsKey] || item?.options?.[optionsKey] || [] : item?.options?.[optionsKey] || this.fieldOptions[optionsKey] || [];
      } else if (Array.isArray(column.options?.data)) {
        options = column.options.data;
      }

      const optionValue = column.options?.optionValue || 'value';
      const optionLabel = column.options?.optionLabel || 'label';

      // If value is an object, try to extract label directly
      if (typeof value === 'object' && value !== null) {
        const label = getNestedValue(value, optionLabel) || value.nameCode || value.name || value.label || value.code || value.codeValue;
        if (label) return label;
      }

      // Otherwise, look up in options
      const match = options.find(opt => getNestedValue(opt, optionValue) === value);
      if (match) return getNestedValue(match, optionLabel);

      // fallback: use tabularLabelKey if provided in column options
      if (column.options?.tabularLabelKey) {
        const tabularLabel = getNestedValue(item, column.options.tabularLabelKey);
        if (tabularLabel) return tabularLabel;
      }

      // fallback: show value as string
      return value !== undefined && value !== null ? String(value) : '';
    };

    if (isMulti) {
      return rawValue.map((val: any) => getLabel(val)).filter(Boolean).join(', ');
    }

    // Prefer nested object label if present
    const nestedLabel = getNestedObjectLabel(item, column);
    if (nestedLabel) return nestedLabel;

    return getLabel(rawValue);
  }




  // Synchronize FormArray with tabular data to ensure proper validation
  private syncFormArrayWithTabularData(fieldName: string): void {
    const formArray = this.form.get(fieldName) as FormArray;
    if (!formArray) {
      return;
    }

    const data = this.tabularFieldData[fieldName] || [];

    // Clear existing controls
    while (formArray.length > 0) {
      formArray.removeAt(0);
    }

    // Add controls to match the data length
    for (let i = 0; i < data.length; i++) {
      // Always push a new object reference to force change detection
      formArray.push(this.fb.control({ ...data[i] }));
    }

    // Update validity and trigger validation
    formArray.updateValueAndValidity({ emitEvent: true });

  }

  // Check if we have valid tabular data when main form has no controls
  hasValidTabularData(): boolean {
    // (Debug log removed)

    if (!this.tabularFields || this.tabularFields.length === 0) {
      return false;
    }

    // Special case for 'transport route' master: only last tabular row's 'to' must match main toGeoName
    if (this.master === 'transport route') {
      if (this.tabularFields && this.tabularFields.length > 0) {
        const tabularField = this.tabularFields[0];
        const tabularFieldName = tabularField?.name;
        const data = this.getTabularData(tabularFieldName);
        const mainToGeoName = this.form?.get('toGeoName')?.value;
        if (data.length > 0) {
          const lastEntry = data[data.length - 1];
          const lastTo = lastEntry?.to;
          if (lastTo !== mainToGeoName) {
            return false;
          }
        }
      }
    }

    // Check if any tabular field has data and meets minimum requirements
    return this.tabularFields.some(tabularField => {
      const fieldName = tabularField.name;
      const data = this.getTabularData(fieldName);

      // Check if we have data
      if (data.length === 0) {
        return false;
      }

      // Check minimum rows requirement
      const minRows = tabularField.config?.tabular?.minRows || 1;
      if (data.length < minRows) {
        return false;
      }

      // Check if all required fields in the data are filled
      const isValid = data.every((item: any) => {
        const columns = this.getTabularColumns(tabularField);

        return columns.every((column: any) => {
          if (this.isRequired(column)) {
            const value = item[column.name];

            let isValid = value !== null && value !== undefined;

            if (isValid) {
              if (Array.isArray(value)) {
                isValid = value.length > 0; // For arrays (multi-select), it must not be empty
              } else if (typeof value === 'string') {
                isValid = value.trim() !== ''; // For strings, it must not be empty or just whitespace
              }
            }

            return isValid;
          }
          return true;
        });
      });

      return isValid;
    });
  }

  isFormValidForSave(): boolean {
    if (!this.form) return false;

    const isFormValid = this.form.valid;
    const hasValidTabularData = this.hasValidTabularData();
    const hasFormControls = Object.keys(this.form.controls).length > 0;

    // 🔍 Prevent enabling button while dependent fields are still loading options
    const hasPendingControls = Object.keys(this.form.controls).some(controlName => {
      const control = this.form.get(controlName);
      return control?.pending;
    });

    if (hasPendingControls) {
      return false; // Don't allow submission until all async validations/options are done
    }

    const hasOnlyTabularFields =
      this.tabularFields &&
      this.tabularFields.length > 0 &&
      Object.keys(this.form.controls).every(controlName =>
        this.tabularFields.some(tf => tf.name === controlName)
      );

    if (hasFormControls) {
      return hasOnlyTabularFields ? hasValidTabularData : isFormValid;
    } else {
      return hasValidTabularData;
    }
  }

  // Check if form is valid considering both regular form controls and tabular data
  isFormValidForSubmission(): boolean {
    if (!this.form) return false;

    const isFormValid = this.form.valid;
    const hasValidTabularData = this.hasValidTabularData();
    const hasFormControls = Object.keys(this.form.controls).length > 0;

    // 🔍 Prevent enabling button while dependent fields are still loading options
    const hasPendingControls = Object.keys(this.form.controls).some(controlName => {
      const control = this.form.get(controlName);
      return control?.pending;
    });

    if (hasPendingControls) {
      return false; // Don't allow submission until all async validations/options are done
    }

    if (this.master === 'rfq') {
      const rfqItemslength = this.getTabularData('rfqItem')?.length || 0;
      const rfqSupplierLength = this.getTabularData('rfqSupplier')?.length || 0;
      return (rfqItemslength && rfqSupplierLength) ? true : false;
    }

    const hasOnlyTabularFields =
      this.tabularFields &&
      this.tabularFields.length > 0 &&
      Object.keys(this.form.controls).every(controlName =>
        this.tabularFields.some(tf => tf.name === controlName)
      );

    if (hasFormControls) {
      return hasOnlyTabularFields ? hasValidTabularData : isFormValid;
    } else {
      return hasValidTabularData;
    }
  }

  // Check if a field is a tabular field
  isTabularField(field: any): boolean {

    if (!field) {
      return false;
    }

    if (!field.config) {
      return false;
    }

    const isTabular = field.config.type === 'tabular';

    if (isTabular) {
      this.addFilter(field.name);
    }

    return isTabular;
  }
  addFilter(key: string) {
    if (!this.filterStates[key]) {
      this.filterStates[key] = signal(false);
    }
  }
  toggleFilter(key: string) {
    if (this.filterStates[key]) {
      this.filterStates[key].update(value => !value);
    }
  }
  isFilterVisible(key: string): boolean {
    return this.filterStates[key]?.() ?? false;
  }

  setFilter(key: string, value: boolean) {
    if (this.filterStates[key]) {
      this.filterStates[key].set(value);
    }
  }

  // Get tabular columns for a specific field
  getTabularColumns(field: any): any[] {
    if (!field || !field.config || !field.config.tabular || !field.config.tabular.columns) {
      return [];
    }

    const validColumns = field.config.tabular.columns.filter((column: any) => {
      if (!column || !column.name || !column.label || !column.type) {
        return false;
      }

      if (!column.colClass) {
        column.colClass = 'col-span-3';
      }

      if (column.showWhen && this.form) {
        return this.evaluateShowWhen(column.showWhen, this.form.getRawValue());
      }

      return true;
    });

    validColumns.forEach((column: any) => {
      const optionsKey = field?.name ? `tabular_${field.name}_${column.name}` : column.name;
      this.prepareFieldRenderMetadata(column, optionsKey);
      if (!column._responsiveColClass) {
        column._responsiveColClass = this.defaultResponsiveClass;
      }
    });

    return validColumns;
  }


  // Get tabular data for a specific field
  getTabularData(fieldName: string): any[] {
    const data = this.tabularFieldData[fieldName] || [];
    // Always return a new array reference to trigger change detection
    return [...data];
  }


  // Get tabular field settings
  getTabularSettings(field: any): any {
    return field.config?.tabular || {};
  }

  // Get field error message for tabular forms
  getFieldErrorMessage(column: any, fieldName: string): string {
    // Support both tabular and main form fields
    let control = this.tabularForms[fieldName]?.get(column.name);
    if (!control) control = this.form.get(column.name);
    if (!control || !control.errors) return '';

    if (control.errors['distanceRange']) {
      // Try to get googleKm value for min/max calculation
      const googleControl = this.form.get('googleKm');
      const googleVal = googleControl ? parseFloat(googleControl.value) : NaN;
      if (!isNaN(googleVal)) {
        const min = (googleVal * 0.9).toFixed(2);
        const max = (googleVal * 1.1).toFixed(2);
        return this.translation.translate(
          'errorMessages.routeDistanceRange',
          `Route distance must be between ${min} and ${max} km (±10% of Google distance).`,
          { min, max }
        );
      }
      return this.translation.translate(
        'errorMessages.routeDistanceGoogleRange',
        'Route distance must be within ±10% of Google distance.'
      );
    }

    if (control.errors['cantSame']) {
      return this.translation.translate(
        'errorMessages.fromToCannotBeSame',
        column.errorMessages?.cantSame || 'From and To location cannot be same.'
      );
    }
    if (control.errors['required']) {
      return this.translation.translate(
        'errorMessages.requiredWithField',
        column.errorMessages?.required || `${this.translateKey(column.label, column.label)} is required`,
        { field: this.translateKey(column.label, column.label) }
      );
    }
    if (control.errors['pattern']) {
      return this.translation.translate(
        'errorMessages.invalidFormatForField',
        column.errorMessages?.pattern || `Invalid format for ${this.translateKey(column.label, column.label)}`,
        { field: this.translateKey(column.label, column.label) }
      );
    }
    if (control.errors['min']) {
      return this.translation.translate(
        'errorMessages.minValidationWithField',
        column.errorMessages?.min || `${this.translateKey(column.label, column.label)} must be at least ${column.validations.min}`,
        { field: this.translateKey(column.label, column.label), min: column.validations.min }
      );
    }
    if (control.errors['max']) {
      return this.translation.translate(
        'errorMessages.maxValidationWithField',
        column.errorMessages?.max || `${this.translateKey(column.label, column.label)} must be at most ${column.validations.max}`,
        { field: this.translateKey(column.label, column.label), max: column.validations.max }
      );
    }
    if (control.errors['email']) {
      return this.translation.translate(
        'errorMessages.invalidEmailForField',
        column.errorMessages?.email || `Invalid email format for ${this.translateKey(column.label, column.label)}`,
        { field: this.translateKey(column.label, column.label) }
      );
    }
    if (control.errors['inBetweenDateMin']) {
      return this.translation.translate(
        'errorMessages.inBetweenDateMin',
        column.errorMessages?.inBetweenDateMin || `Start/End date for ${this.translateKey(column.label, column.label)} must be after contract start date.`,
        { field: this.translateKey(column.label, column.label) }
      );
    }
    if (control.errors['inBetweenDateMax']) {
      return this.translation.translate(
        'errorMessages.inBetweenDateMax',
        column.errorMessages?.inBetweenDateMax || `Start/End date for ${this.translateKey(column.label, column.label)} must be before contract end date.`,
        { field: this.translateKey(column.label, column.label) }
      );
    }
    // Generic fallback for any other errors defined in the configuration
    for (const key of Object.keys(control.errors)) {
      if (column.errorMessages?.[key]) {
        return this.translation.translate(column.errorMessages[key], column.errorMessages[key]);
      }
    }
    return '';
  }

  translateKey(
    key: string | null | undefined,
    fallback?: string,
    params?: Record<string, string | number | boolean | null | undefined>
  ): string {
    if (!key) {
      return fallback ?? '';
    }
    return this.translation.translate(key, fallback ?? key, params);
  }

  translateFieldLabel(field: any): string {
    const label = field?.label;
    return typeof label === 'string' ? this.translateKey(label, label) : '';
  }

  translateGroupLabel(group: any): string {
    const groupLabel = group?.group;
    return typeof groupLabel === 'string' ? this.translateKey(groupLabel, groupLabel) : '';
  }

  translateFieldPlaceholder(field: any): string {
    const placeholder = field?.placeholder;
    if (typeof placeholder === 'string' && placeholder) {
      return this.translateKey(placeholder, placeholder);
    }
    return '';
  }

  translateColumnPlaceholder(column: any): string {
    const placeholder = column?.placeholder;
    if (typeof placeholder === 'string' && placeholder) {
      return this.translateKey(placeholder, placeholder);
    }
    const label = this.translateKey(column?.label, column?.label);
    return label;
  }

  translateSelectColumnPlaceholder(column: any): string {
    const placeholder = column?.placeholder;
    if (typeof placeholder === 'string' && placeholder) {
      return this.translateKey(placeholder, placeholder);
    }
    const selectText = this.translateKey('common.select', 'Select');
    const label = this.translateKey(column?.label, column?.label);
    return `${selectText} ${label}`.trim();
  }

  // Get flattened fields for template rendering (including tabular fields)
  get flattenedFields(): any[] {
    if (!this.fields || this.fields.length === 0) {
      return [];
    }

    // If fields are already flat, return as is
    if (!this.fields[0]?.group) {
      return this.fields;
    }

    // Flatten grouped fields for template rendering
    const flattened = this.flattenGroupedFields(this.fields, true);
    // Check for tabular fields in flattened result
    const tabularFields = flattened?.filter(field => field.config?.type === 'tabular');

    return flattened;
  }

  // Get field configuration by name
  private getFieldByName(fieldName: string): any {
    // Handle both grouped and flat field structures
    let fieldsToSearch: any[] = [];
    if (this.fields && this.fields.length > 0 && this.fields[0].group) {
      // Grouped structure - flatten for searching
      fieldsToSearch = this.flattenGroupedFields(this.fields);
    } else {
      // Flat structure
      fieldsToSearch = this.fields;
    }

    return fieldsToSearch.find(field => field.name === fieldName);
  }

  // Track by function for ngFor to prevent ngClass errors
  trackByColumn(index: number, column: any): string {
    return column?.name || index.toString();
  }

  // Helper method to find which tabular field a column belongs to
  private findTabularFieldNameForColumn(column: any): string | null {
    for (const tabularField of this.tabularFields) {
      if (tabularField.config?.tabular?.columns) {
        const foundColumn = tabularField.config?.tabular?.columns?.find((col: any) => col?.name === column?.name);
        if (foundColumn) {
          return tabularField.name;
        }
      }
    }
    return null;
  }

  // Convert display values back to actual values for select fields when saving
  private convertTabularFormValuesToActualValues(fieldName: string, formValue: any): any {
    const tabularField = this.tabularFields.find(f => f.name === fieldName);
    if (!tabularField || !tabularField.config?.tabular?.columns) {
      return formValue;
    }

    const convertedValue = { ...formValue };

    tabularField.config.tabular.columns.forEach((column: any) => {
      if (column.type === 'select' || column.type === 'multi-select') {
        const formFieldValue = formValue[column.name];
        if (formFieldValue) {
          if (column.options.type === 'dynamic' || column.options.type === 'dependent') {
            const optionsKey = `tabular_${fieldName}_${column.name}`;
            const cachedOptions = this.fieldOptions[optionsKey];

            if (cachedOptions && cachedOptions.length > 0) {
              const optionValue = column.options?.optionValue || 'value';
              const optionLabel = column.options?.optionLabel || 'label';

              if (column.type === 'multi-select' && Array.isArray(formFieldValue)) {
                convertedValue.options = convertedValue.options || {};
                convertedValue.options[optionsKey] = structuredClone(cachedOptions.filter(item => formFieldValue.includes(item.id || item.value || item.label)));
                // Map each selected display value to its actual value
                convertedValue[column.name] = formFieldValue.map((displayVal: any) => {
                  const matchingOption = cachedOptions.find((opt: any) =>
                    opt[optionLabel] === displayVal || opt.label === displayVal || opt.name === displayVal || opt[optionValue] === displayVal
                  );
                  return matchingOption ? (matchingOption[optionValue] ?? matchingOption.id ?? matchingOption.value) : displayVal;
                });
              } else {
                // Single select
                convertedValue.options = convertedValue.options || {};
                convertedValue.options[optionsKey] = structuredClone(cachedOptions.filter(item => formFieldValue === item.id || item.value || item.label));
                const matchingOption = cachedOptions.find((opt: any) =>
                  opt[optionLabel] === formFieldValue || opt.label === formFieldValue || opt.name === formFieldValue || opt[optionValue] === formFieldValue
                );
                if (matchingOption) {
                  convertedValue[column.name] = matchingOption[optionValue] ?? matchingOption.id ?? matchingOption.value;
                }
              }
            }
          } else if (column.options.data) {
            if (column.type === 'multi-select' && Array.isArray(formFieldValue)) {
              convertedValue[column.name] = formFieldValue.map((displayVal: any) => {
                const matchingOption = column.options.data.find((opt: any) => opt.label === displayVal);
                return matchingOption ? matchingOption.value : displayVal;
              });
            } else {
              // Single select static options
              const matchingOption = column.options.data.find((opt: any) => opt.label === formFieldValue);
              if (matchingOption) {
                convertedValue[column.name] = matchingOption.value;
              }
            }
          }
        }
      }
    });

    return convertedValue;
  }



  // Ensure tabular form is ready for a specific field
  ensureTabularFormReady(fieldName: string): boolean {
    try {
      if (!this.tabularForms[fieldName]) {
        this.tabularForms[fieldName] = this.buildTabularForm(fieldName);
      }

      // Subscribe to form value changes for debugging
      const form = this.tabularForms[fieldName];
      if (form) {
        // Use a simple flag to avoid multiple subscriptions
        if (!this.tabularFormSubscriptions) {
          this.tabularFormSubscriptions = new Map();
        }

        if (!this.tabularFormSubscriptions.has(fieldName)) {
          const sub = form.valueChanges.subscribe(value => {

          });
          this.tabularFormSubscriptions.set(fieldName, sub);
        }

        return true;
      }

      return false;
    } catch (error) {
      return false;
    }
  }

  // Debug method to check available form fields
  debugFormFields(): void {
    if (!this.form) {
      return;
    }
    Object.keys(this.form.controls).forEach(key => {
      const control = this.form.get(key);
    });

    // Check for coordinate-related fields specifically
    const coordinateFields = [
      'fromGoogleLocLatitude', 'fromGoogleLocLongitude', 'fromLatitude', 'fromLongitude', 'fromLat', 'fromLng',
      'toGoogleLocLatitude', 'toGoogleLocLongitude', 'toLatitude', 'toLongitude', 'toLat', 'toLng'
    ];

    coordinateFields.forEach(fieldName => {
      const control = this.form.get(fieldName);
      if (control) {
      } else {
      }
    });

    // Check for distance/time fields
    const distanceTimeFields = [
      'googleKm', 'distance', 'km', 'kilometers',
      't_hrs', 'hours', 'hrs', 'durationHours',
      't_days', 'days', 'durationDays'
    ];

    distanceTimeFields.forEach(fieldName => {
      const control = this.form.get(fieldName);
      if (control) {
      } else {
      }
    });
  }

  // Manual trigger for distance calculation (for testing)
  manualTriggerDistanceCalculation(): void {
    // Look for common field name patterns for coordinates
    const fromLatCtrl = this.form.get('fromGoogleLocLatitude') || this.form.get('fromLatitude') || this.form.get('fromLat');
    const fromLngCtrl = this.form.get('fromGoogleLocLongitude') || this.form.get('fromLongitude') || this.form.get('fromLng');
    const toLatCtrl = this.form.get('toGoogleLocLatitude') || this.form.get('toLatitude') || this.form.get('toLat');
    const toLngCtrl = this.form.get('toGoogleLocLongitude') || this.form.get('toLongitude') || this.form.get('toLng');

    if (!fromLatCtrl || !fromLngCtrl || !toLatCtrl || !toLngCtrl) {
      this.debugFormFields();
      return;
    }

    const fromLat = fromLatCtrl.value;
    const fromLng = fromLngCtrl.value;
    const toLat = toLatCtrl.value;
    const toLng = toLngCtrl.value;

    // Look for common field name patterns for transport mode
    const modeCtrl = this.form.get('transportModeId') || this.form.get('transportMode') || this.form.get('mode');
    const mode = modeCtrl?.value;

    if (!fromLat || !fromLng || !toLat || !toLng || !mode) {
      return;
    }

    const origins = `${fromLat},${fromLng}`;
    const destinations = `${toLat},${toLng}`;

    this.dynamicOptionsService.getKilometers(origins, destinations, mode).subscribe({
      next: (res) => {
        const km = res?.distance?.kilometers ?? res?.data?.distance?.kilometers ?? 0;
        const hrs = (res?.duration?.value ?? res?.data?.duration?.value ?? 0) / 3600;
        const days = Math.floor(hrs / 24);

        // Look for common field name patterns for distance and time fields
        const distanceField = this.form.get('googleKm') || this.form.get('distance') || this.form.get('km') || this.form.get('kilometers');
        const hoursField = this.form.get('t_hrs') || this.form.get('hours') || this.form.get('hrs') || this.form.get('durationHours');
        const daysField = this.form.get('t_days') || this.form.get('days') || this.form.get('durationDays');

        // Update fields if found
        if (distanceField) {
          distanceField.setValue(km, { emitEvent: false });
        }
        if (hoursField) {
          hoursField.setValue(Math.round(hrs), { emitEvent: false });
        }
        if (daysField) {
          daysField.setValue(days, { emitEvent: false });
        }
      },
      error: (err) => {
      }
    });
  }
  // private setupTabularLinkFieldHandlers(): void {
  //   this.tabularFields.forEach(tabularField => {
  //     const fieldName = tabularField.name;
  //     const columns = tabularField.config?.tabular?.columns || [];

  //     columns.forEach((column: any) => {
  //       if (column.linkKey && column.type === 'select' && column.options?.type === 'dynamic') {
  //         const formGroup = this.tabularForms[fieldName];
  //         if (!formGroup) return;

  //         const control = formGroup.get(column.name);
  //         if (!control) return;

  //         const sub = control.valueChanges.subscribe(selectedId => {
  //           const key = `tabular_${fieldName}_${column.name}`;
  //           const options = this.fieldOptions[key] || [];
  //           const selectedObject = options.find((opt: any) =>
  //             opt[column.options.optionValue] === selectedId
  //           );

  //           if (selectedObject) {
  //             this.populateTabularLinkedFields(fieldName, column.linkKey, selectedObject);
  //           }
  //         });

  //         this.subscriptions.push(sub);
  //       }
  //     });
  //   });
  // }

  // private populateTabularLinkedFields(
  //   fieldName: string,
  //   linkKey: string,
  //   selectedObject: any
  // ): void {
  //   const columns = this.tabularFields.find(f => f.name === fieldName)?.config.tabular.columns || [];

  //   columns.forEach((col: any) => {
  //     if (col.linkedTo === linkKey && col.linkedField) {
  //       const control = this.tabularForms[fieldName]?.get(col.name);
  //       if (control && selectedObject[col.linkedField] !== undefined) {
  //         control.setValue(selectedObject[col.linkedField], { emitEvent: false });
  //       }
  //     }
  //   });
  // }
  private setupLinkedFieldHandlers(): void {
    // Handle Tabular fields
    this.tabularFields.forEach(tabularField => {
      const fieldName = tabularField.name;
      const columns = tabularField.config?.tabular?.columns || [];

      columns.forEach((column: any) => {
        if (column.linkKey && column.type === 'select' && (column.options?.type === 'dynamic' || column.options?.type === 'dependent')) {
          const formGroup = this.tabularForms[fieldName];
          if (!formGroup) {
            return;
          }

          const control = formGroup.get(column.name);
          if (!control) {
            return;
          }

          const sub = control.valueChanges.subscribe(selectedId => {
            const key = `tabular_${fieldName}_${column.name}`;
            const options = this.fieldOptions[key] || [];
            const optionValue = column.options.optionValue;
            let selectedObject = options.find((opt: any) => opt[optionValue] === selectedId);

            // If not found, try childValue (for dependent)
            if (!selectedObject && column.options?.type === 'dependent' && column.options?.childValue) {
              selectedObject = options.find((opt: any) => opt[column.options.childValue] === selectedId);
            }

            if (selectedObject) {
              this.populateLinkedFields('tabular', {
                fieldName,
                linkKey: column.linkKey,
                selectedObject
              });
            }
          });

          this.subscriptions.push(sub);
        }
      });
    });

    // Handle Main form fields
    const flatFields = this.fields.reduce((acc: any[], group: any) => {
      if (group.fields && Array.isArray(group.fields)) {
        return acc.concat(group.fields);
      }
      return acc.concat(group);
    }, []);

    flatFields.forEach((field: any) => {
      if (field && field.linkKey && field.config?.type === 'select' && (field.options?.type === 'dynamic' || field.options?.type === 'dependent')) {
        const control = this.form.get(field.name);
        if (!control) {
          return;
        }

        const sub = control.valueChanges.subscribe(selectedId => {
          const key = field.name;  // Use field.name as key for fieldOptions
          const options = this.fieldOptions[key] || [];

          const optionValue = field.options.optionValue;
          let selectedObject = options.find((opt: any) => opt[optionValue] === selectedId);

          // If not found, try childValue (for dependent)
          if (!selectedObject && field.options?.type === 'dependent' && field.options?.childValue) {
            selectedObject = options.find((opt: any) => opt[field.options.childValue] === selectedId);
          }

          if (selectedObject) {
            this.populateLinkedFields('main', {
              fieldName: field.name,
              linkKey: field.linkKey,
              selectedObject
            });
          }
        });

        this.subscriptions.push(sub);
      }
    });
  }

  private populateLinkedFields(
    type: 'tabular' | 'main',
    params: { fieldName: string; linkKey: string; selectedObject: any }
  ): void {
    const { fieldName, linkKey, selectedObject } = params;

    // Helper to resolve nested properties using dot-paths like 'accountHead.headName' or 'contacts.0.phone'
    const getValueByPath = (obj: any, path: string) => {
      if (!obj || !path) return undefined;
      const parts = path.split('.');
      let current = obj;
      for (let i = 0; i < parts.length; i++) {
        if (current === undefined || current === null) return undefined;
        const part = parts[i];
        if (Array.isArray(current) && !isNaN(Number(part))) {
          // If accessing contacts.0.phone or email, prefer admin contact if present
          if (parts[i - 1] === 'contacts' && current.length > 0) {
            const adminContact = current.find((c: any) =>
              (c.role?.nameCode || c.roleName || c.role?.name || '').toLowerCase().includes('admin')
            );
            current = adminContact || current[Number(part)];
            continue;
          }
          current = current[Number(part)];
        } else {
          current = current[part];
        }
      }
      return current;
    };

    if (type === 'tabular') {
      const columns = this.tabularFields.find(f => f.name === fieldName)?.config.tabular.columns || [];

      columns.forEach((col: any) => {
        if (col.linkedTo === linkKey && col.linkedField) {
          const control = this.tabularForms[fieldName]?.get(col.name);
          let value = getValueByPath(selectedObject, col.linkedField);
          if ((col.config.type === 'dateTime' || col.config.type === 'date') && value) {
            value = new Date(value);
          }
          if (control && value !== undefined) {
            control.setValue(value, { emitEvent: false });
          }
        }
      });
    }
    if (type === 'main') {
      const flatFields = this.fields.reduce((acc: any[], group: any) => {
        if (group.fields && Array.isArray(group.fields)) {
          return acc.concat(group.fields);
        }
        return acc.concat(group);
      }, []);

      // 1. Explicitly resolve and set countryId from selectedObject first
      const countryVal =
        selectedObject.countryId ||
        selectedObject.country?.id ||
        selectedObject.contacts?.[0]?.countryId ||
        (selectedObject.contacts?.[0]?.countryCallingCode === '+91' || selectedObject.country?.code === 'IN' ? 'IN' : null);

      let countryControl = this.form.get('countryId');
      if (!countryControl && countryVal) {
        countryControl = new FormControl({ value: countryVal, disabled: false });
        this.form.addControl('countryId', countryControl);
      } else if (countryControl && countryVal && countryControl.value !== countryVal) {
        countryControl.setValue(countryVal, { emitEvent: true });
        countryControl.markAsDirty();
      }

      // 2. Set all linked fields
      flatFields.forEach((field: any) => {
        if (field.linkedTo === linkKey && field.linkedField) {
          const control = this.form.get(field.name);
          let value = getValueByPath(selectedObject, field.linkedField);
          if ((field.config.type === 'dateTime' || field.config.type === 'date') && value) {
            value = new Date(value);
          }
          if (control && value !== undefined && value !== null) {
            control.setValue(value, { emitEvent: true });
            control.markAsDirty();
            control.markAsTouched();
          }
        }
      });

      // 3. Trigger dependent options loading for dependent fields (countryId -> stateId -> cityId)
      flatFields.forEach((field: any) => {
        if (field.options?.type === 'dependent' && field.options?.parentField) {
          const parentFieldName = typeof field.options.parentField === 'object'
            ? field.options.parentField.field
            : field.options.parentField;

          const parentControl = this.form.get(parentFieldName);
          const childControl = this.form.get(field.name);
          const parentVal = parentControl?.value || (parentFieldName === 'countryId' ? countryVal : null);
          const childVal = childControl?.value;

          if (parentVal) {
            this.fieldOptionsLoading[field.name] = false;
            this.loadDependentOptions(field, parentVal, childVal, '', true, childVal);
          }
        }
      });

      this.requestViewUpdate();
    }


  }

  private fillTemplate(template: string, formValue: any): string {
    let result = template;

    const matches = template.match(/{{(.*?)}}/g);

    if (matches) {
      matches.forEach((match) => {
        const key = match.replace(/{{|}}/g, '').trim();

        if (key === 'via') {
          // 📦 Special case: get "to" values from via tabular data
          const viaData = this.tabularFieldData?.['via'] || [];
          const stops = viaData.map((v: any) => v.to).filter(Boolean);
          const viaStr = stops.length > 0 ? ` via ${stops.join(', ')}` : '';
          result = result.replace(match, viaStr);
        } else {
          // 🔁 Default case for regular fields
          let value = formValue?.[key] ?? '';

          // Try to get label for select fields
          const fieldConfig = this.getFieldByName(key);
          if (fieldConfig && fieldConfig.config?.type === 'select' && fieldConfig.options) {
            const options = this.fieldOptions[key] || [];
            const optionValue = fieldConfig.options.optionValue || 'id';
            const optionLabel = fieldConfig.options.optionLabel || 'label';
            const selected = options.find((opt: any) => opt[optionValue] === value);
            if (selected && selected[optionLabel] !== undefined) {
              value = selected[optionLabel];
            }
          }
          result = result.replace(match, value);
        }
      });
    }

    return result.replace(/\s+/g, ' ').trim();
  }

  private setupTemplateAutoFill() {
    const fieldsToProcess = this.flattenGroupedFields(this.fields, true);
    const templateFields = fieldsToProcess.filter(f => f.config?.template);

    if (!templateFields.length) return;

    this.form.valueChanges.subscribe(formValue => {
      for (const field of templateFields) {
        const template = field.config.template;
        const generatedValue = this.fillTemplate(template, formValue);
        const control = this.form.get(field.name);

        if (control && control.value !== generatedValue) {
          control.setValue(generatedValue, { emitEvent: false });
        }
      }
    });
  }


  onRoleDialogConfirm(payload: any): void {
    this.clientRolePayload = payload;
    this.showRoleDialog = false;
    this.isSubmitting = false;
    this.onSubmit();
  }

  onRoleDialogCancel(): void {
    this.showRoleDialog = false;
    this.isSubmitting = false;
    this.form?.enable({ emitEvent: false });
  }

  onRoleDialogHide(): void {
    const closingByAction = this.roleDialogClosingByAction;
    this.roleDialogClosingByAction = false;

    if (closingByAction) {
      return;
    }

    this.onRoleDialogCancel();
  }

  getSelectedClientAdminRoleId(): string | number | null {
    if (this.master !== 'client') {
      return null;
    }

    return this.initialValue?.clientAdminRoleId ?? null;
  }

  // private setPrDetailsData(rows: any[]) {
  //   this.tabularFieldData['prDetails'] = Array.isArray(rows) ? [...rows] : [];
  // }

  // Setup auto-fill for API fullUrl
  private setupApiFullUrlAutoFill() {
    if (this.master !== 'api' || !this.form) return;

    const baseUrlControl = this.form.get('baseUrl');
    const tabularForm = this.tabularForms['apis'];

    const updateFullUrl = () => {
      if (!tabularForm) return;
      const baseUrl = baseUrlControl?.value || '';
      const apiUrl = tabularForm.get('path')?.value || '';
      const fullUrlControl = tabularForm.get('fullUrl');
      if (fullUrlControl) {
        fullUrlControl.setValue(baseUrl + apiUrl, { emitEvent: false });
      }
    };

    if (baseUrlControl) {
      baseUrlControl.valueChanges.subscribe(() => {
        updateFullUrl();
      });
    }

    if (tabularForm) {
      tabularForm.valueChanges.subscribe(() => {
        updateFullUrl();
      });
    }

    // Initial update
    updateFullUrl();
  }

  computeTotalTyres() {
    const withoutStephne = parseFloat(this.form.get('noOfTyresWithoutStephne')?.value) || 0;
    const stephne = parseFloat(this.form.get('noOfStephne')?.value) || 0;
    this.form.get('totalTyres')?.setValue(withoutStephne + stephne, { emitEvent: false });
  }

}
function distanceRouteKmValidator(form: AbstractControl): ValidationErrors | null {
  if (!(form instanceof FormGroup)) return null;
  // Use correct field names from config
  const googleControl = form.get('googleKm');
  const routeControl = form.get('routeKm');
  if (!googleControl || !routeControl) {
    return null;
  }
  const googleVal = parseFloat(googleControl.value);
  const routeVal = parseFloat(routeControl.value);
  if (isNaN(googleVal) || isNaN(routeVal)) {
    return null;
  }
  const min = googleVal * 0.9;
  const max = googleVal * 1.1;
  if (routeVal < min || routeVal > max) {
    routeControl.setErrors({ ...(routeControl.errors || {}), distanceRange: true });
    return { distanceRange: true };
  } else {
    if (routeControl.hasError && routeControl.hasError('distanceRange')) {
      const otherErrors = { ...routeControl.errors };
      delete otherErrors['distanceRange'];
      if (Object.keys(otherErrors).length === 0) {
        routeControl.setErrors(null);
      } else {
        routeControl.setErrors(otherErrors);
      }
    }
  }
  return null;
}
