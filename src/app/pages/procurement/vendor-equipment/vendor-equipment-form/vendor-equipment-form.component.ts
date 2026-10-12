import { TranslationService } from '@/core/i18n/translation.service';
import {Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { CommonModule } from '@angular/common';
import { ChipsModule } from 'primeng/chips';
import { ProcurementService } from '../../procurement.service';
import { environment } from '../../../../../environment/environment';
import { ITEM_ENDPOINTS } from '@/apiEndPoint'; // adjust path as needed
import { CommonFunctionService } from 'src/app/shared/services/common-function.service'; // adjust path as needed
import { AuthService } from '@/pages/auth/auth.service';

@Component({
  selector: 'app-vendor-equipment-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    DropdownModule,
    ChipsModule],
  templateUrl: './vendor-equipment-form.component.html',
  styleUrl: './vendor-equipment-form.component.scss',
  encapsulation: ViewEncapsulation.None
})

export class VendorEquipmentFormComponent {
readonly translationService = inject(TranslationService);
readonly t = this.translationService.translate.bind(this.translationService);
  private utilityService = new UtilityService();

  editForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  isEditMode = false;
  equipmentId: string | null = null;

  equipmentOptions: { label: string; value: string; data: any }[] = [];
  selectedQuantity: number | null = null;

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private procurementService: ProcurementService,
    private commonFunctionService: CommonFunctionService,
    private authService: AuthService
  ) { }

  ngOnInit(): void {
    this.loadEquipment();
    this.initForm();

    const state = window.history.state;
    if (state?.row?.id) {
      this.isEditMode = true;
      this.equipmentId = state.row.id;
      this.addEditType = 'Update';
      this.getEquipmentDetails(state.row.id);
    }

    if (state?.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  // ─── Form ─────────────────────────────────────────────────────────────────

  initForm(): void {
    this.editForm = this.fb.group({
      equipmentId: ['', Validators.required],
      serials: [[], [Validators.required]],
    });
  }

  // ─── Dropdown ─────────────────────────────────────────────────────────────

  private loadEquipment(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + ITEM_ENDPOINTS.GET_ALL;
    const payload: any = {
      page: 1,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: {
        itemType: { codeValue: 'Equipment' },
        serialNumber: true,
      },
    };
    if (searchTerm && searchTerm.length < 2) return;
    if (searchTerm) {
      payload.filters = { ...payload.filters, nameCode: { contains: searchTerm } };
    }

    this.commonFunctionService.searchDropdown(endpoint, payload).subscribe({
      next: (response: any) => {
        const apiOptions = (response?.data?.data ?? []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item,
        }));
        const existingIds = new Set(apiOptions.map((o: any) => o.value));
        const seeded = this.equipmentOptions.filter((o) => !existingIds.has(o.value));
        this.equipmentOptions = [...seeded, ...apiOptions];
      },
      error: () => { },
    });
  }

  onEquipmentSearch(event: any): void {
    this.loadEquipment(event?.filter ?? '');
  }

  onEquipmentChange(event: any): void {
    const selected = this.equipmentOptions.find((o) => o.value === event.value);
    this.selectedQuantity = selected?.data?.quantity ?? null;

    // Re-run serial validation whenever equipment (and thus quantity) changes
    this.editForm.get('serials')?.updateValueAndValidity();
  }

  // ─── Chips helpers ────────────────────────────────────────────────────────

  get serialsValue(): string[] {
    return this.editForm.get('serials')?.value ?? [];
  }

  onSerialAdd(event: any): void {
    // Re-validate after a chip is added so the error appears immediately
    this.editForm.get('serials')?.updateValueAndValidity();
    this.editForm.get('serials')?.markAsTouched();
  }

  onSerialRemove(event: any): void {
    this.editForm.get('serials')?.updateValueAndValidity();
    this.editForm.get('serials')?.markAsTouched();
  }

  // ─── Details (edit mode) ──────────────────────────────────────────────────

  getEquipmentDetails(id: string): void {
    if (!id) return;
    this.procurementService.detailVendorEquipment(id, { include: { serials: true } }).subscribe({
      next: (res: any) => {
        const data = res?.data?.data;
        if (data) this.patchFormWithData(data);
      },
      error: (err: any) => this.utilityService.showError(err?.error?.message),
    });
  }

  patchFormWithData(data: any): void {
    if (!data) return;

    // Seed selected equipment into options so the dropdown shows a label
    if (data.equipmentId) {
      const alreadySeeded = this.equipmentOptions.some((o) => o.value === data.equipmentId);
      if (!alreadySeeded) {
        this.equipmentOptions = [
          { label: data.equipment?.nameCode ?? data.equipmentId, value: data.equipmentId, data: data.equipment ?? {} },
          ...this.equipmentOptions,
        ];
      }
      this.selectedQuantity = data.quantity ?? null;
    }

    // Serials come as [{id, vendorEquipmentId, serialNumber}, ...] — extract just the serialNumber strings
    const serialStrings: string[] = Array.isArray(data.serials)
      ? data.serials.map((s: any) => s.serialNumber).filter(Boolean)
      : [];

    this.editForm.patchValue(
      {
        equipmentId: data.equipmentId ?? '',
        serials: serialStrings,
      },
      { emitEvent: false },
    );

    this.editForm.get('serials')?.updateValueAndValidity();
    this.editForm.updateValueAndValidity();
  }

  // ─── Submit ───────────────────────────────────────────────────────────────

  onSubmit(): void {
    this.editForm.markAllAsTouched();

    if (!this.editForm.valid) {
      this.utilityService.showWarn('Please fill all required fields');
      return;
    }

    const serials: string[] = this.serialsValue;

    const vendorId = this.authService.getVendorId();

    if (!vendorId) {
      this.utilityService.showWarn('Vendor ID not found. Please login again.');
      return;
    }

    const payload = {
      vendorId,
      equipmentId: this.editForm.value.equipmentId,
      quantity: serials.length,
      serials,
    };

    const request$ = this.isEditMode && this.equipmentId
      ? this.procurementService.updateVendorEquipment(this.equipmentId, payload)
      : this.procurementService.addVendorEquipment(payload);

    request$.subscribe({
      next: () => {
        this.router.navigate(['/procurement/vendorEquipment']);
      }
    });
  }

  onCancel(): void {
    this.router.navigate(['/procurement/vendorEquipment']);
  }

  onReset(): void {
    this.editForm.reset({ equipmentId: '', serials: [] });
    this.selectedQuantity = null;
  }
}




