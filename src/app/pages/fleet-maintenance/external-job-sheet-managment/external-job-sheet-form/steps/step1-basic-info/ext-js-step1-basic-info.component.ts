import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormGroup } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';

@Component({
  selector: 'app-ext-js-step1-basic-info',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, primeNgModules, LazyDropdownComponent],
  templateUrl: './ext-js-step1-basic-info.component.html',
})
export class ExtJsStep1BasicInfoComponent {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input({ required: true }) formGroup!: FormGroup;
  @Input() isReadOnly = false;

  // Pre-selected option objects for lazy dropdowns (for prefill / edit)
  @Input() selectedVendorOption: any = null;
  @Input() selectedVehicleOption: any = null;
  @Input() selectedServiceTypeOption: any = null;

  /** Emitted when user selects vendor from dropdown — parent patches vendor_* fields */
  @Output() vendorSelect = new EventEmitter<any>();
  /** Emitted when user selects vehicle from dropdown — parent patches vehicle_* fields */
  @Output() vehicleSelect = new EventEmitter<any>();
  /** Emitted when user selects service type — parent patches serviceType name field */
  @Output() serviceTypeSelect = new EventEmitter<any>();

  // ── Endpoint strings ──────────────────────────────────────────────────────
  readonly vendorEndpoint       = 'vendor/search-vendor';
  readonly vehicleEndpoint      = 'vehicle/search-vehicle';
  readonly serviceTypeEndpoint  = 'quick/search-generalCode';

  // ── Static payloads ───────────────────────────────────────────────────────
  readonly vendorPayload = {
    page: 1, limit: 25,
    select: {
      id: true, nameCode: true, address: true, phone: true,
      email: true, gstin: true, state: true
    }
  };

  readonly vehiclePayload = {
    page: 1, limit: 100,
    select: {
      id: true, vehicleNumber: true, totalTyres: true,
      make: { select: { nameCode: true } },
      model: { select: { modelName: true } }
    },
  };

  readonly serviceTypePayload = {
    sortBy: 'codeValue', sortOrder: 'asc',
    select: { id: true, codeValue: true },
    filters: { codeType: 'JobSheetType' }
  };

  // ── Response transforms ───────────────────────────────────────────────────
  readonly vendorResponseTransform = (res: any) =>
    (res?.data?.data || []).map((item: any) => ({
      label: item.nameCode || 'Unknown',
      value: item.id,
      fullData: item
    }));

  readonly vehicleResponseTransform = (res: any) =>
    (res?.data?.data || []).map((item: any) => ({
      label: item.vehicleNumber || 'Unknown Vehicle',
      value: item.id,
      fullData: item
    }));

  readonly serviceTypeResponseTransform = (res: any) =>
    (res?.data?.data || []).map((item: any) => ({
      label: item.codeValue, value: item.id
    }));
}

