import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { TranslationService } from '@/core/i18n/translation.service';
import { EMPLOYEE_ENDPOINTS, INVENTORY_STATUS_ENDPOINTS, ITEM_ENDPOINTS, ITEM_GROUP_ENDPOINTS, ITEM_SUB_GROUP_ENDPOINTS, LOCATION_ENDPOINTS, STOCK_STATUS_ENDPOINTS, STORE_ENDPOINTS, VEHICLE_ENDPOINTS } from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { UtilityService } from '@/layout/service/utility.service';
import { ProcurementService } from '../../procurement.service';
import { SessionContextService } from '@/core/session/session-context.service';

interface Option {
    id: string;
    nameCode?: string;
    storeName?: string;
    vehicleNumber?: string;
    fullName?: string;
    itemCode?: string;
    itemName?: string;
    itemGroupName?: string;
    itemSubGroupName?: string;
    uom?: string;
    label?: string;
}

interface Detail {
    id?: string;
    itemGroupId: string | null;
    itemGroup?: Option;
    itemSubGroupId: string | null;
    itemSubGroup?: Option;
    itemId: string | null;
    item?: Option;
    itemDescription?: string | null;
    requestedQty: number | null;
    uom?: string | null;
    stockStatusId?: string | null;
    stockStatus?: Option;
    inventoryStatusId?: string | null;
    inventoryStatus?: Option;
    remarks?: string | null;
    needDate: string | Date | null;
}

interface MaterialRequest {
    id?: string;
    mrDate: string | Date | null;
    requestType?: string | null;
    branchId?: string | null;
    departmentId?: string | null;
    storeId: string | null;
    vehicleId?: string | null;
    employeeId?: string | null;
    remarks: string | null;
    materialRequestDetails?: Detail[];
    branch?: Option;
    department?: Option;
    store?: Option;
    vehicle?: Option;
    employee?: Option;
}

@Component({
    selector: 'app-material-request-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        DatePickerModule,
        InputNumberModule,
        InputTextModule,
        TextareaModule,
        TableModule,
        SelectModule,
        LazyDropdownComponent,
        SortableFilterTableComponent
    ],
    templateUrl: './material-request-form.component.html',
    styleUrl: './material-request-form.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class MaterialRequestFormComponent implements OnInit, OnChanges {
    private readonly fb = inject(FormBuilder);
    private readonly router = inject(Router);
    private readonly service = inject(ProcurementService);
    private readonly utility = inject(UtilityService);
    private readonly sessionContext = inject(SessionContextService);
    private readonly cdr = inject(ChangeDetectorRef);
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);

    readonly endpoints = {
        branch: LOCATION_ENDPOINTS.GET_ALL,
        employee: EMPLOYEE_ENDPOINTS.GET_ALL,
        store: STORE_ENDPOINTS.GET_ALL,
        vehicle: VEHICLE_ENDPOINTS.GET_ALL,
        itemGroup: ITEM_GROUP_ENDPOINTS.GET_ALL,
        itemSubGroup: ITEM_SUB_GROUP_ENDPOINTS.GET_ALL,
        item: ITEM_ENDPOINTS.GET_ALL,
        stockStatus: STOCK_STATUS_ENDPOINTS.GET_ALL,
        inventoryStatus: INVENTORY_STATUS_ENDPOINTS.GET_ALL
    };

    readonly payloads = {
        branch: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
        employee: {
            page: 1,
            limit: 25,
            sortBy: 'createdAt',
            sortOrder: 'desc',
            include: {
                designation: { select: { codeValue: true } },
                department: { select: { nameCode: true } },
                role: { select: { nameCode: true } }
            }
        },
        vehicle: { sortBy: 'vehicleNumber', sortOrder: 'asc', select: { id: true, vehicleNumber: true } },
        itemGroup: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
        stockStatus: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true, status: true, code: true } },
        inventoryStatus: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true, usable: true } }
    };

    get storePayload(): Record<string, unknown> {
        const branchId = this.form?.get('branchId')?.value || this.sessionContext.branchId();
        return {
            sortBy: 'storeName',
            sortOrder: 'asc',
            select: { id: true, storeName: true },
            filters: branchId ? { locationId: branchId } : {}
        };
    }

    readonly form = this.fb.group({
        mrDate: [null as Date | null, Validators.required],
        requestType: [null as string | null, Validators.required],
        branchId: [null as string | null, Validators.required],
        storeId: [null as string | null, Validators.required],
        vehicleId: [null as string | null],
        employeeId: [null as string | null],
        remarks: [''],
        materialRequestDetails: this.fb.array<FormGroup>([])
    });

    readonly detailForm = this.fb.group({
        id: [null as string | null],
        itemGroupId: [null as string | null, Validators.required],
        itemGroupOption: [null as Option | null],
        itemSubGroupId: [null as string | null, Validators.required],
        itemSubGroupOption: [null as Option | null],
        itemId: [null as string | null, Validators.required],
        itemOption: [null as Option | null],
        itemDescription: [''],
        requestedQty: [null as number | null, [Validators.required, Validators.min(1)]],
        uom: [''],
        stockStatusId: [null as string | null],
        stockStatusOption: [null as Option | null],
        inventoryStatusId: [null as string | null],
        inventoryStatusOption: [null as Option | null],
        needDate: [null as Date | null, Validators.required],
        remarks: ['']
    });

    // ── Inputs / Outputs ──────────────────────────────────────────────
    @Input() editId: string | null = null;
    @Input() materialRequestId: string | null = null;
    @Input() viewOnly = false;
    @Input() isReadOnly = false;
    @Input() showActions = true;
    @Input() showSubmitButton = true;
    @Input() isModal = false;

    showDetailForm = false;
    readonly minDate = new Date();
    requestId: string | null = null;
    editingDetailIndex: number | null = null;
    private returnUrl = '/procurement/material-request';

    selected = {
        branch: null as Option | null,
        store: null as Option | null,
        vehicle: null as Option | null,
        employee: null as Option | null
    };

    requestTypeOptions: Array<{ label: string; value: string }> = [
        { label: this.t('label.employee', 'Employee'), value: 'employee' },
        { label: this.t('label.vehicle', 'Vehicle'), value: 'vehicle' }
    ];

    get isVehicleRequired(): boolean {
        return String(this.form.get('requestType')?.value || '').trim().toLowerCase() === 'vehicle';
    }

    get isEmployeeRequired(): boolean {
        return String(this.form.get('requestType')?.value || '').trim().toLowerCase() === 'employee';
    }

    onBranchSelected(branch: Option | null): void {
        this.selected.branch = branch;
        if (this.form.get('storeId')?.value) {
            this.form.patchValue({ storeId: null }, { emitEvent: false });
            this.selected.store = null;
        }
        this.cdr.markForCheck();
    }

    tableData: any[] = [];
    tableColumns: SortableFilterColumn[] = [];

    ngOnInit(): void {
        this.tableColumns = [
            {
                key: 'itemGroupId',
                header: this.t('label.itemGroup', 'Item Group'),
                getValue: (row: any) => {
                    const opt = row?.get ? row.get('itemGroupOption')?.value : row?.itemGroupOption;
                    const id = row?.get ? row.get('itemGroupId')?.value : row?.itemGroupId;
                    return opt?.nameCode || opt?.label || opt?.itemGroupName || id || '';
                }
            },
            {
                key: 'itemSubGroupId',
                header: this.t('label.itemSubGroup', 'Item Sub Group'),
                getValue: (row: any) => {
                    const opt = row?.get ? row.get('itemSubGroupOption')?.value : row?.itemSubGroupOption;
                    const id = row?.get ? row.get('itemSubGroupId')?.value : row?.itemSubGroupId;
                    return opt?.nameCode || opt?.label || opt?.itemSubGroupName || id || '';
                }
            },
            {
                key: 'itemId',
                header: this.t('label.item', 'Item'),
                getValue: (row: any) => {
                    const opt = row?.get ? row.get('itemOption')?.value : row?.itemOption;
                    const id = row?.get ? row.get('itemId')?.value : row?.itemId;
                    return opt?.nameCode || opt?.itemName || opt?.itemCode || opt?.label || id || '';
                }
            },
            {
                key: 'itemDescription',
                header: this.t('label.itemDescription', 'Item Description'),
                getValue: (row: any) => {
                    const desc = row?.get ? row.get('itemDescription')?.value : row?.itemDescription;
                    return desc || '';
                }
            },
            {
                key: 'requestedQty',
                header: this.t('label.quantity', 'Quantity'),
                getValue: (row: any) => {
                    const qty = row?.get ? row.get('requestedQty')?.value : row?.requestedQty;
                    return qty !== null && qty !== undefined ? String(qty) : '';
                }
            },
            {
                key: 'uom',
                header: this.t('label.uom', 'UOM'),
                getValue: (row: any) => {
                    const uom = row?.get ? row.get('uom')?.value : row?.uom;
                    return typeof uom === 'string' ? uom : (uom?.codeValue || uom?.nameCode || '');
                }
            },
            {
                key: 'stockStatusId',
                header: this.t('label.stockStatus', 'Stock Status'),
                getValue: (row: any) => {
                    const opt = row?.get ? row.get('stockStatusOption')?.value : row?.stockStatusOption;
                    const id = row?.get ? row.get('stockStatusId')?.value : row?.stockStatusId;
                    return opt?.nameCode || opt?.name || opt?.label || id || '';
                }
            },
            {
                key: 'inventoryStatusId',
                header: this.t('label.inventoryStatus', 'Inventory Status'),
                getValue: (row: any) => {
                    const opt = row?.get ? row.get('inventoryStatusOption')?.value : row?.inventoryStatusOption;
                    const id = row?.get ? row.get('inventoryStatusId')?.value : row?.inventoryStatusId;
                    return opt?.nameCode || opt?.name || opt?.label || id || '';
                }
            },
            {
                key: 'needDate',
                header: this.t('label.needDate', 'Need Date'),
                getValue: (row: any) => {
                    const date = row?.get ? row.get('needDate')?.value : row?.needDate;
                    if (!date) return '';
                    const d = new Date(date);
                    return isNaN(d.getTime()) ? String(date) : d.toLocaleDateString();
                }
            },
            {
                key: 'remarks',
                header: this.t('label.remarks', 'Remarks'),
                getValue: (row: any) => {
                    const rem = row?.get ? row.get('remarks')?.value : row?.remarks;
                    return rem || '';
                }
            }
        ];

        const info = (window.history.state?.info ?? {}) as { initialValue?: any; returnUrl?: string; viewOnly?: boolean; options?: { showSubmitButton?: boolean } };
        this.requestId = this.editId || this.materialRequestId || info.initialValue?.id || null;
        this.returnUrl = info.returnUrl || this.returnUrl;
        this.isReadOnly = this.isReadOnly || this.viewOnly || Boolean(info.viewOnly);
        if (info.options?.showSubmitButton !== undefined) {
            this.showSubmitButton = Boolean(info.options.showSubmitButton);
        }

        this.detailForm.get('itemGroupId')?.valueChanges.subscribe((val) => {
            if (!val) {
                this.detailForm.patchValue({
                    itemGroupOption: null,
                    itemSubGroupId: null,
                    itemSubGroupOption: null,
                    itemId: null,
                    itemOption: null,
                    itemDescription: '',
                    uom: ''
                }, { emitEvent: false });
            }
        });

        this.detailForm.get('itemSubGroupId')?.valueChanges.subscribe((val) => {
            if (!val) {
                this.detailForm.patchValue({ itemId: null, itemOption: null, itemDescription: '', uom: '' }, { emitEvent: false });
            }
        });

        this.form.get('requestType')?.valueChanges.subscribe((type) => {
            const lower = String(type || '').trim().toLowerCase();
            const isVehicle = lower === 'vehicle';
            const isEmployee = lower === 'employee';

            const vehicleControl = this.form.get('vehicleId');
            const employeeControl = this.form.get('employeeId');

            if (isVehicle) {
                vehicleControl?.setValidators(Validators.required);
                employeeControl?.clearValidators();
                employeeControl?.setValue(null, { emitEvent: false });
                this.selected.employee = null;
            } else if (isEmployee) {
                employeeControl?.setValidators(Validators.required);
                vehicleControl?.clearValidators();
                vehicleControl?.setValue(null, { emitEvent: false });
                this.selected.vehicle = null;
            } else {
                vehicleControl?.clearValidators();
                employeeControl?.clearValidators();
                vehicleControl?.setValue(null, { emitEvent: false });
                employeeControl?.setValue(null, { emitEvent: false });
                this.selected.vehicle = null;
                this.selected.employee = null;
            }

            vehicleControl?.updateValueAndValidity({ emitEvent: false });
            employeeControl?.updateValueAndValidity({ emitEvent: false });
            this.cdr.markForCheck();
        });

        if (!this.editId && !this.materialRequestId && info.initialValue && Object.keys(info.initialValue).length > 1) {
            this.patch(info.initialValue);
        }

        if (this.requestId) {
            this.load(this.requestId);
        }

        if (this.isReadOnly) {
            this.form.disable({ emitEvent: false });
        }

        this.syncTableData();
    }

    ngOnChanges(changes: SimpleChanges): void {
        const idChanged = changes['editId'] || changes['materialRequestId'];
        if (idChanged && !idChanged.firstChange) {
            const newId = this.editId || this.materialRequestId;
            if (newId && newId !== this.requestId) {
                this.requestId = newId;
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

    syncTableData(): void {
        this.tableData = [...this.details.controls];
        this.cdr.markForCheck();
    }

    get details(): FormArray<FormGroup> {
        return this.form.controls.materialRequestDetails;
    }

    itemSubGroupPayload(): Record<string, unknown> {
        return {
            sortBy: 'nameCode',
            sortOrder: 'asc',
            select: { id: true, nameCode: true },
            filters: { itemGroupId: this.detailForm.get('itemGroupId')?.value }
        };
    }

    itemPayload(row: FormGroup): Record<string, unknown> {
        return {
            sortBy: 'nameCode',
            sortOrder: 'asc',
            select: { id: true, nameCode: true, itemCode: true, uom: true, itemDescription: true },
            filters: { itemSubGroupId: row.get('itemSubGroupId')?.value, goodsService: { codeValue: 'Goods' } }
        };
    }

    addDetail(detail?: Detail): void {
        const row = this.createDetailRow(detail);
        this.details.push(row);
        if (this.isReadOnly) row.disable({ emitEvent: false });
        this.syncTableData();
    }

    private createDetailRow(detail?: Detail): FormGroup {
        const row = this.fb.group({
            id: [detail?.id ?? null],
            itemGroupId: [detail?.itemGroupId ?? null, Validators.required],
            itemGroupOption: [detail?.itemGroup ?? null],
            itemSubGroupId: [detail?.itemSubGroupId ?? null, Validators.required],
            itemSubGroupOption: [detail?.itemSubGroup ?? null],
            itemId: [detail?.itemId ?? null, Validators.required],
            itemOption: [detail?.item ?? null],
            itemDescription: [detail?.itemDescription ?? detail?.item?.nameCode ?? ''],
            uom: [detail?.uom ?? detail?.item?.uom ?? ''],
            requestedQty: [detail?.requestedQty ?? null, [Validators.required, Validators.min(1)]],
            stockStatusId: [detail?.stockStatusId ?? null],
            stockStatusOption: [detail?.stockStatus ?? null],
            inventoryStatusId: [detail?.inventoryStatusId ?? null],
            inventoryStatusOption: [detail?.inventoryStatus ?? null],
            needDate: [this.date(detail?.needDate) ?? null, Validators.required],
            remarks: [detail?.remarks ?? '']
        });

        row.get('itemGroupId')?.valueChanges.subscribe((val) => {
            if (!val) {
                row.patchValue({
                    itemGroupOption: null,
                    itemSubGroupId: null,
                    itemSubGroupOption: null,
                    itemId: null,
                    itemOption: null,
                    itemDescription: '',
                    uom: ''
                }, { emitEvent: false });
            }
        });

        row.get('itemSubGroupId')?.valueChanges.subscribe((val) => {
            if (!val) {
                row.patchValue({ itemId: null, itemOption: null, itemDescription: '', uom: '' }, { emitEvent: false });
            }
        });

        return row;
    }

    removeDetail(index: number): void {
        if (this.editingDetailIndex === index) {
            this.cancelDetailEdit();
        } else if (this.editingDetailIndex !== null && this.editingDetailIndex > index) {
            this.editingDetailIndex--;
        }
        this.details.removeAt(index);
        this.syncTableData();
    }

    onDetailItemGroupSelected(itemGroup: Option | null): void {
        this.detailForm.patchValue({
            itemGroupOption: itemGroup,
            itemSubGroupId: null,
            itemSubGroupOption: null,
            itemId: null,
            itemOption: null,
            itemDescription: '',
            uom: ''
        }, { emitEvent: false });
        this.cdr.markForCheck();
    }

    onDetailItemSubGroupSelected(itemSubGroup: Option | null): void {
        this.detailForm.patchValue({
            itemSubGroupOption: itemSubGroup,
            itemId: null,
            itemOption: null,
            itemDescription: '',
            uom: ''
        }, { emitEvent: false });
        this.cdr.markForCheck();
    }

    onDetailItemSelected(item: any | null): void {
        this.detailForm.patchValue({
            itemOption: item,
            itemDescription: item?.itemDescription ?? item?.itemCode ?? item?.nameCode ?? '',
            uom: item?.uom ?? ''
        }, { emitEvent: false });
        this.cdr.markForCheck();
    }

    onDetailStockStatusSelected(stockStatus: Option | null): void {
        this.detailForm.patchValue({ stockStatusOption: stockStatus }, { emitEvent: false });
        this.cdr.markForCheck();
    }

    onDetailInventoryStatusSelected(inventoryStatus: Option | null): void {
        this.detailForm.patchValue({ inventoryStatusOption: inventoryStatus }, { emitEvent: false });
        this.cdr.markForCheck();
    }

    startDetailEdit(index: number): void {
        const row = this.details.at(index);
        if (!row) return;
        this.editingDetailIndex = index;
        this.showDetailForm = true;
        const value = row.getRawValue();
        this.detailForm.patchValue({
            id: value.id,
            itemGroupId: value.itemGroupId,
            itemGroupOption: value.itemGroupOption ?? null,
            itemSubGroupId: value.itemSubGroupId,
            itemSubGroupOption: value.itemSubGroupOption ?? null,
            itemId: value.itemId,
            itemOption: value.itemOption ?? null,
            itemDescription: value.itemDescription ?? '',
            uom: value.uom ?? '',
            requestedQty: value.requestedQty,
            stockStatusId: value.stockStatusId ?? null,
            stockStatusOption: value.stockStatusOption ?? null,
            inventoryStatusId: value.inventoryStatusId ?? null,
            inventoryStatusOption: value.inventoryStatusOption ?? null,
            needDate: value.needDate ? new Date(value.needDate) : null,
            remarks: value.remarks ?? ''
        }, { emitEvent: false });
        this.cdr.markForCheck();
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
        this.requestTypeOptions = [
            { label: this.t('label.employee', 'Employee'), value: 'employee' },
            { label: this.t('label.vehicle', 'Vehicle'), value: 'vehicle' }
        ];
        const vehicleControl = this.form.get('vehicleId');
        vehicleControl?.clearValidators();
        vehicleControl?.updateValueAndValidity({ emitEvent: false });
        const employeeControl = this.form.get('employeeId');
        employeeControl?.clearValidators();
        employeeControl?.updateValueAndValidity({ emitEvent: false });
        this.form.reset(
            {
                mrDate: null,
                requestType: null,
                branchId: null,
                storeId: null,
                vehicleId: null,
                employeeId: null,
                remarks: ''
            },
            { emitEvent: false }
        );
        this.selected = { branch: null, store: null, vehicle: null, employee: null };
        this.details.clear();
        this.syncTableData();
    }

    saveDetail(): void {
        if (this.detailForm.invalid) {
            this.detailForm.markAllAsTouched();
            const invalidFields: string[] = [];
            if (this.detailForm.controls.itemGroupId.invalid) invalidFields.push(this.t('label.itemGroup', 'Item Group'));
            if (this.detailForm.controls.itemSubGroupId.invalid) invalidFields.push(this.t('label.itemSubGroup', 'Item Sub Group'));
            if (this.detailForm.controls.itemId.invalid) invalidFields.push(this.t('label.item', 'Item'));
            if (this.detailForm.controls.requestedQty.invalid) invalidFields.push(this.t('label.quantity', 'Quantity'));
            if (this.detailForm.controls.needDate.invalid) invalidFields.push(this.t('label.needDate', 'Need Date'));
            const fieldMsg = invalidFields.length > 0 ? ` (${invalidFields.join(', ')})` : '';
            this.utility.showWarn(`${this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.')}${fieldMsg}`);
            return;
        }

        const value = this.detailForm.getRawValue();
        const row = this.createDetailRow({
            id: value.id ?? undefined,
            itemGroupId: value.itemGroupId,
            itemGroup: value.itemGroupOption ?? undefined,
            itemSubGroupId: value.itemSubGroupId,
            itemSubGroup: value.itemSubGroupOption ?? undefined,
            itemId: value.itemId,
            item: value.itemOption ?? undefined,
            itemDescription: value.itemDescription,
            uom: value.uom,
            requestedQty: value.requestedQty,
            stockStatusId: value.stockStatusId,
            stockStatus: value.stockStatusOption ?? undefined,
            inventoryStatusId: value.inventoryStatusId,
            inventoryStatus: value.inventoryStatusOption ?? undefined,
            needDate: value.needDate,
            remarks: value.remarks
        });

        if (this.editingDetailIndex !== null) {
            this.details.setControl(this.editingDetailIndex, row);
        } else {
            this.details.push(row);
        }

        this.form.controls.materialRequestDetails.setErrors(null);
        this.syncTableData();
        this.cancelDetailEdit();
    }

    cancelDetailEdit(): void {
        this.editingDetailIndex = null;
        this.showDetailForm = false;
        this.detailForm.reset({
            id: null,
            itemGroupId: null,
            itemGroupOption: null,
            itemSubGroupId: null,
            itemSubGroupOption: null,
            itemId: null,
            itemOption: null,
            itemDescription: '',
            uom: '',
            requestedQty: null,
            stockStatusId: null,
            stockStatusOption: null,
            inventoryStatusId: null,
            inventoryStatusOption: null,
            needDate: null,
            remarks: ''
        }, { emitEvent: false });
        this.cdr.markForCheck();
    }

    submit(isSubmit: boolean = false): void {
        if (this.isReadOnly) return;

        // 1. Validate required form header fields and collect their labels
        const invalidFieldLabels: string[] = [];
        if (this.form.controls.mrDate.invalid) {
            invalidFieldLabels.push(this.t('label.mrDate', 'MR Date'));
            this.form.controls.mrDate.markAsTouched();
        }
        if (this.form.controls.requestType.invalid) {
            invalidFieldLabels.push(this.t('label.requestType', 'Request Type'));
            this.form.controls.requestType.markAsTouched();
        }
        if (this.form.controls.branchId.invalid) {
            invalidFieldLabels.push(this.t('label.branch', 'Branch'));
            this.form.controls.branchId.markAsTouched();
        }
        if (this.form.controls.storeId.invalid) {
            invalidFieldLabels.push(this.t('label.store', 'Store'));
            this.form.controls.storeId.markAsTouched();
        }
        if (this.isEmployeeRequired && this.form.controls.employeeId.invalid) {
            invalidFieldLabels.push(this.t('label.employee', 'Employee'));
            this.form.controls.employeeId.markAsTouched();
        }
        if (this.isVehicleRequired && this.form.controls.vehicleId.invalid) {
            invalidFieldLabels.push(this.t('label.vehicle', 'Vehicle'));
            this.form.controls.vehicleId.markAsTouched();
        }

        if (invalidFieldLabels.length > 0) {
            this.form.markAllAsTouched();
            this.utility.showWarn(
                `${this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.')} (${invalidFieldLabels.join(', ')})`
            );
            this.cdr.markForCheck();
            return;
        }

        // 2. Validate details array has at least one row
        if (this.details.length === 0) {
            if (this.showDetailForm && (this.detailForm.get('itemId')?.value || this.detailForm.get('requestedQty')?.value)) {
                this.utility.showWarn(
                    this.t('errorMessages.addDetailItemFirst', 'Please click "Add" to add the item details to the list before saving.')
                );
            } else {
                this.utility.showWarn(
                    this.t('errorMessages.atLeastOneItemDetailRequired', 'At least one item detail is required in Material Request Details.')
                );
            }
            this.cdr.markForCheck();
            return;
        }

        // 3. Validate existing detail rows
        let hasInvalidDetailRow = false;
        const invalidDetailRowErrors: string[] = [];
        this.details.controls.forEach((row, idx) => {
            if (row.invalid) {
                hasInvalidDetailRow = true;
                row.markAllAsTouched();
                const rowFields: string[] = [];
                if (row.get('itemGroupId')?.invalid) rowFields.push(this.t('label.itemGroup', 'Item Group'));
                if (row.get('itemSubGroupId')?.invalid) rowFields.push(this.t('label.itemSubGroup', 'Item Sub Group'));
                if (row.get('itemId')?.invalid) rowFields.push(this.t('label.item', 'Item'));
                if (row.get('requestedQty')?.invalid) rowFields.push(this.t('label.quantity', 'Quantity'));
                if (row.get('needDate')?.invalid) rowFields.push(this.t('label.needDate', 'Need Date'));
                invalidDetailRowErrors.push(`Row ${idx + 1} (${rowFields.join(', ')})`);
            }
        });
        if (hasInvalidDetailRow) {
            this.utility.showWarn(
                `${this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.')}: ${invalidDetailRowErrors.join('; ')}`
            );
            this.cdr.markForCheck();
            return;
        }

        if (this.form.invalid) {
            this.form.markAllAsTouched();
            this.utility.showWarn(this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.'));
            this.cdr.markForCheck();
            return;
        }

        const payload = this.payload(isSubmit);

        if (this.requestId) {
            this.service.updateMaterialRequest(this.requestId, payload).subscribe({
                next: (res: any) => {
                    this.utility.showSuccess(
                        res?.message || (isSubmit
                            ? this.t('common.materialRequestSubmitted', 'Material Request Form Submitted Successfully.')
                            : this.t('common.materialRequestUpdated', 'Material Request Form Updated Successfully.'))
                    );
                    this.cancel();
                },
                error: (err: any) => {
                    const errorMsg = this.extractErrorMessage(err);
                    this.utility.showError(errorMsg);
                    this.cdr.markForCheck();
                }
            });
        } else {
            this.service.addMaterialRequest(payload).subscribe({
                next: (res: any) => {
                    this.utility.showSuccess(
                        res?.message || (isSubmit
                            ? this.t('common.materialRequestSubmitted', 'Material Request Form Submitted Successfully.')
                            : this.t('common.materialRequestSaved', 'Material Request Form Saved Successfully.'))
                    );
                    this.cancel();
                },
                error: (err: any) => {
                    const errorMsg = this.extractErrorMessage(err);
                    this.utility.showError(errorMsg);
                    this.cdr.markForCheck();
                }
            });
        }
    }

    private getFieldLabel(prop: string): string {
        const key = prop.toLowerCase();
        if (key.includes('mrdate') || key.includes('date')) return this.t('label.mrDate', 'MR Date');
        if (key.includes('requesttype') || key.includes('request_type')) return this.t('label.requestType', 'Request Type');
        if (key.includes('branch') || key.includes('location')) return this.t('label.branch', 'Branch');
        if (key.includes('dept') || key.includes('department')) return this.t('label.department', 'Department');
        if (key.includes('store')) return this.t('label.store', 'Store');
        if (key.includes('employee')) return this.t('label.employee', 'Employee');
        if (key.includes('vehicle')) return this.t('label.vehicle', 'Vehicle');
        if (key.includes('stockstatus') || key.includes('stock_status')) return this.t('label.stockStatus', 'Stock Status');
        if (key.includes('inventorystatus') || key.includes('inventory_status')) return this.t('label.inventoryStatus', 'Inventory Status');
        if (key.includes('subgroup')) return this.t('label.itemSubGroup', 'Item Sub Group');
        if (key.includes('group')) return this.t('label.itemGroup', 'Item Group');
        if (key.includes('item')) return this.t('label.item', 'Item');
        if (key.includes('qty') || key.includes('quantity')) return this.t('label.quantity', 'Quantity');
        if (key.includes('needdate')) return this.t('label.needDate', 'Need Date');
        if (key.includes('remarks')) return this.t('label.remarks', 'Remarks');
        if (key.includes('detail')) return this.t('label.materialRequestDetails', 'Material Request Details');
        return prop;
    }

    private extractErrorMessage(err: any): string {
        if (!err) {
            return this.requestId
                ? this.t('errorMessages.mrUpdateError', 'Error updating material request.')
                : this.t('errorMessages.mrSaveError', 'Error saving material request.');
        }

        if (typeof err === 'string') {
            return this.sanitizeErrorMessage(err);
        }

        const errorBody = err.error ?? err;

        if (typeof errorBody === 'string') {
            try {
                const parsed = JSON.parse(errorBody);
                return this.extractErrorMessage({ error: parsed });
            } catch {
                return this.sanitizeErrorMessage(errorBody);
            }
        }

        const messages: string[] = [];

        // 1. If errors is an array: e.g. [{ field, message }] or ['message']
        if (Array.isArray(errorBody?.errors) && errorBody.errors.length > 0) {
            for (const item of errorBody.errors) {
                if (typeof item === 'string') {
                    messages.push(item);
                } else if (item && typeof item === 'object') {
                    const prop = item.field || item.property || item.param || item.key;
                    const msg = item.message || item.msg || (item.constraints ? Object.values(item.constraints).join(', ') : JSON.stringify(item));
                    if (prop && msg) {
                        messages.push(`${this.getFieldLabel(prop)}: ${msg}`);
                    } else if (msg) {
                        messages.push(msg);
                    }
                }
            }
        }

        // 2. If errors is an object: e.g. { storeId: 'Store is required' }
        if (errorBody?.errors && typeof errorBody.errors === 'object' && !Array.isArray(errorBody.errors)) {
            for (const [key, val] of Object.entries(errorBody.errors)) {
                let msg = '';
                if (typeof val === 'string') {
                    msg = val;
                } else if (Array.isArray(val)) {
                    msg = val.filter(Boolean).join(', ');
                } else if (val && typeof val === 'object') {
                    msg = (val as any).message || JSON.stringify(val);
                }
                if (msg) {
                    messages.push(`${this.getFieldLabel(key)}: ${msg}`);
                }
            }
        }

        // 3. If message is an array: e.g. NestJS class-validator format
        if (Array.isArray(errorBody?.message) && errorBody.message.length > 0) {
            for (const msgItem of errorBody.message) {
                if (typeof msgItem === 'string') {
                    messages.push(msgItem);
                } else if (msgItem && typeof msgItem === 'object') {
                    const prop = msgItem.field || msgItem.property;
                    const msg = msgItem.message || (msgItem.constraints ? Object.values(msgItem.constraints).join(', ') : JSON.stringify(msgItem));
                    if (prop && msg) {
                        messages.push(`${this.getFieldLabel(prop)}: ${msg}`);
                    } else if (msg) {
                        messages.push(msg);
                    }
                }
            }
        } else if (typeof errorBody?.message === 'string' && errorBody.message.trim()) {
            messages.push(errorBody.message.trim());
        }

        // 4. If error property is string
        if (messages.length === 0 && typeof errorBody?.error === 'string' && errorBody.error.trim()) {
            messages.push(errorBody.error.trim());
        }

        // 5. If err.message is string
        if (messages.length === 0 && typeof err?.message === 'string' && err.message.trim()) {
            messages.push(err.message.trim());
        }

        const fallback = this.requestId
            ? this.t('errorMessages.mrUpdateError', 'Error updating material request.')
            : this.t('errorMessages.mrSaveError', 'Error saving material request.');

        const uniqueMessages = Array.from(new Set(messages.map(m => this.sanitizeErrorMessage(m)))).filter(Boolean);
        return uniqueMessages.length > 0 ? uniqueMessages.join('; ') : fallback;
    }

    private sanitizeErrorMessage(raw: string): string {
        if (!raw) return '';
        const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length > 3) {
            return lines.slice(0, 2).join(' - ');
        }
        return raw.trim();
    }

    cancel(): void {
        if (this.isModal) return;
        this.router.navigateByUrl(this.returnUrl);
    }

    private payload(isSubmit: boolean): any {
        const value = this.form.getRawValue();
        return {
            mrDate: value.mrDate,
            requestType: value.requestType || null,
            branchId: value.branchId,
            storeId: value.storeId,
            vehicleId: this.isVehicleRequired ? value.vehicleId || null : null,
            employeeId: this.isEmployeeRequired ? value.employeeId || null : null,
            remarks: value.remarks,
            submit: isSubmit,
            materialRequestDetails: value.materialRequestDetails.map((detail: any): any => ({
                id: detail['id'] ?? undefined,
                itemGroupId: detail['itemGroupId'],
                itemSubGroupId: detail['itemSubGroupId'],
                itemId: detail['itemId'],
                itemName: detail['itemOption']?.nameCode || undefined,
                itemDescription: detail['itemDescription'],
                uom: detail['uom'],
                requestedQty: detail['requestedQty'],
                stockStatusId: detail['stockStatusId'] || detail['stockStatusOption']?.id || detail['stockStatus']?.id || null,
                inventoryStatusId: detail['inventoryStatusId'] || detail['inventoryStatusOption']?.id || detail['inventoryStatus']?.id || null,
                needDate: detail['needDate'],
                remarks: detail['remarks']
            }))
        };
    }

    private date(value: string | Date | null | undefined): Date | null {
        if (!value) return null;
        const d = new Date(value);
        return isNaN(d.getTime()) ? null : d;
    }

    private load(id: string): void {
        this.service
            .detailMaterialRequest(id, {
                include: {
                    branch: { select: { id: true, nameCode: true } },
                    location: { select: { id: true, nameCode: true } },
                    department: { select: { id: true, nameCode: true, name: true } },
                    employee: { select: { id: true, nameCode: true, fullName: true } },
                    store: { select: { id: true, storeName: true } },
                    vehicle: { select: { id: true, vehicleNumber: true } },
                    status: { select: { codeValue: true } },
                    materialRequestDetails: {
                        include: {
                            itemGroup: { select: { id: true, nameCode: true, itemGroupName: true } },
                            itemSubGroup: { select: { id: true, nameCode: true, itemSubGroupName: true } },
                            item: { select: { id: true, nameCode: true, itemCode: true, uom: true, itemName: true, itemDescription: true } },
                            stockStatus: { select: { id: true, nameCode: true } },
                            inventoryStatus: { select: { id: true, nameCode: true } }
                        }
                    }
                }
            })
            .subscribe({
                next: (response: any) => {
                    const data = this.responseData(response);
                    if (data) {
                        this.patch(data);
                    }
                },
                error: (err: any) => {
                    console.error('Failed to load material request details:', err);
                }
            });
    }

    private patch(data: any): void {
        if (!data) return;

        const statusVal =
            data?.status?.codeValue ||
            (typeof data?.status === 'string' ? data.status : '') ||
            data?.statusName ||
            '';
        const normalized = String(statusVal).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
        if (normalized && normalized !== 'draft') {
            this.isReadOnly = true;
        }

        const branchOption = data.branch
            ? { id: data.branch.id || data.branchId, nameCode: data.branch.nameCode || data.branch.branchName || data.branch.name }
            : (data.location
                ? { id: data.location.id || data.locationId, nameCode: data.location.nameCode || data.location.locationName }
                : (data.branchId
                    ? { id: data.branchId, nameCode: data.branchName || data.branchCode }
                    : (data.locationId
                        ? { id: data.locationId, nameCode: data.locationName || data.locationCode }
                        : (data.department
                            ? { id: data.department.id || data.departmentId, nameCode: data.department.nameCode || data.department.name }
                            : (data.departmentId
                                ? { id: data.departmentId, nameCode: data.departmentName || data.departmentCode }
                                : null)))));

        const storeOption = data.store
            ? { id: data.store.id || data.storeId, storeName: data.store.storeName }
            : (data.storeId ? { id: data.storeId, storeName: data.storeName } : null);

        const vehicleOption = data.vehicle
            ? { id: data.vehicle.id || data.vehicleId, vehicleNumber: data.vehicle.vehicleNumber }
            : (data.vehicleId ? { id: data.vehicleId, vehicleNumber: data.vehicleNumber } : null);

        const employeeOption = data.employee
            ? { id: data.employee.id || data.employeeId, nameCode: data.employee.nameCode || data.employee.fullName || data.employee.name }
            : (data.employeeId ? { id: data.employeeId, nameCode: data.employeeName || data.employeeCode } : null);

        const rawType = data.requestType;
        let matchedType: string | null = null;
        if (rawType) {
            const lower = String(rawType).trim().toLowerCase();
            if (lower === 'vehicle') {
                matchedType = 'vehicle';
            } else if (lower === 'employee') {
                matchedType = 'employee';
            } else if (lower === 'jobsheet') {
                matchedType = rawType;
                if (!this.requestTypeOptions.some((opt) => opt.value.toLowerCase() === 'jobsheet')) {
                    this.requestTypeOptions = [
                        ...this.requestTypeOptions,
                        { label: this.t('label.jobSheet', 'Job Sheet'), value: rawType }
                    ];
                }
            } else {
                matchedType = rawType;
            }
        }

        const vehicleControl = this.form.get('vehicleId');
        const employeeControl = this.form.get('employeeId');
        const isVehicle = String(matchedType || '').trim().toLowerCase() === 'vehicle';
        const isEmployee = String(matchedType || '').trim().toLowerCase() === 'employee';

        if (isVehicle) {
            vehicleControl?.setValidators(Validators.required);
            employeeControl?.clearValidators();
        } else if (isEmployee) {
            employeeControl?.setValidators(Validators.required);
            vehicleControl?.clearValidators();
        } else {
            vehicleControl?.clearValidators();
            employeeControl?.clearValidators();
        }
        vehicleControl?.updateValueAndValidity({ emitEvent: false });
        employeeControl?.updateValueAndValidity({ emitEvent: false });

        this.selected = {
            branch: branchOption,
            store: storeOption,
            vehicle: vehicleOption,
            employee: employeeOption
        };

        this.form.patchValue(
            {
                mrDate: this.date(data.mrDate),
                requestType: matchedType,
                branchId: data.branchId || data.branch?.id || data.locationId || data.location?.id || data.departmentId || data.department?.id || null,
                storeId: data.storeId || data.store?.id || null,
                vehicleId: data.vehicleId || data.vehicle?.id || null,
                employeeId: data.employeeId || data.employee?.id || null,
                remarks: data.remarks || ''
            },
            { emitEvent: false }
        );

        this.details.clear();
        const details = data.materialRequestDetails || data.details || [];
        details.forEach((detail: any) => {
            const itemGroupOption = detail.itemGroup
                ? { id: detail.itemGroup.id || detail.itemGroupId, nameCode: detail.itemGroup.nameCode || detail.itemGroup.itemGroupName }
                : (detail.itemGroupId ? { id: detail.itemGroupId, nameCode: detail.itemGroupName || detail.itemGroupCode } : null);

            const itemSubGroupOption = detail.itemSubGroup
                ? { id: detail.itemSubGroup.id || detail.itemSubGroupId, nameCode: detail.itemSubGroup.nameCode || detail.itemSubGroup.itemSubGroupName }
                : (detail.itemSubGroupId ? { id: detail.itemSubGroupId, nameCode: detail.itemSubGroupName } : null);

            const itemOption = detail.item
                ? {
                    id: detail.item.id || detail.itemId,
                    nameCode: detail.item.nameCode || detail.item.itemName || detail.itemName || detail.item.itemCode,
                    itemCode: detail.item.itemCode,
                    uom: detail.item.uom || detail.uom
                }
                : (detail.itemId ? { id: detail.itemId, nameCode: detail.itemName || detail.itemCode, uom: detail.uom } : null);

            const stockStatusOption = detail.stockStatus
                ? { id: detail.stockStatus.id || detail.stockStatusId, nameCode: detail.stockStatus.nameCode || detail.stockStatus.name }
                : (detail.stockStatusId ? { id: detail.stockStatusId, nameCode: detail.stockStatusName || detail.stockStatusCode } : null);

            const inventoryStatusOption = detail.inventoryStatus
                ? { id: detail.inventoryStatus.id || detail.inventoryStatusId, nameCode: detail.inventoryStatus.nameCode || detail.inventoryStatus.name }
                : (detail.inventoryStatusId ? { id: detail.inventoryStatusId, nameCode: detail.inventoryStatusName || detail.inventoryStatusCode } : null);

            const row = this.createDetailRow({
                id: detail.id || undefined,
                itemGroupId: detail.itemGroupId || detail.itemGroup?.id || null,
                itemGroup: itemGroupOption || undefined,
                itemSubGroupId: detail.itemSubGroupId || detail.itemSubGroup?.id || null,
                itemSubGroup: itemSubGroupOption || undefined,
                itemId: detail.itemId || detail.item?.id || null,
                item: itemOption || undefined,
                itemDescription: detail.itemDescription || detail.item?.itemDescription || detail.item?.itemName || detail.itemName || '',
                uom: detail.uom || detail.item?.uom || '',
                requestedQty: detail.requestedQty ?? detail.qty ?? null,
                stockStatusId: detail.stockStatusId || detail.stockStatus?.id || null,
                stockStatus: stockStatusOption || undefined,
                inventoryStatusId: detail.inventoryStatusId || detail.inventoryStatus?.id || null,
                inventoryStatus: inventoryStatusOption || undefined,
                needDate: detail.needDate,
                remarks: detail.remarks || ''
            });

            this.details.push(row);
            if (this.isReadOnly) {
                row.disable({ emitEvent: false });
            }
        });

        if (this.isReadOnly) {
            this.form.disable({ emitEvent: false });
        }

        this.syncTableData();
        this.cdr.markForCheck();
    }

    private responseData(response: unknown): any {
        const result = response as { data?: { data?: any } | any };
        const data = result?.data;
        if (data && typeof data === 'object' && 'data' in data) {
            return data.data;
        }
        return data || response;
    }
}
