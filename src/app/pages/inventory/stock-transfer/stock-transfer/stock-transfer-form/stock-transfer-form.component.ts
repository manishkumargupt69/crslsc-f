import { TranslationService } from '@/core/i18n/translation.service';
import { Component, Input, OnInit, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { CalendarModule } from 'primeng/calendar';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { CommonModule } from '@angular/common';
import { TextareaModule } from 'primeng/textarea';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { Router, ActivatedRoute } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { DialogModule } from 'primeng/dialog';
import { SerialNoDialogComponent } from '@/shared/components/serial-no-dialog/serialNo-dialog.component';
import { InventoryService } from '@/pages/masterData/inventory/inventory.service';
import { StockTransferService } from '../../stock-transfer.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import {
    SortableFilterTableComponent,
    SortableFilterColumn
} from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import {
    LOCATION_ENDPOINTS,
    STORE_ENDPOINTS,
    ITEM_GROUP_ENDPOINTS,
    ITEM_SUB_GROUP_ENDPOINTS,
    ITEM_ENDPOINTS,
    INVENTORY_STATUS_ENDPOINTS,
    STOCK_STATUS_ENDPOINTS
} from '@/apiEndPoint';

@Component({
    selector: 'app-stock-transfer-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        SerialNoDialogComponent,
        FormsModule,
        DatePickerModule,
        CalendarModule,
        InputTextModule,
        InputNumberModule,
        TextareaModule,
        ButtonModule,
        DialogModule,
        LazyDropdownComponent,
        SortableFilterTableComponent,
    ],
    templateUrl: './stock-transfer-form.component.html',
    styleUrls: ['./stock-transfer-form.component.scss']
})
export class StockTransferFormComponent implements OnInit {
    isSubmitDialogVisible = false;
    onSubmitDialogNo() { this.isSubmitDialogVisible = false; }

    @Input() model: any;
    @Input() mode: 'add' | 'edit' | 'dispatch' | 'receive' = 'add';
    @Input() pageFrom: 'stockTransfer' | 'dispatch' | 'receive' = 'stockTransfer';

    stockTransferForm!: FormGroup;
    stockTransferDetailsForm!: FormGroup;

    isReadOnly: boolean = false;
    isDispatch: boolean = false;
    isReceive: boolean = false;
    dispatchDate: Date | null = null;
    receiveDate: Date | null = null;
    isEditMode: boolean = false;
    DetailsEditIndex: number | null = null;
    serialQty: number = 0;
    serialRowIndex: number | null = null;
    serialDialogVisible: boolean = false;
    initialSerials: string[] = [];

    // ── Lazy-dropdown endpoints ──────────────────────────────────────────────
    readonly locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;
    readonly storeEndpoint = STORE_ENDPOINTS.GET_ALL;
    readonly itemGroupEndpoint = ITEM_GROUP_ENDPOINTS.GET_ALL;
    readonly itemSubGroupEndpoint = ITEM_SUB_GROUP_ENDPOINTS.GET_ALL;
    readonly itemEndpoint = ITEM_ENDPOINTS.GET_ALL;
    readonly inventoryStatusEndpoint = INVENTORY_STATUS_ENDPOINTS.GET_ALL;
    readonly stockStatusEndpoint = STOCK_STATUS_ENDPOINTS.GET_ALL;

    // ── Base payloads (no filters) ────────────────────────────────────────────
    readonly locationPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
    readonly itemGroupPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
    readonly inventoryStatusPayload = { sortBy: 'status', sortOrder: 'asc', select: { code: true, status: true, id: true, nameCode: true } };
    readonly stockStatusPayload = { sortBy: 'nameCode', sortOrder: 'asc' };

    // ── Dynamic payloads (depend on parent selection) ─────────────────────────
    fromStorePayload: any = { sortBy: 'storeName', sortOrder: 'asc' };
    toStorePayload: any = { sortBy: 'storeName', sortOrder: 'asc' };
    itemSubGroupPayload: any = { sortBy: 'nameCode', sortOrder: 'asc' };
    itemPayload: any = { sortBy: 'nameCode', sortOrder: 'asc', select: { nameCode: true, id: true, uom: true, serialNumber: true } };

    // ── selectedOptionData for prefill in lazy dropdowns ─────────────────────
    fromLocationSelectedOption: any = null;
    toLocationSelectedOption: any = null;
    fromStoreSelectedOption: any = null;
    toStoreSelectedOption: any = null;
    itemGroupSelectedOption: any = null;
    // Detail form prefill options
    itemSubGroupSelectedOption: any = null;
    itemSelectedOption: any = null;
    stockStatusSelectedOption: any = null;
    inventoryStatusSelectedOption: any = null;

    tabularVisibility: { [key: string]: boolean } = { lines: false };
    locationError: string | null = null;

    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    private activatedRoute = inject(ActivatedRoute);

    get lines(): FormArray {
        return this.stockTransferForm.get('lines') as FormArray;
    }

    get headerReadOnly(): boolean {
        return this.isReadOnly || this.isDispatch || this.isReceive;
    }

    get toStoreReadOnly(): boolean {
        return this.isReadOnly || this.isDispatch;
    }

    // ── Sortable-filter-table columns and data (cached to prevent change-detection lag) ──
    linesColumns: SortableFilterColumn[] = [];
    linesTableData: any[] = [];

    getSerialNoHeader(): string {
        const rawSerialHeader = this.t('label.serialNo', 'Serial No');
        return (!rawSerialHeader || rawSerialHeader.startsWith('LABEL_') || rawSerialHeader === 'LABEL_SERIAL_NUMBER')
            ? 'Serial No'
            : rawSerialHeader;
    }

    initColumns(): void {
        const cols: SortableFilterColumn[] = [
            { key: 'srNo', header: this.t('label.srNo', 'Sr No'), sortable: true },
            { key: 'itemSubGroupLabel', header: this.t('label.itemSubGroup', 'Item Sub Group'), sortable: true, filterable: true },
            { key: 'itemLabel', header: this.t('label.item', 'Item'), sortable: true, filterable: true },
            { key: 'uom', header: this.t('label.uom', 'UOM') },
            { key: 'stockStatusLabel', header: this.t('label.stockStatus', 'Stock Status'), sortable: true, filterable: true },
            { key: 'inventoryStatusLabel', header: this.t('label.inventoryStatus', 'Inventory Status'), sortable: true, filterable: true },
            { key: 'availableQty', header: this.t('label.availableQty', 'Available Qty'), sortable: true },
            { key: 'requestedQty', header: this.t('label.requestQty', 'Request Qty'), sortable: true },
        ];
        if (this.isDispatch || this.isReceive) {
            cols.push({ key: 'dispatchedQty', header: this.t('label.dispatchQty', 'Dispatch Qty') });
        }
        if (this.isReceive) {
            cols.push({ key: 'receivedQty', header: this.t('label.receiveQty', 'Receive Qty') });
        }
        cols.push({ key: 'serialNo', header: this.getSerialNoHeader(), minWidth: '150px' });
        this.linesColumns = cols;
    }

    /** Updates the cached flat view-model rows for the sortable table only when data actually changes */
    updateLinesTableData(): void {
        this.linesTableData = this.lines.controls.map((ctrl, i) => ({
            ...ctrl.value,
            _idx: i,
            control: ctrl as FormGroup
        }));
    }

    constructor(
        private fb: FormBuilder,
        private inventoryService: InventoryService,
        private stockService: StockTransferService,
        private router: Router,
        private utilityService: UtilityService
    ) { }

    ngOnInit(): void {
        this.stockTransferForm = this.fb.group({
            stockTransferDate: ['', Validators.required],
            fromLocationId: ['', Validators.required],
            fromStoreId: ['', Validators.required],
            toLocationId: ['', Validators.required],
            toStoreId: [''],
            itemGroupId: [''],
            reason: [''],
            remarks: [''],
            lines: this.fb.array([]),
        });
        this.stockTransferDetailsForm = this.fb.group({
            itemSubGroupId: ['', Validators.required],
            itemId: ['', Validators.required],
            uom: [''],
            stockStatusId: ['', Validators.required],
            inventoryStatusId: ['', Validators.required],
            availableQty: ['', Validators.required],
            requestedQty: [0, Validators.required],
            dispatchedQty: [0],
            receivedQty: [0],
            serialNo: [[]],
        });

        const navigation = (window as any).history.state;
        const info = navigation?.info;
        if (info?.viewOnly || this.activatedRoute.snapshot.queryParamMap.get('viewOnly') === 'true') {
            this.isReadOnly = true;
        }

        // Infer mode from current URL or navigation state info
        const currentUrl = this.router.url.toLowerCase();
        let mode = info?.mode;
        if (!mode) {
            if (currentUrl.includes('/dispatch-stn/') || currentUrl.includes('/dispatch')) {
                mode = 'dispatch';
            } else if (currentUrl.includes('/receive-stn/') || currentUrl.includes('/receive')) {
                mode = 'receive';
            } else {
                mode = 'stockTransfer';
            }
        }
        this.pageFrom = mode || 'stockTransfer';
        if (this.pageFrom === 'dispatch') { this.isDispatch = true; }
        if (this.pageFrom === 'receive') { this.isReceive = true; }
        if (this.isDispatch) { this.dispatchDate = this.dispatchDate ?? new Date(); }
        if (this.isReceive) { this.receiveDate = this.receiveDate ?? new Date(); }
        this.initColumns();
        this.updateLinesTableData();

        // fromLocationId changes → rebuild fromStore payload
        this.stockTransferForm.get('fromLocationId')?.valueChanges.subscribe((locationId) => {
            if (!this._patchingFromAPI) {
                this.stockTransferForm.get('fromStoreId')?.reset('');
                this.fromStoreSelectedOption = null;
            }
            this.fromStorePayload = locationId
                ? { sortBy: 'storeName', sortOrder: 'asc', filters: { locationId } }
                : { sortBy: 'storeName', sortOrder: 'asc' };
            this.validateLocations();
        });

        // toLocationId changes → rebuild toStore payload
        this.stockTransferForm.get('toLocationId')?.valueChanges.subscribe((locationId) => {
            if (!this._patchingFromAPI) {
                this.stockTransferForm.get('toStoreId')?.reset('');
                this.toStoreSelectedOption = null;
            }
            this.toStorePayload = locationId
                ? { sortBy: 'storeName', sortOrder: 'asc', filters: { locationId } }
                : { sortBy: 'storeName', sortOrder: 'asc' };
            this.validateLocations();
        });

        // itemGroupId changes → rebuild itemSubGroup payload
        this.stockTransferForm.get('itemGroupId')?.valueChanges.subscribe((itemGroupId) => {
            if (!this._patchingFromAPI) {
                this.resetDetailsForm();
                this.lines.clear();
                this.updateLinesTableData();
            }
            this.itemSubGroupPayload = itemGroupId
                ? { sortBy: 'nameCode', sortOrder: 'asc', filters: { itemGroupId } }
                : { sortBy: 'nameCode', sortOrder: 'asc' };
        });

        // itemSubGroupId changes → rebuild item payload
        this.stockTransferDetailsForm.get('itemSubGroupId')?.valueChanges.subscribe((itemSubGroupId) => {
            if (!this._patchingEditDetail) {
                this.stockTransferDetailsForm.get('itemId')?.setValue(null);
                this.itemSelectedOption = null;
            }
            this.itemPayload = itemSubGroupId
                ? { sortBy: 'nameCode', sortOrder: 'asc', select: { nameCode: true, id: true, uom: true, serialNumber: true }, filters: { itemSubGroupId } }
                : { sortBy: 'nameCode', sortOrder: 'asc', select: { nameCode: true, id: true, uom: true, serialNumber: true } };
        });

        // Available qty trigger
        const triggerAvailableQty = () => {
            const statusId = this.stockTransferDetailsForm.get('stockStatusId')?.value;
            const inventoryStatusId = this.stockTransferDetailsForm.get('inventoryStatusId')?.value;
            const itemId = this.stockTransferDetailsForm.get('itemId')?.value;
            const locationId = this.stockTransferForm.get('fromLocationId')?.value;
            const storeId = this.stockTransferForm.get('fromStoreId')?.value;
            if (statusId && inventoryStatusId && itemId && locationId && storeId) {
                this.patchAvailableQty();
            }
        };
        this.stockTransferDetailsForm.get('stockStatusId')!.valueChanges.subscribe(triggerAvailableQty);
        this.stockTransferDetailsForm.get('inventoryStatusId')!.valueChanges.subscribe(triggerAvailableQty);
        this.stockTransferDetailsForm.get('itemId')!.valueChanges.subscribe(triggerAvailableQty);
        this.stockTransferForm.get('fromLocationId')!.valueChanges.subscribe(triggerAvailableQty);
        this.stockTransferForm.get('fromStoreId')!.valueChanges.subscribe(triggerAvailableQty);

        // requestedQty validation
        this.stockTransferDetailsForm.get('requestedQty')?.valueChanges.subscribe((requestedQty) => {
            const availableQty = this.stockTransferDetailsForm.get('availableQty')?.value;
            if (requestedQty != null && availableQty != null && requestedQty > availableQty) {
                this.utilityService.showWarn(this.t('errorMessages.requestedQtyExceedsAvailable', 'Requested Qty cannot be greater than Available Qty.'));
                this.stockTransferDetailsForm.get('requestedQty')?.setValue(availableQty);
            }
        });

        this.stockTransferForm.get('fromStoreId')?.valueChanges.subscribe((storeId) => {
            if (storeId !== null && storeId !== '') {
                this.onFromStoreValueChange();
            }
        });



        if (info?.initialValue?.toLocationId) {
            const locId = info.initialValue.toLocationId;
            this.toStorePayload = { sortBy: 'storeName', sortOrder: 'asc', filters: { locationId: locId } };
            if (info.initialValue.toStoreId) {
                this.toStoreSelectedOption = {
                    id: info.initialValue.toStoreId,
                    storeName: info.initialValue.toStore?.storeName || info.initialValue.toStoreId
                };
            }
        }

        const transferId = info?.initialValue?.id || this.activatedRoute.snapshot.queryParamMap.get('id');
        this.isEditMode = !!transferId;
        if (this.isEditMode && transferId) {
            this.fetchAndPatchStockTransfer(transferId);
        }
    }

    // Flag to suppress cascading resets while patching from API
    private _patchingFromAPI = false;
    private _patchingEditDetail = false;

    private validateLocations() {
        const fromLocation = this.stockTransferForm.get('fromLocationId')?.value;
        const toLocation = this.stockTransferForm.get('toLocationId')?.value;
        if (fromLocation && toLocation && fromLocation === toLocation) {
            this.utilityService.showWarn(this.t('errorMessages.sameFromToLocation', 'From Location and To Location cannot be the same.'));
        } else {
            this.locationError = null;
        }
    }

    private patchAvailableQty(): void {
        const payload: any = {
            filters: {
                stockStatusId: this.stockTransferDetailsForm.get('stockStatusId')?.value,
                inventoryStatusId: this.stockTransferDetailsForm.get('inventoryStatusId')?.value,
                locationId: this.stockTransferForm.get('fromLocationId')?.value,
                storeId: this.stockTransferForm.get('fromStoreId')?.value,
                itemId: this.stockTransferDetailsForm.get('itemId')?.value
            }
        };
        this.inventoryService.getOnHandInventoryList(payload).subscribe((res: any) => {
            const qty = res?.data?.data?.[0]?.stockQty ?? 0;
            this.stockTransferDetailsForm.patchValue({ availableQty: qty });
        });
    }

    private onFromStoreValueChange() {
        if (this.lines.length > 0) {
            const locationId = this.stockTransferForm.get('fromLocationId')?.value;
            for (let i = 0; i < this.lines.length; i++) {
                const row = this.lines.at(i);
                const itemId = row.get('itemId')?.value;
                const stockStatusId = row.get('stockStatusId')?.value;
                const inventoryStatusId = row.get('inventoryStatusId')?.value;
                if (itemId && stockStatusId && inventoryStatusId) {
                    const payload: any = {
                        filters: {
                            stockStatusId,
                            inventoryStatusId,
                            locationId,
                            storeId: this.stockTransferForm.get('fromStoreId')?.value,
                            itemId,
                        }
                    };
                    this.inventoryService.getOnHandInventoryList(payload).subscribe((res: any) => {
                        const qty = res?.data?.data?.[0]?.stockQty ?? 0;
                        row.patchValue({ availableQty: qty });
                        this.updateLinesTableData();
                    });
                }
            }
        }
    }

    /**
     * Extracts serial numbers from InventoryTransaction where docType contains 'dispatch' (case-insensitive).
     */
    getDispatchedSerialsFromTransactions(data: any): Array<{ serialNo: string; itemId?: string }> {
        if (!data || !Array.isArray(data.InventoryTransaction)) return [];
        const serials: Array<{ serialNo: string; itemId?: string }> = [];
        data.InventoryTransaction
            .filter((tx: any) => tx.docType && String(tx.docType).toLowerCase().includes('dispatch'))
            .forEach((tx: any) => {
                if (Array.isArray(tx.inventoryTransactionSerial)) {
                    tx.inventoryTransactionSerial.forEach((s: any) => {
                        const sn = typeof s === 'object' ? s.serialNo : s;
                        const itemId = typeof s === 'object' ? s.itemId : undefined;
                        if (sn != null && String(sn).trim() !== '') {
                            serials.push({ serialNo: String(sn).trim(), itemId });
                        }
                    });
                }
            });
        return serials;
    }

    fetchAndPatchStockTransfer(id: string): void {
        const functionToCall: any = {
            'dispatch': this.stockService.detailDispatchStockTransfer.bind(this.stockService),
            'receive': this.stockService.detailReceiveStockTransfer.bind(this.stockService)
        };
        const serviceFunction = functionToCall[this.pageFrom] || this.stockService.detailStockTransfer.bind(this.stockService);

        serviceFunction(id, {
            include: {
                internalStockSerial: true,
                InventoryTransaction: {
                    select: {
                        docType: true,
                        inventoryTransactionSerial: {
                            select: {
                                serialNo: true
                            }
                        }
                    }
                },
                'fromLocation': { 'select': { 'branchName': true, 'id': true, 'nameCode': true } },
                'toLocation': { 'select': { 'branchName': true, 'id': true, 'nameCode': true } },
                'fromStore': { 'select': { 'storeName': true, 'id': true } },
                'toStore': { 'select': { 'storeName': true, 'id': true } },
                'itemGroup': { 'select': { 'nameCode': true, 'id': true } },
                'status': { 'select': { 'codeValue': true } },
                'lines': {
                    'include': {
                        'stockStatus': { 'select': { 'nameCode': true, 'id': true } },
                        'inventoryStatus': { 'select': { 'status': true, 'code': true, 'id': true, 'nameCode': true } },
                        'item': { 'select': { 'itemName': true, 'serialNumber': true, 'id': true } },
                        'itemSubGroup': { 'select': { 'nameCode': true, 'id': true } }
                    }
                }
            }
        }).subscribe({
            next: (res: any) => {
                const data = res?.data?.data;
                if (!data) return;

                this._patchingFromAPI = true;

                // Seed selectedOptionData for header lazy dropdowns
                if (data.fromLocationId) {
                    this.fromLocationSelectedOption = {
                        id: data.fromLocationId,
                        nameCode: data.fromLocation?.nameCode || data.fromLocation?.branchName || data.fromLocationId
                    };
                    this.fromStorePayload = { sortBy: 'storeName', sortOrder: 'asc', filters: { locationId: data.fromLocationId } };
                }
                const toLocId = data.toLocationId || data.toLocation?.id;
                if (toLocId) {
                    this.toLocationSelectedOption = {
                        id: toLocId,
                        nameCode: data.toLocation?.nameCode || data.toLocation?.branchName || toLocId
                    };
                    this.toStorePayload = { sortBy: 'storeName', sortOrder: 'asc', filters: { locationId: toLocId } };
                }
                if (data.fromStoreId && data.fromStore) {
                    this.fromStoreSelectedOption = { id: data.fromStoreId, storeName: data.fromStore.storeName };
                }
                const toStId = data.toStoreId || data.toStore?.id;
                if (toStId && data.toStore) {
                    this.toStoreSelectedOption = { id: toStId, storeName: data.toStore.storeName || toStId };
                } else if (toStId) {
                    this.toStoreSelectedOption = { id: toStId, storeName: toStId };
                }
                if (data.itemGroupId && data.itemGroup) {
                    this.itemGroupSelectedOption = { id: data.itemGroupId, nameCode: data.itemGroup.nameCode };
                    this.itemSubGroupPayload = { sortBy: 'nameCode', sortOrder: 'asc', filters: { itemGroupId: data.itemGroupId } };
                }

                let dateValue = data.stockTransferDate ?? '';
                if (dateValue && typeof dateValue === 'string') {
                    dateValue = dateValue.includes('T') ? new Date(dateValue) : new Date(dateValue.replace(' ', 'T'));
                }
                let dispatchDateValue = data.dispatchDate ?? null;
                if (dispatchDateValue && typeof dispatchDateValue === 'string') {
                    dispatchDateValue = dispatchDateValue.includes('T') ? new Date(dispatchDateValue) : new Date(dispatchDateValue.replace(' ', 'T'));
                }
                let receiveDateValue = data.receiveDate ?? null;
                if (receiveDateValue && typeof receiveDateValue === 'string') {
                    receiveDateValue = receiveDateValue.includes('T') ? new Date(receiveDateValue) : new Date(receiveDateValue.replace(' ', 'T'));
                }

                this.stockTransferForm.patchValue({
                    stockTransferDate: dateValue,
                    fromLocationId: data.fromLocationId ?? '',
                    fromStoreId: data.fromStoreId ?? '',
                    toLocationId: data.toLocationId ?? '',
                    toStoreId: data.toStoreId ?? '',
                    itemGroupId: data.itemGroupId ?? '',
                    reason: data.reason ?? '',
                    remarks: data.remarks ?? ''
                });

                if (dispatchDateValue) this.dispatchDate = dispatchDateValue as Date;
                if (receiveDateValue) this.receiveDate = receiveDateValue as Date;

                // Extract dispatch serial numbers from InventoryTransaction where docType contains 'dispatch'
                const allDispatchSerials = this.getDispatchedSerialsFromTransactions(data);

                // Patch lines — labels come directly from nested API includes
                this.lines.clear();
                let serialOffset = 0;
                (data.lines || []).forEach((row: any, idx: number) => {
                    if ((!row.internalStockSerial || row.internalStockSerial.length === 0) && Array.isArray(data.internalStockSerial)) {
                        row.internalStockSerial = data.internalStockSerial.filter((s: any) =>
                            (s.internalStockLineId && s.internalStockLineId === row.id) || (s.itemId && s.itemId === row.itemId)
                        );
                    }
                    if (this.isReceive && allDispatchSerials.length > 0) {
                        const matchingByItem = allDispatchSerials.filter(s => s.itemId && s.itemId === row.itemId);
                        let lineSerials: string[] = [];
                        if (matchingByItem.length > 0) {
                            lineSerials = matchingByItem.map(s => s.serialNo);
                        } else {
                            const qty = row.dispatchedQty != null && Number(row.dispatchedQty) > 0
                                ? Number(row.dispatchedQty)
                                : allDispatchSerials.length;
                            lineSerials = allDispatchSerials.slice(serialOffset, serialOffset + qty).map(s => s.serialNo);
                            serialOffset += qty;
                        }
                        row.dispatchedSerialNo = lineSerials;
                        row.serialNo = lineSerials;
                    }
                    this.lines.push(this.createStockTransferDetailFormGroup(row, idx));
                });
                this.updateLinesTableData();

                this._patchingFromAPI = false;
            },
            error: (err: any) => {
                this._patchingFromAPI = false;
                this.utilityService.showError(err?.message);
            }
        });
    }

    // ── Lazy dropdown event handlers ─────────────────────────────────────────

    onFromLocationSelect(option: any): void {
        if (option) {
            this.fromStorePayload = { sortBy: 'storeName', sortOrder: 'asc', filters: { locationId: option.id } };
        }
        this.validateLocations();
    }

    onToLocationSelect(option: any): void {
        if (option) {
            this.toStorePayload = { sortBy: 'storeName', sortOrder: 'asc', filters: { locationId: option.id } };
        }
        this.validateLocations();
    }

    onToStoreSelect(option: any): void {
        this.toStoreSelectedOption = option ?? null;
        if (option?.id) {
            this.stockTransferForm.get('toStoreId')?.setValue(option.id);
        } else {
            this.stockTransferForm.get('toStoreId')?.setValue(null);
        }
    }

    onItemGroupSelect(option: any): void {
        if (option) {
            this.itemSubGroupPayload = { sortBy: 'nameCode', sortOrder: 'asc', filters: { itemGroupId: option.id } };
        } else {
            this.itemSubGroupPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
        }
        if (!this._patchingFromAPI) {
            this.resetDetailsForm();
            this.lines.clear();
        }
    }

    onItemSubGroupSelect(option: any): void {
        if (option) {
            this.itemPayload = { sortBy: 'nameCode', sortOrder: 'asc', select: { nameCode: true, id: true, uom: true, serialNumber: true }, filters: { itemSubGroupId: option.id } };
        } else {
            this.itemPayload = { sortBy: 'nameCode', sortOrder: 'asc', select: { nameCode: true, id: true, uom: true, serialNumber: true } };
        }
        if (!this._patchingEditDetail) {
            this.stockTransferDetailsForm.get('itemId')?.setValue(null);
            this.itemSelectedOption = null;
        }
    }

    onItemSelect(option: any): void {
        if (!option) return;
        const uom = option.uom?.codeValue ?? option.uom ?? '';
        this.stockTransferDetailsForm.patchValue({ uom });
    }

    // ── Form group factory ───────────────────────────────────────────────────

    private createStockTransferDetailFormGroup(row: any, idx?: number): FormGroup {
        // Resolve labels from nested includes (populated by API) — no option-array lookup
        const itemLabel = row.item?.nameCode || row.item?.itemName || row.itemLabel || '';
        const serialNumber = row.item?.serialNumber ?? row.serialNumber ?? false;
        const itemSubGroupLabel = row.itemSubGroup?.nameCode || row.itemSubGroupLabel || '';
        const stockStatusLabel = row.stockStatus?.nameCode || row.stockStatusLabel || '';
        // KEY FIX: inventoryStatus.nameCode comes directly from the API include
        const inventoryStatusLabel = row.inventoryStatus?.nameCode || row.inventoryStatusLabel || '';

        let serialArray: string[] = [];
        let dispatchedSerialArray: string[] = [];

        if (this.isReceive) {
            // In receive mode: serials MUST come from dispatched serials (ISTN-DISPATCH transaction)
            if (Array.isArray(row.dispatchedSerialNo) && row.dispatchedSerialNo.length > 0) {
                dispatchedSerialArray = row.dispatchedSerialNo.map((s: any) => typeof s === 'object' ? s.serialNo : String(s).trim());
            } else if (Array.isArray(row.serialNo) && row.serialNo.length > 0) {
                dispatchedSerialArray = row.serialNo.map((s: any) => typeof s === 'object' ? s.serialNo : String(s).trim());
            }
            serialArray = Array.isArray(row.serialNo) && row.serialNo.length > 0
                ? row.serialNo.map((s: any) => typeof s === 'object' ? s.serialNo : String(s).trim())
                : [...dispatchedSerialArray];
        } else {
            serialArray = Array.isArray(row.internalStockSerial) && row.internalStockSerial.length > 0
                ? row.internalStockSerial.map((s: any) => typeof s === 'object' ? s.serialNo : s)
                : (Array.isArray(row.serialNo) ? row.serialNo : []);
            dispatchedSerialArray = Array.isArray(row.dispatchedSerialNo) && row.dispatchedSerialNo.length > 0
                ? row.dispatchedSerialNo.map((s: any) => typeof s === 'object' ? s.serialNo : s)
                : (Array.isArray(row.internalStockSerial) ? row.internalStockSerial.map((s: any) => typeof s === 'object' ? s.serialNo : s) : []);
        }

        const initialReceivedQty = (this.isReceive && (!row.receivedQty || Number(row.receivedQty) === 0) && row.dispatchedQty != null)
            ? Number(row.dispatchedQty)
            : (row.receivedQty ?? null);

        return this.fb.group({
            id: row.id ?? null,
            srNo: idx !== undefined ? idx + 1 : row.srNo ?? '',
            itemSubGroupId: row.itemSubGroupId ?? null,
            itemSubGroupLabel,
            itemId: row.itemId ?? null,
            itemLabel,
            serialNumber,
            uom: row.uom ?? '',
            stockStatusId: row.stockStatusId ?? row.stockStatus?.id ?? null,
            stockStatusLabel,
            inventoryStatusId: row.inventoryStatusId ?? row.inventoryStatus?.id ?? null,
            inventoryStatusLabel,
            availableQty: row.availableQty ?? null,
            requestedQty: row.requestedQty ?? null,
            dispatchedQty: row.dispatchedQty ?? null,
            receivedQty: initialReceivedQty,
            serialNo: [serialArray],
            dispatchedSerialNo: [dispatchedSerialArray],
            internalStockSerial: [row.internalStockSerial || []]
        });
    }

    // ── Detail CRUD ──────────────────────────────────────────────────────────

    editStockTransferDetail(index: number) {
        this.tabularVisibility['lines'] = true;
        this._patchingEditDetail = true;
        const detail = this.lines.at(index).value;
        const serialArray = Array.isArray(detail.internalStockSerial)
            ? detail.internalStockSerial.map((s: any) => s.serialNo)
            : [];

        // Prefill selectedOptionData for detail lazy dropdowns
        this.itemSubGroupSelectedOption = detail.itemSubGroupId
            ? { id: detail.itemSubGroupId, nameCode: detail.itemSubGroupLabel || detail.itemSubGroupId }
            : null;
        this.itemSelectedOption = detail.itemId
            ? { id: detail.itemId, nameCode: detail.itemLabel || detail.itemId }
            : null;
        this.stockStatusSelectedOption = detail.stockStatusId
            ? { id: detail.stockStatusId, nameCode: detail.stockStatusLabel || detail.stockStatusId }
            : null;
        this.inventoryStatusSelectedOption = detail.inventoryStatusId
            ? { id: detail.inventoryStatusId, nameCode: detail.inventoryStatusLabel || detail.inventoryStatusId }
            : null;

        // Rebuild dependent payloads for detail form
        if (this.stockTransferForm.get('itemGroupId')?.value) {
            this.itemSubGroupPayload = {
                sortBy: 'nameCode',
                sortOrder: 'asc',
                filters: { itemGroupId: this.stockTransferForm.get('itemGroupId')?.value }
            };
        }
        if (detail.itemSubGroupId) {
            this.itemPayload = {
                sortBy: 'nameCode',
                sortOrder: 'asc',
                select: { nameCode: true, id: true, uom: true, serialNumber: true },
                filters: { itemSubGroupId: detail.itemSubGroupId }
            };
        }

        this.stockTransferDetailsForm.patchValue({
            itemSubGroupId: detail.itemSubGroupId ?? '',
            itemId: detail.itemId ?? '',
            uom: detail.uom ?? '',
            stockStatusId: detail.stockStatusId ?? '',
            inventoryStatusId: detail.inventoryStatusId ?? '',
            availableQty: detail.availableQty ?? '',
            requestedQty: detail.requestedQty ?? '',
            serialNo: [serialArray]
        });

        this.DetailsEditIndex = index;
        this._patchingEditDetail = false;
        this.updateSrNoForStockTransferDetails();
    }

    private updateSrNoForStockTransferDetails(): void {
        this.lines.controls.forEach((control, index) => {
            control.patchValue({ srNo: index + 1 }, { emitEvent: false });
        });
    }

    updateStockTransferDetail() {
        if (this.stockTransferDetailsForm.valid && this.DetailsEditIndex !== null) {
            const formValue = { ...this.stockTransferDetailsForm.value };
            const newItemId = formValue.itemId;
            const isDuplicate = this.lines.controls.some((control, index) => {
                if (index === this.DetailsEditIndex) return false;
                return control.get('itemId')?.value === newItemId;
            });
            if (isDuplicate) {
                this.utilityService.showWarn(this.t('errorMessages.itemAlreadyAdded', 'This item is already added in the list. Please select a different item.'));
                return;
            }
            // Carry over labels from selectedOptionData or existing row
            const existingRow = this.lines.at(this.DetailsEditIndex).value;
            const stockStatusLabel = this.stockStatusSelectedOption?.nameCode || existingRow.stockStatusLabel || '';
            const inventoryStatusLabel = this.inventoryStatusSelectedOption?.nameCode || existingRow.inventoryStatusLabel || '';
            const itemSubGroupLabel = this.itemSubGroupSelectedOption?.nameCode || existingRow.itemSubGroupLabel || '';
            const itemLabel = this.itemSelectedOption?.nameCode || existingRow.itemLabel || '';

            this.lines.at(this.DetailsEditIndex).patchValue({
                ...formValue,
                itemLabel,
                itemSubGroupLabel,
                stockStatusLabel,
                inventoryStatusLabel
            });
            this.resetDetailsForm();
            this.DetailsEditIndex = null;
            this.updateSrNoForStockTransferDetails();
            this.updateLinesTableData();
        }
    }

    cancelStockTransferDetailEdit() {
        this.resetDetailsForm();
        this.DetailsEditIndex = null;
    }

    deleteStockTransferDetail(index: number) {
        this.lines.removeAt(index);
        if (this.DetailsEditIndex === index) {
            this.resetDetailsForm();
            this.DetailsEditIndex = null;
        }
        this.updateSrNoForStockTransferDetails();
        this.updateLinesTableData();
    }

    addStockTransferDetail() {
        if (this.stockTransferDetailsForm.valid) {
            const newItemId = this.stockTransferDetailsForm.get('itemId')?.value;
            const isDuplicate = this.lines.controls.some((control) =>
                control.get('itemId')?.value === newItemId
            );
            if (isDuplicate) {
                this.utilityService.showWarn(this.t('errorMessages.itemAlreadyAdded', 'This item is already added in the list. Please select a different item.'));
                return;
            }
            const row = {
                ...this.stockTransferDetailsForm.value,
                itemSubGroup: this.itemSubGroupSelectedOption
                    ? { nameCode: this.itemSubGroupSelectedOption.nameCode }
                    : null,
                item: this.itemSelectedOption
                    ? { nameCode: this.itemSelectedOption.nameCode, serialNumber: this.itemSelectedOption.serialNumber ?? false }
                    : null,
                stockStatus: this.stockStatusSelectedOption
                    ? { nameCode: this.stockStatusSelectedOption.nameCode, id: this.stockStatusSelectedOption.id }
                    : null,
                inventoryStatus: this.inventoryStatusSelectedOption
                    ? { nameCode: this.inventoryStatusSelectedOption.nameCode, id: this.inventoryStatusSelectedOption.id }
                    : null,
            };
            this.lines.push(this.createStockTransferDetailFormGroup(row));
            this.resetDetailsForm();
            this.updateSrNoForStockTransferDetails();
            this.updateLinesTableData();
        }
    }

    private resetDetailsForm() {
        this.stockTransferDetailsForm.reset({
            itemSubGroupId: '',
            itemId: '',
            uom: '',
            stockStatusId: '',
            inventoryStatusId: '',
            availableQty: '',
            requestedQty: 0,
            dispatchedQty: 0,
            receivedQty: 0,
            serialNo: []
        });
        this.itemSubGroupSelectedOption = null;
        this.itemSelectedOption = null;
        this.stockStatusSelectedOption = null;
        this.inventoryStatusSelectedOption = null;
    }

    // ── Submit / Actions ─────────────────────────────────────────────────────

    get isSaveDisabled(): boolean {
        return this.stockTransferForm.invalid || this.lines.length === 0;
    }

    onCancel(): void {
        const returnUrl = (window as any).history.state?.info?.returnUrl;
        if (returnUrl) {
            this.router.navigateByUrl(returnUrl);
            return;
        }
        if (this.isReceive) {
            this.router.navigate(['/inventory/stock-transfer/receive-stn']);
        } else if (this.isDispatch) {
            this.router.navigate(['/inventory/stock-transfer/dispatch-stn']);
        } else {
            this.router.navigate(['/inventory/stock-transfer/generate-stn']);
        }
    }

    onReset(): void {
        this.lines.clear();
        this.resetDetailsForm();
        this.stockTransferForm.reset();
        this.updateLinesTableData();
    }

    private cleanPayload(obj: any, isEdit: boolean): any {
        if (Array.isArray(obj)) {
            const cleanedArray = obj.map(item => this.cleanPayload(item, isEdit)).filter(item => item !== undefined);
            if (!isEdit && cleanedArray.length === 0) { return undefined; }
            return cleanedArray;
        }
        if (obj !== null && typeof obj === 'object') {
            const newObj: any = {};
            Object.keys(obj).forEach(key => {
                const cleanedValue = this.cleanPayload(obj[key], isEdit);
                if (cleanedValue !== undefined) { newObj[key] = cleanedValue; }
            });
            if (Object.keys(newObj).length === 0) { return isEdit ? null : undefined; }
            return newObj;
        }
        if (obj === '') { return isEdit ? null : undefined; }
        if (obj === null || obj === undefined) { return isEdit ? null : undefined; }
        return obj;
    }

    onSubmitStockTransfer(isSubmit: boolean = false) {
        if (this.stockTransferForm.invalid || this.lines.length === 0) return;
        const fromLocation = this.stockTransferForm.get('fromLocationId')?.value || null;
        const toLocation = this.stockTransferForm.get('toLocationId')?.value || null;
        if (fromLocation && toLocation && fromLocation === toLocation) {
            this.utilityService.showWarn(this.t('errorMessages.sameFromToLocation', 'From Location and To Location cannot be the same.'));
            return;
        }
        for (let i = 0; i < this.lines.length; i++) {
            const row = this.lines.at(i).value;
            if (this.isSerialRequired({ value: row }) && (!row.serialNo || !Array.isArray(row.serialNo) || row.serialNo.length === 0)) {
                this.utilityService.showWarn(this.t('errorMessages.addSerialNumbers', 'Please add serial numbers for all required items before submitting.'));
                return;
            }
        }
        const formValue = { ...this.stockTransferForm.value };
        if (formValue.stockTransferDate) {
            formValue.stockTransferDate = this.formatDateToISO(formValue.stockTransferDate);
        }
        // Strip UI-only label fields before sending to API
        const cleanedLines = this.lines.value.map((line: any) => {
            const { serialNumber, itemLabel, itemSubGroupLabel, stockStatusLabel, inventoryStatusLabel, ...rest } = line;
            return rest;
        });
        let payload: any = { ...formValue, lines: cleanedLines };
        if (isSubmit) { payload.submit = true; }
        const id = (window as any).history.state?.info?.initialValue?.id;
        payload = this.cleanPayload(payload, id);
        const action$ = this.isEditMode && id
            ? this.stockService.updateStockTransfer(id, payload)
            : this.stockService.addStockTransfer(payload);
        action$.subscribe({
            next: (res: any) => {
                this.utilityService.showSuccess(res?.message);
                this.router.navigate(['/inventory/stock-transfer/generate-stn']);
            },
            error: (err: any) => { this.utilityService.showError(err?.message); }
        });
    }

    private formatDateToISO(date: any): string {
        if (!date) return '';
        if (typeof date === 'string' && date.includes('T')) return date;
        if (date instanceof Date) return date.toISOString();
        try { return new Date(date).toISOString(); } catch { return ''; }
    }

    isDispatchSubmitDialogVisible = false;
    isReceiveSubmitDialogVisible = false;
    isReceiveSerialMismatchDialogVisible = false;
    mismatchedSerialsList: Array<{ itemLabel: string; serials: string[]; dispatchedSerials: string[] }> = [];

    onDispatchStockTransfer(isSubmit: boolean = false) {
        const info = (window as any).history.state?.info;
        const uiLines = this.lines.value;
        for (let i = 0; i < this.lines.length; i++) {
            const row = this.lines.at(i).value;
            const dispQty = row.dispatchedQty != null && row.dispatchedQty !== '' ? Number(row.dispatchedQty) : 0;
            if (dispQty <= 0) {
                this.utilityService.showWarn(this.t('errorMessages.enterValidQty', `Row ${i + 1}: Please enter a valid Dispatch Qty.`));
                return;
            }
            const reqQty = row.requestedQty != null && row.requestedQty !== '' ? Number(row.requestedQty) : 0;
            if (reqQty > 0 && dispQty > reqQty) {
                this.utilityService.showWarn(
                    this.t('errorMessages.dispatchQtyExceedsRequested', `Row ${i + 1}: Dispatch Qty cannot be greater than Requested Qty.`));
                return;
            }
            if (this.isSerialRequired(row)) {
                if (!row.serialNo || !Array.isArray(row.serialNo) || row.serialNo.length === 0) {
                    this.utilityService.showWarn(this.t('errorMessages.addSerialNumbers', `Row ${i + 1}: Please add serial numbers before dispatching.`));
                    return;
                }
                if (row.serialNo.length !== dispQty) {
                    this.utilityService.showWarn(this.t('errorMessages.serialCountMismatch', `Row ${i + 1}: Serial numbers count (${row.serialNo.length}) must match Dispatch Qty (${dispQty}).`));
                    return;
                }
            }
        }
        // Build lines payload directly from the form (which was fetched from API and has proper line IDs)
        const originalLines = info?.initialValue?.lines || [];
        const cleanedLines = uiLines.map((line: any, idx: number) => {
            const {
                serialNumber, itemLabel, itemSubGroupLabel, stockStatusLabel,
                inventoryStatusLabel, internalStockSerial, dispatchedSerialNo, ...rest
            } = line;
            const lineId = line.id || originalLines[idx]?.id || originalLines.find((ol: any) => ol.itemId === line.itemId)?.id || undefined;
            return {
                ...rest,
                ...(lineId ? { id: lineId } : {}),
                dispatchedQty: rest.dispatchedQty != null ? Number(rest.dispatchedQty) : null,
                serialNo: Array.isArray(rest.serialNo) ? rest.serialNo : []
            };
        });
        const payload: any = {
            dispatchDate: this.formatDateToISO(this.dispatchDate ?? new Date()),
            lines: cleanedLines
        };
        const id = info?.initialValue?.id;
        if (!id) return;
        this.stockService.dispatchStockTransfer(id, payload).subscribe({
            next: (res: any) => {
                this.utilityService.showSuccess(res?.message);
                this.isDispatchSubmitDialogVisible = false;
                this.router.navigate(['/inventory/stock-transfer/dispatch-stn']);
            },
            error: (err: any) => { this.utilityService.showError(err?.message); }
        });
    }

    getMismatchedSerialsForLine(line: any): string[] {
        if (!this.isReceive) return [];
        const val = line?.value || line;
        if (!val) return [];
        const enteredSerials: string[] = Array.isArray(val.serialNo) ? val.serialNo.map((s: any) => String(s).trim()) : [];
        if (enteredSerials.length === 0) return [];
        let dispatchedSerials: string[] = [];
        if (Array.isArray(val.dispatchedSerialNo) && val.dispatchedSerialNo.length > 0) {
            dispatchedSerials = val.dispatchedSerialNo.map((s: any) => String(typeof s === 'object' ? s.serialNo : s).trim());
        } else if (Array.isArray(val.internalStockSerial) && val.internalStockSerial.length > 0) {
            dispatchedSerials = val.internalStockSerial.map((s: any) => String(typeof s === 'object' ? s.serialNo : s).trim());
        }
        return enteredSerials.filter(s => s && !dispatchedSerials.includes(s));
    }

    onReceiveStockTransfer(isSubmit: boolean = false, skipMismatchCheck: boolean = false) {
        const info = (window as any).history.state?.info;
        const originalLines = info?.initialValue?.lines || [];
        const uiLines = this.lines.value;
        const toStoreId = this.stockTransferForm.get('toStoreId')?.value;
        if (!toStoreId) {
            this.utilityService.showWarn(this.t('errorMessages.selectToStore', 'Please select a To Store before receiving.'));
            return;
        }
        for (let i = 0; i < this.lines.length; i++) {
            const row = this.lines.at(i).value;
            const dispQty = row.dispatchedQty != null && row.dispatchedQty !== '' ? Number(row.dispatchedQty) : 0;
            const recvQty = row.receivedQty != null && row.receivedQty !== '' ? Number(row.receivedQty) : 0;
            if (recvQty <= 0) {
                this.utilityService.showWarn(this.t('errorMessages.enterValidQty', `Row ${i + 1}: Please enter a valid Receive Qty.`));
                return;
            }
            if (dispQty > 0 && recvQty > dispQty) {
                this.utilityService.showWarn(
                    this.t('errorMessages.receivedQtyExceedsDispatched', `Row ${i + 1}: Received Qty cannot be greater than Dispatched Qty.`));
                return;
            }
            if (this.isSerialRequired({ value: row }) && (!row.serialNo || !Array.isArray(row.serialNo) || row.serialNo.length === 0)) {
                this.utilityService.showWarn(this.t('errorMessages.addSerialNumbers', 'Please add serial numbers for all required items before submitting.'));
                return;
            }
        }
        if (!skipMismatchCheck) {
            const mismatches: Array<{ itemLabel: string; serials: string[]; dispatchedSerials: string[] }> = [];
            for (let i = 0; i < this.lines.length; i++) {
                const row = this.lines.at(i).value;
                const notInDispatch = this.getMismatchedSerialsForLine(this.lines.at(i));
                if (notInDispatch.length > 0) {
                    let dispatchedSerials: string[] = [];
                    if (Array.isArray(row.dispatchedSerialNo) && row.dispatchedSerialNo.length > 0) {
                        dispatchedSerials = row.dispatchedSerialNo.map((s: any) => String(typeof s === 'object' ? s.serialNo : s).trim());
                    } else if (Array.isArray(row.internalStockSerial) && row.internalStockSerial.length > 0) {
                        dispatchedSerials = row.internalStockSerial.map((s: any) => String(typeof s === 'object' ? s.serialNo : s).trim());
                    }
                    const itemLabel = row.itemLabel || `Item #${i + 1}`;
                    mismatches.push({ itemLabel, serials: notInDispatch, dispatchedSerials });
                }
            }
            if (mismatches.length > 0) {
                this.mismatchedSerialsList = mismatches;
                this.isReceiveSerialMismatchDialogVisible = true;
                return;
            }
        }
        this.isReceiveSerialMismatchDialogVisible = false;
        let cleanedLines: any[] = [];
        if (originalLines && originalLines.length > 0) {
            cleanedLines = originalLines.map((line: any) => {
                const { item, stockStatus, itemSubGroup, internalStockSerial, ...rest } = line;
                const match = uiLines.find((uiLine: any) => uiLine.itemId === rest.itemId && uiLine.stockStatusId === rest.stockStatusId);
                return match ? { ...rest, receivedQty: match.receivedQty, serialNo: Array.isArray(match.serialNo) ? match.serialNo : [] } : rest;
            });
        } else {
            cleanedLines = uiLines.map((line: any) => {
                const { item, stockStatus, itemSubGroup, internalStockSerial, itemLabel, serialNumber, dispatchedSerialNo, itemSubGroupLabel, stockStatusLabel, inventoryStatusLabel, ...rest } = line;
                return { ...rest, serialNo: Array.isArray(rest.serialNo) ? rest.serialNo : [] };
            });
        }
        const payload: any = {
            receiveDate: this.formatDateToISO(this.receiveDate ?? new Date()),
            toStoreId,
            lines: cleanedLines.map((l: any) => ({ ...l, toStoreId: l.toStoreId || toStoreId }))
        };
        const id = info?.initialValue?.id;
        if (!id) return;
        this.stockService.receiveStockTransfer(id, payload).subscribe({
            next: (res: any) => {
                this.utilityService.showSuccess(res?.message);
                this.isReceiveSubmitDialogVisible = false;
                this.router.navigate(['/inventory/stock-transfer/receive-stn']);
            },
            error: (err: any) => { this.utilityService.showError(err?.message); }
        });
    }

    confirmReceiveWithMismatch(): void {
        this.onReceiveStockTransfer(false, true);
    }

    isSerialRequired(row: any): boolean {
        if (!row) return false;
        const val = row.value ?? row;
        return val.serialNumber === true || val.item?.serialNumber === true;
    }

    openSerialDialog(rowIndex: number) {
        const row = this.lines.at(rowIndex);
        if (this.isDispatch) {
            this.serialQty = Number(row.get('dispatchedQty')?.value) || 0;
        } else if (this.isReceive) {
            this.serialQty = Number(row.get('receivedQty')?.value) || 0;
        } else {
            this.serialQty = Number(row.get('requestedQty')?.value) || 0;
        }
        if (!this.serialQty || this.serialQty < 1) {
            this.utilityService.showWarn(this.t('errorMessages.enterValidQty', 'Enter a valid Qty first.'));
            return;
        }
        this.serialRowIndex = rowIndex;
        const serials = row.get('serialNo')?.value || [];
        this.initialSerials = Array.isArray(serials) ? serials.map((s: any) => String(s)) : [];
        this.serialDialogVisible = true;
    }

    saveSerials(serials: string[]) {
        if (this.serialRowIndex !== null) {
            this.lines.at(this.serialRowIndex).patchValue({ serialNo: serials });
            this.updateLinesTableData();
        }
        this.closeSerialDialog();
    }

    closeSerialDialog() {
        this.serialDialogVisible = false;
        this.serialRowIndex = null;
        this.serialQty = 0;
        this.initialSerials = [];
    }

    toggleTabularVisibility(fieldName: string): void {
        this.tabularVisibility[fieldName] = !this.tabularVisibility[fieldName];
    }

    /** Returns the FormGroup at the original index stored in the view-model row */
    getLineControl(item: any): FormGroup {
        if (item?.control) {
            return item.control;
        }
        const idx = item?._idx !== undefined ? item._idx : 0;
        return this.lines.at(idx) as FormGroup;
    }

    /**
     * Validates dispatch/receive qty for a single row on blur.
     * Called after user finishes editing a qty cell so warnings
     * are shown once (not on every keystroke).
     */
    validateDispatchQty(rowIndex: number): void {
        const row = this.lines.at(rowIndex);
        if (!row) return;
        const requestedQtyRaw = row.get('requestedQty')?.value;
        const dispatchedQtyRaw = row.get('dispatchedQty')?.value;
        const receivedQtyRaw = row.get('receivedQty')?.value;
        const requestedQty = requestedQtyRaw != null && requestedQtyRaw !== '' ? Number(requestedQtyRaw) : null;
        const dispatchedQty = dispatchedQtyRaw != null && dispatchedQtyRaw !== '' ? Number(dispatchedQtyRaw) : null;
        const receivedQty = receivedQtyRaw != null && receivedQtyRaw !== '' ? Number(receivedQtyRaw) : null;

        if (dispatchedQty !== null && !isNaN(dispatchedQty) &&
            requestedQty !== null && !isNaN(requestedQty) &&
            requestedQty > 0 && dispatchedQty > requestedQty) {
            this.utilityService.showWarn(
                this.t('errorMessages.dispatchQtyExceedsRequested', `Row ${rowIndex + 1}: Dispatch Qty cannot be greater than Requested Qty.`));
        }

        if (receivedQty !== null && !isNaN(receivedQty) &&
            dispatchedQty !== null && !isNaN(dispatchedQty) &&
            dispatchedQty > 0 && receivedQty > dispatchedQty) {
            this.utilityService.showWarn(
                this.t('errorMessages.receivedQtyExceedsDispatched', `Row ${rowIndex + 1}: Received Qty cannot be greater than Dispatched Qty.`));
        }
        this.updateLinesTableData();
    }

    /** Text input handler for normal text field entering dispatch qty */
    onDispatchQtyInput(event: Event, row: any): void {
        const input = event.target as HTMLInputElement;
        if (!input) return;
        const cleanValue = input.value.replace(/[^0-9]/g, '');
        if (cleanValue !== input.value) {
            input.value = cleanValue;
        }
        const numericValue = cleanValue !== '' ? Number(cleanValue) : null;
        this.getLineControl(row).get('dispatchedQty')?.setValue(numericValue, { emitEvent: false });
    }

    /** Text input handler for normal text field entering receive qty */
    onReceiveQtyInput(event: Event, row: any): void {
        const input = event.target as HTMLInputElement;
        if (!input) return;
        const cleanValue = input.value.replace(/[^0-9]/g, '');
        if (cleanValue !== input.value) {
            input.value = cleanValue;
        }
        const numericValue = cleanValue !== '' ? Number(cleanValue) : null;
        this.getLineControl(row).get('receivedQty')?.setValue(numericValue, { emitEvent: false });
    }
}

