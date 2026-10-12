import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TranslationService } from '@/core/i18n/translation.service';
import { DEPARTMENT_ENDPOINTS, ITEM_ENDPOINTS, ITEM_GROUP_ENDPOINTS, ITEM_SUB_GROUP_ENDPOINTS, LOCATION_ENDPOINTS, VENDOR_ENDPOINTS } from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { ProcurementService } from '../../procurement.service';

interface Option {
    id: string;
    nameCode?: string;
    codeValue?: string;
    itemCode?: string;
    uom?: string;
    description?: string;
    code?: string;
    name?: string;
    address1?: string;
}

@Component({
    selector: 'app-rfq-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, DatePickerModule, InputNumberModule, InputTextModule, TableModule, LazyDropdownComponent],
    templateUrl: './rfq-form.component.html',
    styleUrl: './rfq-form.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class RfqFormComponent implements OnInit {
    private readonly fb = inject(FormBuilder);
    private readonly router = inject(Router);
    private readonly service = inject(ProcurementService);
    private readonly utility = inject(UtilityService);
    private readonly cdr = inject(ChangeDetectorRef);
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);

    readonly endpoints = {
        department: DEPARTMENT_ENDPOINTS.GET_ALL,
        itemGroup: ITEM_GROUP_ENDPOINTS.GET_ALL,
        location: LOCATION_ENDPOINTS.GET_ALL,
        itemSubGroup: ITEM_SUB_GROUP_ENDPOINTS.GET_ALL,
        item: ITEM_ENDPOINTS.GET_ALL,
        vendor: VENDOR_ENDPOINTS.GET_ALL
    };

    readonly payloads = {
        department: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
        itemGroup: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
        location: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
        vendor: {
            sortBy: 'nameCode',
            sortOrder: 'asc',
            select: { id: true, nameCode: true, code: true, name: true, address1: true, status: { select: { codeValue: true } } },
            filters: { status: { codeValue: 'Approved' } }
        }
    };

    readonly form = this.fb.group({
        rfqDate: [null as Date | null, Validators.required],
        departmentId: [null as string | null, Validators.required],
        itemGroupId: [null as string | null, Validators.required],
        deliveryLocationId: [null as string | null, Validators.required],
        lastResponseDate: [null as Date | null, Validators.required],
        rfqContactName: ['', [Validators.required, Validators.pattern(/^[A-Za-z\s]+$/)]],
        rfqContactEmail: ['', [Validators.required, Validators.email, Validators.pattern(/^(?![.])[a-zA-Z0-9._%+-]+(?<![.])@[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/)]],
        rfqContactPhone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
        rfqItem: this.fb.array<FormGroup>([]),
        rfqSupplier: this.fb.array<FormGroup>([])
    });

    readonly itemDetailForm = this.fb.group({
        id: [null],
        itemSubGroupId: [null as string | null, Validators.required],
        itemId: [null as string | null, Validators.required],
        itemSubGroupOption: [{ value: null as Option | null, disabled: true }],
        itemOption: [{ value: null as Option | null, disabled: true }],
        itemCode: [{ value: '', disabled: true }],
        uom: [{ value: '', disabled: true }],
        itemDescription: ['', Validators.required],
        quantity: [null as number | null, [Validators.required, Validators.min(1)]],
        expectedDeliveryDate: [null as Date | null, Validators.required],
        specifications: [''],
        remarks: ['']
    });

    readonly supplierDetailForm = this.fb.group({
        id: [null],
        vendorId: [null as string | null, Validators.required],
        vendorOption: [{ value: null as Option | null, disabled: true }],
        vendorCode: [{ value: '', disabled: true }],
        vendorName: [{ value: '', disabled: true }],
        vendorAddress: [{ value: '', disabled: true }],
        rfqSupplierName: ['', Validators.required],
        rfqSupplierPhone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
        rfqSupplierEmail: ['', [Validators.required, Validators.email, Validators.pattern(/^(?![.])[a-zA-Z0-9._%+-]+(?<![.])@[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/)]]
    });

    isReadOnly = false;
    showItemDetailForm = false;
    showSupplierDetailForm = false;
    readonly minDate = new Date();
    rfqId: string | null = null;
    editingItemIndex: number | null = null;
    editingSupplierIndex: number | null = null;
    private returnUrl = '/procurement/rfq';

    selected = {
        department: null as Option | null,
        itemGroup: null as Option | null,
        deliveryLocation: null as Option | null
    };

    ngOnInit(): void {
        const info = (window.history.state ?? {}) as { initialValue?: { id?: string }; returnUrl?: string; viewOnly?: boolean };
        this.rfqId = info.initialValue?.id ?? null;
        this.returnUrl = info.returnUrl || this.returnUrl;
        this.isReadOnly = Boolean(info.viewOnly);

        this.form.controls.itemGroupId.valueChanges.subscribe(() => this.clearItemGroupDependencies());
        this.itemDetailForm.get('itemSubGroupId')?.valueChanges.subscribe(() => {
            this.itemDetailForm.patchValue({ itemId: null, itemOption: null, itemCode: '', uom: '', itemDescription: '' }, { emitEvent: false });
        });

        if (this.rfqId) this.load(this.rfqId);
        if (this.isReadOnly) this.form.disable({ emitEvent: false });
    }

    get rfqItems(): FormArray<FormGroup> {
        return this.form.controls.rfqItem;
    }

    get rfqSuppliers(): FormArray<FormGroup> {
        return this.form.controls.rfqSupplier;
    }

    itemSubGroupPayload(): Record<string, unknown> {
        return { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true }, filters: { itemGroupId: this.form.controls.itemGroupId.value } };
    }

    itemPayload(): Record<string, unknown> {
        return {
            sortBy: 'nameCode',
            sortOrder: 'asc',
            select: { id: true, nameCode: true, itemCode: true, description: true, uom: true },
            filters: { itemSubGroupId: this.itemDetailForm.get('itemSubGroupId')?.value, goodsService: { codeValue: 'Goods' } }
        };
    }

    // --- RFQ Items Detail Sub-Form Logic ---
    toggleItemDetailForm(): void {
        if (this.isReadOnly) return;
        if (this.showItemDetailForm) {
            this.cancelItemEdit();
            return;
        }
        this.showItemDetailForm = true;
    }

    onItemSubGroupSelected(itemSubGroup: Option | null): void {
        this.itemDetailForm.patchValue({
            itemSubGroupOption: itemSubGroup
        }, { emitEvent: false });
    }

    onItemSelected(item: Option | null): void {
        this.itemDetailForm.patchValue({
            itemOption: item,
            itemCode: item?.itemCode ?? '',
            uom: item?.uom ?? '',
            itemDescription: item?.description ?? ''
        }, { emitEvent: false });
    }

    saveItemDetail(): void {
        if (this.itemDetailForm.invalid) {
            this.itemDetailForm.markAllAsTouched();
            this.utility.showWarn(this.t('errorMessages.formInvalid'));
            return;
        }

        const value = this.itemDetailForm.getRawValue();
        const row = this.createItemRow({
            id: value.id ?? undefined,
            itemSubGroupId: value.itemSubGroupId,
            itemId: value.itemId,
            itemCode: value.itemCode,
            uom: value.uom,
            itemDescription: value.itemDescription,
            quantity: Number(value.quantity) || 0,
            expectedDeliveryDate: value.expectedDeliveryDate,
            specifications: value.specifications,
            remarks: value.remarks,
            itemSubGroup: value.itemSubGroupOption ?? undefined,
            item: value.itemOption ?? undefined
        });

        if (this.editingItemIndex !== null) {
            this.rfqItems.setControl(this.editingItemIndex, row);
        } else {
            this.rfqItems.push(row);
        }

        this.cancelItemEdit();
    }

    startItemEdit(index: number): void {
        const row = this.rfqItems.at(index);
        if (!row) return;
        this.editingItemIndex = index;
        this.showItemDetailForm = true;
        const value = row.getRawValue();
        this.itemDetailForm.patchValue({
            id: value.id,
            itemSubGroupId: value.itemSubGroupId,
            itemId: value.itemId,
            itemSubGroupOption: value.itemSubGroupOption ?? null,
            itemOption: value.itemOption ?? null,
            itemCode: value.itemCode ?? '',
            uom: value.uom ?? '',
            itemDescription: value.itemDescription ?? '',
            quantity: value.quantity,
            expectedDeliveryDate: value.expectedDeliveryDate ? new Date(value.expectedDeliveryDate) : null,
            specifications: value.specifications ?? '',
            remarks: value.remarks ?? ''
        }, { emitEvent: false });
    }

    cancelItemEdit(): void {
        this.editingItemIndex = null;
        this.showItemDetailForm = false;
        this.itemDetailForm.reset({
            id: null,
            itemSubGroupId: null,
            itemId: null,
            itemSubGroupOption: null,
            itemOption: null,
            itemCode: '',
            uom: '',
            itemDescription: '',
            quantity: null,
            expectedDeliveryDate: null,
            specifications: '',
            remarks: ''
        }, { emitEvent: false });
    }

    removeItemDetail(index: number): void {
        if (this.editingItemIndex === index) {
            this.cancelItemEdit();
        }
        this.rfqItems.removeAt(index);
    }

    private addItemDetail(item?: any): void {
        const row = this.createItemRow(item);
        this.rfqItems.push(row);
        if (this.isReadOnly) row.disable({ emitEvent: false });
    }

    private createItemRow(item?: any): FormGroup {
        const row = this.fb.group({
            id: [item?.id ?? null],
            itemSubGroupId: [item?.itemSubGroupId ?? null, Validators.required],
            itemId: [item?.itemId ?? null, Validators.required],
            itemSubGroupOption: [{ value: item?.itemSubGroup ?? null, disabled: true }],
            itemOption: [{ value: item?.item ?? null, disabled: true }],
            itemCode: [{ value: item?.itemCode ?? item?.item?.itemCode ?? '', disabled: true }],
            uom: [{ value: item?.uom ?? item?.item?.uom ?? '', disabled: true }],
            itemDescription: [item?.itemDescription ?? item?.item?.description ?? '', Validators.required],
            quantity: [item?.quantity ?? null, [Validators.required, Validators.min(1)]],
            expectedDeliveryDate: [this.date(item?.expectedDeliveryDate), Validators.required],
            specifications: [item?.specifications ?? ''],
            remarks: [item?.remarks ?? '']
        });
        row.get('itemSubGroupId')?.valueChanges.subscribe(() => {
            row.patchValue({ itemId: null, itemOption: null, itemCode: '', uom: '', itemDescription: '' }, { emitEvent: false });
        });
        return row;
    }

    // --- RFQ Supplier Detail Sub-Form Logic ---
    toggleSupplierDetailForm(): void {
        if (this.isReadOnly) return;
        if (this.showSupplierDetailForm) {
            this.cancelSupplierEdit();
            return;
        }
        this.showSupplierDetailForm = true;
    }

    onVendorSelected(vendor: Option | null): void {
        this.supplierDetailForm.patchValue({
            vendorOption: vendor,
            vendorCode: vendor?.code ?? '',
            vendorName: vendor?.name ?? '',
            vendorAddress: vendor?.address1 ?? ''
        }, { emitEvent: false });
    }

    saveSupplierDetail(): void {
        if (this.supplierDetailForm.invalid) {
            this.supplierDetailForm.markAllAsTouched();
            this.utility.showWarn(this.t('errorMessages.formInvalid'));
            return;
        }

        const value = this.supplierDetailForm.getRawValue();
        const row = this.createSupplierRow({
            id: value.id ?? undefined,
            vendorId: value.vendorId,
            vendorCode: value.vendorCode,
            vendorName: value.vendorName,
            vendorAddress: value.vendorAddress,
            rfqSupplierName: value.rfqSupplierName,
            rfqSupplierPhone: value.rfqSupplierPhone,
            rfqSupplierEmail: value.rfqSupplierEmail,
            vendor: value.vendorOption ?? undefined
        });

        if (this.editingSupplierIndex !== null) {
            this.rfqSuppliers.setControl(this.editingSupplierIndex, row);
        } else {
            this.rfqSuppliers.push(row);
        }

        this.cancelSupplierEdit();
    }

    startSupplierEdit(index: number): void {
        const row = this.rfqSuppliers.at(index);
        if (!row) return;
        this.editingSupplierIndex = index;
        this.showSupplierDetailForm = true;
        const value = row.getRawValue();
        this.supplierDetailForm.patchValue({
            id: value.id,
            vendorId: value.vendorId,
            vendorOption: value.vendorOption ?? null,
            vendorCode: value.vendorCode ?? '',
            vendorName: value.vendorName ?? '',
            vendorAddress: value.vendorAddress ?? '',
            rfqSupplierName: value.rfqSupplierName ?? '',
            rfqSupplierPhone: value.rfqSupplierPhone ?? '',
            rfqSupplierEmail: value.rfqSupplierEmail ?? ''
        }, { emitEvent: false });
    }

    cancelSupplierEdit(): void {
        this.editingSupplierIndex = null;
        this.showSupplierDetailForm = false;
        this.supplierDetailForm.reset({
            id: null,
            vendorId: null,
            vendorOption: null,
            vendorCode: '',
            vendorName: '',
            vendorAddress: '',
            rfqSupplierName: '',
            rfqSupplierPhone: '',
            rfqSupplierEmail: ''
        }, { emitEvent: false });
    }

    removeSupplierDetail(index: number): void {
        if (this.editingSupplierIndex === index) {
            this.cancelSupplierEdit();
        }
        this.rfqSuppliers.removeAt(index);
    }

    private addSupplierDetail(supplier?: any): void {
        const row = this.createSupplierRow(supplier);
        this.rfqSuppliers.push(row);
        if (this.isReadOnly) row.disable({ emitEvent: false });
    }

    private createSupplierRow(supplier?: any): FormGroup {
        const row = this.fb.group({
            id: [supplier?.id ?? null],
            vendorId: [supplier?.vendorId ?? null, Validators.required],
            vendorOption: [{ value: supplier?.vendor ?? null, disabled: true }],
            vendorCode: [{ value: supplier?.vendorCode ?? supplier?.vendor?.code ?? '', disabled: true }],
            vendorName: [{ value: supplier?.vendorName ?? supplier?.vendor?.name ?? '', disabled: true }],
            vendorAddress: [{ value: supplier?.vendorAddress ?? supplier?.vendor?.address1 ?? '', disabled: true }],
            rfqSupplierName: [supplier?.rfqSupplierName ?? '', Validators.required],
            rfqSupplierPhone: [supplier?.rfqSupplierPhone ?? '', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
            rfqSupplierEmail: [supplier?.rfqSupplierEmail ?? '', [Validators.required, Validators.email, Validators.pattern(/^(?![.])[a-zA-Z0-9._%+-]+(?<![.])@[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/)]]
        });
        return row;
    }

    // --- Main Form Actions ---
    resetForm(): void {
        this.cancelItemEdit();
        this.cancelSupplierEdit();
        if (this.rfqId) {
            this.load(this.rfqId);
        } else {
            this.form.reset(
                {
                    rfqDate: null,
                    departmentId: null,
                    itemGroupId: null,
                    deliveryLocationId: null,
                    lastResponseDate: null,
                    rfqContactName: '',
                    rfqContactEmail: '',
                    rfqContactPhone: ''
                },
                { emitEvent: false }
            );
            this.selected = { department: null, itemGroup: null, deliveryLocation: null };
            this.rfqItems.clear();
            this.rfqSuppliers.clear();
        }
        this.cdr.markForCheck();
    }

    submit(isSubmit = false): void {
        if (this.isReadOnly) return;
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            this.utility.showWarn(this.t('errorMessages.formInvalid'));
            return;
        }

        if (this.rfqItems.length === 0) {
            this.utility.showWarn(this.t('errorMessages.rfqItemRequired', 'At least one RFQ item detail is required.'));
            return;
        }

        const payload = this.payload();
        const requestPayload = isSubmit ? { ...payload, submit: true } : { ...payload, submit: false };
        const request = this.rfqId
            ? this.service.updateRfq(this.rfqId, requestPayload)
            : this.service.addRfq(requestPayload);

        request.subscribe({
            next: (res: any) => {
                this.utility.showSuccess(res?.message || 'Saved successfully');
                this.cancel();
            },
            error: (err: any) => this.utility.showError(err?.error?.message || 'An error occurred')
        });
    }

    cancel(): void {
        this.router.navigateByUrl(this.returnUrl);
    }

    private load(id: string): void {
        this.service
            .detailRfq(id, {
                include: {
                    department: { select: { id: true, nameCode: true } },
                    itemGroup: { select: { id: true, nameCode: true } },
                    deliveryLocation: { select: { id: true, nameCode: true } },
                    rfqItem: {
                        include: {
                            itemSubGroup: { select: { id: true, nameCode: true } },
                            item: { select: { id: true, nameCode: true, itemCode: true, description: true, uom: true } }
                        }
                    },
                    rfqSupplier: {
                        include: {
                            vendor: { select: { id: true, nameCode: true, code: true, name: true, address1: true } }
                        }
                    }
                }
            })
            .subscribe({
                next: (response) => this.patch(this.responseData(response)),
                error: () => this.utility.showError(this.t('errorMessages.formInvalid'))
            });
    }

    private patch(data: any): void {
        if (!data) return;
        this.selected = {
            department: data.department ?? null,
            itemGroup: data.itemGroup ?? null,
            deliveryLocation: data.deliveryLocation ?? null
        };

        this.form.patchValue(
            {
                rfqDate: this.date(data.rfqDate),
                departmentId: data.departmentId,
                itemGroupId: data.itemGroupId,
                deliveryLocationId: data.deliveryLocationId,
                lastResponseDate: this.date(data.lastResponseDate),
                rfqContactName: data.rfqContactName ?? '',
                rfqContactEmail: data.rfqContactEmail ?? '',
                rfqContactPhone: data.rfqContactPhone ?? ''
            },
            { emitEvent: false }
        );

        this.rfqItems.clear();
        (data.rfqItem ?? []).forEach((item: any) => this.addItemDetail(item));

        this.rfqSuppliers.clear();
        (data.rfqSupplier ?? []).forEach((supplier: any) => this.addSupplierDetail(supplier));
    }

    private clearItemGroupDependencies(): void {
        this.rfqItems.controls.forEach((row) =>
            row.patchValue({ itemSubGroupId: null, itemSubGroupOption: null, itemId: null, itemOption: null, itemCode: '', uom: '', itemDescription: '' }, { emitEvent: false })
        );
    }

    private payload(): any {
        const value = this.form.getRawValue();
        return {
            rfqDate: value.rfqDate,
            departmentId: value.departmentId,
            itemGroupId: value.itemGroupId,
            deliveryLocationId: value.deliveryLocationId,
            lastResponseDate: value.lastResponseDate,
            rfqContactName: value.rfqContactName,
            rfqContactEmail: value.rfqContactEmail,
            rfqContactPhone: value.rfqContactPhone,
            rfqItem: value.rfqItem.map((item: any) => ({
                id: item.id ?? undefined,
                itemSubGroupId: item.itemSubGroupId,
                itemId: item.itemId,
                itemCode: item.itemCode,
                uom: item.uom,
                itemDescription: item.itemDescription,
                quantity: Number(item.quantity) || 0,
                expectedDeliveryDate: item.expectedDeliveryDate,
                specifications: item.specifications,
                remarks: item.remarks
            })),
            rfqSupplier: value.rfqSupplier.map((supplier: any) => ({
                id: supplier.id ?? undefined,
                vendorId: supplier.vendorId,
                vendorCode: supplier.vendorCode,
                vendorName: supplier.vendorName,
                vendorAddress: supplier.vendorAddress,
                rfqSupplierName: supplier.rfqSupplierName,
                rfqSupplierPhone: supplier.rfqSupplierPhone,
                rfqSupplierEmail: supplier.rfqSupplierEmail
            }))
        };
    }

    private responseData(response: unknown): any {
        const result = response as { data?: { data?: any } | any };
        const data = result.data;
        return data && typeof data === 'object' && 'data' in data ? data.data : data;
    }

    private date(value: string | Date | null): Date | null {
        return value ? new Date(value) : null;
    }
}
