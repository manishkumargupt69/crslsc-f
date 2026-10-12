import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TranslationService } from '@/core/i18n/translation.service';
import { DEPARTMENT_ENDPOINTS, ITEM_ENDPOINTS, ITEM_GROUP_ENDPOINTS, ITEM_SUB_GROUP_ENDPOINTS, LOCATION_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { ProcurementService } from '../../procurement.service';

interface Option {
    id: string;
    nameCode?: string;
    codeValue?: string;
    itemCode?: string;
    uom?: string;
    preferredVendorId?: string;
    preferredVendor?: { id: string };
}
interface Detail {
    id?: string;
    itemSubGroupId: string | null;
    itemId: string | null;
    itemCode?: string | null;
    uom?: string | null;
    preferredVendorId?: string | null;
    qty: number | null;
    estimatedCost: number | null;
    totalEstimatedCost?: number | null;
    specifications?: string | null;
    justification?: string | null;
    remarks?: string | null;
    itemSubGroup?: Option;
    item?: Option;
}
interface Requisition {
    id?: string;
    prDate: string | Date | null;
    departmentId: string | null;
    needDate: string | Date | null;
    priorityId: string | null;
    requiredBranchId: string | null;
    remarks: string | null;
    itemGroupId: string | null;
    totalAmount?: number | null;
    prDetails?: Detail[];
    department?: Option;
    priority?: Option;
    status?: Option;
    requiredBranch?: Option;
    itemGroup?: Option;
}

@Component({
    selector: 'app-p-rform',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, DatePickerModule, InputNumberModule, InputTextModule, TableModule, LazyDropdownComponent],
    templateUrl: './p-rform.component.html',
    styleUrl: './p-rform.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class PRFormComponent implements OnInit, OnChanges {
    private readonly fb = inject(FormBuilder);
    private readonly router = inject(Router);
    private readonly service = inject(ProcurementService);
    private readonly utility = inject(UtilityService);
    private readonly cdr = inject(ChangeDetectorRef);
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    readonly endpoints = {
        department: DEPARTMENT_ENDPOINTS.GET_ALL,
        priority: QUICK_CODE_ENDPOINTS.GET_ALL,
        branch: LOCATION_ENDPOINTS.GET_ALL,
        itemGroup: ITEM_GROUP_ENDPOINTS.GET_ALL,
        itemSubGroup: ITEM_SUB_GROUP_ENDPOINTS.GET_ALL,
        item: ITEM_ENDPOINTS.GET_ALL
    };
    readonly payloads = {
        department: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
        priority: { filters: { codeType: 'Priority' }, sortBy: 'codeValue', sortOrder: 'asc', select: { id: true, codeValue: true } },
        branch: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
        itemGroup: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } }
    };
    readonly form = this.fb.group({
        prDate: [null as Date | null, Validators.required],
        departmentId: [null as string | null, Validators.required],
        needDate: [null as Date | null, Validators.required],
        priorityId: [null as string | null, Validators.required],
        requiredBranchId: [null as string | null, Validators.required],
        remarks: ['', Validators.required],
        itemGroupId: [null as string | null, Validators.required],
        totalAmount: [{ value: 0, disabled: true }],
        prDetails: this.fb.array<FormGroup>([])
    });
    readonly detailForm = this.fb.group({
        id: [null],
        itemSubGroupId: [null as string | null, Validators.required],
        itemId: [null as string | null, Validators.required],
        itemSubGroupOption: [{ value: null as Option | null, disabled: true }],
        itemOption: [{ value: null as Option | null, disabled: true }],
        itemCode: [{ value: '', disabled: true }],
        uom: [{ value: '', disabled: true }],
        preferredVendorId: [null as string | null],
        qty: [null as number | null, [Validators.required, Validators.min(1)]],
        estimatedCost: [null as number | null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+(\.\d{1,2})?$/)]],
        totalEstimatedCost: [{ value: 0, disabled: true }],
        specifications: [null, Validators.required],
        justification: [null, Validators.required],
        remarks: [null, Validators.required]
    });

    // ── Inputs / outputs ───────────────────────────────────────────────
    /** ID of the purchase requisition to load (for edit or view modes) */
    @Input() editId: string | null = null;
    /** Alternate alias for requisition ID */
    @Input() requisitionId: string | null = null;
    /** Read-only view flag */
    @Input() viewOnly = false;
    /** Read-only flag */
    @Input() isReadOnly = false;
    /** Whether to show form bottom action buttons (save, submit, cancel) */
    @Input() showActions = true;

    // ── Modal mode inputs / outputs ────────────────────────────────────
    /** When true the form is embedded in a dialog — disables router navigation */
    @Input() isModal = false;
    /** Pre-fill PR Date and Need Date (defaults to today when in modal mode) */
    @Input() prefillDate: Date | null = null;
    /** Pre-fill Required Branch id */
    @Input() prefillBranchId: string | null = null;
    /** Pre-fill Required Branch display option for the lazy dropdown */
    @Input() prefillBranchOption: { id: string; nameCode: string } | null = null;
    /** Pre-fill Item Group id */
    @Input() prefillItemGroupId: string | null = null;
    /** Pre-fill Item Group display option for the lazy dropdown */
    @Input() prefillItemGroupOption: { id: string; nameCode: string } | null = null;
    /** Pre-built detail rows to add after form initialises in modal mode */
    @Input() prefillDetails: any[] = [];
    /** Emitted after a successful save/submit when running in modal mode */
    @Output() saved = new EventEmitter<void>();
    /** Emitted when the user cancels while in modal mode */
    @Output() cancelled = new EventEmitter<void>();
    // ────────────────────────────────────────────────────────────────────

    showDetailForm = false;
    readonly minDate = new Date();
    editingDetailIndex: number | null = null;
    private returnUrl = '/procurement/purchaserequisition';
    selected = { department: null as Option | null, priority: null as Option | null, branch: null as Option | null, itemGroup: null as Option | null };

    ngOnInit(): void {
        const idFromInput = this.editId || this.requisitionId;
        const readOnlyFromInput = this.isReadOnly || this.viewOnly;

        if (!this.isModal) {
            const info = (window.history.state?.info ?? {}) as { initialValue?: any; returnUrl?: string; viewOnly?: boolean };
            this.requisitionId = idFromInput || info.initialValue?.id || null;
            this.returnUrl = info.returnUrl || this.returnUrl;
            this.isReadOnly = readOnlyFromInput || Boolean(info.viewOnly);

            if (!this.isReadOnly && info.initialValue) {
                const statusVal =
                    info.initialValue.status?.codeValue ||
                    (typeof info.initialValue.status === 'string' ? info.initialValue.status : '') ||
                    info.initialValue.statusName ||
                    info.initialValue.statusCodeValue ||
                    '';
                const normalized = String(statusVal).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
                if (['submitted', 'approved', 'partially approved', 'rfq created'].includes(normalized)) {
                    this.isReadOnly = true;
                }
            }
        } else {
            this.requisitionId = idFromInput || null;
            this.isReadOnly = readOnlyFromInput;
        }

        this.form.controls.itemGroupId.valueChanges.subscribe(() => this.clearItemGroupDependencies());
        this.detailForm.get('itemSubGroupId')?.valueChanges.subscribe(() => {
            this.detailForm.patchValue({ itemId: null, itemOption: null, itemCode: '', uom: '', preferredVendorId: null }, { emitEvent: false });
        });
        this.detailForm.get('qty')?.valueChanges.subscribe(() => this.calculateDetailForm());
        this.detailForm.get('estimatedCost')?.valueChanges.subscribe(() => this.calculateDetailForm());

        if (this.requisitionId) {
            this.load(this.requisitionId);
        } else if (this.isModal) {
            // Apply prefill values when in modal mode (new PR only)
            this.applyPrefill();
        }

        if (this.isReadOnly) this.form.disable({ emitEvent: false });
    }

    ngOnChanges(changes: SimpleChanges): void {
        const idChanged = changes['editId'] || changes['requisitionId'];
        if (idChanged && !idChanged.firstChange) {
            const newId = this.editId || this.requisitionId;
            if (newId && newId !== this.requisitionId) {
                this.requisitionId = newId;
                this.load(newId);
            }
        }
        if (changes['viewOnly'] || changes['isReadOnly']) {
            this.isReadOnly = this.isReadOnly || this.viewOnly;
            if (this.isReadOnly) {
                this.form.disable({ emitEvent: false });
            }
            this.cdr.markForCheck();
        }
    }

    /** Applies @Input() prefill values to the form (modal mode only) */
    private applyPrefill(): void {
        const today = this.prefillDate ?? new Date();
        const patchValues: Record<string, unknown> = {
            prDate: today,
            needDate: today
        };

        // Branch
        if (this.prefillBranchId) {
            patchValues['requiredBranchId'] = this.prefillBranchId;
            if (this.prefillBranchOption) {
                this.selected = { ...this.selected, branch: this.prefillBranchOption };
            }
        }

        // Item Group
        if (this.prefillItemGroupId) {
            patchValues['itemGroupId'] = this.prefillItemGroupId;
            if (this.prefillItemGroupOption) {
                this.selected = { ...this.selected, itemGroup: this.prefillItemGroupOption };
            }
        }

        this.form.patchValue(patchValues, { emitEvent: false });

        // Pre-built detail rows (estimatedCost will be null — user fills it in)
        if (this.prefillDetails?.length) {
            this.prefillDetails.forEach(d => this.addDetail({
                itemSubGroupId: d.itemSubGroupId ?? null,
                itemId: d.itemId ?? null,
                itemCode: d.itemCode ?? null,
                uom: d.uom ?? null,
                preferredVendorId: d.preferredVendorId ?? null,
                qty: d.qty ?? null,
                estimatedCost: null,         // not available from job sheet
                itemSubGroup: d.itemSubGroup ?? undefined,
                item: d.item ?? undefined
            }));
            // Expand the detail form panel so the user sees the pre-added row
            this.showDetailForm = false;
        }
    }
    get details(): FormArray<FormGroup> {
        return this.form.controls.prDetails;
    }
    itemSubGroupPayload(): Record<string, unknown> {
        return { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true }, filters: { itemGroupId: this.form.controls.itemGroupId.value } };
    }
    itemPayload(row: FormGroup): Record<string, unknown> {
        return {
            sortBy: 'nameCode',
            sortOrder: 'asc',
            select: { id: true, nameCode: true, itemCode: true, uom: true, preferredVendorId: true, preferredVendor: { select: { id: true } } },
            filters: { itemSubGroupId: row.get('itemSubGroupId')?.value, goodsService: { codeValue: 'Goods' } }
        };
    }
    addDetail(detail?: Detail): void {
        const row = this.createDetailRow(detail);
        this.details.push(row);
        this.calculate(row);
        if (this.isReadOnly) row.disable({ emitEvent: false });
    }
    private createDetailRow(detail?: Detail): FormGroup {
        const row = this.fb.group({
            id: [detail?.id ?? null],
            itemSubGroupId: [detail?.itemSubGroupId ?? null, Validators.required],
            itemId: [detail?.itemId ?? null, Validators.required],
            itemSubGroupOption: [{ value: detail?.itemSubGroup ?? null, disabled: true }],
            itemOption: [{ value: detail?.item ?? null, disabled: true }],
            itemCode: [{ value: detail?.itemCode ?? detail?.item?.itemCode ?? '', disabled: true }],
            uom: [{ value: detail?.uom ?? detail?.item?.uom ?? '', disabled: true }],
            preferredVendorId: [detail?.preferredVendorId ?? detail?.item?.preferredVendorId ?? null],
            qty: [detail?.qty ?? null, [Validators.required, Validators.min(1)]],
            estimatedCost: [detail?.estimatedCost ?? null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+(\.\d{1,2})?$/)]],
            totalEstimatedCost: [{ value: detail?.totalEstimatedCost ?? 0, disabled: true }],
            specifications: [detail?.specifications ?? ''],
            justification: [detail?.justification ?? ''],
            remarks: [detail?.remarks ?? '']
        });
        row.get('itemSubGroupId')?.valueChanges.subscribe(() => row.patchValue({ itemId: null, itemOption: null, itemCode: '', uom: '', preferredVendorId: null }, { emitEvent: false }));
        row.get('qty')?.valueChanges.subscribe(() => this.calculate(row));
        row.get('estimatedCost')?.valueChanges.subscribe(() => this.calculate(row));
        return row;
    }
    removeDetail(index: number): void {
        if (this.editingDetailIndex === index) {
            this.cancelDetailEdit();
        }
        this.details.removeAt(index);
        this.calculateTotal();
    }
    onItemSelected(row: FormGroup, item: Option | null): void {
        row.patchValue({ itemOption: item, itemCode: item?.itemCode ?? '', uom: item?.uom ?? '', preferredVendorId: item?.preferredVendorId ?? item?.preferredVendor?.id ?? null });
    }
    onDetailItemSubGroupSelected(itemSubGroup: Option | null): void {
        this.detailForm.patchValue({
            itemSubGroupOption: itemSubGroup
        }, { emitEvent: false });
    }
    onDetailItemSelected(item: Option | null): void {
        this.detailForm.patchValue({
            itemOption: item,
            itemCode: item?.itemCode ?? '',
            uom: item?.uom ?? '',
            preferredVendorId: item?.preferredVendorId ?? item?.preferredVendor?.id ?? null
        }, { emitEvent: false });
    }
    startDetailEdit(index: number): void {
        const row = this.details.at(index);
        if (!row) return;
        this.editingDetailIndex = index;
        this.showDetailForm = true;
        const value = row.getRawValue();
        this.detailForm.patchValue({
            id: value.id,
            itemSubGroupId: value.itemSubGroupId,
            itemId: value.itemId,
            itemSubGroupOption: value.itemSubGroupOption ?? null,
            itemOption: value.itemOption ?? null,
            itemCode: value.itemCode ?? '',
            uom: value.uom ?? '',
            preferredVendorId: value.preferredVendorId,
            qty: value.qty,
            estimatedCost: value.estimatedCost,
            totalEstimatedCost: value.totalEstimatedCost ?? 0,
            specifications: value.specifications ?? '',
            justification: value.justification ?? '',
            remarks: value.remarks ?? ''
        }, { emitEvent: false });
        this.calculateDetailForm();
    }
    toggleDetailForm(): void {
        if (this.isReadOnly) return;
        if (this.showDetailForm) {
            this.cancelDetailEdit();
            return;
        }
        this.showDetailForm = true;
    }
    resetDetailForm(): void {
        this.cancelDetailEdit();
        this.form.reset(
            {
                prDate: null,
                departmentId: null,
                needDate: null,
                priorityId: null,
                requiredBranchId: null,
                remarks: '',
                itemGroupId: null,
                totalAmount: 0
            },
            { emitEvent: false }
        );
        this.selected = { department: null, priority: null, branch: null, itemGroup: null };
        this.details.clear();
        this.calculateTotal();

    }
    saveDetail(): void {
        if (this.detailForm.invalid) {
            this.detailForm.markAllAsTouched();
            this.utility.showWarn(this.t('errorMessages.formInvalid'));
            return;
        }

        const value = this.detailForm.getRawValue();
        const row = this.createDetailRow({
            id: value.id ?? undefined,
            itemSubGroupId: value.itemSubGroupId,
            itemId: value.itemId,
            itemCode: value.itemCode,
            uom: value.uom,
            preferredVendorId: value.preferredVendorId,
            qty: value.qty,
            estimatedCost: value.estimatedCost,
            totalEstimatedCost: Number(value.totalEstimatedCost) || 0,
            specifications: value.specifications,
            justification: value.justification,
            remarks: value.remarks,
            itemSubGroup: value.itemSubGroupOption ?? undefined,
            item: value.itemOption ?? undefined
        });

        if (this.editingDetailIndex !== null) {
            this.details.setControl(this.editingDetailIndex, row);
        } else {
            this.details.push(row);
        }

        this.calculateTotal();
        this.cancelDetailEdit();
    }
    cancelDetailEdit(): void {
        this.editingDetailIndex = null;
        this.showDetailForm = false;
        this.detailForm.reset({
            id: null,
            itemSubGroupId: null,
            itemId: null,
            itemSubGroupOption: null,
            itemOption: null,
            itemCode: '',
            uom: '',
            preferredVendorId: null,
            qty: null,
            estimatedCost: null,
            totalEstimatedCost: 0,
            specifications: null,
            justification: null,
            remarks: null
        }, { emitEvent: false });
    }
    private calculateDetailForm(): void {
        const qty = Number(this.detailForm.get('qty')?.value) || 0;
        const estimatedCost = Number(this.detailForm.get('estimatedCost')?.value) || 0;
        this.detailForm.get('totalEstimatedCost')?.setValue(qty * estimatedCost, { emitEvent: false });
    }
    submit(isSubmit = false): void {
        if (this.isReadOnly) return;
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            this.utility.showWarn(this.t('errorMessages.formInvalid'));
            return;
        }

        const payload = this.payload();
        const requestPayload = isSubmit ? { ...payload, submit: true } : { ...payload, submit: false };
        const request = this.requisitionId
            ? this.service.updatePurchaseRequisition(this.requisitionId, requestPayload)
            : this.service.addPurchaseRequisition(requestPayload);

        request.subscribe({
            next: (res: any) => {
                this.utility.showSuccess(res?.message);
                if (this.isModal) {
                    this.saved.emit();
                } else {
                    this.cancel();
                }
            },
            error: (err: any) => this.utility.showError(err?.error?.message)
        });
    }
    cancel(): void {
        if (this.isModal) {
            this.cancelled.emit();
        } else {
            this.router.navigateByUrl(this.returnUrl);
        }
    }
    private load(id: string): void {
        this.service
            .detailPurchaseRequisition(id, {
                include: {
                    department: { select: { id: true, nameCode: true } },
                    priority: { select: { id: true, codeValue: true } },
                    status: { select: { id: true, codeValue: true } },
                    requiredBranch: { select: { id: true, nameCode: true } },
                    itemGroup: { select: { id: true, nameCode: true } },
                    prDetails: {
                        include: {
                            itemSubGroup: { select: { id: true, nameCode: true } },
                            item: { select: { id: true, nameCode: true, itemCode: true, uom: true, preferredVendorId: true } }
                        }
                    }
                }
            })
            .subscribe({
                next: (response) => {
                    const data = this.responseData(response);
                    const statusVal =
                        data?.status?.codeValue ||
                        (typeof (data as any)?.status === 'string' ? (data as any).status : '') ||
                        (data as any)?.statusName ||
                        (data as any)?.statusCodeValue ||
                        '';
                    const normalized = String(statusVal).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
                    if (['submitted', 'approved', 'partially approved', 'rfq created'].includes(normalized)) {
                        this.isReadOnly = true;
                    }
                    this.patch(data);
                    if (this.isReadOnly) {
                        this.form.disable({ emitEvent: false });
                    }
                    this.cdr.markForCheck();
                },
                error: () => {
                    this.utility.showError(this.t('errorMessages.formInvalid'));
                    this.cdr.markForCheck();
                }
            });
    }
    private patch(data: Requisition): void {
        this.selected = { department: data.department ?? null, priority: data.priority ?? null, branch: data.requiredBranch ?? null, itemGroup: data.itemGroup ?? null };
        this.form.patchValue(
            {
                prDate: this.date(data.prDate),
                departmentId: data.departmentId,
                needDate: this.date(data.needDate),
                priorityId: data.priorityId,
                requiredBranchId: data.requiredBranchId,
                remarks: data.remarks,
                itemGroupId: data.itemGroupId,
                totalAmount: data.totalAmount ?? 0
            },
            { emitEvent: false }
        );
        this.details.clear();
        (data.prDetails ?? []).forEach((detail) => this.addDetail(detail));
        this.calculateTotal();
        this.cdr.markForCheck();
    }
    private clearItemGroupDependencies(): void {
        this.details.controls.forEach((row) => row.patchValue({ itemSubGroupId: null, itemSubGroupOption: null, itemId: null, itemOption: null, itemCode: '', uom: '', preferredVendorId: null }, { emitEvent: false }));
    }
    private calculate(row: FormGroup): void {
        row.get('totalEstimatedCost')?.setValue((Number(row.get('qty')?.value) || 0) * (Number(row.get('estimatedCost')?.value) || 0), { emitEvent: false });
        this.calculateTotal();
    }
    private calculateTotal(): void {
        this.form.controls.totalAmount.setValue(
            this.details.controls.reduce((total, row) => total + (Number(row.get('totalEstimatedCost')?.value) || 0), 0),
            { emitEvent: false }
        );
    }
    private payload(): Omit<Requisition, 'id'> {
        const value = this.form.getRawValue();
        return {
            prDate: value.prDate,
            departmentId: value.departmentId,
            needDate: value.needDate,
            priorityId: value.priorityId,
            requiredBranchId: value.requiredBranchId,
            remarks: value.remarks,
            itemGroupId: value.itemGroupId,
            totalAmount: value.totalAmount,
            prDetails: value.prDetails.map((detail): Detail => ({
                id: detail['id'] ?? undefined,
                itemSubGroupId: detail['itemSubGroupId'],
                itemId: detail['itemId'],
                itemCode: detail['itemCode'],
                uom: detail['uom'],
                preferredVendorId: detail['preferredVendorId'],
                qty: detail['qty'],
                estimatedCost: detail['estimatedCost'],
                totalEstimatedCost: Number(detail['totalEstimatedCost']) || 0,
                specifications: detail['specifications'],
                justification: detail['justification'],
                remarks: detail['remarks']
            }))
        };
    }
    private responseData(response: unknown): Requisition {
        const result = response as { data?: { data?: Requisition } | Requisition };
        const data = result.data;
        return (data && typeof data === 'object' && 'data' in data ? data.data : data) as Requisition;
    }
    private date(value: string | Date | null): Date | null {
        return value ? new Date(value) : null;
    }
}
