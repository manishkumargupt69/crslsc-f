import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject, OnInit, ChangeDetectorRef, Input, signal, computed, ViewChild, TemplateRef, AfterViewInit, OnDestroy } from '@angular/core';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { FormBuilder, FormGroup, Validators, FormArray, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { FileUploadComponent, FileUploadConfig } from '@/shared/components/file-upload';
import { PreventNegativeNumberDirective } from '@/shared/directives/prevent-negative-number.directive';
import { ConfigService } from '@/pages/master/config/config.service';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { Router } from '@angular/router';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { ApiClientService } from '@/core/api/api-client.service';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { MultiSelectModule } from 'primeng/multiselect';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { ProgressBarModule } from 'primeng/progressbar';
import { DropdownModule } from 'primeng/dropdown';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { primeNgModules } from '@/importPrimeNg';
import { TabViewModule } from 'primeng/tabview';
import { GlobalService } from '@/pages/masterData/global/global.service';
import {
    CITY_ENDPOINTS,
    COMPANY_ENDPOINTS,
    CUSTOMER_ENDPOINTS,
    MATERIAL_ENDPOINTS,
    QUICK_CODE_ENDPOINTS,
    SERVICE_ENDPOINTS,
    SUB_SERVICE_ENDPOINTS,
    UOM_ENDPOINTS,
    VEHICLE_TYPE_ENDPOINTS,
    VENDOR_ENDPOINTS,
    ITEM_WORK_GROUP,
    ITEM_WORK_SUB_GROUP,
    ITEM_SEARCH_ENDPOINTS
} from '@/apiEndPoint';
import { SESSION_KEYS, SessionContextService } from '@/core/session/session-context.service';
import * as ExcelJS from 'exceljs';

import { CreditControlService } from '@/pages/masterData/creditControl/credit-control.service';
import { FleetService } from '@/pages/masterData/fleet/fleet.service';
import { ContractService } from '../../contract.service';
import { AccountService } from '@/pages/masterData/account/account.service';
import { InventoryService } from '@/pages/masterData/inventory/inventory.service';
import { OperationService } from '@/pages/masterData/operation/operation.service';

type DropdownOption = { label: string; value: string; id?: string };

export interface ExcelRow {
    rowNum?: number;
    raw: any;
    errors: string[]; // basic/required errors  shown immediately
    serverErrors: string[]; // backend errors  shown only after Validate clicked
    isValid: boolean; // false if basic errors exist
    serverValid: boolean; // set true/false after API validation
    validated: boolean; // true once this row went through API validation
    selected: boolean;
    editing: boolean; // stays true while user is fixing; cleared only on successful validate
    mapped: any;
}

// -- Typed API result shapes ---------------------------------------------------
interface TransportValidationResult {
    _rowIndex: number;
    service?: string;
    serviceId?: string | null;
    subService?: string;
    subServiceId?: string | null;
    materialGroup?: string | null;
    materialGroupId?: string | null;
    vehicleType?: string;
    vehicleTypeId?: string | null;
    geoType?: string; // no geoTypeId in response  geoType is used as-is
    fromGeoName?: string;
    fromGeoNameId?: string | null;
    fromDeliveryZone?: string; // auto-resolved by backend  returned as string, no ID
    toGeoName?: string;
    toGeoNameId?: string | null;
    toDeliveryZone?: string; // auto-resolved by backend  returned as string, no ID
    transitUom?: string;
    transitUomId?: string | null;
    chargeType?: string;
    chargeTypeId?: string | null;
    rateBasis?: string;
    rateBasisId?: string | null;
    incrementBase?: string;
    incrementBaseId?: string | null;
    includingChargeType?: any[] | string;
    includingChargeTypeIds?: (string | null)[] | null;
}

interface NtValidationResult {
    _rowIndex: number;
    service?: string;
    serviceId?: string | null;
    subService?: string;
    subServiceId?: string | null;
    materialGroup?: string | null;
    materialGroupId?: string | null;
    geoType?: string; // no geoTypeId in response  geoType is used as-is
    GeoName?: string;
    GeoNameId?: string | null;
    deliveryZone?: string; // auto-resolved by backend  returned as string, no ID
    chargeType?: string;
    chargeTypeId?: string | null;
    rateBasis?: string;
    rateBasisId?: string | null;
    incrementBase?: string;
    incrementBaseId?: string | null;
    includingChargeType?: any[] | string;
    includingChargeTypeIds?: (string | null)[] | null;
}

@Component({
    selector: 'app-contract-form',
    standalone: true,
    imports: [
        PreventNegativeNumberDirective,
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        DropdownModule,
        FileUploadComponent,
        CardModule,
        ButtonModule,
        InputTextModule,
        TextareaModule,
        InputNumberModule,
        SelectModule,
        DatePickerModule,
        CheckboxModule,
        MultiSelectModule,
        ConfirmDialogModule,
        ToastModule,
        TooltipModule,
        ProgressBarModule,
        MultiSelectModule,
        TableModule,
        DialogModule,
        primeNgModules,
        LazyDropdownComponent,
        TabViewModule,
        SortableFilterTableComponent
    ],
    templateUrl: './contract-form.component.html',
    styleUrls: ['./contract-form.component.scss']
})
export class ContractFormComponent implements OnInit, AfterViewInit, OnDestroy {
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);

    private chargeTypeSearch$ = new Subject<string>();
    chargeTypePage = 1;
    chargeTypeLimit = 20;
    chargeTypeHasMore = true;
    chargeTypeLoading = false;
    currentChargeTypeQuery = '';
    private boundChargeTypeScrollHandler: ((e: Event) => void) | null = null;

    // ── Generic sortable+filterable table column definitions ────────────────
    /** Column definitions for the Transport Rate Chart table (inline-row edit mode). */
    readonly transportColumns: SortableFilterColumn[] = [
        { key: 'serviceId', header: this.t('label.service', 'Service'), minWidth: '11rem', getValue: (row) => this.getServiceLabel(row.get?.('serviceId')?.value ?? row?.serviceId) || '—' },
        { key: 'subServiceId', header: this.t('label.subService', 'Sub Service'), minWidth: '11rem', getValue: (row) => this.getSubServiceLabel(row.get?.('subServiceId')?.value ?? row?.subServiceId) || '—' },
        { key: 'materialGroup', header: this.t('label.materialGroup', 'Material Group'), minWidth: '11rem', getValue: (row) => this.getMaterialTypeLabel(row.get?.('materialGroup')?.value ?? row?.materialGroup) || '—' },
        { key: 'vehicleTypeId', header: this.t('label.vehicleType', 'Vehicle Type'), minWidth: '11rem', getValue: (row) => this.getVehicleTypeLabel(row.get?.('vehicleTypeId')?.value ?? row?.vehicleTypeId) || '—' },
        {
            key: 'fromGeoType',
            header: this.t('label.fromGeoType', 'From Geo Type'),
            minWidth: '9rem',
            getValue: (row) => this.getGeoTypeLabel(row.get?.('fromGeoType')?.value ?? row?.fromGeoType ?? row.get?.('geoType')?.value ?? row?.geoType) || '—'
        },
        { key: 'fromGeoName', header: this.t('label.fromGeoName', 'From Geo Name'), minWidth: '11rem', getValue: (row) => (row.get?.('fromGeoName')?.value ?? row?.fromGeoName) || '—' },
        { key: 'toGeoType', header: this.t('label.toGeoType', 'To Geo Type'), minWidth: '9rem', getValue: (row) => this.getGeoTypeLabel(row.get?.('toGeoType')?.value ?? row?.toGeoType ?? row.get?.('geoType')?.value ?? row?.geoType) || '—' },
        { key: 'toGeoName', header: this.t('label.toGeoName', 'To Geo Name'), minWidth: '11rem', getValue: (row) => (row.get?.('toGeoName')?.value ?? row?.toGeoName) || '—' },
        { key: 'km', header: this.t('label.kms', 'KMs'), minWidth: '7rem', align: 'right', wrap: false, getValue: (row) => row.get?.('km')?.value ?? row?.km ?? '—' },
        { key: 'transitUom', header: this.t('label.transitUom', 'Transit UOM'), minWidth: '9rem', getValue: (row) => this.getOptionLabel(row.get?.('transitUom')?.value ?? row?.transitUom, this.transitUom) || '—' },
        { key: 'transitTime', header: this.t('label.transitTime', 'Transit Time'), minWidth: '7rem', align: 'right', wrap: false, getValue: (row) => row.get?.('transitTime')?.value ?? row?.transitTime ?? '—' },
        { key: 'startDate', header: this.t('label.startDate', 'Start Date'), minWidth: '11.5rem', wrap: false, getValue: (row) => this.formatDisplayDate(row.get?.('startDate')?.value ?? row?.startDate) || '—' },
        { key: 'endDate', header: this.t('label.endDate', 'End Date'), minWidth: '11.5rem', wrap: false, getValue: (row) => this.formatDisplayDate(row.get?.('endDate')?.value ?? row?.endDate) || '—' },
        { key: 'freightRate', header: this.t('label.rate', 'Rate'), minWidth: '7rem', align: 'right', wrap: false, getValue: (row) => row.get?.('freightRate')?.value ?? row?.freightRate ?? '—' },
        { key: 'rateBasisCode', header: this.t('label.rateBasis', 'Rate Basis'), minWidth: '9rem', getValue: (row) => this.getOptionLabel(row.get?.('rateBasisCode')?.value ?? row?.rateBasisCode, this.rateBasisCodeOptions) || '—' },
        { key: 'rateBasisUom', header: this.t('label.rateBasisUom', 'Rate Basis UOM'), minWidth: '9rem', getValue: (row) => this.getOptionLabel(row.get?.('rateBasisUom')?.value ?? row?.rateBasisUom, this.rateBasisUomOptions) || '—' },
        { key: 'baseValue', header: this.t('label.baseValue', 'Base Value'), minWidth: '7rem', align: 'right', wrap: false, getValue: (row) => row.get?.('baseValue')?.value ?? row?.baseValue ?? '—' },
        { key: 'incrementRate', header: this.t('label.incrementRate', 'Increment Rate'), minWidth: '8rem', align: 'right', wrap: false, getValue: (row) => row.get?.('incrementRate')?.value ?? row?.incrementRate ?? '—' },
        { key: 'chargeTypeId', header: this.t('label.chargeType', 'Charge Type'), minWidth: '12rem', getValue: (row) => this.getChargeTypeLabel(row.get?.('chargeTypeId')?.value ?? row?.chargeTypeId) || '—' },
        {
            key: 'includingChargeType',
            header: this.t('label.includingChargeType', 'Services Included'),
            minWidth: '13rem',
            getValue: (row) => this.getIncludingChargeTypeLabel(row.get?.('includingChargeType')?.value ?? row?.includingChargeType) || '—'
        },
        { key: 'reverse', header: this.t('label.reverse', 'Reverse'), minWidth: '7rem', getValue: (row) => ((row.get?.('reverse')?.value ?? row?.reverse) ? 'Yes' : 'No') }
    ];

    /** Column definitions for the Non-Transport Rate Chart table. */
    readonly ntColumns: SortableFilterColumn[] = [
        { key: 'serviceId', header: this.t('label.service', 'Service'), minWidth: '11rem', getValue: (row) => this.getServiceLabel(row.get?.('serviceId')?.value ?? row?.serviceId) || '—' },
        { key: 'subServiceId', header: this.t('label.subService', 'Sub Service'), minWidth: '11rem', getValue: (row) => this.getSubServiceLabel(row.get?.('subServiceId')?.value ?? row?.subServiceId) || '—' },

        { key: 'geoType', header: this.t('label.geoType', 'Geo Type'), minWidth: '9rem', getValue: (row) => this.getGeoTypeLabel(row.get?.('geoType')?.value ?? row?.geoType) || '—' },
        { key: 'GeoName', header: this.t('label.geoName', 'Geo Name'), minWidth: '11rem', getValue: (row) => (row.get?.('GeoName')?.value ?? row?.GeoName) || '—' },
        { key: 'startDate', header: this.t('label.startDate', 'Start Date'), minWidth: '11.5rem', wrap: false, getValue: (row) => this.formatDisplayDate(row.get?.('startDate')?.value ?? row?.startDate) || '—' },
        { key: 'endDate', header: this.t('label.endDate', 'End Date'), minWidth: '11.5rem', wrap: false, getValue: (row) => this.formatDisplayDate(row.get?.('endDate')?.value ?? row?.endDate) || '—' },
        { key: 'rateBasisCode', header: this.t('label.rateBasis', 'Rate Basis'), minWidth: '9rem', getValue: (row) => this.getOptionLabel(row.get?.('rateBasisCode')?.value ?? row?.rateBasisCode, this.rateBasisCodeOptions) || '—' },
        { key: 'rateBasisUom', header: this.t('label.rateBasisUom', 'Rate Basis UOM'), minWidth: '9rem', getValue: (row) => this.getOptionLabel(row.get?.('rateBasisUom')?.value ?? row?.rateBasisUom, this.rateBasisUomOptions) || '—' },
        { key: 'freightRate', header: this.t('label.rate', 'Rate'), minWidth: '7rem', align: 'right', wrap: false, getValue: (row) => row.get?.('freightRate')?.value ?? row?.freightRate ?? '—' },
        { key: 'baseValue', header: this.t('label.baseValue', 'Base Value'), minWidth: '7rem', align: 'right', wrap: false, getValue: (row) => row.get?.('baseValue')?.value ?? row?.baseValue ?? '—' },
        { key: 'incrementRate', header: this.t('label.incrementRate', 'Increment Rate'), minWidth: '8rem', align: 'right', wrap: false, getValue: (row) => row.get?.('incrementRate')?.value ?? row?.incrementRate ?? '—' },
        { key: 'chargeTypeId', header: this.t('label.chargeType', 'Charge Type'), minWidth: '12rem', getValue: (row) => this.getChargeTypeLabel(row.get?.('chargeTypeId')?.value ?? row?.chargeTypeId) || '—' },
        {
            key: 'includingChargeType',
            header: this.t('label.includingChargeType', 'Including Charge Type'),
            minWidth: '12rem',
            getValue: (row) => this.getIncludingChargeTypeLabel(row.get?.('includingChargeType')?.value ?? row?.includingChargeType) || '—'
        },
        { key: 'reverse', header: this.t('label.reverse', 'Reverse'), minWidth: '7rem', getValue: (row) => ((row.get?.('reverse')?.value ?? row?.reverse) ? 'Yes' : 'No') }
    ];

    /** Column definitions for the Labour Rate Chart table. */
    readonly labourColumns: SortableFilterColumn[] = [
        { key: 'geoType', header: this.t('label.geoType', 'Geo Type'), minWidth: '9rem', getValue: (row) => this.getGeoTypeLabel(row.get?.('geoType')?.value ?? row?.geoType) || '—' },
        { key: 'GeoName', header: this.t('label.geoName', 'Geo Name'), minWidth: '11rem', getValue: (row) => (row.get?.('GeoName')?.value ?? row?.GeoName) || '—' },
        { key: 'workSubGroupId', header: this.t('label.workGroup', 'Work Group'), minWidth: '11rem', getValue: (row) => this.getWorkGroupLabel(row.get?.('workSubGroupId')?.value ?? row?.workSubGroupId) || '—' },
        { key: 'workItemId', header: this.t('label.workItem', 'Work Item'), minWidth: '11rem', getValue: (row) => this.getWorkItemLabel(row.get?.('workItemId')?.value ?? row?.workItemId) || '—' },
        { key: 'rate', header: this.t('label.rate', 'Rate'), minWidth: '7rem', align: 'right', wrap: false, getValue: (row) => row.get?.('rate')?.value ?? row?.rate ?? '—' },
        { key: 'startDate', header: this.t('label.startDate', 'Start Date'), minWidth: '11.5rem', wrap: false, getValue: (row) => this.formatDisplayDate(row.get?.('startDate')?.value ?? row?.startDate) || '—' },
        { key: 'endDate', header: this.t('label.endDate', 'End Date'), minWidth: '11.5rem', wrap: false, getValue: (row) => this.formatDisplayDate(row.get?.('endDate')?.value ?? row?.endDate) || '—' }
    ];

    /** Column definitions for the Diesel table (inline-row edit mode). */
    readonly dieselColumns: SortableFilterColumn[] = [
        { key: 'baseValue', header: this.t('label.baseValue', 'Base Value'), minWidth: '10rem', getValue: (row) => row.get?.('baseValue')?.value ?? row?.baseValue ?? '—' },
        { key: 'baseDate', header: this.t('label.baseDate', 'Base Date'), minWidth: '11rem', getValue: (row) => this.formatDisplayDate(row.get?.('baseDate')?.value ?? row?.baseDate) || '—' },
        { key: 'fuelPercentageOfFreight', header: this.t('label.fuelPercentageOfFreight', 'Fuel Percentage Of Freight'), minWidth: '14rem', getValue: (row) => row.get?.('fuelPercentageOfFreight')?.value ?? row?.fuelPercentageOfFreight ?? '—' },
        { key: 'fuelChangePercentage', header: this.t('label.fuelChangePercentage', 'Fuel Change Percentage'), minWidth: '13rem', getValue: (row) => row.get?.('fuelChangePercentage')?.value ?? row?.fuelChangePercentage ?? '—' },
        { key: 'fuelCity', header: this.t('label.fuelCity', 'Fuel City'), minWidth: '12rem', getValue: (row) => this.getFuelCityLabel(row.get?.('fuelCity')?.value ?? row?.fuelCity) || '—' }
    ];

    /** Column definitions for the Exception table (inline-row edit mode). */
    readonly exceptionColumns: SortableFilterColumn[] = [
        { key: 'zoneTypeId', header: this.t('label.zoneType', 'Zone Type'), minWidth: '12rem', getValue: (row) => this.getZoneTypeLabel(row.get?.('zoneTypeId')?.value ?? row?.zoneTypeId) || '—' },
        { key: 'geoType', header: this.t('label.geoType', 'Geo Type'), minWidth: '12rem', getValue: (row) => this.getExceptionGeoTypeLabel(row.get?.('geoType')?.value ?? row?.geoType) || '—' },
        { key: 'areaName', header: this.t('label.areaName', 'Area Name'), minWidth: '14rem', getValue: (row) => this.getExceptionAreaNameLabel(row.get?.('areaName')?.value ?? row?.areaName) || '—' },
        { key: 'additionDays', header: this.t('label.additionalDays', 'Additional Days'), minWidth: '10rem', getValue: (row) => row.get?.('additionDays')?.value ?? row?.additionDays ?? '—' },
        { key: 'chargeType', header: this.t('label.chargeType', 'Charge Type'), minWidth: '12rem', getValue: (row) => this.getSlaChargeTypeLabel(row.get?.('chargeType')?.value ?? row?.chargeType) || '—' },
        { key: 'chargeRate', header: this.t('label.chargeRate', 'Charge Rate'), minWidth: '10rem', getValue: (row) => row.get?.('chargeRate')?.value ?? row?.chargeRate ?? '—' },
        { key: 'chargeBasis', header: this.t('label.chargeBasis', 'Charge Basis'), minWidth: '12rem', getValue: (row) => this.getSlaChargeBasisLabel(row.get?.('chargeBasis')?.value ?? row?.chargeBasis) || '—' }
    ];

    // ── Inline row edit — Transport Rate Charts ─────────────────────────────
    /** Set of row indices currently in edit mode (multiple allowed). */
    transportEditingSet = new Set<number>();

    // ── Inline row edit — Non-Transport Rate Charts ─────────────────────────────
    /** Set of row indices currently in edit mode (multiple allowed). */
    ntEditingSet = new Set<number>();

    // ── Inline row edit - Diesel ──────────────
    /** Set of row indices currently in edit mode (multiple allowed). */
    dieselEditingSet = new Set<number>();

    /** Tracks which Exception rows are actively being edited. */
    exceptionEditingSet = new Set<number>();

    /** Per-row local state for TRC. */
    private _trcRowOpts = new Map<
        number,
        {
            subServiceIdOptions: any[];
            fromGeoNameOptions: any[];
            toGeoNameOptions: any[];
        }
    >();

    private _labourRowOpts = new Map<
        number,
        {
            geoNameOptions: any[];
            workItemPayload: any;
            geoEndpoint: string;
            geoPayload: any;
        }
    >();

    private _ensureLabourRowOpts(i: number) {
        if (!this._labourRowOpts.has(i)) {
            this._labourRowOpts.set(i, {
                geoNameOptions: [],
                workItemPayload: { sortBy: 'createdAt', sortOrder: 'desc', select: { id: true, nameCode: true, itemId: true, workSubGroupId: true } },
                geoEndpoint: '',
                geoPayload: {}
            });
        }
    }

    getLabourRowGeoNameOptions(i: number): any[] {
        return this._labourRowOpts.get(i)?.geoNameOptions ?? [];
    }

    getLabourRowGeoEndpoint(i: number): string {
        return this._labourRowOpts.get(i)?.geoEndpoint ?? '';
    }

    getLabourRowGeoPayload(i: number): any {
        return this._labourRowOpts.get(i)?.geoPayload ?? {};
    }

    getLabourRowWorkItemPayload(i: number): any {
        return this._labourRowOpts.get(i)?.workItemPayload ?? { sortBy: 'createdAt', sortOrder: 'desc', select: { id: true, nameCode: true, itemId: true, workSubGroupId: true } };
    }

    /** Per-row dropdown option cache. Keyed by FormArray index.
     *  Avoids shared option arrays clashing when multiple rows are being edited. */
    private _transportRowOpts = new Map<
        number,
        {
            subServiceIdOptions: any[];
            fromGeoNameOptions: any[];
            toGeoNameOptions: any[];
        }
    >();

    /** Stores row-specific area name options for Exceptions to prevent interference across rows. */
    private _exceptionRowOpts = new Map<
        number,
        {
            areaNameOptions: any[];
        }
    >();

    /** Initialise (or reset) per-row option slot. */
    private _initRowOpts(i: number): void {
        if (!this._transportRowOpts.has(i)) {
            this._transportRowOpts.set(i, { subServiceIdOptions: [], fromGeoNameOptions: [], toGeoNameOptions: [] });
        }
    }

    private _ntRowOpts = new Map<
        number,
        {
            subServiceIdOptions: any[];
            geoNameOptions: any[];
        }
    >();

    private _initNtRowOpts(i: number): void {
        if (!this._ntRowOpts.has(i)) {
            this._ntRowOpts.set(i, { subServiceIdOptions: [], geoNameOptions: [] });
        }
    }

    /** Initialise (or reset) per-row exception option slot. */
    private _updateExceptionsSignal() {
        this.exceptionsData.set([...this.exception.controls]);
        this.cdr.markForCheck();
    }

    private _initExceptionRowOpts(index: number) {
        if (!this._exceptionRowOpts.has(index)) {
            this._exceptionRowOpts.set(index, { areaNameOptions: [] });
        }
    }

    /** Retrieve per-row sub-service options, fallback to component-level. */
    getRowSubServiceOptions(i: number): any[] {
        return this._transportRowOpts.get(i)?.subServiceIdOptions ?? this.subServiceIdOptions;
    }
    /** Retrieve per-row fromGeoName options. */
    getRowFromGeoOptions(i: number): any[] {
        return this._transportRowOpts.get(i)?.fromGeoNameOptions ?? [];
    }
    /** Retrieve per-row toGeoName options. */
    getRowToGeoOptions(i: number): any[] {
        return this._transportRowOpts.get(i)?.toGeoNameOptions ?? [];
    }
    /** Retrieve per-row NT sub-service options. */
    getNtRowSubServiceOptions(i: number): any[] {
        return this._ntRowOpts.get(i)?.subServiceIdOptions ?? this.ntSubServiceIdOptions;
    }
    /** Retrieve per-row NT geoName options. */
    getNtRowGeoNameOptions(i: number): any[] {
        return this._ntRowOpts.get(i)?.geoNameOptions ?? [];
    }

    // ── ViewChild cell templates (wired in ngAfterViewInit) ─────────────────
    @ViewChild('trcServiceCol') trcServiceCol!: TemplateRef<any>;
    @ViewChild('trcSubServiceCol') trcSubServiceCol!: TemplateRef<any>;
    @ViewChild('trcMaterialGroupCol') trcMaterialGroupCol!: TemplateRef<any>;
    @ViewChild('trcVehicleTypeCol') trcVehicleTypeCol!: TemplateRef<any>;
    @ViewChild('trcFromGeoTypeCol') trcFromGeoTypeCol!: TemplateRef<any>;
    @ViewChild('trcFromGeoNameCol') trcFromGeoNameCol!: TemplateRef<any>;
    @ViewChild('trcToGeoTypeCol') trcToGeoTypeCol!: TemplateRef<any>;
    @ViewChild('trcToGeoNameCol') trcToGeoNameCol!: TemplateRef<any>;
    @ViewChild('trcKmCol') trcKmCol!: TemplateRef<any>;
    @ViewChild('trcTransitUomCol') trcTransitUomCol!: TemplateRef<any>;
    @ViewChild('trcTransitTimeCol') trcTransitTimeCol!: TemplateRef<any>;
    @ViewChild('trcStartDateCol') trcStartDateCol!: TemplateRef<any>;
    @ViewChild('trcEndDateCol') trcEndDateCol!: TemplateRef<any>;
    @ViewChild('trcFreightRateCol') trcFreightRateCol!: TemplateRef<any>;
    @ViewChild('trcRateBasisCol') trcRateBasisCol!: TemplateRef<any>;
    @ViewChild('trcRateBasisUomCol') trcRateBasisUomCol!: TemplateRef<any>;
    @ViewChild('trcBaseValueCol') trcBaseValueCol!: TemplateRef<any>;
    @ViewChild('trcIncrementRateCol') trcIncrementRateCol!: TemplateRef<any>;
    @ViewChild('trcChargeTypeCol') trcChargeTypeCol!: TemplateRef<any>;
    @ViewChild('trcIncludingChargeCol') trcIncludingChargeCol!: TemplateRef<any>;
    @ViewChild('trcBaseUomCol') trcBaseUomCol!: TemplateRef<any>;
    @ViewChild('trcReverseCol') trcReverseCol!: TemplateRef<any>;

    @ViewChild('ntServiceCol') ntServiceCol!: TemplateRef<any>;
    @ViewChild('ntSubServiceCol') ntSubServiceCol!: TemplateRef<any>;

    @ViewChild('ntGeoTypeCol') ntGeoTypeCol!: TemplateRef<any>;
    @ViewChild('ntGeoNameCol') ntGeoNameCol!: TemplateRef<any>;
    @ViewChild('ntStartDateCol') ntStartDateCol!: TemplateRef<any>;
    @ViewChild('ntEndDateCol') ntEndDateCol!: TemplateRef<any>;
    @ViewChild('ntRateBasisCol') ntRateBasisCol!: TemplateRef<any>;
    @ViewChild('ntRateBasisUomCol') ntRateBasisUomCol!: TemplateRef<any>;
    @ViewChild('ntFreightRateCol') ntFreightRateCol!: TemplateRef<any>;
    @ViewChild('ntBaseValueCol') ntBaseValueCol!: TemplateRef<any>;
    @ViewChild('ntIncrementRateCol') ntIncrementRateCol!: TemplateRef<any>;
    @ViewChild('ntChargeTypeCol') ntChargeTypeCol!: TemplateRef<any>;
    @ViewChild('ntIncludingChargeCol') ntIncludingChargeCol!: TemplateRef<any>;
    @ViewChild('ntReverseCol') ntReverseCol!: TemplateRef<any>;

    @ViewChild('dieselBaseValueCell') dieselBaseValueCell!: TemplateRef<any>;
    @ViewChild('dieselBaseDateCell') dieselBaseDateCell!: TemplateRef<any>;
    @ViewChild('dieselFuelPercentCell') dieselFuelPercentCell!: TemplateRef<any>;
    @ViewChild('dieselFuelChangeCell') dieselFuelChangeCell!: TemplateRef<any>;
    @ViewChild('dieselFuelCityCell') dieselFuelCityCell!: TemplateRef<any>;
    @ViewChild('dieselActionCell') dieselActionCell!: TemplateRef<any>;

    // Labour templates
    @ViewChild('labourGeoTypeCol') labourGeoTypeCol!: TemplateRef<any>;
    @ViewChild('labourGeoNameCol') labourGeoNameCol!: TemplateRef<any>;
    @ViewChild('labourWorkGroupCol') labourWorkGroupCol!: TemplateRef<any>;
    @ViewChild('labourWorkItemCol') labourWorkItemCol!: TemplateRef<any>;
    @ViewChild('labourRateCol') labourRateCol!: TemplateRef<any>;
    @ViewChild('labourStartDateCol') labourStartDateCol!: TemplateRef<any>;
    @ViewChild('labourEndDateCol') labourEndDateCol!: TemplateRef<any>;

    // Exception templates
    @ViewChild('excZoneTypeCell') excZoneTypeCell!: TemplateRef<any>;
    @ViewChild('excGeoTypeCell') excGeoTypeCell!: TemplateRef<any>;
    @ViewChild('excAreaNameCell') excAreaNameCell!: TemplateRef<any>;
    @ViewChild('excAdditionalDaysCell') excAdditionalDaysCell!: TemplateRef<any>;
    @ViewChild('excChargeTypeCell') excChargeTypeCell!: TemplateRef<any>;
    @ViewChild('excChargeRateCell') excChargeRateCell!: TemplateRef<any>;
    @ViewChild('excChargeBasisCell') excChargeBasisCell!: TemplateRef<any>;

    /** Map wired in ngAfterViewInit — fed into [cellTemplates] on the table. */
    transportCellTemplates: { [key: string]: TemplateRef<any> } = {};
    ntCellTemplates: { [key: string]: TemplateRef<any> } = {};
    labourCellTemplates: { [key: string]: TemplateRef<any> } = {};
    dieselCellTemplates: { [key: string]: TemplateRef<any> } = {};
    exceptionCellTemplates: { [key: string]: TemplateRef<any> } = {};

    onTabChange(event: { originalEvent?: Event; index: number }): void {
        if (event.index === 0) {
            // Transport Rate Charts
            this._updateTransportCellTemplates();
            this.rateChartsData.set([...this.rateCharts.controls]);
        } else if (event.index === 1) {
            // Non-Transport Rate Charts
            this._updateNtCellTemplates();
            this._updateNtRateChartsSignal();
        } else if (event.index === 2) {
            // Labour Rate Charts
            this._updateLabourCellTemplates();
            this._updateLabourRatesSignal();
        } else if (event.index === 3) {
            // Diesel
            this._updateDieselsSignal();
        } else if (event.index === 4) {
            // Exceptional Delivery
            this._updateExceptionsSignal();
        }
        this.cdr.markForCheck();
    }

    private _updateTransportCellTemplates(): void {
        this.transportCellTemplates = {
            serviceId: this.trcServiceCol,
            subServiceId: this.trcSubServiceCol,
            materialGroup: this.trcMaterialGroupCol,
            vehicleTypeId: this.trcVehicleTypeCol,
            fromGeoType: this.trcFromGeoTypeCol,
            fromGeoName: this.trcFromGeoNameCol,
            toGeoType: this.trcToGeoTypeCol,
            toGeoName: this.trcToGeoNameCol,
            km: this.trcKmCol,
            transitUom: this.trcTransitUomCol,
            transitTime: this.trcTransitTimeCol,
            startDate: this.trcStartDateCol,
            endDate: this.trcEndDateCol,
            freightRate: this.trcFreightRateCol,
            rateBasisCode: this.trcRateBasisCol,
            rateBasisUom: this.trcRateBasisUomCol,
            baseValue: this.trcBaseValueCol,
            incrementRate: this.trcIncrementRateCol,
            chargeTypeId: this.trcChargeTypeCol,
            baseUom: this.trcBaseUomCol,
            includingChargeType: this.trcIncludingChargeCol,
            reverse: this.trcReverseCol
        };
    }

    private _updateNtCellTemplates(): void {
        this.ntCellTemplates = {
            serviceId: this.ntServiceCol,
            subServiceId: this.ntSubServiceCol,

            geoType: this.ntGeoTypeCol,
            GeoName: this.ntGeoNameCol,
            startDate: this.ntStartDateCol,
            endDate: this.ntEndDateCol,
            rateBasisCode: this.ntRateBasisCol,
            rateBasisUom: this.ntRateBasisUomCol,
            freightRate: this.ntFreightRateCol,
            baseValue: this.ntBaseValueCol,
            incrementRate: this.ntIncrementRateCol,
            chargeTypeId: this.ntChargeTypeCol,
            includingChargeType: this.ntIncludingChargeCol,
            reverse: this.ntReverseCol
        };
    }

    private _updateLabourCellTemplates(): void {
        this.labourCellTemplates = {
            geoType: this.labourGeoTypeCol,
            GeoName: this.labourGeoNameCol,
            workSubGroupId: this.labourWorkGroupCol,
            workItemId: this.labourWorkItemCol,
            rate: this.labourRateCol,
            startDate: this.labourStartDateCol,
            endDate: this.labourEndDateCol
        };
    }

    ngAfterViewInit(): void {
        this._updateTransportCellTemplates();
        this._updateNtCellTemplates();
        this._updateLabourCellTemplates();
        this.dieselCellTemplates = {
            baseValue: this.dieselBaseValueCell,
            baseDate: this.dieselBaseDateCell,
            fuelPercentageOfFreight: this.dieselFuelPercentCell,
            fuelChangePercentage: this.dieselFuelChangeCell,
            fuelCity: this.dieselFuelCityCell
        };
        this.exceptionCellTemplates = {
            zoneTypeId: this.excZoneTypeCell,
            geoType: this.excGeoTypeCell,
            areaName: this.excAreaNameCell,
            additionDays: this.excAdditionalDaysCell,
            chargeType: this.excChargeTypeCell,
            chargeRate: this.excChargeRateCell,
            chargeBasis: this.excChargeBasisCell
        };
        this.cdr.markForCheck();
    }

    // ── Table data views (row FormGroup controls exposed directly) ───────────
    /** Transport rate chart controls — updated explicitly to trigger table CD. */
    readonly rateChartsData = signal<any[]>([]);

    /** Diesel controls — updated explicitly to trigger table CD. */
    readonly dieselsData = signal<any[]>([]);

    /** Helper for template type checking in Diesel table */
    getDieselGroup(index: number): FormGroup {
        return this.diesels.at(index) as FormGroup;
    }

    /** Exception controls - updated explicitly to trigger table CD. */
    readonly exceptionsData = signal<any[]>([]);

    /** Helper for template type checking in Exception table */
    getExceptionGroup(index: number): FormGroup {
        return this.exception.at(index) as FormGroup;
    }

    /** Flat row objects for the non-transport rate chart table. */
    readonly ntRateChartsData = signal<any[]>([]);
    readonly labourRatesData = signal<any[]>([]);

    private _updateNtRateChartsSignal(): void {
        this.ntRateChartsData.set([...this.ntRateCharts.controls]);
    }

    private _updateLabourRatesSignal(): void {
        this.labourRatesData.set([...this.labourRates.controls]);
    }

    isSubmitted: boolean = false;
    contractId: string | null = null;
    private slaServiceLevelCache: Record<string, string> = {};
    private slaKpiCache: Record<string, string> = {};
    dieselUomOptions: any[] = [];

    // ── Signal-backed option arrays + O(1) computed lookup Maps ─────────────────
    // Arrays are exposed via getter/setter pairs that keep a backing Signal in sync.
    // The computed Map only rebuilds when the signal changes, making label lookups
    // O(1) Map.get() instead of O(n) Array.find() on every template render cycle.
    private readonly _mainClauseCodeOptions = signal<any[]>([]);
    private readonly _subClauseCodeOptions = signal<any[]>([]);
    private readonly _chargeTypeOptions = signal<any[]>([]);
    private readonly _serviceIdOptions = signal<any[]>([]);
    private readonly _allSubServices = signal<any[]>([]);
    private readonly _geoTypeOptions = signal<{ label: string; value: string }[]>([]);
    private readonly _zoneTypeOptions = signal<any[]>([]);
    private readonly _transitUom = signal<any[]>([]);
    private readonly _materialGroups = signal<any[]>([]);
    private readonly _dieselCityOptions = signal<any[]>([]);
    private readonly _vehicleTypes = signal<any[]>([]);
    private readonly _typeOptions = signal<any[]>([]);
    private readonly _clauseDetailPeriodOpts = signal<DropdownOption[]>([]);
    private readonly _clauseDetailImpactOpts = signal<DropdownOption[]>([]);

    /** Builds a string→label Map from an options array for O(1) label resolution. */
    private buildLabelMap(options: any[]): Map<string, string> {
        return new Map(options.map((o) => [String(o.value), String(o.label ?? o.name ?? o.value ?? '')]));
    }

    private readonly _mainClauseMap = computed(() => this.buildLabelMap(this._mainClauseCodeOptions()));
    private readonly _subClauseMap = computed(() => this.buildLabelMap(this._subClauseCodeOptions()));
    private readonly _chargeTypeMap = computed(() => this.buildLabelMap(this._chargeTypeOptions()));
    private readonly _serviceIdMap = computed(() => this.buildLabelMap(this._serviceIdOptions()));
    private readonly _allSubServMap = computed(() => this.buildLabelMap(this._allSubServices()));
    private readonly _geoTypeMap = computed(() => this.buildLabelMap(this._geoTypeOptions()));
    private readonly _zoneTypeMap = computed(() => this.buildLabelMap(this._zoneTypeOptions()));
    private readonly _transitUomMap = computed(() => this.buildLabelMap(this._transitUom()));
    private readonly _materialGroupMap = computed(() => this.buildLabelMap(this._materialGroups()));
    private readonly _dieselCityMap = computed(() => this.buildLabelMap(this._dieselCityOptions()));
    private readonly _vehicleTypeMap = computed(() => this.buildLabelMap(this._vehicleTypes()));
    private readonly _typeOptsMap = computed(() => this.buildLabelMap(this._typeOptions()));
    private readonly _periodOptsMap = computed(() => this.buildLabelMap(this._clauseDetailPeriodOpts()));
    private readonly _impactOptsMap = computed(() => this.buildLabelMap(this._clauseDetailImpactOpts()));

    get mainClauseCodeOptions(): any[] {
        return this._mainClauseCodeOptions();
    }
    set mainClauseCodeOptions(v: any[]) {
        this._mainClauseCodeOptions.set(v ?? []);
    }
    get subClauseCodeOptions(): any[] {
        return this._subClauseCodeOptions();
    }
    set subClauseCodeOptions(v: any[]) {
        this._subClauseCodeOptions.set(v ?? []);
    }
    get chargeTypeOptions(): any[] {
        return this._chargeTypeOptions();
    }
    set chargeTypeOptions(v: any[]) {
        this._chargeTypeOptions.set(v ?? []);
    }
    get serviceIdOptions(): any[] {
        return this._serviceIdOptions();
    }
    set serviceIdOptions(v: any[]) {
        this._serviceIdOptions.set(v ?? []);
    }
    get allSubServices(): any[] {
        return this._allSubServices();
    }
    set allSubServices(v: any[]) {
        this._allSubServices.set(v ?? []);
    }
    get geoTypeOptions(): { label: string; value: string }[] {
        return this._geoTypeOptions();
    }
    set geoTypeOptions(v: { label: string; value: string }[]) {
        this._geoTypeOptions.set(v ?? []);
    }
    get zoneTypeOptions(): any[] {
        return this._zoneTypeOptions();
    }
    set zoneTypeOptions(v: any[]) {
        this._zoneTypeOptions.set(v ?? []);
    }
    get transitUom(): any[] {
        return this._transitUom();
    }
    set transitUom(v: any[]) {
        this._transitUom.set(v ?? []);
    }
    get materialGroups(): any[] {
        return this._materialGroups();
    }
    set materialGroups(v: any[]) {
        this._materialGroups.set(v ?? []);
    }
    get dieselCityOptions(): any[] {
        return this._dieselCityOptions();
    }
    set dieselCityOptions(v: any[]) {
        this._dieselCityOptions.set(v ?? []);
    }
    get vehicleTypes(): any[] {
        return this._vehicleTypes();
    }
    set vehicleTypes(v: any[]) {
        this._vehicleTypes.set(v ?? []);
    }
    get typeOptions(): any[] {
        return this._typeOptions();
    }
    set typeOptions(v: any[]) {
        this._typeOptions.set(v ?? []);
    }
    get clauseDetailPeriodOptions(): DropdownOption[] {
        return this._clauseDetailPeriodOpts();
    }
    set clauseDetailPeriodOptions(v: DropdownOption[]) {
        this._clauseDetailPeriodOpts.set(v ?? []);
    }
    get clauseDetailImpactOptions(): DropdownOption[] {
        return this._clauseDetailImpactOpts();
    }
    set clauseDetailImpactOptions(v: DropdownOption[]) {
        this._clauseDetailImpactOpts.set(v ?? []);
    }

    private readonly _workGroupMap = new Map<string, string>();
    private readonly _workItemMap = new Map<string, string>();

    getWorkGroupLabel(id: string | number): string {
        return this._workGroupMap.get(String(id)) ?? String(id);
    }

    getWorkItemLabel(id: string | number): string {
        return this._workItemMap.get(String(id)) ?? String(id);
    }

    readonly workGroupPayload = {
        sortBy: 'itemWorkSubGroup.codeValue',
        sortOrder: 'asc',
        select: { id: true, itemWorkSubGroup: { select: { id: true, codeValue: true } } },
        filters: { itemWorkGroupMaster: { itemWorkGroup: { codeValue: 'Fleet Maintenance' } } }
    };

    liabilitiesInputForm: FormGroup;
    dieselInputForm: FormGroup;
    exceptionInputForm: FormGroup;
    rateBasisCodeOptions: any[] = [];
    rateBasisUomOptions: DropdownOption[] = [];
    incrementBaseOptions: DropdownOption[] = [];
    subServiceIdOptions: any[] = [];
    subServiceLov: any[] = [];
    ntSubServiceIdOptions: any[] = [];
    allGeoNames: any[] = [];
    exceptionGeoNameOptions: { label: string; value: string }[] = [];
    contractForm: FormGroup;
    rateChartInputForm: FormGroup;
    ntRateChartInputForm: FormGroup;
    labourRateInputForm: FormGroup;
    ntRateCharts!: FormArray;
    labourRates!: FormArray;
    rateCharts!: FormArray;
    liabilities!: FormArray;
    diesels!: FormArray;
    exception!: FormArray;
    documents!: FormArray;
    documentTypeOptions: any[] = [];
    isEditMode: boolean = false;
    displayDocumentArray: any[] = [];
    uploadedFiles: any[] = [];
    viewMode: 'list' | 'tabs' = 'tabs';

    toggleViewMode() {
        this.viewMode = this.viewMode === 'list' ? 'tabs' : 'list';
        if (this.viewMode === 'list') {
            this._updateTransportCellTemplates();
            this._updateNtCellTemplates();
            this._updateRateChartsSignal();
            this._updateNtRateChartsSignal();
            this._updateLabourRatesSignal();
            this._updateDieselsSignal();
            this._updateExceptionsSignal();
        }
        this.cdr.markForCheck();
    }
    fromGeoNameOptions: DropdownOption[] = [];
    toGeoNameOptions: DropdownOption[] = [];
    geoNameOptions: DropdownOption[] = [];
    categories: any[] = [];
    minimumChargeUomOptions: any[] = [];
    customers: any[] = [];
    chargeBasisOption: { label: string; value: string }[] = [
        { label: 'Invoice Value', value: 'INVOICE_VALUE' },
        { label: 'Freight Value', value: 'FREIGHT_VALUE' },
        { label: 'Other', value: 'OTHER' }
    ];
    chargeTypeOption: { label: string; value: string }[] = [
        { label: 'Fixed', value: 'FIXED' },
        { label: 'Percentage', value: 'PERCENTAGE' }
    ];
    fromDeliveryZoneOptions: any[] = [];
    toDeliveryZoneOptions: any[] = [];
    deliveryZoneOptions: any[] = [];
    areaNameOptions: DropdownOption[] = [];
    exceptionAreaNameLabelOptions: DropdownOption[] = [];

    // --- Clause Detail tabular state ---
    clauseDetailInputForm!: FormGroup;
    currentClauseDetails: any[] = [];
    clauseDetailEditIndex: number | null = null;
    isAddingClauseDetailRow: boolean = false;
    viewClauseDetailsDialogVisible: boolean = false;
    viewClauseDetailsData: any[] = [];
    viewLiabilityInfo: any = null;

    geoTypeT: string = '';
    fromGeoName: string = '';
    toGeoName: string = '';
    geoType: string = '';
    geoName: string = '';
    zoneType: string = '';
    geoTypeE: string = '';

    rateChartEditIndex: number | null = null;
    ntRateChartEditIndex: number | null = null;
    transportEditDialogVisible: boolean = false;
    ntEditDialogVisible: boolean = false;
    liabilityEditIndex: number | null = null;
    dieselEditIndex: number | null = null;
    exceptionTimeEditIndex: number | null = null;
    isReadOnly: boolean = false;
    contractVersions: any[] = [];
    vendors: any[] = [];
    termsAndConditionOptions: { label: string; value: string }[] = [];
    termsAndConditionList: string[] = []; // current list  payload mein jayega
    customTermInput: string = ''; // user ka custom input
    contractTypeOptions: { label: string; value: string }[] = [
        { label: 'BUY', value: 'BUY' },
        { label: 'SELL', value: 'SELL' }
    ];
    buyTypeOptions: { label: string; value: string }[] = [
        { label: 'INTERNAL', value: 'INTERNAL' },
        { label: 'EXTERNAL', value: 'EXTERNAL' }
    ];
    selectedBuyCompanyName: string = '';
    tabularVisibility: { [key: string]: boolean } = {
        rateCharts: false,
        ntRateCharts: false,
        labourRates: false,
        liabilities: false,
        diesels: false,
        exception: false,
        termsAndCondition: false
    };
    selectedContract: any = null;

    // --- Excel Upload State -------------------------------------------
    transportExcelDialogVisible: boolean = false;
    ntExcelDialogVisible: boolean = false;
    transportExcelRows: ExcelRow[] = [];
    ntExcelRows: ExcelRow[] = [];
    transportValidated: boolean = false;
    ntValidated: boolean = false;
    transportValidating: boolean = false;
    ntValidating: boolean = false;

    @Input() selectedData: any = null;
    private commonFunctionService = inject(CommonFunctionService);
    private apiClient = inject(ApiClientService);
    private utilityService = inject(UtilityService);
    private router = inject(Router);
    private sessionContext = inject(SessionContextService);

    getCurrentCompanyId(): string {
        return this.sessionContext.companyId() || localStorage.getItem(SESSION_KEYS.COMPANY_ID) || '';
    }

    getCurrentCompanyName(): string {
        return this.sessionContext.companyName() || localStorage.getItem(SESSION_KEYS.COMPANY_NAME) || '';
    }

    loadBuyCompanyName(companyId: string) {
        if (!companyId) return;
        this.apiClient
            .post<any>(COMPANY_ENDPOINTS.GET_ALL, {
                filters: { id: companyId },
                select: { id: true, name: true, nameCode: true },
                page: 1,
                limit: 1
            })
            .subscribe({
                next: (res: any) => {
                    const item = (res?.data?.data || res?.data || [])[0];
                    if (item) {
                        this.selectedBuyCompanyName = item.nameCode || item.name || '';
                        this.cdr.markForCheck();
                    }
                },
                error: () => {}
            });
    }

    isTypeBuy(): boolean {
        const val = this.contractForm?.get('type')?.value;
        if (!val) return false;
        const str = typeof val === 'object' ? val.value || val.codeValue || '' : String(val);
        return str.trim().toUpperCase() === 'BUY';
    }

    isTypeSell(): boolean {
        const val = this.contractForm?.get('type')?.value;
        if (!val) return false;
        const str = typeof val === 'object' ? val.value || val.codeValue || '' : String(val);
        return str.trim().toUpperCase() === 'SELL';
    }

    isBuyTypeInternal(): boolean {
        const val = this.contractForm?.get('buyType')?.value;
        if (!val) return false;
        const str = typeof val === 'object' ? val.value || val.codeValue || '' : String(val);
        return str.trim().toUpperCase() === 'INTERNAL';
    }

    isBuyTypeExternal(): boolean {
        const val = this.contractForm?.get('buyType')?.value;
        if (!val) return false;
        const str = typeof val === 'object' ? val.value || val.codeValue || '' : String(val);
        return str.trim().toUpperCase() === 'EXTERNAL';
    }

    serviceEndpoints = SERVICE_ENDPOINTS;
    subServiceEndpoints = SUB_SERVICE_ENDPOINTS;
    materialEndpoints = MATERIAL_ENDPOINTS;
    quickCodeEndpoints = QUICK_CODE_ENDPOINTS;
    vehicleTypeEndpoints = VEHICLE_TYPE_ENDPOINTS;
    uomEndpoints = UOM_ENDPOINTS;
    itemWorkGroupEndpoints = ITEM_WORK_GROUP;
    itemWorkSubGroupEndpoints = ITEM_WORK_SUB_GROUP;
    itemSearchEndpoints = ITEM_SEARCH_ENDPOINTS;

    uomLazyPayload = {
        select: {
            id: true,
            typeId: true,
            description: true,
            type: { select: { codeType: true, id: true } },
            options: true,
            optionDetails: true
        },
        sortBy: 'options',
        sortOrder: 'asc'
    };

    readonly uomResponseTransform = (res: any): any[] => {
        const items = res?.data?.data || res?.data || [];
        const optionsMap = new Map<string, { label: string; value: string }>();
        for (const i of items) {
            const details = i.optionDetails || [];
            for (const o of details) {
                if (o && o.value) {
                    const label = o.aliasName || o.value;
                    if (!optionsMap.has(o.value)) {
                        optionsMap.set(o.value, { label, value: o.value });
                    }
                }
            }
        }
        return Array.from(optionsMap.values()).sort((a, b) => a.label.localeCompare(b.label));
    };

    geoTypeEndpoints: { [key: string]: { endpoint: string; optionLabel: (item: any) => string; optionValue: string; payload: any } } = {
        State: {
            endpoint: 'state/search-state',
            optionLabel: (item: any) => item.nameCode || (item.code ? `${item.code} - ${item.name}` : item.name) || item.code || '',
            optionValue: 'name',
            payload: {}
        },
        City: {
            endpoint: 'city/search-city',
            optionLabel: (item: any) => item.name || item.nameCode || '',
            optionValue: 'name',
            payload: {}
        },
        Country: {
            endpoint: 'country/search-country',
            optionLabel: (item: any) => item.nameCode || (item.code ? `${item.code} - ${item.name}` : item.name) || item.code || '',
            optionValue: 'name',
            payload: {}
        },
        ShipPoint: {
            endpoint: 'shipPoint/search-shipPoint',
            optionLabel: (item: any) => item.name || item.nameCode || '',
            optionValue: 'name',
            payload: {}
        }
    };

    getGeoConfig(geoTypeValue: string | null | undefined): { endpoint: string; optionLabel: (item: any) => string; optionValue: string; payload: any } | null {
        if (!geoTypeValue) return null;
        const selectedGeoType = this.geoTypeOptions.find((opt) => opt.value === geoTypeValue)?.label || geoTypeValue;
        if (!selectedGeoType) return null;
        if (this.geoTypeEndpoints[selectedGeoType]) {
            return this.geoTypeEndpoints[selectedGeoType];
        }
        const norm = selectedGeoType.replace(/[\s_-]/g, '').toLowerCase();
        const foundKey = Object.keys(this.geoTypeEndpoints).find((k) => k.replace(/[\s_-]/g, '').toLowerCase() === norm);
        return foundKey ? this.geoTypeEndpoints[foundKey] : null;
    }

    getGeoEndpoint(geoTypeValue: string): string {
        const config = this.getGeoConfig(geoTypeValue);
        return config ? config.endpoint : '';
    }

    getGeoPayload(geoTypeValue: string): any {
        const config = this.getGeoConfig(geoTypeValue);
        return config ? { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' } : {};
    }

    getGeoOptionValue(geoTypeValue: string): string {
        const config = this.getGeoConfig(geoTypeValue);
        return config ? config.optionValue : 'name';
    }

    getGeoResponseTransform(geoTypeValue: string): (res: any) => any[] {
        return (res: any) => {
            const config = this.getGeoConfig(geoTypeValue);
            const items = res?.data?.data || [];
            if (!config) return items;
            return items.map((item: any) => ({
                ...item,
                customLabel: config.optionLabel(item) || item[config.optionValue] || item.name || item.nameCode || ''
            }));
        };
    }

    getFromGeoSelectedOptionData(row: any): any {
        const val = row?.get('fromGeoName')?.value;
        if (!val) return null;
        const propName = this.getGeoOptionValue(row?.get('geoType')?.value);
        return { [propName]: val, customLabel: val };
    }

    getToGeoSelectedOptionData(row: any): any {
        const val = row?.get('toGeoName')?.value;
        if (!val) return null;
        const propName = this.getGeoOptionValue(row?.get('geoType')?.value);
        return { [propName]: val, customLabel: val };
    }

    getNtGeoSelectedOptionData(row: any): any {
        const val = row?.get('GeoName')?.value;
        if (!val) return null;
        const propName = this.getGeoOptionValue(row?.get('geoType')?.value);
        const label = this.getGeoNameLabel(val) || val;
        return { [propName]: val, customLabel: label };
    }

    private readonly zoneGeoFilterKeys: Record<string, string> = {
        State: 'stateId',
        City: 'cityId',
        Country: 'countryId',
        ShipPoint: 'shipPointId'
    };

    endpoints = {
        ADD: `contract/add-contract`,
        GET_ALL: `contract/search-contract`,
        UPDATE: `contract/update-contract`,
        DELETE: `contract/delete-contract`,
        GET_DETAIL: `contract/details-contract`,
        DELETE_IMAGE: `document/delete`,
        GET_ODA: `zone/search-zone`
    };

    fileUploadConfig: FileUploadConfig = {
        maxFileSize: 10,
        allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.xlsx', '.xls'],
        multipleFiles: true,
        showPreview: true,
        showDownload: true,
        showDelete: true,
        viewMode: 'both',
        groupByDocumentType: true
    };

    documentTypeOptionsConfig: any = {
        apiUrl: environment.baseUrls.api + 'quick/search-generalCode',
        payload: { filters: { codeType: 'ContractDocument' }, sortBy: 'codeValue', sortOrder: 'asc' },
        labelField: 'codeValue',
        valueField: 'id'
    };

    // --- Getters for Excel dialog counts -----------------------------
    get transportValidCount(): number {
        return this.transportExcelRows.filter((r) => r.isValid && !this.hasRowError(r)).length;
    }
    get transportInvalidCount(): number {
        return this.transportExcelRows.filter((r) => !r.isValid || this.hasRowError(r)).length;
    }
    get transportVerifiedCount(): number {
        return this.transportExcelRows.filter((r) => r.isValid && r.serverValid && !this.hasRowError(r)).length;
    }
    get transportSelectedCount(): number {
        return this.transportExcelRows.filter((r) => r.isValid && !this.hasRowError(r) && r.selected).length;
    }
    get transportVerifiedSelectedCount(): number {
        return this.transportExcelRows.filter((r) => r.isValid && r.serverValid && !this.hasRowError(r) && r.selected).length;
    }
    get transportCanImport(): boolean {
        return this.transportVerifiedSelectedCount > 0;
    }
    get hasUnvalidatedTransportRows(): boolean {
        return this.transportExcelRows.some((r) => r.isValid && (!r.serverValid || r.editing || !r.validated));
    }
    get transportImportButtonLabel(): string {
        const count = this.transportVerifiedSelectedCount;
        const invalidCount = this.transportInvalidCount;
        if (count === 0) {
            return this.t('buttons.importZeroRows', 'Import 0 Rows');
        }
        if (invalidCount === 0) {
            return `${this.t('buttons.import', 'Import')} ${count} ${count !== 1 ? this.t('label.rows', 'Rows') : this.t('label.row', 'Row')}`;
        }
        return `${this.t('buttons.import', 'Import')} ${count} ${this.t('label.verified', 'Verified')} ${count !== 1 ? this.t('label.rows', 'Rows') : this.t('label.row', 'Row')}`;
    }

    get ntValidCount(): number {
        return this.ntExcelRows.filter((r) => r.isValid && !this.hasRowError(r)).length;
    }
    get ntInvalidCount(): number {
        return this.ntExcelRows.filter((r) => !r.isValid || this.hasRowError(r)).length;
    }
    get ntVerifiedCount(): number {
        return this.ntExcelRows.filter((r) => r.isValid && r.serverValid && !this.hasRowError(r)).length;
    }
    get ntSelectedCount(): number {
        return this.ntExcelRows.filter((r) => r.isValid && !this.hasRowError(r) && r.selected).length;
    }
    get ntVerifiedSelectedCount(): number {
        return this.ntExcelRows.filter((r) => r.isValid && r.serverValid && !this.hasRowError(r) && r.selected).length;
    }
    get ntCanImport(): boolean {
        return this.ntVerifiedSelectedCount > 0;
    }
    get hasUnvalidatedNtRows(): boolean {
        return this.ntExcelRows.some((r) => r.isValid && (!r.serverValid || r.editing || !r.validated));
    }
    get ntImportButtonLabel(): string {
        const count = this.ntVerifiedSelectedCount;
        const invalidCount = this.ntInvalidCount;
        if (count === 0) {
            return this.t('buttons.importZeroRows', 'Import 0 Rows');
        }
        if (invalidCount === 0) {
            return `${this.t('buttons.import', 'Import')} ${count} ${count !== 1 ? this.t('label.rows', 'Rows') : this.t('label.row', 'Row')}`;
        }
        return `${this.t('buttons.import', 'Import')} ${count} ${this.t('label.verified', 'Verified')} ${count !== 1 ? this.t('label.rows', 'Rows') : this.t('label.row', 'Row')}`;
    }

    constructor(
        private fb: FormBuilder,
        private globalService: GlobalService,
        private accountService: AccountService,
        private contractService: ContractService,
        private creditControlService: CreditControlService,
        private cdr: ChangeDetectorRef,
        private configService: ConfigService,
        private inventoryService: InventoryService,
        private http: HttpClient,
        private geoService: OperationService,
        private fleetService: FleetService
    ) {
        this.contractForm = this.fb.group({});
        this.rateChartInputForm = this.fb.group(
            {
                materialGroup: [null],
                vehicleTypeId: [null],
                fromGeoType: [null, Validators.required],
                fromGeoName: [null, Validators.required],
                toGeoType: [null, Validators.required],
                toGeoName: [null, Validators.required],
                km: [0, [Validators.required, Validators.pattern(/^\d*\.?\d+$/)]],
                transitTime: [0, [Validators.required, Validators.pattern(/^\d+$/)]],
                startDate: ['', Validators.required],
                endDate: ['', Validators.required],
                freightRate: [0, [Validators.required, Validators.pattern(/^\d*\.?\d+$/)]],
                rateBasisCode: [null, Validators.required],
                rateBasisUom: [null],
                chargeTypeId: [null],
                transitUom: [null, Validators.required],
                serviceId: [null, Validators.required],
                subServiceId: [null, Validators.required],
                baseValue: [0, [Validators.pattern(/^\d*\.?\d+$/)]],
                incrementRate: [0, [Validators.pattern(/^\d*\.?\d+$/)]],
                baseUom: [null],
                includingChargeType: [[], Validators.required],
                reverse: [false]
            },
            {
                validators: this.dateRangeValidator('startDate', 'endDate')
            }
        );
        this.ntRateChartInputForm = this.fb.group(
            {

                geoType: [null, Validators.required],
                GeoName: [null, Validators.required],
                // deliveryZone: [null, Validators.required],
                startDate: ['', Validators.required],
                endDate: ['', Validators.required],
                freightRate: [0, [Validators.required, Validators.pattern(/^\d*\.?\d+$/)]],
                rateBasisCode: [null, Validators.required],
                rateBasisUom: [null],
                chargeTypeId: [null],
                serviceId: [null, Validators.required],
                subServiceId: [null, Validators.required],
                baseValue: [0, [Validators.pattern(/^\d*\.?\d+$/)]],
                incrementRate: [0, [Validators.pattern(/^\d*\.?\d+$/)]],
                baseUom: [null],
                includingChargeType: [[]],
                reverse: [false]
            },
            {
                validators: this.dateRangeValidator('startDate', 'endDate')
            }
        );
        this.labourRateInputForm = this.fb.group(
            {
                geoType: [null, Validators.required],
                GeoName: [null, Validators.required],
                workSubGroupId: [null, Validators.required],
                workItemId: [null, Validators.required],
                rate: [null, [Validators.required, Validators.min(0)]],
                startDate: [null, Validators.required],
                endDate: [null, Validators.required]
            },
            {
                validators: this.dateRangeValidator('startDate', 'endDate')
            }
        );
        this.liabilitiesInputForm = this.fb.group({
            slaCategoryId: [null, Validators.required],
            serviceLevelId: [null, Validators.required],
            KPIId: [null, Validators.required],
            periodCodeId: [null, Validators.required],
            impactCodeId: [null, Validators.required],
            applicable: [false]
        });
        this.clauseDetailInputForm = this.fb.group(
            {
                kpiFrom: [null, [Validators.required, Validators.min(0)]],
                kpiTo: [null, [Validators.required, Validators.min(0)]],
                kpiUom: [null, Validators.required],
                kpiPerfFrom: [null, [Validators.required, Validators.min(0)]],
                kpiPerfTo: [null, [Validators.required, Validators.min(0)]],
                chargeType: [null],
                chargeValue: [null, [Validators.min(0)]],
                chargeBasis: [null]
            },
            { validators: this.kpiRangeValidator() }
        );
        this.dieselInputForm = this.fb.group({
            baseValue: [0, Validators.required],
            baseDate: ['', Validators.required],
            fuelPercentageOfFreight: ['', Validators.required],
            fuelChangePercentage: [0],
            fuelCity: [[], [Validators.required, Validators.minLength(1)]]
        });
        this.exceptionInputForm = this.fb.group({
            zoneTypeId: [null, Validators.required],
            geoType: [null, Validators.required],
            areaName: [[], Validators.required],
            additionDays: [0],
            chargeType: [null],
            chargeRate: [0],
            chargeBasis: [null]
        });
    }

    conditionalRequiredValidator(dependentField: string, controlNames: string[]): ValidatorFn {
        return (formGroup: AbstractControl): ValidationErrors | null => {
            const dependentControl = formGroup.get(dependentField);
            const dependentValue = dependentControl?.value;
            const hasValue = dependentValue !== null && dependentValue !== '' && dependentValue !== 0 && dependentValue !== '0';
            const errors: ValidationErrors = {};
            controlNames.forEach((controlName) => {
                const control = formGroup.get(controlName);
                if (control) {
                    if (hasValue) {
                        if (!control.value || (Array.isArray(control.value) && control.value.length === 0)) {
                            errors[controlName] = { conditionalRequired: true };
                        }
                    } else {
                        if (control.errors?.['conditionalRequired']) {
                            delete control.errors['conditionalRequired'];
                            control.updateValueAndValidity({ emitEvent: false });
                        }
                    }
                }
            });
            return Object.keys(errors).length > 0 ? errors : null;
        };
    }

    private normalizeDateForComparison(value: any): Date | null {
        const dateValue = this.convertToDate(value);
        if (!dateValue) return null;
        return new Date(dateValue.getFullYear(), dateValue.getMonth(), dateValue.getDate());
    }

    private dateRangeValidator(startControlName: string, endControlName: string): ValidatorFn {
        return (formGroup: AbstractControl): ValidationErrors | null => {
            const startDate = this.normalizeDateForComparison(formGroup.get(startControlName)?.value);
            const endDate = this.normalizeDateForComparison(formGroup.get(endControlName)?.value);
            if (!startDate || !endDate) return null;
            return startDate.getTime() > endDate.getTime() ? { startDateAfterEndDate: true } : null;
        };
    }

    onFilesChange(files: any[]) {
        const newFiles = files.filter((f) => f && f.originalFile);
        if (newFiles && newFiles.length) {
            this.uploadedFiles = newFiles;
        }
    }
    onFilePreview(file: any) {}
    onFileDownload(file: any) {}
    onFileDelete(fileId: string) {}

    private _updateRateChartsSignal(): void {
        this.rateChartsData.set([...this.rateCharts.controls]);
    }

    private _updateDieselsSignal(): void {
        this.dieselsData.set([...this.diesels.controls]);
    }

    ngOnInit(): void {
        this.chargeTypeSearch$.pipe(debounceTime(300), distinctUntilChanged()).subscribe((query) => {
            this.loadChargeTypes(query);
        });

        this.loadSlaCode();
        this.setupSlaChangeListeners();
        this.loadDieselUom();
        this.loadRateBasisCode();
        this.loadRateBasisUom();
        this.loadChargeTypes();
        this.loadServiceOptions();
        this.loadAllSubServices();
        this.serviceChangeListener();
        this.initContractForm();
        this.startAddClauseDetailRow();
        this.loadCategories();
        this.loadCityOptions();
        this.loadMaterialGroups();
        this.loadVehicleType();
        this.geoTypeChangeListener();
        this.ntGeoTypeChangeListener();
        this.labourGeoTypeChangeListener();
        this.labourWorkGroupChangeListener();
        this.ntServiceChangeListener();
        this.loadMinimumChargeUom();
        this.loadTransitUom();
        this.loadZoneTypes();
        this.setupChargeTypeValidation();
        this.loadSubServiceLov();
        this.loadTermsAndConditions();
        this.loadClauseDetailPeriodOptions();
        this.loadClauseDetailImpactOptions();

        this.http.post<any>(environment.baseUrls.api + 'quick/search-generalCode', { filters: { codeType: 'Geo' }, sortBy: 'codeValue', sortOrder: 'asc' }).subscribe((res) => {
            this.geoTypeOptions = res?.data?.data?.map((item: any) => ({ label: item.codeValue, value: item.codeValue }));
        });

        let initialValue: any = null;
        try {
            const nav = window && window.history && window.history.state && window.history.state.info ? window.history.state.info : null;
            if (nav && nav.initialValue) {
                initialValue = nav.initialValue;
                this.contractVersions = nav.contractVersions || initialValue.versions || [];
                this.isEditMode = true;
                this.contractId = initialValue.id || null;
                this.selectedContract = initialValue;
                this.isSubmitted = initialValue.status?.codeValue === 'Submitted' || initialValue.status?.codeValue === 'Resubmitted' ? true : false;
                this.patchFormWithInitialValue(initialValue);
            }
            if (nav.viewOnly) {
                this.isReadOnly = nav.viewOnly || false;
            }
        } catch (e) {
            this.isEditMode = false;
        }

        if (this.isEditMode && initialValue?.id) {
            this.getContractDetails(initialValue.id);
        }
        if (this.selectedData?.id) {
            this.isReadOnly = true;
            this.isEditMode = true;
            this.patchFormWithInitialValue(this.selectedData);
            this.getContractDetails(this.selectedData.contractId || this.selectedData.id);
        }
        this.loadCustomers(this.selectedContract?.customerId || this.selectedData?.customerId || null);
        this.loadVendors(this.selectedContract?.vendorId || this.selectedData?.vendorId || null);
    }

    private getContractDetails(id: string): void {
        if (!id) return;
        let apiPayload: any = {
            page: 1,
            limit: 10,
            include: {
                attachments: true,
                customer: { select: { id: true, nameCode: true } },
                liabilities: {
                    select: {
                        id: true,
                        slaCategoryId: true,
                        serviceLevelId: true,
                        KPIId: true,
                        periodCodeId: true,
                        impactCodeId: true,
                        applicable: true,
                        serviceLevel: { select: { id: true, codeValue: true } },
                        KPI: { select: { id: true, codeValue: true } },
                        periodCode: { select: { id: true, codeValue: true } },
                        impactCode: { select: { id: true, codeValue: true } },
                        clauseDetails: {
                            select: {
                                id: true,
                                kpiFrom: true,
                                kpiTo: true,
                                kpiUom: true,
                                kpiPerfFrom: true,
                                kpiPerfTo: true,
                                chargeType: true,
                                chargeValue: true,
                                chargeBasis: true
                            }
                        }
                    }
                },
                fuelSurcharge: {
                    select: {
                        id: true,
                        baseValue: true,
                        baseDate: true,
                        fuelPercentageOfFreight: true,
                        fuelChangePercentage: true,
                        fuelCity: {
                            select: {
                                cityId: true,
                                city: { select: { name: true } }
                            }
                        }
                    }
                },
                category: { select: { id: true, codeValue: true } },
                rateCharts: {
                    select: {
                        id: true,
                        materialGroup: true,
                        vehicleTypeId: true,
                        fromGeoType: true,
                        fromGeoName: true,
                        toGeoType: true,
                        toGeoName: true,
                        transitTime: true,
                        transitUom: true,
                        km: true,
                        startDate: true,
                        endDate: true,
                        freightRate: true,
                        rateBasisCode: true,
                        rateBasisUom: true,
                        chargeTypeId: true,
                        chargeType: { select: { id: true, nameCode: true } },
                        serviceId: true,
                        subServiceId: true,
                        baseValue: true,
                        incrementRate: true,
                        baseUom: true,
                        reverse: true,
                        service: { select: { id: true, nameCode: true } },
                        subService: { select: { id: true, name: true } },
                        includingChargeType: {
                            select: { chargeType: { select: { id: true, nameCode: true } } }
                        }
                    }
                },
                ntRateCharts: {
                    select: {
                        id: true,

                        geoType: true,
                        GeoName: true,
                        startDate: true,
                        endDate: true,
                        freightRate: true,
                        rateBasisCode: true,
                        rateBasisUom: true,
                        chargeTypeId: true,
                        chargeType: { select: { id: true, nameCode: true } },
                        serviceId: true,
                        subServiceId: true,
                        baseValue: true,
                        incrementRate: true,
                        baseUom: true,
                        reverse: true,
                        service: { select: { id: true, nameCode: true } },
                        subService: { select: { id: true, name: true } },
                        includingChargeType: {
                            select: { chargeType: { select: { id: true, nameCode: true } } }
                        }
                    }
                },
                exception: {
                    select: {
                        id: true,
                        zoneTypeId: true,
                        geoType: true,
                        additionDays: true,
                        chargeRate: true,
                        chargeType: true,
                        chargeBasis: true,
                        areaName: {
                            include: { zone: { select: { nameCode: true } } }
                        }
                    }
                },
                labourRates: {
                    select: {
                        id: true,
                        geoType: true,
                        GeoName: true,
                        workSubGroupId: true,
                        workItemId: true,
                        rate: true,
                        startDate: true,
                        endDate: true,
                        workSubGroup: {
                            select: {
                                id: true,
                                itemWorkSubGroup: { select: { id: true, codeValue: true } }
                            }
                        },
                        workItem: { select: { id: true, nameCode: true } }
                    }
                },
                status: { select: { codeValue: true } }
            }
        };
        let versions = structuredClone(apiPayload.include);
        delete versions.status;
        apiPayload.include = { ...apiPayload.include, versions: { include: versions } };
        const apiEndpoint = environment.baseUrls.api + this.endpoints.GET_DETAIL;
        this.commonFunctionService.postApi(apiEndpoint, { id, ...apiPayload }).subscribe((res: any) => {
            const contractData = res?.data?.data || res?.data || null;
            this.patchFormWithInitialValue(contractData);
            this.cdr.markForCheck();
        });
    }

    patchFormWithInitialValue(initialValue: any) {
        if (!initialValue) return;

        const rawType = typeof initialValue.type === 'object' ? initialValue.type?.value || initialValue.type?.codeValue || '' : initialValue.type || '';
        const normalizedType = String(rawType).trim().toUpperCase();

        const rawBuyType = typeof initialValue.buyType === 'object' ? initialValue.buyType?.value || initialValue.buyType?.codeValue || '' : initialValue.buyType || '';
        let buyTypeValue = String(rawBuyType).trim().toUpperCase() || null;

        if (!buyTypeValue && normalizedType === 'BUY') {
            if (initialValue.buyCompanyId) {
                buyTypeValue = 'INTERNAL';
            } else if (initialValue.vendorId) {
                buyTypeValue = 'EXTERNAL';
            }
        }

        if (initialValue.customerId && initialValue.customer) {
            const custOption = { label: initialValue.customer.nameCode, value: initialValue.customerId };
            if (!this.customers.some((o: any) => o.value === initialValue.customerId)) {
                this.customers = [custOption, ...this.customers];
            }
        } else if (initialValue.customerId) {
            this.loadCustomers(initialValue.customerId);
        }

        if (initialValue.vendorId && initialValue.vendor) {
            const vendOption = { label: initialValue.vendor.nameCode || initialValue.vendor.name, value: initialValue.vendorId };
            if (!this.vendors.some((o: any) => o.value === initialValue.vendorId)) {
                this.vendors = [vendOption, ...this.vendors];
            }
        } else if (initialValue.vendorId) {
            this.loadVendors(initialValue.vendorId);
        }

        this.contractForm.patchValue({
            contractName: initialValue.contractName || '',
            contractDescription: initialValue.contractDescription || '',
            customerProjectName: initialValue.customerProjectName || '',
            rfpNumber: initialValue.rfpNumber || '',
            rfpDate: initialValue.rfpDate ? this.convertToDate(initialValue.rfpDate) : '',
            categoryId: initialValue.categoryId || null,
            minimumChargeUom: initialValue.minimumChargeUom || null,
            minimumCharge: initialValue.minimumCharge || 0,
            renewalDate: initialValue.renewalDate ? this.convertToDate(initialValue.renewalDate) : null,
            renewalIncrement: initialValue.renewalIncrement || null,
            flatSlab: initialValue.flatSlab || false,
            progressiveSlab: initialValue.progressiveSlab || false,
            contractStartDate: initialValue.contractStartDate ? this.convertToDate(initialValue.contractStartDate) : '',
            contractEndDate: initialValue.contractEndDate ? this.convertToDate(initialValue.contractEndDate) : '',
            loadingCutOffTime: initialValue.loadingCutOffTime || '',
            arrivalForUnloadingCutOffTime: initialValue.arrivalForUnloadingCutOffTime || '',
            standardContract: initialValue.standardContract || false,
            customerId: initialValue.customerId || null,
            vendorId: initialValue.vendorId || null,
            type: normalizedType || null,
            buyType: buyTypeValue,
            buyCompanyId: initialValue.buyCompanyId || null
        });
        if (normalizedType === 'BUY' && buyTypeValue === 'INTERNAL') {
            const compId = initialValue.buyCompanyId || this.getCurrentCompanyId();
            if (!this.contractForm.get('buyCompanyId')?.value && compId) {
                this.contractForm.patchValue({ buyCompanyId: compId });
            }
            if (initialValue.buyCompany?.nameCode || initialValue.buyCompany?.name) {
                this.selectedBuyCompanyName = initialValue.buyCompany.nameCode || initialValue.buyCompany.name;
            } else if (compId && compId === this.getCurrentCompanyId()) {
                this.selectedBuyCompanyName = this.getCurrentCompanyName();
            } else if (compId) {
                this.loadBuyCompanyName(compId);
            }
        } else {
            this.selectedBuyCompanyName = '';
        }
        this.cdr.markForCheck();
        if (Array.isArray(initialValue.rateCharts)) {
            this.rateCharts.clear();
            this._updateRateChartsSignal();
            initialValue.rateCharts.forEach((rc: any) => {
                // Seed service/subService labels immediately so the display table shows
                // the correct labels even before the async loadServiceOptions() / loadAllSubServices() calls complete.
                if (rc.serviceId && rc.service?.nameCode && !this.serviceIdOptions.some((o: any) => o.value === rc.serviceId)) {
                    this.serviceIdOptions = [{ label: rc.service.nameCode, value: rc.serviceId }, ...this.serviceIdOptions];
                }
                if (rc.subServiceId && rc.subService?.name && !this.allSubServices.some((o: any) => o.value === rc.subServiceId)) {
                    this.allSubServices = [{ label: rc.subService.name, value: rc.subServiceId }, ...this.allSubServices];
                }
                if (rc.materialGroup && !this.materialGroups.some((o: any) => o.value === rc.materialGroup)) {
                    this.materialGroups = [{ label: rc.materialGroup, value: rc.materialGroup }, ...this.materialGroups];
                }
                if (rc.vehicleTypeId && rc.vehicleType?.vehicleType && !this.vehicleTypes.some((o: any) => o.value === rc.vehicleTypeId)) {
                    this.vehicleTypes = [{ label: rc.vehicleType.vehicleType, value: rc.vehicleTypeId }, ...this.vehicleTypes];
                }
                // Seed chargeTypeId label for single-select dropdown/display
                if (rc.chargeTypeId && rc.chargeType?.nameCode && !this.chargeTypeOptions.some((o: any) => o.value === rc.chargeTypeId)) {
                    this.chargeTypeOptions = [{ label: rc.chargeType.nameCode, value: rc.chargeTypeId }, ...this.chargeTypeOptions];
                }
                // Seed chargeTypeOptions for the includingChargeType multi-select labels.
                if (Array.isArray(rc.includingChargeType)) {
                    rc.includingChargeType.forEach((item: any) => {
                        if (item.chargeType?.id && item.chargeType?.nameCode && !this.chargeTypeOptions.some((o: any) => o.value === item.chargeType.id)) {
                            this.chargeTypeOptions = [{ label: item.chargeType.nameCode, value: item.chargeType.id }, ...this.chargeTypeOptions];
                        }
                    });
                }
                const includingChargeTypeIds = Array.isArray(rc.includingChargeType) ? rc.includingChargeType.map((item: any) => item.chargeType?.id).filter(Boolean) : [];
                const group = this.fb.group(
                    {
                        materialGroup: [rc.materialGroup || null],
                        vehicleTypeId: [rc.vehicleTypeId || null],
                        fromGeoType: [rc.fromGeoType || rc.geoType || null],
                        fromGeoName: [rc.fromGeoName || null],
                        toGeoType: [rc.toGeoType || rc.geoType || null],
                        // fromDeliveryZone: [rc.fromDeliveryZone || null],
                        // toDeliveryZone: [rc.toDeliveryZone || null],
                        toGeoName: [rc.toGeoName || null],
                        transitTime: [rc.transitTime || 0],
                        transitUom: [rc.transitUom || null],
                        km: [rc.km || 0],
                        startDate: [rc.startDate ? this.convertToDate(rc.startDate) : ''],
                        endDate: [rc.endDate ? this.convertToDate(rc.endDate) : ''],
                        freightRate: [rc.freightRate || 0],
                        rateBasisCode: [rc.rateBasisCode || null],
                        rateBasisUom: [rc.rateBasisUom || null],
                        chargeTypeId: [rc.chargeTypeId || null],
                        serviceId: [rc.serviceId || null],
                        subServiceId: [rc.subServiceId || null],
                        baseValue: [rc.baseValue || 0],
                        incrementRate: [rc.incrementRate || 0],
                        baseUom: [rc.baseUom || null],
                        includingChargeType: [includingChargeTypeIds],
                        reverse: [rc.reverse || false]
                    },
                    { validators: this.dateRangeValidator('startDate', 'endDate') }
                );
                this.bindRowChargeTypeValidation(group);
                this.rateCharts.push(group);
                this._updateRateChartsSignal();
            });
        }
        if (Array.isArray(initialValue.ntRateCharts)) {
            this.ntRateCharts.clear();
            this._updateNtRateChartsSignal();
            initialValue.ntRateCharts.forEach((rc: any) => {
                // Seed service/subService labels for the non-transport table.
                if (rc.serviceId && rc.service?.nameCode && !this.serviceIdOptions.some((o: any) => o.value === rc.serviceId)) {
                    this.serviceIdOptions = [{ label: rc.service.nameCode, value: rc.serviceId }, ...this.serviceIdOptions];
                }
                if (rc.subServiceId && rc.subService?.name && !this.allSubServices.some((o: any) => o.value === rc.subServiceId)) {
                    this.allSubServices = [{ label: rc.subService.name, value: rc.subServiceId }, ...this.allSubServices];
                }
                if (rc.materialGroup && !this.materialGroups.some((o: any) => o.value === rc.materialGroup)) {
                    this.materialGroups = [{ label: rc.materialGroup, value: rc.materialGroup }, ...this.materialGroups];
                }
                // Seed chargeTypeId label for single-select dropdown/display
                if (rc.chargeTypeId && rc.chargeType?.nameCode && !this.chargeTypeOptions.some((o: any) => o.value === rc.chargeTypeId)) {
                    this.chargeTypeOptions = [{ label: rc.chargeType.nameCode, value: rc.chargeTypeId }, ...this.chargeTypeOptions];
                }
                // Seed chargeTypeOptions for the includingChargeType multi-select labels.
                if (Array.isArray(rc.includingChargeType)) {
                    rc.includingChargeType.forEach((item: any) => {
                        if (item.chargeType?.id && item.chargeType?.nameCode && !this.chargeTypeOptions.some((o: any) => o.value === item.chargeType.id)) {
                            this.chargeTypeOptions = [{ label: item.chargeType.nameCode, value: item.chargeType.id }, ...this.chargeTypeOptions];
                        }
                    });
                }
                const includingChargeTypeIds = Array.isArray(rc.includingChargeType) ? rc.includingChargeType.map((item: any) => item.chargeType?.id).filter(Boolean) : [];
                const group = this.fb.group(
                    {
                        materialGroup: [rc.materialGroup || null],
                        geoType: [rc.geoType || null],
                        GeoName: [rc.GeoName || null],
                        // deliveryZone: [rc.deliveryZone || null],
                        startDate: [rc.startDate ? this.convertToDate(rc.startDate) : ''],
                        endDate: [rc.endDate ? this.convertToDate(rc.endDate) : ''],
                        freightRate: [rc.freightRate || 0],
                        rateBasisCode: [rc.rateBasisCode || null],
                        rateBasisUom: [rc.rateBasisUom || null],
                        chargeTypeId: [rc.chargeTypeId || null],
                        serviceId: [rc.serviceId || null],
                        subServiceId: [rc.subServiceId || null],
                        baseValue: [rc.baseValue || 0],
                        incrementRate: [rc.incrementRate || 0],
                        baseUom: [rc.baseUom || null],
                        includingChargeType: [includingChargeTypeIds],
                        reverse: [rc.reverse || false]
                    },
                    { validators: this.dateRangeValidator('startDate', 'endDate') }
                );
                this.bindRowChargeTypeValidation(group);
                this.ntRateCharts.push(group);
            });
            this._updateNtRateChartsSignal();
        }
        if (Array.isArray(initialValue.labourRates)) {
            this.labourRates.clear();
            this._updateLabourRatesSignal();
            initialValue.labourRates.forEach((lr: any) => {
                // Seed _workGroupMap and _workItemMap from API-included relations
                // so that getWorkGroupLabel() / getWorkItemLabel() can resolve labels
                // in read mode without requiring the user to manually select the dropdown.
                if (lr.workSubGroupId && lr.workSubGroup?.itemWorkSubGroup?.codeValue) {
                    this._workGroupMap.set(String(lr.workSubGroupId), lr.workSubGroup.itemWorkSubGroup.codeValue);
                }
                if (lr.workItemId && lr.workItem?.nameCode) {
                    this._workItemMap.set(String(lr.workItemId), lr.workItem.nameCode);
                }
                const group = this.fb.group(
                    {
                        geoType: [lr.geoType || null],
                        GeoName: [lr.GeoName || null],
                        deliveryZone: [lr.deliveryZone || null],
                        workSubGroupId: [lr.workSubGroupId || null],
                        workItemId: [lr.workItemId || null],
                        rate: [lr.rate || 0],
                        startDate: [lr.startDate ? this.convertToDate(lr.startDate) : ''],
                        endDate: [lr.endDate ? this.convertToDate(lr.endDate) : '']
                    },
                    { validators: this.dateRangeValidator('startDate', 'endDate') }
                );
                this.labourRates.push(group);
            });
            this._updateLabourRatesSignal();
        }
        if (Array.isArray(initialValue.liabilities)) {
            this.liabilities.clear();
            // Seed dropdown options from included relation data so labels display
            // correctly even before the async options API calls complete.
            initialValue.liabilities.forEach((liab: any) => {
                if (liab.serviceLevelId && liab.serviceLevel?.codeValue) {
                    this.slaServiceLevelCache[String(liab.serviceLevelId)] = liab.serviceLevel.codeValue;
                    if (!this.mainClauseCodeOptions.some((o: any) => o.value === liab.serviceLevelId)) {
                        this.mainClauseCodeOptions = [{ label: liab.serviceLevel.codeValue, value: liab.serviceLevelId }, ...this.mainClauseCodeOptions];
                    }
                }
                if (liab.KPIId && liab.KPI?.codeValue) {
                    this.slaKpiCache[String(liab.KPIId)] = liab.KPI.codeValue;
                    if (!this.subClauseCodeOptions.some((o: any) => o.value === liab.KPIId)) {
                        this.subClauseCodeOptions = [{ label: liab.KPI.codeValue, value: liab.KPIId }, ...this.subClauseCodeOptions];
                    }
                }
                if (liab.periodCodeId && liab.periodCode?.codeValue) {
                    if (!this.clauseDetailPeriodOptions.some((o: any) => o.value === liab.periodCodeId)) {
                        this.clauseDetailPeriodOptions = [{ label: liab.periodCode.codeValue, value: liab.periodCodeId }, ...this.clauseDetailPeriodOptions];
                    }
                }
                if (liab.impactCodeId && liab.impactCode?.codeValue) {
                    if (!this.clauseDetailImpactOptions.some((o: any) => o.value === liab.impactCodeId)) {
                        this.clauseDetailImpactOptions = [{ label: liab.impactCode.codeValue, value: liab.impactCodeId }, ...this.clauseDetailImpactOptions];
                    }
                }
            });
            initialValue.liabilities.forEach((liab: any) => {
                const clauseDetailsArr = Array.isArray(liab.clauseDetails)
                    ? liab.clauseDetails.map((cd: any) => ({
                          id: cd.id || null,
                          kpiFrom: cd.kpiFrom ?? null,
                          kpiTo: cd.kpiTo ?? null,
                          kpiUom: cd.kpiUom || null,
                          kpiPerfFrom: cd.kpiPerfFrom ?? null,
                          kpiPerfTo: cd.kpiPerfTo ?? null,
                          chargeType: cd.chargeType || null,
                          chargeValue: cd.chargeValue ?? null,
                          chargeBasis: cd.chargeBasis || null
                      }))
                    : [];
                this.liabilities.push(
                    this.fb.group({
                        id: [liab.id || null],
                        slaCategoryId: [liab.slaCategoryId || null],
                        serviceLevelId: [liab.serviceLevelId || null],
                        KPIId: [liab.KPIId || null],
                        periodCodeId: [liab.periodCodeId || null],
                        impactCodeId: [liab.impactCodeId || null],
                        applicable: [liab.applicable || false],
                        clauseDetails: [clauseDetailsArr]
                    })
                );
            });
        }
        if (Array.isArray(initialValue.fuelSurcharge)) {
            this.diesels.clear();
            initialValue.fuelSurcharge.forEach((diesel: any) => {
                const cityIds = Array.isArray(diesel.fuelCity) ? diesel.fuelCity.map((fc: any) => fc.cityId) : [];
                if (Array.isArray(diesel.fuelCity)) {
                    diesel.fuelCity.forEach((fc: any) => {
                        const cityName = fc.city?.name || null;
                        const cityId = fc.cityId || null;
                        if (cityId && cityName) {
                            const alreadyExists = this.dieselCityOptions.find((o) => o.value === cityId);
                            if (!alreadyExists) {
                                this.dieselCityOptions.push({ label: cityName, value: cityId });
                            }
                        }
                    });
                }
                this.diesels.push(
                    this.fb.group({
                        baseValue: [diesel.baseValue || 0],
                        baseDate: [diesel.baseDate ? this.convertToDate(diesel.baseDate) : ''],
                        fuelPercentageOfFreight: [diesel.fuelPercentageOfFreight || 0],
                        fuelChangePercentage: [diesel.fuelChangePercentage || 0],
                        fuelCity: [cityIds]
                    })
                );
            });
            this._updateDieselsSignal();
        }
        if (Array.isArray(initialValue.exception)) {
            this.exception.clear();
            initialValue.exception.forEach((et: any, index: number) => {
                const areaNameIds = this.normalizeExceptionAreaNameIds(et.areaName);
                this.seedExceptionAreaNameOptions(et.areaName);
                this.exception.push(
                    this.fb.group({
                        zoneTypeId: et.zoneTypeId || null,
                        geoType: et.geoType || null,
                        areaName: [areaNameIds],
                        additionDays: et.additionDays || 0,
                        chargeRate: et.chargeRate || 0,
                        chargeType: et.chargeType || null,
                        chargeBasis: et.chargeBasis || null
                    })
                );

                // Seed row-specific area name options
                this._initExceptionRowOpts(index);
                const rowAreaOptions = this.areaNameOptions.filter((o) => areaNameIds.includes(o.value));
                this._exceptionRowOpts.get(index)!.areaNameOptions = this.mergeDropdownOptions(this._exceptionRowOpts.get(index)!.areaNameOptions, rowAreaOptions);
            });
            this._updateExceptionsSignal();
        }
        if (initialValue.attachments && Array.isArray(initialValue.attachments)) {
            this.displayDocumentArray = initialValue.attachments;
        }
        if (Array.isArray(initialValue.termsAndCondition)) {
            this.termsAndConditionList = [...initialValue.termsAndCondition];
            this.contractForm.patchValue({ termsAndCondition: this.termsAndConditionList });
        }
        this.contractForm.updateValueAndValidity();
        this.cdr.markForCheck();
    }

    convertToDate(value: any): Date | null {
        return this.parseExcelDate(value);
    }

    showContractVersion(index: number) {
        const version = this.contractVersions[index];
        this.patchFormWithInitialValue(version);
        if (version.documents && Array.isArray(version.documents)) {
            this.displayDocumentArray = version.documents;
        }
    }

    addLiability() {
        if (this.liabilitiesInputForm.valid) {
            if (this.currentClauseDetails.length === 0) {
                this.utilityService.showWarn('Please add at least one Clause Detail row.');
                return;
            }
            this.liabilities.push(
                this.fb.group({
                    slaCategoryId: [this.liabilitiesInputForm.value.slaCategoryId],
                    serviceLevelId: [this.liabilitiesInputForm.value.serviceLevelId],
                    KPIId: [this.liabilitiesInputForm.value.KPIId],
                    periodCodeId: [this.liabilitiesInputForm.value.periodCodeId],
                    impactCodeId: [this.liabilitiesInputForm.value.impactCodeId],
                    applicable: [this.liabilitiesInputForm.value.applicable],
                    clauseDetails: [[...this.currentClauseDetails]]
                })
            );
            this.liabilitiesInputForm.reset({ slaCategoryId: null, applicable: false });
            this.mainClauseCodeOptions = [];
            this.subClauseCodeOptions = [];
            this.currentClauseDetails = [];
            this.startAddClauseDetailRow();
        }
    }

    // --- Diesel Methods (Inline Row Edit) -----------------------------
    addDieselRow() {
        this.diesels.push(
            this.fb.group({
                baseValue: [null, [Validators.required, Validators.min(0)]],
                baseDate: [null, Validators.required],
                fuelPercentageOfFreight: [null, [Validators.required, Validators.min(0)]],
                fuelChangePercentage: [null, [Validators.min(0)]],
                fuelCity: [[], Validators.required]
            })
        );
        const newIdx = this.diesels.length - 1;
        this.dieselEditingSet = new Set([...this.dieselEditingSet, newIdx]);
        this._updateDieselsSignal();
        this.cdr.markForCheck();
    }

    geoTypeChangeListener() {
        this.rateChartInputForm.get('fromGeoType')?.valueChanges.subscribe((geoType: string) => {
            this.fromGeoNameOptions = [];
            this.rateChartInputForm.patchValue({ fromGeoName: null });
            if (!this.rateChartInputForm.get('toGeoType')?.value) {
                this.rateChartInputForm.patchValue({ toGeoType: geoType });
            }
            if (geoType) {
                const config = this.getGeoConfig(geoType);
                if (config) {
                    this.http.post<any>(environment.baseUrls.api + config.endpoint, { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' }).subscribe({
                        next: (res: any) => {
                            this.fromGeoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
                            this.cdr.markForCheck();
                        },
                        error: () => {
                            this.fromGeoNameOptions = [];
                            this.cdr.markForCheck();
                        }
                    });
                }
            }
        });

        this.rateChartInputForm.get('toGeoType')?.valueChanges.subscribe((geoType: string) => {
            this.toGeoNameOptions = [];
            this.rateChartInputForm.patchValue({ toGeoName: null });
            if (geoType) {
                const config = this.getGeoConfig(geoType);
                if (config) {
                    this.http.post<any>(environment.baseUrls.api + config.endpoint, { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' }).subscribe({
                        next: (res: any) => {
                            this.toGeoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
                            this.cdr.markForCheck();
                        },
                        error: () => {
                            this.toGeoNameOptions = [];
                            this.cdr.markForCheck();
                        }
                    });
                }
            }
        });
    }

    ntGeoTypeChangeListener() {
        this.ntRateChartInputForm.get('geoType')?.valueChanges.subscribe((geoTypeId: string) => {
            const config = this.getGeoConfig(geoTypeId);
            if (config) {
                this.http.post<any>(environment.baseUrls.api + config.endpoint, { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' }).subscribe({
                    next: (res: any) => {
                        this.geoNameOptions = this.mapGeoNameOptions(res.data?.data || [], config);
                        this.allGeoNames = [...this.geoNameOptions];
                        this.cdr.markForCheck();
                    },
                    error: () => {
                        this.geoNameOptions = [];
                        this.cdr.markForCheck();
                    }
                });
            } else {
                this.geoNameOptions = [];
                this.cdr.markForCheck();
            }
            this.ntRateChartInputForm.patchValue({ GeoName: null });
        });
    }

    labourGeoTypeChangeListener() {
        this.labourRateInputForm.get('geoType')?.valueChanges.subscribe((geoTypeId: string) => {
            const config = this.getGeoConfig(geoTypeId);
            if (config) {
                this.http.post<any>(environment.baseUrls.api + config.endpoint, { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' }).subscribe({
                    next: (res: any) => {
                        this.geoNameOptions = this.mapGeoNameOptions(res.data?.data || [], config);
                        this.allGeoNames = [...this.geoNameOptions];
                        this.cdr.markForCheck();
                    },
                    error: () => {
                        this.geoNameOptions = [];
                        this.cdr.markForCheck();
                    }
                });
            } else {
                this.geoNameOptions = [];
                this.cdr.markForCheck();
            }
            this.labourRateInputForm.patchValue({ GeoName: null });
        });
    }

    workItemPayload: any = { sortBy: 'createdAt', sortOrder: 'desc', select: { id: true, nameCode: true, itemId: true, workSubGroupId: true } };

    labourWorkGroupChangeListener() {
        this.labourRateInputForm.get('workSubGroupId')?.valueChanges.subscribe((workSubGroupId: string) => {
            if (workSubGroupId) {
                this.workItemPayload = { ...this.workItemPayload, filters: { workSubGroupId: workSubGroupId } };
            } else {
                const { filters, ...rest } = this.workItemPayload;
                this.workItemPayload = rest;
            }
            this.labourRateInputForm.patchValue({ workItemId: null });
            this.cdr.markForCheck();
        });
    }

    onTopLabourWorkGroupChange(event: any) {
        const id = event?.id ?? event?.value;
        const label = event?.itemWorkSubGroup?.codeValue ?? event?.label;
        if (id && label) {
            this._workGroupMap.set(String(id), String(label));
        }
    }

    onTopLabourWorkItemChange(event: any) {
        const id = event?.id ?? event?.value;
        const label = event?.nameCode ?? event?.label;
        if (id && label) {
            this._workItemMap.set(String(id), String(label));
        }
    }

    onLabourRowWorkItemChange(index: number, event: any) {
        const id = event?.id ?? event?.value;
        const label = event?.nameCode ?? event?.label;
        if (id && label) {
            this._workItemMap.set(String(id), String(label));
        }
    }

    initContractForm() {
        this.contractForm = this.fb.group(
            {
                customerProjectName: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9\s\._\/-]+$/)]],
                contractName: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9\s\._\/-]+$/)]],
                contractDescription: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9\s\._\/-]+$/)]],
                rfpNumber: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9!@#$%^&*()_\-={}[\]|:;"'<>,.?/~\s]+$/)]],
                rfpDate: ['', Validators.required],
                categoryId: [null, Validators.required],
                contractStartDate: ['', Validators.required],
                contractEndDate: ['', Validators.required],
                renewalDate: [null],
                renewalIncrement: [0, [Validators.pattern(/^\d*\.?\d+$/)]],
                flatSlab: [false],
                progressiveSlab: [false],
                loadingCutOffTime: [''],
                arrivalForUnloadingCutOffTime: [''],
                minimumChargeUom: [null],
                minimumCharge: [0, [Validators.pattern(/^\d*\.?\d+$/)]],
                standardContract: [false],
                customerId: [null],
                vendorId: [null],
                type: [null, Validators.required],
                buyType: [null],
                buyCompanyId: [null],
                rateCharts: this.fb.array([]),
                ntRateCharts: this.fb.array([]),
                labourRates: this.fb.array([]),
                fuelSurcharge: this.fb.array([]),
                exception: this.fb.array([]),
                liabilities: this.fb.array([]),
                documents: this.fb.array([]),
                termsAndCondition: [[]]
            },
            {
                validators: this.dateRangeValidator('contractStartDate', 'contractEndDate')
            }
        );
        this.rateCharts = this.contractForm.get('rateCharts') as FormArray;
        this.ntRateCharts = this.contractForm.get('ntRateCharts') as FormArray;
        this.labourRates = this.contractForm.get('labourRates') as FormArray;
        this.liabilities = this.contractForm.get('liabilities') as FormArray;
        this.documents = this.contractForm.get('documents') as FormArray;
        this.diesels = this.contractForm.get('fuelSurcharge') as FormArray;
        this.exception = this.contractForm.get('exception') as FormArray;
        this._updateRateChartsSignal();
        this._updateNtRateChartsSignal();
    }

    onChangeNtService(event: any) {
        const startDate = this.contractForm.get('contractStartDate')?.value;
        const endDate = this.contractForm.get('contractEndDate')?.value;
        if (startDate && endDate) {
            !this.ntRateChartInputForm.get('startDate')?.value && this.ntRateChartInputForm.get('startDate')?.setValue(startDate);
            !this.ntRateChartInputForm.get('endDate')?.value && this.ntRateChartInputForm.get('endDate')?.setValue(endDate);
        }
    }

    onChangeService(event: any) {
        const startDate = this.contractForm.get('contractStartDate')?.value;
        const endDate = this.contractForm.get('contractEndDate')?.value;
        if (startDate && endDate) {
            !this.rateChartInputForm.get('startDate')?.value && this.rateChartInputForm.get('startDate')?.setValue(startDate);
            !this.rateChartInputForm.get('endDate')?.value && this.rateChartInputForm.get('endDate')?.setValue(endDate);
        }
    }

    onGeoNameDropdownTypeahead(event: { filter: string }) {
        const geoTypeValue = this.ntRateChartInputForm.get('geoType')?.value;
        const config = this.getGeoConfig(geoTypeValue);
        if (!config) return;
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + config.endpoint, event.filter, config.optionValue, config.payload).subscribe((res: any) => {
            const arr = res?.data?.data || [];
            this.geoNameOptions = this.mapGeoNameOptions(arr, config);
            this.allGeoNames = [...this.geoNameOptions];
            this.cdr.markForCheck();
        });
    }

    onLabourGeoNameDropdownTypeahead(event: { filter: string }) {
        const geoTypeValue = this.labourRateInputForm.get('geoType')?.value;
        const config = this.getGeoConfig(geoTypeValue);
        if (!config) return;
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + config.endpoint, event.filter, config.optionValue, config.payload).subscribe((res: any) => {
            const arr = res?.data?.data || [];
            this.geoNameOptions = this.mapGeoNameOptions(arr, config);
            this.allGeoNames = [...this.geoNameOptions];
            this.cdr.markForCheck();
        });
    }

    onFromGeoNameDropdownTypeahead(event: { filter: string }): void {
        const geoTypeValue = this.rateChartInputForm.get('fromGeoType')?.value ?? this.rateChartInputForm.get('geoType')?.value;
        const config = this.getGeoConfig(geoTypeValue);
        if (!config) return;
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + config.endpoint, event.filter, config.optionValue, config.payload).subscribe((res: any) => {
            this.fromGeoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
            this.cdr.markForCheck();
        });
    }

    onToGeoNameDropdownTypeahead(event: { filter: string }): void {
        const geoTypeValue = this.rateChartInputForm.get('toGeoType')?.value ?? this.rateChartInputForm.get('geoType')?.value;
        const config = this.getGeoConfig(geoTypeValue);
        if (!config) return;
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + config.endpoint, event.filter, config.optionValue, config.payload).subscribe((res: any) => {
            this.toGeoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
            this.cdr.markForCheck();
        });
    }

    onVendorDropdownTypeahead(event: { filter: string }) {
        this.commonFunctionService
            .typeaheadDropdown(environment.baseUrls.api + VENDOR_ENDPOINTS.GET_ALL, event.filter, 'nameCode', {
                sortBy: 'nameCode',
                sortOrder: 'asc',
                include: { status: { select: { codeValue: true } } },
                filters: { status: { codeValue: 'Approved' } }
            })
            .subscribe((res: any) => {
                const arr = res?.data?.data || [];
                this.vendors = arr.map((item: any) => ({ label: item.nameCode, value: item.id }));
                this.cdr.markForCheck();
            });
    }

    onFuelCityDropdownTypeahead(event: { filter: string }) {
        this.commonFunctionService
            .typeaheadDropdown(environment.baseUrls.api + CITY_ENDPOINTS.GET_ALL, event.filter, 'name', {
                sortBy: 'name',
                sortOrder: 'asc'
            })
            .subscribe((res: any) => {
                const arr = res?.data?.data || [];
                this.dieselCityOptions = arr.map((item: any) => ({ label: item.name, value: item.id }));
                this.cdr.markForCheck();
            });
    }

    onCustomerDropdownTypeahead(event: { filter: string }) {
        this.commonFunctionService
            .typeaheadDropdown(environment.baseUrls.api + CUSTOMER_ENDPOINTS.GET_ALL, event.filter, 'nameCode', {
                sortBy: 'nameCode',
                sortOrder: 'asc'
            })
            .subscribe((res: any) => {
                const arr = res?.data?.data || [];
                this.customers = arr.map((item: any) => ({ label: item.nameCode, value: item.id }));
                this.cdr.markForCheck();
            });
    }

    onServiceDropdownTypeahead(event: { filter: string }) {
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + SERVICE_ENDPOINTS.GET_ALL, event.filter, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' }).subscribe((res: any) => {
            const arr = res?.data?.data || [];
            this.serviceIdOptions = arr.map((item: any) => ({ label: item.nameCode, value: item.id }));
            this.cdr.markForCheck();
        });
    }

    onSubServiceDropdownTypeahead(event: { filter: string }) {
        const serviceId = this.rateChartInputForm.get('serviceId')?.value;
        if (!serviceId) return;

        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, event.filter, 'name', { sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: serviceId } } }).subscribe((res: any) => {
            const arr = res?.data?.data || [];
            this.subServiceIdOptions = arr.map((item: any) => ({ label: item.name, value: item.id }));
            this.cdr.markForCheck();
        });
    }

    onNtSubServiceDropdownTypeahead(event: { filter: string }) {
        const serviceId = this.ntRateChartInputForm.get('serviceId')?.value;
        if (!serviceId) return;

        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, event.filter, 'name', { sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: serviceId } } }).subscribe((res: any) => {
            const arr = res?.data?.data || [];
            this.ntSubServiceIdOptions = arr.map((item: any) => ({ label: item.name, value: item.id }));
            this.cdr.markForCheck();
        });
    }

    onMaterialGroupDropdownTypeahead(event: { filter: string }) {
        this.apiClient
            .post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, {
                page: 1,
                limit: 100,
                sortBy: 'createdAt',
                sortOrder: 'desc',
                filters: { codeType: 'materialGroup' }
            })
            .subscribe((res: any) => {
                const items = res?.data?.data || res?.data || [];
                this.materialGroups = items.map((item: any) => ({ label: item.codeValue, value: item.codeValue }));
                this.cdr.markForCheck();
            });
    }

    onVehicleTypeDropdownTypeahead(event: { filter: string }) {
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + VEHICLE_TYPE_ENDPOINTS.GET_ALL, event.filter, 'vehicleType', { sortBy: 'vehicleType', sortOrder: 'asc' }).subscribe((res: any) => {
            const arr = res?.data?.data || [];
            this.vehicleTypes = arr.map((item: any) => ({ label: item.vehicleType, value: item.id }));
            this.cdr.markForCheck();
        });
    }

    getLabelFromOptions(value: string, optionsArray: any[], labelField: string = 'label'): string {
        const option = optionsArray.find((opt) => opt.value === value);
        return option ? option[labelField] : value;
    }

    getOptionLabel(value: string, options: any[]): string {
        return this.getLabelFromOptions(value, options);
    }

    private getLabel(options: any[], id: any, fallback: string = ''): string {
        if (Array.isArray(id)) {
            if (id.length === 0) return fallback;
            const labels = id
                .map((singleId) => {
                    const item = options.find((opt) => opt.value === singleId);
                    return item ? item.label || item.name : singleId?.toString();
                })
                .filter((label) => label);
            return labels.length > 0 ? labels.join(', ') : fallback;
        }
        const item = options.find((opt) => opt.value === id);
        return item ? item.label || item.name : id?.toString() || fallback;
    }

    private ensureStringOption(options: { label: string; value: string }[], value: string | null | undefined): { label: string; value: string }[] {
        const v = value?.toString().trim();
        if (!v) return options;
        if (options.some((o) => o.value === v)) return options;
        return [{ label: v, value: v }, ...options];
    }

    private mapGeoNameOptions(items: any[], config: { optionLabel: (item: any) => string; optionValue: string }): DropdownOption[] {
        return items.map((item: any) => {
            const label = config.optionLabel ? config.optionLabel(item) : item.nameCode || item.name;
            const value = item[config.optionValue] ?? item.name ?? item.nameCode ?? item.id;
            return {
                label: label || value || '',
                value: value || '',
                id: item.id
            };
        });
    }

    private normalizeExceptionAreaNameIds(areaName: any): string[] {
        if (!areaName) return [];
        const rows = Array.isArray(areaName) ? areaName : [areaName];
        return rows
            .map((item: any) => {
                if (typeof item === 'string') return item;
                return item?.zoneId || item?.id || item?.value || null;
            })

            .filter((id: any): id is string => !!id);
    }

    private seedExceptionAreaNameOptions(areaName: any): void {
        const rows = Array.isArray(areaName) ? areaName : areaName ? [areaName] : [];
        rows.forEach((item: any) => {
            const value = typeof item === 'string' ? item : item?.zoneId || item?.id || item?.value;
            const label = typeof item === 'string' ? item : item?.zone?.nameCode || item?.zone?.name || item?.nameCode || item?.name || item?.label || value;
            if (value && label) {
                const option = { label, value, id: value };
                if (!this.areaNameOptions.some((existing) => existing.value === value)) {
                    this.areaNameOptions.push(option);
                }
                this.exceptionAreaNameLabelOptions = this.mergeDropdownOptions(this.exceptionAreaNameLabelOptions, [option]);
            }
        });
    }

    private mergeDropdownOptions(existing: DropdownOption[], incoming: DropdownOption[]): DropdownOption[] {
        return [...new Map<string, DropdownOption>([...existing, ...incoming].filter((option) => !!option?.value).map((option: DropdownOption): [string, DropdownOption] => [option.value, option])).values()];
    }

    private buildDeliveryZonePayload(geoType: string | null | undefined, selectedGeoValue: string | null | undefined, options: DropdownOption[], zoneSearchTerm?: string): any | null {
        const normalizedGeoType = geoType?.toString().trim();
        if (!normalizedGeoType || !selectedGeoValue) return null;

        const selectedGeoId = options.find((opt) => opt.value === selectedGeoValue)?.id;
        const geoFilterKey = this.zoneGeoFilterKeys[normalizedGeoType];
        const filters: any = { geoType: normalizedGeoType };

        if (selectedGeoId && geoFilterKey) {
            filters.geo = { some: { [geoFilterKey]: selectedGeoId } };
        } else {
            filters.name = selectedGeoValue;
        }

        if (zoneSearchTerm) {
            filters.name = { contains: zoneSearchTerm };
        }

        return { filters };
    }

    private buildExceptionAreaNamePayload(zoneTypeId?: string | null, geoType?: string | null, searchTerm?: string): any | null {
        const selectedZoneTypeId = zoneTypeId || this.exceptionInputForm.get('zoneTypeId')?.value;
        const selectedGeoType = geoType || this.exceptionInputForm.get('geoType')?.value;
        if (!selectedZoneTypeId || !selectedGeoType) return null;

        const filters: any = {
            typeId: selectedZoneTypeId,
            geoType: selectedGeoType
        };

        if (searchTerm) {
            filters.name = { contains: searchTerm };
        }

        return {
            filters,
            include: {
                type: true
            },
            sortBy: 'name',
            sortOrder: 'asc'
        };
    }

    private loadGeoNameOptionsByName(geoType: string | null | undefined, name: string | null | undefined) {
        const g = geoType?.toString().trim();
        const n = name?.toString().trim();
        if (!g || !n) return;
        const config = this.getGeoConfig(g);
        if (!config) return;

        const payload: any = {
            ...config.payload,
            sortBy: config.optionValue,
            sortOrder: 'asc',
            filters: {
                ...(config.payload?.filters || {}),
                [config.optionValue]: { contains: n }
            }
        };

        return this.http.post<any>(environment.baseUrls.api + config.endpoint, payload);
    }

    onSubmit(submitFlag: boolean = false) {
        if (this.ntEditingSet.size > 0 || this.transportEditingSet.size > 0 || this.exceptionEditingSet.size > 0) {
            this.utilityService.showWarn(this.t('validation.saveOpenRowsFirst', 'Please save or cancel all open table rows before submitting.'));
            return;
        }
        this.addContract(submitFlag);
    }

    cleanPayload(payload: any): any {
        return Object.fromEntries(Object.entries(payload).filter(([key, value]) => value !== null && value !== '' && value !== undefined));
    }

    addContract(submitFlag: boolean = false) {
        if (!this.contractForm.valid) return;
        const { documents, ...formDataWithoutDocs } = this.contractForm.getRawValue();
        const convertDates = (obj: any): any => {
            if (obj instanceof File || obj instanceof Blob) return obj;
            if (obj && typeof obj === 'object' && obj.fileUpload) return obj;
            if (Array.isArray(obj)) return obj.map(convertDates);
            if (obj && typeof obj === 'object') {
                return Object.fromEntries(
                    Object.entries(obj).map(([key, val]) => {
                        if (val instanceof Date) return [key, val.toISOString()];
                        if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) return [key, new Date(val).toISOString()];
                        return [key, convertDates(val)];
                    })
                );
            }
            return obj;
        };
        let payload = convertDates(this.cleanPayload(formDataWithoutDocs));
        if (payload.buyType && typeof payload.buyType === 'object') {
            payload.buyType = payload.buyType.value || payload.buyType.codeValue || null;
        }
        if (Array.isArray(payload.rateCharts)) {
            payload.rateCharts = payload.rateCharts.map((rc: any) => ({
                ...rc,
                materialGroup: typeof rc.materialGroup === 'object' ? (rc.materialGroup?.codeValue ?? null) : rc.materialGroup || null
            }));
        }
        if (Array.isArray(payload.ntRateCharts)) {
            payload.ntRateCharts = payload.ntRateCharts.map((rc: any) => ({
                ...rc,
                materialGroup: typeof rc.materialGroup === 'object' ? (rc.materialGroup?.codeValue ?? null) : rc.materialGroup || null
            }));
        }
        if (submitFlag) payload = { ...payload, submit: true };
        if (payload.type === 'BUY') {
            payload.customerId = null;
            if (payload.buyType === 'INTERNAL') {
                payload.vendorId = null;
                payload.buyCompanyId = this.contractForm.get('buyCompanyId')?.value || this.getCurrentCompanyId() || null;
            } else if (payload.buyType === 'EXTERNAL') {
                payload.buyCompanyId = null;
            } else if (payload.standardContract) {
                payload.vendorId = null;
                payload.buyCompanyId = null;
            }
        } else if (payload.type === 'SELL') {
            payload.vendorId = null;
            payload.buyType = null;
            payload.buyCompanyId = null;
        }
        const formData = new FormData();
        formData.append('data', JSON.stringify(payload));
        this.uploadedFiles.length &&
            (this.uploadedFiles || []).forEach((item, idx) => {
                const uniqueId = item.id;
                const meta = { ...item, uniqueId };
                const fileName = item.originalFile instanceof File ? item.originalFile.name : 'unnamed_blob';
                formData.append('files', item.originalFile, `${uniqueId}_${fileName}`);
                formData.append(`filesMeta`, JSON.stringify(meta));
            });
        const request$ = this.isEditMode && this.contractId ? this.contractService.updateContract(this.contractId, formData) : this.contractService.addContract(formData);
        request$.subscribe({
            next: () => this.router.navigate(['/masterData/creditControl/customer-contract']),
            error: (error) => console.error(error?.error?.message)
        });
    }

    isFormValid(): boolean {
        if (!this.contractForm.valid) {
            Object.keys(this.contractForm.controls).forEach((key) => {
                const control = this.contractForm.get(key);
                if (control?.invalid) {
                    console.log(`[Form Debug] Invalid control: ${key}`, control.errors);
                    if (control instanceof FormArray) {
                        control.controls.forEach((c, idx) => {
                            if (c.invalid) console.log(`[Form Debug] Invalid array ${key} item ${idx}:`, c.errors);
                        });
                    }
                }
            });
            return false;
        }

        if (this.isTypeSell()) {
            if (!this.contractForm.get('standardContract')?.value && !this.contractForm.get('customerId')?.value) {
                return false;
            }
        } else if (this.isTypeBuy()) {
            if (this.isBuyTypeInternal()) {
                if (!this.contractForm.get('buyCompanyId')?.value) {
                    return false;
                }
            } else if (this.isBuyTypeExternal()) {
                if (!this.contractForm.get('vendorId')?.value) {
                    return false;
                }
            } else {
                return false;
            }
        }
        return true;
    }

    onStandardContractChange() {
        if (this.contractForm.get('standardContract')?.value) {
            this.contractForm.patchValue({
                customerId: null,
                vendorId: null,
                buyType: null,
                buyCompanyId: null
            });
            this.selectedBuyCompanyName = '';
        }
    }

    onChangeType() {
        this.contractForm.patchValue({
            customerId: null,
            vendorId: null,
            buyType: null,
            buyCompanyId: null
        });
        this.selectedBuyCompanyName = '';
        if (this.isTypeSell()) {
            this.loadCustomers(undefined, true);
        }
    }

    onChangeBuyType() {
        const buyType = this.contractForm.get('buyType')?.value;
        const str = typeof buyType === 'object' ? buyType?.value || buyType?.codeValue || '' : String(buyType || '');
        const norm = str.trim().toUpperCase();
        if (norm === 'INTERNAL') {
            const compId = this.getCurrentCompanyId();
            const compName = this.getCurrentCompanyName();
            this.contractForm.patchValue({
                buyType: 'INTERNAL',
                buyCompanyId: compId,
                vendorId: null
            });
            this.selectedBuyCompanyName = compName;
        } else if (norm === 'EXTERNAL') {
            this.contractForm.patchValue({
                buyType: 'EXTERNAL',
                buyCompanyId: null
            });
            this.selectedBuyCompanyName = '';
            const currentVendorId = this.contractForm.get('vendorId')?.value || this.selectedContract?.vendorId || this.selectedData?.vendorId || null;
            if (currentVendorId && !this.contractForm.get('vendorId')?.value) {
                this.contractForm.patchValue({ vendorId: currentVendorId });
            }
            this.loadVendors(currentVendorId);
        } else {
            this.contractForm.patchValue({
                buyCompanyId: null,
                vendorId: null
            });
            this.selectedBuyCompanyName = '';
        }
        this.cdr.markForCheck();
    }

    formatDisplayDate(dateVal: any): string {
        if (!dateVal) return '';
        const date = this.parseExcelDate(dateVal);
        if (!date) return '';
        const day = date.getDate().toString().padStart(2, '0');
        const month = date.toLocaleString('en-US', { month: 'short' });
        const year = date.getFullYear();
        return `${day}-${month}-${year}`;
    }

    loadCategories() {
        this.globalService.getQuickCode({ filters: { codeType: 'CustPayCategory' }, select: { id: true, codeValue: true }, sortBy: 'codeValue', sortOrder: 'asc' }).subscribe((res: any) => {
            this.categories = (res?.data?.data || []).map((item: any) => ({ label: item.codeValue, value: item.id }));
        });
    }
    loadMinimumChargeUom(): void {
        this.globalService
            .getUom({ filters: { type: { codeValue: 'Weight' } }, select: { id: true, typeId: true, options: true }, sortBy: 'options', sortOrder: 'asc' })

            .subscribe({
                next: (res: any) => {
                    this.minimumChargeUomOptions = [
                        ...new Map<string, DropdownOption>(
                            (res?.data?.data || [])
                                .flatMap((i: any) =>
                                    (i.optionDetails || []).map(
                                        (o: any): DropdownOption => ({
                                            label: o.aliasName || o.value,
                                            value: o.value
                                        })
                                    )
                                )
                                .map((item: DropdownOption): [string, DropdownOption] => [item.value, item])
                        ).values()
                    ].sort((a, b) => a.label.localeCompare(b.label));
                },
                error: () => {
                    this.minimumChargeUomOptions = [];
                }
            });
    }
    loadCustomers(id?: string, forceLoadAll: boolean = false) {
        const customerId = id || this.selectedContract?.customerId;
        
        if (!customerId && !forceLoadAll) {
            this.customers = [];
            return;
        }

        const filters: any = customerId ? { id: customerId } : {};

        this.creditControlService.getCustomer({ filters, select: { id: true, nameCode: true }, sortBy: 'nameCode', sortOrder: 'asc' }).subscribe((res: any) => {
            this.customers = (res?.data?.data || []).map((item: any) => ({ label: item.nameCode, value: item.id }));
        });
    }
    loadCityOptions() {
        this.geoService.getCity({ select: { id: true, name: true }, sortBy: 'name', sortOrder: 'asc' }).subscribe((res: any) => {
            this.dieselCityOptions = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
        });
    }
    loadTransitUom(): void {
        this.globalService
            .getUom({ filters: { type: { codeValue: 'Time' } }, select: { id: true, typeId: true, options: true }, sortBy: 'options', sortOrder: 'asc' })

            .subscribe({
                next: (res: any) => {
                    this.transitUom = [
                        ...new Map<string, DropdownOption>(
                            (res?.data?.data || [])
                                .flatMap((i: any) =>
                                    (i.optionDetails || []).map(
                                        (o: any): DropdownOption => ({
                                            label: o.aliasName || o.value,
                                            value: o.value
                                        })
                                    )
                                )
                                .map((item: DropdownOption): [string, DropdownOption] => [item.value, item])
                        ).values()
                    ].sort((a, b) => a.label.localeCompare(b.label));
                },
                error: () => {
                    this.transitUom = [];
                }
            });
    }
    loadVendors(id?: string | null) {
        const filters: any = { status: { codeValue: 'Approved' }, ...(id ? { id } : {}) };
        this.accountService
            .getVendor({
                select: { id: true, nameCode: true },
                sortBy: 'nameCode',
                sortOrder: 'asc',
                filters
            })
            .subscribe((res: any) => {
                this.vendors = (res?.data?.data || []).map((item: any) => ({ label: item.nameCode, value: item.id }));
            });
    }
    loadMaterialGroups() {
        this.apiClient
            .post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, {
                page: 1,
                limit: 100,
                sortBy: 'createdAt',
                sortOrder: 'desc',
                filters: { codeType: 'materialGroup' }
            })
            .subscribe((res: any) => {
                const items = res?.data?.data || res?.data || [];
                this.materialGroups = items.map((item: any) => ({ label: item.codeValue, value: item.codeValue }));
            });
    }
    loadVehicleType() {
        this.fleetService.getVehicleType({ select: { id: true, vehicleType: true }, sortBy: 'vehicleType', sortOrder: 'asc' }).subscribe((res: any) => {
            this.vehicleTypes = (res?.data?.data || []).map((item: any) => ({ label: item.vehicleType, value: item.id }));
        });
    }

    onChangeGeoTypeT(event: any) {
        this.geoTypeT = event.value;
        // const fromPayload = this.buildDeliveryZonePayload(this.geoTypeT, this.fromGeoName, this.fromGeoNameOptions);
        // const toPayload = this.buildDeliveryZonePayload(this.geoTypeT, this.toGeoName, this.toGeoNameOptions);
        // if (fromPayload) this.loadDeliveryZoneOdaOptions(fromPayload, 'fromDeliveryZone');
        // if (toPayload) this.loadDeliveryZoneOdaOptions(toPayload, 'toDeliveryZone');
    }
    onChangeFromGeoName(event: any) {
        this.fromGeoName = event.value;
        // const payload = this.buildDeliveryZonePayload(this.geoTypeT, this.fromGeoName, this.fromGeoNameOptions);
        // if (payload) this.loadDeliveryZoneOdaOptions(payload, 'fromDeliveryZone');
    }
    onChangeToGeoName(event: any) {
        this.toGeoName = event.value;
        // const payload = this.buildDeliveryZonePayload(this.geoTypeT, this.toGeoName, this.toGeoNameOptions);
        // if (payload) this.loadDeliveryZoneOdaOptions(payload, 'toDeliveryZone');
    }
    onChangeGeoType(event: any) {
        this.geoType = event.value;
        // const payload = this.buildDeliveryZonePayload(this.geoType, this.geoName, this.geoNameOptions);
        // if (payload) this.loadDeliveryZoneOdaOptions(payload, 'deliveryZone');
    }
    onChangeGeoName(event: any) {
        this.geoName = event.value;
        // const payload = this.buildDeliveryZonePayload(this.geoType, this.geoName, this.geoNameOptions);
        // if (payload) this.loadDeliveryZoneOdaOptions(payload, 'deliveryZone');
    }
    onZoneTypeChange(event?: any) {
        this.zoneType = this.zoneTypeOptions.find((opt) => opt.value === event.value)?.label;
        this.exceptionInputForm.patchValue({ areaName: [] });
        this.areaNameOptions = [];
        const payload = this.buildExceptionAreaNamePayload(event?.value, this.geoTypeE);
        if (payload) this.loadDeliveryZoneOdaOptions(payload, 'areaName');
    }
    onGeoTypeChange(event?: any) {
        this.geoTypeE = event.value;
        this.exceptionInputForm.patchValue({ areaName: [] });
        this.areaNameOptions = [];
        const payload = this.buildExceptionAreaNamePayload(this.exceptionInputForm.get('zoneTypeId')?.value, this.geoTypeE);
        if (payload) this.loadDeliveryZoneOdaOptions(payload, 'areaName');
    }
    onAreaNameDropdownTypeahead(event?: any) {
        if (event?.filter && event?.filter?.length < 2) return;
        const payload = this.buildExceptionAreaNamePayload(this.exceptionInputForm.get('zoneTypeId')?.value, this.exceptionInputForm.get('geoType')?.value, event?.filter);
        if (payload) this.loadDeliveryZoneOdaOptions(payload, 'areaName');
    }
    onFromDeliveryZoneChange(event?: any) {
        if (!this.geoTypeT && !this.fromGeoName) return;
        if (event?.filter && event?.filter?.length < 2) return;
        // const payload = this.buildDeliveryZonePayload(this.geoTypeT, this.fromGeoName, this.fromGeoNameOptions, event?.filter);
        // if (payload) this.loadDeliveryZoneOdaOptions(payload, 'fromDeliveryZone');
    }
    onToDeliveryZoneChange(event?: any) {
        if (!this.geoTypeT || !this.toGeoName) return;
        if (event?.filter && event?.filter?.length < 2) return;
        // const payload = this.buildDeliveryZonePayload(this.geoTypeT, this.toGeoName, this.toGeoNameOptions, event?.filter);
        // if (payload) this.loadDeliveryZoneOdaOptions(payload, 'toDeliveryZone');
    }
    onDeliveryZoneChange(event?: any) {
        if (!this.geoType || !this.geoName) return;
        if (event?.filter && event?.filter?.length < 2) return;
        // if (payload) this.loadDeliveryZoneOdaOptions(payload, 'deliveryZone');
    }

    onDeliveryZoneTypeahead(event: any): void {
        const payload = this.buildDeliveryZonePayload(this.labourRateInputForm.get('geoType')?.value, this.labourRateInputForm.get('GeoName')?.value, this.geoNameOptions, event?.filter);
        if (payload) this.loadDeliveryZoneOdaOptions(payload, 'deliveryZone');
    }
    loadSubServiceLov() {
        const payload = { select: { id: true, name: true }, sortBy: 'name', sortOrder: 'asc' };
        this.http.post<any>(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, payload).subscribe((res: any) => {
            this.subServiceLov = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
        });
    }

    private loadDeliveryZoneOdaOptions(payload: any, type: string = ''): void {
        if (!payload) return;
        const apiEndpoint = environment.baseUrls.api + this.endpoints.GET_ODA;
        this.commonFunctionService.postApi(apiEndpoint, payload).subscribe((response: any) => {
            if (response) {
                let options: DropdownOption[] = (response?.data?.data || []).map((item: any) =>
                    type === 'areaName' || type.startsWith('areaName_')
                        ? {
                              label: item?.nameCode || item?.name || 'Normal',
                              value: item?.id || 'Normal',
                              id: item?.id
                          }
                        : {
                              label: item?.type?.codeValue || item?.type?.moduleName || item?.name || 'Normal',
                              value: item?.typeId || item?.name || 'Normal',
                              id: item?.id
                          }
                );
                if (response?.data?.data?.length === 0 && !(type === 'areaName' || type.startsWith('areaName_'))) options = [{ label: 'Normal', value: 'Normal' }];
                // if (type === 'fromDeliveryZone') {
                //   this.fromDeliveryZoneOptions = options;
                //   this.rateChartInputForm.patchValue({ fromDeliveryZone: options[0]?.label || 'Normal' });
                //   this.cdr.markForCheck();
                // } else if (type === 'toDeliveryZone') {
                //   this.toDeliveryZoneOptions = options;
                //   this.rateChartInputForm.patchValue({ toDeliveryZone: options[0]?.label || 'Normal' });
                //   this.cdr.markForCheck();
                // } else
                if (type === 'deliveryZone') {
                    this.deliveryZoneOptions = options;
                } else if (type === 'areaName' || type.startsWith('areaName_')) {
                    if (type.startsWith('areaName_')) {
                        const idx = parseInt(type.split('_')[1], 10);
                        if (!isNaN(idx)) {
                            this._initExceptionRowOpts(idx);
                            this._exceptionRowOpts.get(idx)!.areaNameOptions = options;
                            this.cdr.markForCheck();
                        }
                    } else {
                        this.areaNameOptions = options;
                    }
                    this.exceptionAreaNameLabelOptions = this.mergeDropdownOptions(this.exceptionAreaNameLabelOptions, options);
                }
            }
        });
    }

    loadSlaCode() {
        this.globalService.getQuickCode({ filters: { codeType: 'SLACategory' }, select: { id: true, codeValue: true }, sortBy: 'codeValue', sortOrder: 'asc' }).subscribe((res: any) => {
            this.typeOptions = (res?.data?.data || []).map((item: any) => ({ label: item.codeValue, value: item.id }));
        });
    }

    private setupSlaChangeListeners(): void {
        this.liabilitiesInputForm.get('slaCategoryId')?.valueChanges.subscribe((slaCategoryId) => {
            this.liabilitiesInputForm.patchValue({ serviceLevelId: null, KPIId: null }, { emitEvent: false });
            this.mainClauseCodeOptions = [];
            this.subClauseCodeOptions = [];
            if (slaCategoryId) {
                this.loadServiceLevelOptions(slaCategoryId);
            }
        });
        this.liabilitiesInputForm.get('serviceLevelId')?.valueChanges.subscribe((serviceLevelId) => {
            this.liabilitiesInputForm.patchValue({ KPIId: null }, { emitEvent: false });
            this.subClauseCodeOptions = [];
            const slaCategoryId = this.liabilitiesInputForm.get('slaCategoryId')?.value;
            if (slaCategoryId && serviceLevelId) {
                this.loadKpiOptions(slaCategoryId, serviceLevelId);
            }
        });
    }

    loadServiceLevelOptions(slaCategoryId: string): void {
        if (!slaCategoryId) {
            this.mainClauseCodeOptions = [];
            return;
        }
        this.globalService
            .getSlaMaster({
                filters: { slaCategoryId },
                include: { serviceLevel: { select: { id: true, codeValue: true } } },
                sortBy: 'createdAt',
                sortOrder: 'asc',
                page: 1,
                limit: 500
            })
            .subscribe((res: any) => {
                const records = res?.data?.data || [];
                const seen = new Set<string>();
                this.mainClauseCodeOptions = records.reduce((acc: DropdownOption[], item: any) => {
                    if (item.serviceLevelId && item.serviceLevel?.codeValue && !seen.has(item.serviceLevelId)) {
                        seen.add(item.serviceLevelId);
                        this.slaServiceLevelCache[String(item.serviceLevelId)] = item.serviceLevel.codeValue;
                        acc.push({ label: item.serviceLevel.codeValue, value: item.serviceLevelId });
                    }
                    return acc;
                }, []);
                this.cdr.markForCheck();
            });
    }

    loadKpiOptions(slaCategoryId: string, serviceLevelId: string): void {
        if (!slaCategoryId || !serviceLevelId) {
            this.subClauseCodeOptions = [];
            return;
        }
        this.globalService
            .getSlaMaster({
                filters: { slaCategoryId, serviceLevelId },
                include: { KPI: { select: { id: true, codeValue: true } } },
                sortBy: 'createdAt',
                sortOrder: 'asc',
                page: 1,
                limit: 500
            })
            .subscribe((res: any) => {
                const records = res?.data?.data || [];
                const seen = new Set<string>();
                this.subClauseCodeOptions = records.reduce((acc: DropdownOption[], item: any) => {
                    if (item.KPIId && item.KPI?.codeValue && !seen.has(item.KPIId)) {
                        seen.add(item.KPIId);
                        this.slaKpiCache[String(item.KPIId)] = item.KPI.codeValue;
                        acc.push({ label: item.KPI.codeValue, value: item.KPIId });
                    }
                    return acc;
                }, []);
                this.cdr.markForCheck();
            });
    }

    onSlaCategoryTypeahead(event: { filter: string }): void {
        this.commonFunctionService
            .typeaheadDropdown(environment.baseUrls.api + 'quick/search-generalCode', event.filter, 'codeValue', { filters: { codeType: 'SLACategory' }, select: { id: true, codeValue: true }, sortBy: 'codeValue', sortOrder: 'asc' })
            .subscribe((res: any) => {
                this.typeOptions = (res?.data?.data || []).map((item: any) => ({ label: item.codeValue, value: item.id }));
                this.cdr.markForCheck();
            });
    }

    onServiceLevelTypeahead(event: { filter: string }): void {
        const slaCategoryId = this.liabilitiesInputForm.get('slaCategoryId')?.value;
        if (!slaCategoryId) return;
        const filters: any = { slaCategoryId };
        if (event.filter && event.filter.length >= 2) {
            filters['serviceLevel'] = { codeValue: { contains: event.filter, mode: 'insensitive' } };
        }
        this.globalService
            .getSlaMaster({
                filters,
                include: { serviceLevel: { select: { id: true, codeValue: true } } },
                sortBy: 'createdAt',
                sortOrder: 'asc',
                page: 1,
                limit: 500
            })
            .subscribe((res: any) => {
                const records = res?.data?.data || [];
                const seen = new Set<string>();
                this.mainClauseCodeOptions = records.reduce((acc: DropdownOption[], item: any) => {
                    if (item.serviceLevelId && item.serviceLevel?.codeValue && !seen.has(item.serviceLevelId)) {
                        seen.add(item.serviceLevelId);
                        this.slaServiceLevelCache[String(item.serviceLevelId)] = item.serviceLevel.codeValue;
                        acc.push({ label: item.serviceLevel.codeValue, value: item.serviceLevelId });
                    }
                    return acc;
                }, []);
                this.cdr.markForCheck();
            });
    }

    onKpiTypeahead(event: { filter: string }): void {
        const slaCategoryId = this.liabilitiesInputForm.get('slaCategoryId')?.value;
        const serviceLevelId = this.liabilitiesInputForm.get('serviceLevelId')?.value;
        if (!slaCategoryId || !serviceLevelId) return;
        const filters: any = { slaCategoryId, serviceLevelId };
        if (event.filter && event.filter.length >= 2) {
            filters['KPI'] = { codeValue: { contains: event.filter, mode: 'insensitive' } };
        }
        this.globalService
            .getSlaMaster({
                filters,
                include: { KPI: { select: { id: true, codeValue: true } } },
                sortBy: 'createdAt',
                sortOrder: 'asc',
                page: 1,
                limit: 500
            })
            .subscribe((res: any) => {
                const records = res?.data?.data || [];
                const seen = new Set<string>();
                this.subClauseCodeOptions = records.reduce((acc: DropdownOption[], item: any) => {
                    if (item.KPIId && item.KPI?.codeValue && !seen.has(item.KPIId)) {
                        seen.add(item.KPIId);
                        this.slaKpiCache[String(item.KPIId)] = item.KPI.codeValue;
                        acc.push({ label: item.KPI.codeValue, value: item.KPIId });
                    }
                    return acc;
                }, []);
                this.cdr.markForCheck();
            });
    }

    onPeriodCodeTypeahead(event: { filter: string }): void {
        this.commonFunctionService
            .typeaheadDropdown(environment.baseUrls.api + 'quick/search-generalCode', event.filter, 'codeValue', { filters: { codeType: 'PeriodCode' }, select: { id: true, codeValue: true }, sortBy: 'codeValue', sortOrder: 'asc' })
            .subscribe((res: any) => {
                this.clauseDetailPeriodOptions = (res?.data?.data || []).map((item: any) => ({ label: item.codeValue, value: item.id }));
                this.cdr.markForCheck();
            });
    }

    onImpactCodeTypeahead(event: { filter: string }): void {
        this.commonFunctionService
            .typeaheadDropdown(environment.baseUrls.api + 'quick/search-generalCode', event.filter, 'codeValue', { filters: { codeType: 'ImpactCode' }, select: { id: true, codeValue: true }, sortBy: 'codeValue', sortOrder: 'asc' })
            .subscribe((res: any) => {
                this.clauseDetailImpactOptions = (res?.data?.data || []).map((item: any) => ({ label: item.codeValue, value: item.id }));
                this.cdr.markForCheck();
            });
    }

    loadDieselUom() {
        this.globalService
            .getUom({ filters: { type: { codeValue: 'Inventory' } }, select: { id: true, typeId: true, options: true }, sortBy: 'options', sortOrder: 'asc' })

            .subscribe((res: any) => {
                this.dieselUomOptions = (res?.data?.data || []).flatMap((i: any) =>
                    (i.optionDetails || []).map((o: any) => ({
                        label: o.aliasName || o.value,
                        value: o.value
                    }))
                );
            });
    }
    loadRateBasisCode() {
        // Backend expects codeValue strings for Rate Basis / Increment Base in contract rate charts.
        // Rate Basis: load options by sending codeValue 'Contract' in payload
        const rateBasisPayload = {
            filters: { type: { codeValue: 'Contract' } },
            select: { id: true, typeId: true, options: true },
            sortBy: 'options',
            sortOrder: 'asc'
        };

        this.globalService.getUom(rateBasisPayload).subscribe({
            next: (res: any) => {
                this.rateBasisCodeOptions = (res?.data?.data || []).flatMap((i: any) =>
                    (i.optionDetails || []).map((o: any) => ({
                        label: o.aliasName || o.value,
                        value: o.value
                    }))
                );

                // Fallback if API returns nothing
                if (!this.rateBasisCodeOptions.length) {
                    this.rateBasisCodeOptions = [{ label: 'Contract', value: 'Contract' }];
                }
            },
            error: () => {
                this.rateBasisCodeOptions = [{ label: 'Contract', value: 'Contract' }];
            }
        });

        // Increment Base: load clubbed options by sending codeValue array in payload
        const incrementBaseTypeCodeValues = ['Contract', 'Weight', 'Volume'] as const;
        const payload = {
            filters: { type: { codeValue: { in: [...incrementBaseTypeCodeValues] } } },
            select: { id: true, typeId: true, options: true },
            sortBy: 'options',
            sortOrder: 'asc'
        };

        this.globalService.getUom(payload).subscribe({
            next: (res: any) => {
                this.incrementBaseOptions = (res?.data?.data || []).flatMap((i: any) =>
                    (i.optionDetails || []).map((o: any) => ({
                        label: o.aliasName || o.value,
                        value: o.value
                    }))
                );

                // Fallback to the type names if API returns nothing
                if (!this.incrementBaseOptions.length) {
                    this.incrementBaseOptions = incrementBaseTypeCodeValues.map((v) => ({ label: v, value: v }));
                }
            },
            error: () => {
                this.incrementBaseOptions = incrementBaseTypeCodeValues.map((v) => ({ label: v, value: v }));
            }
        });
    }

    loadRateBasisUom(): void {
        const payload = {
            filters: {
                type: {
                    codeValue: {
                        in: ['Distance', 'Weight', 'Volume', 'Inventory']
                    }
                }
            },
            select: { id: true, typeId: true, options: true }
        };
        this.globalService.getUom(payload).subscribe({
            next: (res: any) => {
                this.rateBasisUomOptions = [
                    ...new Map<string, DropdownOption>(
                        (res?.data?.data || [])
                            .flatMap((item: any) =>
                                (item.optionDetails || []).map(
                                    (option: any): DropdownOption => ({
                                        label: option.aliasName || option.value,
                                        value: option.value
                                    })
                                )
                            )
                            .map((item: DropdownOption): [string, DropdownOption] => [item.value, item])
                    ).values()
                ].sort((a, b) => a.label.localeCompare(b.label));
            },
            error: () => {
                this.rateBasisUomOptions = [];
            }
        });
    }

    private _getCurrentlySelectedChargeTypeIds(): Set<string> {
        const selected = new Set<string>();
        const collect = (val: any) => {
            if (!val) return;
            if (Array.isArray(val)) {
                val.forEach((v) => {
                    if (v != null) selected.add(String(v));
                });
            } else if (typeof val === 'string' || typeof val === 'number') {
                selected.add(String(val));
            }
        };

        (this.rateCharts?.controls || []).forEach((ctrl) => {
            collect(ctrl.get('chargeTypeId')?.value);
            collect(ctrl.get('includingChargeType')?.value);
        });
        (this.ntRateCharts?.controls || []).forEach((ctrl) => {
            collect(ctrl.get('chargeTypeId')?.value);
            collect(ctrl.get('includingChargeType')?.value);
        });
        collect(this.rateChartInputForm?.get('chargeTypeId')?.value);
        collect(this.rateChartInputForm?.get('includingChargeType')?.value);
        collect(this.ntRateChartInputForm?.get('chargeTypeId')?.value);
        collect(this.ntRateChartInputForm?.get('includingChargeType')?.value);

        return selected;
    }

    loadChargeTypes(filterQuery?: string, isNextPage: boolean = false): void {
        if (isNextPage) {
            if (this.chargeTypeLoading || !this.chargeTypeHasMore) return;
        } else {
            this.chargeTypePage = 1;
            this.chargeTypeHasMore = true;
            this.currentChargeTypeQuery = filterQuery || '';
        }

        this.chargeTypeLoading = true;

        const filters: any = {
            goodsService: {
                codeValue: 'Services'
            },
            itemType: { codeValue: 'Service' }
        };

        if (this.currentChargeTypeQuery && this.currentChargeTypeQuery.trim()) {
            filters.nameCode = { contains: this.currentChargeTypeQuery.trim() };
        }

        this.inventoryService
            .getItem({
                page: this.chargeTypePage,
                limit: this.chargeTypeLimit,
                filters,
                select: { id: true, nameCode: true },
                sortBy: 'nameCode',
                sortOrder: 'asc'
            })
            .subscribe({
                next: (res: any) => {
                    const data = res?.data?.data || [];
                    const totalRecords = res?.data?.totalRecords !== undefined ? res.data.totalRecords : data.length;

                    const fetchedOptions = data.map((item: any) => ({
                        label: item.nameCode,
                        value: item.id
                    }));

                    const existingOptionsMap = new Map<string, any>();

                    if (isNextPage) {
                        (this.chargeTypeOptions || []).forEach((opt: any) => {
                            if (opt && opt.value != null) existingOptionsMap.set(String(opt.value), opt);
                        });
                    } else {
                        const selectedIds = this._getCurrentlySelectedChargeTypeIds();
                        (this.chargeTypeOptions || []).forEach((opt: any) => {
                            if (opt && opt.value != null && selectedIds.has(String(opt.value))) {
                                existingOptionsMap.set(String(opt.value), opt);
                            }
                        });
                    }

                    fetchedOptions.forEach((opt: any) => {
                        if (opt && opt.value != null) {
                            existingOptionsMap.set(String(opt.value), opt);
                        }
                    });

                    this.chargeTypeOptions = Array.from(existingOptionsMap.values());

                    const loadedTotal = (this.chargeTypePage - 1) * this.chargeTypeLimit + data.length;
                    this.chargeTypeHasMore = loadedTotal < totalRecords && data.length > 0;
                    if (data.length > 0) {
                        this.chargeTypePage++;
                    }

                    this.chargeTypeLoading = false;
                    this.cdr.markForCheck();
                },
                error: () => {
                    this.chargeTypeLoading = false;
                    this.cdr.markForCheck();
                }
            });
    }

    onChargeTypeFilter(event: any): void {
        const query = typeof event === 'string' ? event : (event?.filter ?? event?.query ?? '');
        this.chargeTypeSearch$.next(query);
    }

    onChargeTypePanelShow(event?: any): void {
        setTimeout(() => {
            const listSelectors = ['.p-dropdown-items-wrapper', '.p-multiselect-items-wrapper', '.p-select-list-container', '.p-dropdown-list-container', '.p-multiselect-list-container'];
            const wrappers = document.querySelectorAll(listSelectors.join(', '));
            wrappers.forEach((wrapper: Element) => {
                const el = wrapper as HTMLElement;
                if (!el) return;

                if ((el as any)._chargeTypeScrollHandler) {
                    el.removeEventListener('scroll', (el as any)._chargeTypeScrollHandler);
                }

                const handler = (e: Event) => {
                    const target = e.target as HTMLElement;
                    if (!target) return;
                    const atBottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 50;
                    if (atBottom && !this.chargeTypeLoading && this.chargeTypeHasMore) {
                        this.loadChargeTypes(this.currentChargeTypeQuery, true);
                    }
                };

                (el as any)._chargeTypeScrollHandler = handler;
                el.addEventListener('scroll', handler);
            });
        }, 100);
    }

    ngOnDestroy(): void {
        this.chargeTypeSearch$.complete();
        if (this.boundChargeTypeScrollHandler) {
            const wrapper = document.querySelector('.p-multiselect-items-wrapper, .p-multiselect-list-container, .p-select-list-container');
            if (wrapper) {
                wrapper.removeEventListener('scroll', this.boundChargeTypeScrollHandler);
            }
        }
    }
    loadServiceOptions() {
        this.configService.getService({ select: { id: true, nameCode: true }, sortBy: 'nameCode', sortOrder: 'asc' }).subscribe((res: any) => {
            this.serviceIdOptions = (res?.data?.data || []).map((item: any) => ({ label: item.nameCode, value: item.id }));
        });
    }

    loadSubServiceIdOptions(serviceId: string): Promise<void> {
        return new Promise((resolve) => {
            if (!serviceId) {
                this.subServiceIdOptions = [];
                resolve();
                return;
            }
            const payload = { select: { id: true, name: true }, sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: serviceId } } };
            this.http.post<any>(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, payload).subscribe((res: any) => {
                this.subServiceIdOptions = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
                resolve();
            });
        });
    }

    ntLoadSubServiceIdOptions(serviceId: string): Promise<void> {
        return new Promise((resolve) => {
            if (!serviceId) {
                this.ntSubServiceIdOptions = [];
                resolve();
                return;
            }
            const payload = { select: { id: true, name: true }, sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: serviceId } } };
            this.http.post<any>(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, payload).subscribe((res: any) => {
                this.ntSubServiceIdOptions = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
                resolve();
            });
        });
    }

    serviceChangeListener() {
        this.rateChartInputForm.get('serviceId')?.valueChanges.subscribe((serviceId: string) => {
            if (serviceId) {
                this.loadSubServiceIdOptions(serviceId).then(() => {
                    if (this.rateChartEditIndex != null) {
                        this.rateChartInputForm.patchValue({ subServiceId: null });
                        this.cdr.markForCheck();
                    }
                });
            }
        });
    }

    ntServiceChangeListener() {
        this.ntRateChartInputForm.get('serviceId')?.valueChanges.subscribe((serviceId: string) => {
            if (serviceId) {
                this.ntLoadSubServiceIdOptions(serviceId).then(() => {
                    if (this.ntRateChartEditIndex != null) {
                        this.ntRateChartInputForm.patchValue({ subServiceId: null });
                        this.cdr.markForCheck();
                    }
                });
            }
        });
    }

    bindRowChargeTypeValidation(group: FormGroup): void {
        if ((group as any)._chargeTypeSubBound) return;
        (group as any)._chargeTypeSubBound = true;

        group.get('chargeTypeId')?.valueChanges.subscribe((chargeTypeId) => {
            if (chargeTypeId) {
                const includingChargeTypes = group.get('includingChargeType')?.value || [];
                if (Array.isArray(includingChargeTypes) && includingChargeTypes.includes(chargeTypeId)) {
                    const filtered = includingChargeTypes.filter((id: any) => String(id) !== String(chargeTypeId));
                    group.patchValue({ includingChargeType: filtered });
                    this.utilityService.showWarn(this.t('validation.chargeTypeExcludedFromServicesIncluded', 'Selected Charge Type cannot be included in Services Included.'));
                }
            }
        });

        group.get('includingChargeType')?.valueChanges.subscribe((includingChargeTypes) => {
            const chargeTypeId = group.get('chargeTypeId')?.value;
            if (chargeTypeId && Array.isArray(includingChargeTypes) && includingChargeTypes.includes(chargeTypeId)) {
                const filtered = includingChargeTypes.filter((id: any) => String(id) !== String(chargeTypeId));
                group.patchValue({ includingChargeType: filtered });
                this.utilityService.showWarn(this.t('validation.serviceIncludedCannotBeChargeType', 'Services Included cannot contain the same charge type as selected in Charge Type.'));
            }
        });
    }

    getChargeTypeOptionsForTrcRow(row: AbstractControl | FormGroup): any[] {
        const chargeTypeId = row.get('chargeTypeId')?.value;
        const includingChargeType = row.get('includingChargeType')?.value;
        const incSet = Array.isArray(includingChargeType) ? new Set(includingChargeType.map((id: any) => String(id))) : new Set<string>();

        return (this.chargeTypeOptions || []).filter((opt: any) => {
            if (opt && opt.value != null && chargeTypeId != null && String(opt.value) === String(chargeTypeId)) {
                return true;
            }
            return opt && opt.value != null && !incSet.has(String(opt.value));
        });
    }

    getIncludingChargeTypeOptionsForTrcRow(row: AbstractControl | FormGroup): any[] {
        const chargeTypeId = row.get('chargeTypeId')?.value;
        if (!chargeTypeId) {
            return this.chargeTypeOptions || [];
        }
        const chargeTypeIdStr = String(chargeTypeId);
        return (this.chargeTypeOptions || []).filter((opt: any) => opt && opt.value != null && String(opt.value) !== chargeTypeIdStr);
    }

    private setupChargeTypeValidation(): void {
        if (this.rateChartInputForm) {
            this.bindRowChargeTypeValidation(this.rateChartInputForm);
        }
        if (this.ntRateChartInputForm) {
            this.bindRowChargeTypeValidation(this.ntRateChartInputForm);
        }
    }

    loadAllSubServices() {
        this.http.post<any>(environment.baseUrls.api + 'subService/search-subService', { select: { id: true, name: true }, sortBy: 'name', sortOrder: 'asc', filters: {} }).subscribe((res: any) => {
            this.allSubServices = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
        });
    }

    // --- Rate Chart Methods (Inline Row Edit) --------------------------

    /** Create a new blank row at the bottom and immediately enter edit mode. */
    addRateChartRow(): void {
        const contractStart = this.contractForm.get('contractStartDate')?.value;
        const contractEnd = this.contractForm.get('contractEndDate')?.value;
        const group = this.fb.group(
            {
                materialGroup: [null],
                vehicleTypeId: [null],
                fromGeoType: [null, Validators.required],
                fromGeoName: [null, Validators.required],
                toGeoType: [null, Validators.required],
                toGeoName: [null, Validators.required],
                km: [null, [Validators.required, Validators.pattern(/^\d*\.?\d+$/)]],
                transitTime: [null, [Validators.required, Validators.pattern(/^\d+$/)]],
                transitUom: [null, Validators.required],
                startDate: [contractStart || null, Validators.required],
                endDate: [contractEnd || null, Validators.required],
                freightRate: [null, [Validators.required, Validators.pattern(/^\d*\.?\d+$/)]],
                rateBasisCode: [null, Validators.required],
                rateBasisUom: [null],
                chargeTypeId: [null],
                serviceId: [null, Validators.required],
                subServiceId: [null, Validators.required],
                baseValue: [null, [Validators.pattern(/^\d*\.?\d+$/)]],
                incrementRate: [null, [Validators.pattern(/^\d*\.?\d+$/)]],
                baseUom: [null],
                includingChargeType: [[], Validators.required]
            },
            { validators: this.dateRangeValidator('startDate', 'endDate') }
        );
        this.bindRowChargeTypeValidation(group);
        this.rateCharts.push(group);
        this._updateRateChartsSignal();

        const newIdx = this.rateCharts.length - 1;
        this._initRowOpts(newIdx);
        this.transportEditingSet = new Set([...this.transportEditingSet, newIdx]);
        this._updateRateChartsSignal();
        this.cdr.markForCheck();
    }

    /** Add a new Transport Rate Chart row using the values filled in the top collapsable form. */
    addRateChartFromTopForm(): void {
        this.rateChartInputForm.markAllAsTouched();
        if (this.rateChartInputForm.invalid) {
            this.utilityService.showWarn(this.t('validation.pleaseFillAllRequired', 'Please fill all required fields in the form.'));
            return;
        }
        const val = this.rateChartInputForm.value;
        const group = this.fb.group(
            {
                materialGroup: [val.materialGroup || null],
                vehicleTypeId: [val.vehicleTypeId || null],
                fromGeoType: [val.fromGeoType || null, Validators.required],
                fromGeoName: [val.fromGeoName || null, Validators.required],
                toGeoType: [val.toGeoType || null, Validators.required],
                toGeoName: [val.toGeoName || null, Validators.required],
                km: [val.km ?? null, [Validators.required, Validators.pattern(/^\d*\.?\d+$/)]],
                transitTime: [val.transitTime ?? null, [Validators.required, Validators.pattern(/^\d+$/)]],
                transitUom: [val.transitUom || null, Validators.required],
                startDate: [val.startDate || null, Validators.required],
                endDate: [val.endDate || null, Validators.required],
                freightRate: [val.freightRate ?? null, [Validators.required, Validators.pattern(/^\d*\.?\d+$/)]],
                rateBasisCode: [val.rateBasisCode || null, Validators.required],
                rateBasisUom: [val.rateBasisUom || null],
                chargeTypeId: [val.chargeTypeId || null],
                serviceId: [val.serviceId || null, Validators.required],
                subServiceId: [val.subServiceId || null, Validators.required],
                baseValue: [val.baseValue ?? null, [Validators.pattern(/^\d*\.?\d+$/)]],
                incrementRate: [val.incrementRate ?? null, [Validators.pattern(/^\d*\.?\d+$/)]],
                baseUom: [val.baseUom || null],
                includingChargeType: [val.includingChargeType || [], Validators.required],
                reverse: [val.reverse || false]
            },
            { validators: this.dateRangeValidator('startDate', 'endDate') }
        );

        this.bindRowChargeTypeValidation(group);
        this.rateCharts.push(group);
        this._updateRateChartsSignal();

        const contractStart = this.contractForm.get('contractStartDate')?.value;
        const contractEnd = this.contractForm.get('contractEndDate')?.value;
        this.rateChartInputForm.reset({
            startDate: contractStart || '',
            endDate: contractEnd || '',
            reverse: false,
            includingChargeType: []
        });
        this.utilityService.showSuccess(this.t('info.rateChartAdded', 'Transport Rate Chart added successfully.'));
        this.cdr.markForCheck();
    }

    /** Add a new Non-Transport Rate Chart row using the values filled in the top collapsable form. */
    addNtRateChartFromTopForm(): void {
        this.ntRateChartInputForm.markAllAsTouched();
        if (this.ntRateChartInputForm.invalid) {
            this.utilityService.showWarn(this.t('validation.pleaseFillAllRequired', 'Please fill all required fields in the form.'));
            return;
        }
        const val = this.ntRateChartInputForm.value;
        const group = this.fb.group(
            {
                materialGroup: [val.materialGroup || null],
                geoType: [val.geoType || null, Validators.required],
                GeoName: [val.GeoName || null, Validators.required],
                startDate: [val.startDate || null, Validators.required],
                endDate: [val.endDate || null, Validators.required],
                freightRate: [val.freightRate ?? null, [Validators.required, Validators.pattern(/^\d*\.?\d+$/)]],
                rateBasisCode: [val.rateBasisCode || null, Validators.required],
                rateBasisUom: [val.rateBasisUom || null],
                chargeTypeId: [val.chargeTypeId || null],
                serviceId: [val.serviceId || null, Validators.required],
                subServiceId: [val.subServiceId || null, Validators.required],
                baseValue: [val.baseValue ?? null, [Validators.pattern(/^\d*\.?\d+$/)]],
                incrementRate: [val.incrementRate ?? null, [Validators.pattern(/^\d*\.?\d+$/)]],
                baseUom: [val.baseUom || null],
                includingChargeType: [val.includingChargeType || []],
                reverse: [val.reverse || false]
            },
            { validators: this.dateRangeValidator('startDate', 'endDate') }
        );

        this.bindRowChargeTypeValidation(group);
        this.ntRateCharts.push(group);
        this._updateNtRateChartsSignal();

        const contractStart = this.contractForm.get('contractStartDate')?.value;
        const contractEnd = this.contractForm.get('contractEndDate')?.value;
        this.ntRateChartInputForm.reset({
            startDate: contractStart || '',
            endDate: contractEnd || '',
            reverse: false,
            includingChargeType: []
        });
        this.utilityService.showSuccess(this.t('info.ntRateChartAdded', 'Non-Transport Rate Chart added successfully.'));
        this.cdr.markForCheck();
    }

    /** Add a new Labour Rate row using the values filled in the top collapsable form. */
    addLabourRateFromTopForm(): void {
        this.labourRateInputForm.markAllAsTouched();
        if (this.labourRateInputForm.invalid) {
            this.utilityService.showWarn(this.t('validation.pleaseFillAllRequired', 'Please fill all required fields in the form.'));
            return;
        }
        const val = this.labourRateInputForm.value;
        const group = this.fb.group(
            {
                geoType: [val.geoType || null, Validators.required],
                GeoName: [val.GeoName || null, Validators.required],
                workSubGroupId: [val.workSubGroupId || null, Validators.required],
                workItemId: [val.workItemId || null, Validators.required],
                rate: [val.rate ?? null, [Validators.required, Validators.min(0)]],
                startDate: [val.startDate || null, Validators.required],
                endDate: [val.endDate || null, Validators.required]
            },
            { validators: this.dateRangeValidator('startDate', 'endDate') }
        );

        this.labourRates.push(group);
        this._updateLabourRatesSignal();

        const contractStart = this.contractForm.get('contractStartDate')?.value;
        const contractEnd = this.contractForm.get('contractEndDate')?.value;
        this.labourRateInputForm.reset({
            startDate: contractStart || '',
            endDate: contractEnd || ''
        });
        this.utilityService.showSuccess(this.t('info.labourRateAdded', 'Labour Rate added successfully.'));
        this.cdr.markForCheck();
    }

    cancelLabourRateTopForm(): void {
        const contractStart = this.contractForm.get('contractStartDate')?.value;
        const contractEnd = this.contractForm.get('contractEndDate')?.value;
        this.labourRateInputForm.reset({
            startDate: contractStart || '',
            endDate: contractEnd || ''
        });
        this.cdr.markForCheck();
    }

    labourEditingSet = new Set<number>();

    addLabourRateRow(): void {
        const group = this.fb.group(
            {
                geoType: [null, Validators.required],
                GeoName: [null, Validators.required],
                workSubGroupId: [null],
                workItemId: [null],
                rate: [null],
                startDate: [null, Validators.required],
                endDate: [null, Validators.required]
            },
            { validators: this.dateRangeValidator('startDate', 'endDate') }
        );
        this.labourRates.push(group);
        this._updateLabourRatesSignal();
        const index = this.labourRates.length - 1;
        this._ensureLabourRowOpts(index);
        this.labourEditingSet.add(index);
    }

    editLabourRateRow(index: number): void {
        this._ensureLabourRowOpts(index);
        const row = this.labourRates.at(index);

        // Set initial geo options for row
        const geoTypeValue = row.get('geoType')?.value;
        const geoName = row.get('GeoName')?.value?.toString().trim();
        const slot = this._labourRowOpts.get(index)!;

        // Seed geo-name options so the dropdowns show current values immediately.
        slot.geoNameOptions = this.ensureStringOption(slot.geoNameOptions, geoName);

        if (geoTypeValue) {
            const config = this.getGeoConfig(geoTypeValue);
            if (config) {
                const endpoint = config.endpoint;
                const payload = { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' };
                // Seed endpoint + payload for the Geo Name app-lazy-dropdown.
                slot.geoEndpoint = endpoint;
                slot.geoPayload = payload;
                this.http.post<any>(environment.baseUrls.api + endpoint, payload).subscribe((res: any) => {
                    slot.geoNameOptions = this.ensureStringOption(this.mapGeoNameOptions(res?.data?.data || [], config), geoName);
                    this.cdr.markForCheck();
                });
            }
        }

        // Set initial work item payload
        const workSubGroupId = row.get('workSubGroupId')?.value;
        if (workSubGroupId) {
            this._labourRowOpts.get(index)!.workItemPayload = {
                sortBy: 'createdAt',
                sortOrder: 'desc',
                select: { id: true, nameCode: true, itemId: true, workSubGroupId: true },
                filters: { workSubGroupId: workSubGroupId }
            };
        }

        this.labourEditingSet.add(index);
    }

    saveLabourRateRow(index: number): void {
        const group = this.labourRates.at(index) as FormGroup;
        group.markAllAsTouched();
        if (group.invalid) {
            this.utilityService.showWarn(this.t('validation.fillRequiredFields', 'Please fill all required fields.'));
            return;
        }
        this.labourEditingSet.delete(index);
        this.cdr.markForCheck();
    }

    cancelLabourRateRowEdit(index: number): void {
        const group = this.labourRates.at(index) as FormGroup;
        // For newly added rows that are empty and cancelled, we can just remove them.
        if (!group.get('rate')?.value && !group.get('geoType')?.value) {
            this.labourRates.removeAt(index);

            const newMap = new Map<number, any>();
            this._labourRowOpts.forEach((v, k) => {
                if (k < index) newMap.set(k, v);
                else if (k > index) newMap.set(k - 1, v);
            });
            this._labourRowOpts = newMap;

            this._updateLabourRatesSignal();
        }
        this.labourEditingSet.delete(index);
        this.cdr.markForCheck();
    }

    deleteLabourRateRow(index: number): void {
        this.labourRates.removeAt(index);

        const newMap = new Map<number, any>();
        this._labourRowOpts.forEach((v, k) => {
            if (k < index) newMap.set(k, v);
            else if (k > index) newMap.set(k - 1, v);
        });
        this._labourRowOpts = newMap;

        this._updateLabourRatesSignal();
        this.labourEditingSet.delete(index);
        this.utilityService.showSuccess(this.t('info.labourRateRemoved', 'Labour Rate removed successfully.'));
        this.cdr.markForCheck();
    }

    onLabourRowGeoTypeChange(index: number, event: any) {
        this._ensureLabourRowOpts(index);
        const row = this.labourRates.at(index);
        // app-lazy-dropdown emits the full option object; p-dropdown emits {value}.
        // Support both shapes so the handler is source-agnostic.
        const geoTypeValue = event?.codeValue ?? event?.value ?? event;
        const config = this.getGeoConfig(geoTypeValue);

        if (config) {
            const endpoint = config.endpoint;
            const payload = { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' };
            // Persist endpoint + payload so the Geo Name lazy-dropdown can pick them up.
            this._labourRowOpts.get(index)!.geoEndpoint = endpoint;
            this._labourRowOpts.get(index)!.geoPayload = payload;
            // Also keep pre-loading options for backward-compat with any remaining p-dropdown use.
            this.http.post<any>(environment.baseUrls.api + endpoint, payload).subscribe((res: any) => {
                this._labourRowOpts.get(index)!.geoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
                this.cdr.markForCheck();
            });
        } else {
            this._labourRowOpts.get(index)!.geoEndpoint = '';
            this._labourRowOpts.get(index)!.geoPayload = {};
            this._labourRowOpts.get(index)!.geoNameOptions = [];
        }
        row.patchValue({ GeoName: null });
        this.cdr.markForCheck();
    }

    onLabourRowGeoNameTypeahead(index: number, event: { filter: string }) {
        this._ensureLabourRowOpts(index);
        const row = this.labourRates.at(index);
        const config = this.getGeoConfig(row.get('geoType')?.value);
        if (!config) return;

        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + config.endpoint, event.filter, config.optionValue, config.payload).subscribe((res: any) => {
            this._labourRowOpts.get(index)!.geoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
            this.cdr.markForCheck();
        });
    }

    onLabourRowWorkGroupChange(index: number, event: any) {
        this._ensureLabourRowOpts(index);
        const row = this.labourRates.at(index);
        const workGroupId = event?.id ?? event?.value ?? event;
        const label = event?.itemWorkSubGroup?.codeValue ?? event?.label;
        if (workGroupId && label) {
            this._workGroupMap.set(String(workGroupId), String(label));
        }

        if (workGroupId) {
            this._labourRowOpts.get(index)!.workItemPayload = {
                sortBy: 'createdAt',
                sortOrder: 'desc',
                select: { id: true, nameCode: true, itemId: true, workSubGroupId: true },
                filters: { workSubGroupId: workGroupId }
            };
        } else {
            this._labourRowOpts.get(index)!.workItemPayload = {
                sortBy: 'createdAt',
                sortOrder: 'desc',
                select: { id: true, nameCode: true, itemId: true, workSubGroupId: true }
            };
        }
        row.patchValue({ workItemId: null });
        this.cdr.markForCheck();
    }

    /** Reset/Cancel the top Transport Rate Chart input form. */
    cancelRateChartTopForm(): void {
        const contractStart = this.contractForm.get('contractStartDate')?.value;
        const contractEnd = this.contractForm.get('contractEndDate')?.value;
        this.rateChartInputForm.reset({
            startDate: contractStart || '',
            endDate: contractEnd || '',
            reverse: false,
            includingChargeType: []
        });
        this.cdr.markForCheck();
    }

    /** Reset/Cancel the top Non-Transport Rate Chart input form. */
    cancelNtRateChartTopForm(): void {
        const contractStart = this.contractForm.get('contractStartDate')?.value;
        const contractEnd = this.contractForm.get('contractEndDate')?.value;
        this.ntRateChartInputForm.reset({
            startDate: contractStart || '',
            endDate: contractEnd || '',
            reverse: false,
            includingChargeType: []
        });
        this.cdr.markForCheck();
    }

    /** Validate the row's FormGroup and collapse it to read-only. */
    saveRateChartRow(index: number): void {
        const group = this.rateCharts.at(index) as FormGroup;
        group.markAllAsTouched();
        if (group.invalid) {
            this.utilityService.showWarn(this.t('validation.pleaseFillAllRequired', 'Please fill all required fields.'));
            return;
        }
        this.transportEditingSet = new Set([...this.transportEditingSet].filter((i) => i !== index));
        this.cdr.markForCheck();
    }

    /** Enter edit mode for an existing (saved) row and restore its per-row options. */
    editRateChartRow(index: number): void {
        this._initRowOpts(index);
        const rc = this.rateCharts.at(index).value;
        const slot = this._transportRowOpts.get(index)!;

        // Seed geo-name options so the dropdowns show current values immediately.
        slot.fromGeoNameOptions = this.ensureStringOption(slot.fromGeoNameOptions, rc.fromGeoName);
        slot.toGeoNameOptions = this.ensureStringOption(slot.toGeoNameOptions, rc.toGeoName);

        const fromName = rc.fromGeoName?.toString().trim();
        const toName = rc.toGeoName?.toString().trim();
        const fromGeoType = rc.fromGeoType || rc.geoType;
        const toGeoType = rc.toGeoType || rc.geoType;
        if (fromGeoType && fromName) {
            const config = this.getGeoConfig(fromGeoType);
            if (config) {
                this.loadGeoNameOptionsByName(fromGeoType, fromName)?.subscribe((res: any) => {
                    slot.fromGeoNameOptions = this.ensureStringOption(this.mapGeoNameOptions(res?.data?.data || [], config), fromName);
                    this.cdr.markForCheck();
                });
            }
        }
        if (toGeoType && toName) {
            const config = this.getGeoConfig(toGeoType);
            if (config) {
                this.loadGeoNameOptionsByName(toGeoType, toName)?.subscribe((res: any) => {
                    slot.toGeoNameOptions = this.ensureStringOption(this.mapGeoNameOptions(res?.data?.data || [], config), toName);
                    this.cdr.markForCheck();
                });
            }
        }

        // Seed sub-service options for the current service.
        if (rc.serviceId) {
            const payload = { select: { id: true, name: true }, sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: rc.serviceId } } };
            this.http.post<any>(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, payload).subscribe((res: any) => {
                slot.subServiceIdOptions = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
                this.cdr.markForCheck();
            });
        }

        this.transportEditingSet = new Set([...this.transportEditingSet, index]);
        this.cdr.markForCheck();
    }

    /** Cancel editing — if the row was brand-new (all values null), remove it. Otherwise restore saved state. */
    cancelRateChartRowEdit(index: number): void {
        const group = this.rateCharts.at(index) as FormGroup;
        const isEmpty = !group.get('serviceId')?.value && !group.get('geoType')?.value && !group.get('freightRate')?.value;
        if (isEmpty) {
            this.rateCharts.removeAt(index);
            this._updateRateChartsSignal();
            this._rebuildEditingSetAfterDelete(index);
        } else {
            this.transportEditingSet = new Set([...this.transportEditingSet].filter((i) => i !== index));
        }
        this.cdr.markForCheck();
    }

    /** Delete a row and re-index the editing set to keep indices consistent. */
    deleteRateChartRow(index: number): void {
        this.rateCharts.removeAt(index);
        this._updateRateChartsSignal();
        this._rebuildEditingSetAfterDelete(index);
        this.cdr.markForCheck();
    }

    /** After a row is deleted, shift all editing indices that were above it down by one. */
    private _rebuildEditingSetAfterDelete(deletedIndex: number): void {
        const updated = new Set<number>();
        this.transportEditingSet.forEach((i) => {
            if (i < deletedIndex) updated.add(i);
            else if (i > deletedIndex) updated.add(i - 1);
            // i === deletedIndex is dropped
        });
        this.transportEditingSet = updated;
        // Rebuild option Map with shifted keys.
        const newMap = new Map<number, { subServiceIdOptions: any[]; fromGeoNameOptions: any[]; toGeoNameOptions: any[] }>();
        this._transportRowOpts.forEach((v, k) => {
            if (k < deletedIndex) newMap.set(k, v);
            else if (k > deletedIndex) newMap.set(k - 1, v);
        });
        this._transportRowOpts = newMap;
    }

    // --- Per-row dependent dropdown handlers (inline table) -----------

    /** Called when a row's Service dropdown changes. Loads sub-services for that row. */
    onRowServiceChange(index: number, event: any): void {
        const serviceId = event?.id ?? event?.value;
        const label = event?.nameCode ?? event?.name ?? event?.label;
        if (serviceId && label && !this.serviceIdOptions.some((o: any) => o.value === serviceId)) {
            this.serviceIdOptions = [{ label, value: serviceId }, ...this.serviceIdOptions];
        }
        this._initRowOpts(index);
        const slot = this._transportRowOpts.get(index)!;
        slot.subServiceIdOptions = [];
        this.rateCharts.at(index).get('subServiceId')?.setValue(null);
        if (serviceId) {
            const payload = { select: { id: true, name: true }, sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: serviceId } } };
            this.http.post<any>(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, payload).subscribe((res: any) => {
                slot.subServiceIdOptions = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
                // Also pre-fill contract dates if start/end are empty (mirrors onChangeService behaviour).
                const start = this.contractForm.get('contractStartDate')?.value;
                const end = this.contractForm.get('contractEndDate')?.value;
                const row = this.rateCharts.at(index);
                if (start && !row.get('startDate')?.value) row.get('startDate')?.setValue(start);
                if (end && !row.get('endDate')?.value) row.get('endDate')?.setValue(end);
                this.cdr.markForCheck();
            });
        } else {
            this.cdr.markForCheck();
        }
    }

    onRowSubServiceSelect(event: any): void {
        const id = event?.id ?? event?.value;
        const label = event?.name ?? event?.label;
        if (id && label && !this.allSubServices.some((o: any) => o.value === id)) {
            this.allSubServices = [{ label, value: id }, ...this.allSubServices];
        }
    }

    onRowMaterialGroupSelect(event: any, row?: FormGroup): void {
        const val = typeof event === 'object' ? (event?.codeValue ?? event?.value ?? event?.label) : event;
        if (val && !this.materialGroups.some((o: any) => o.value === val)) {
            this.materialGroups = [{ label: val, value: val }, ...this.materialGroups];
        }
        if (row && val) {
            row.get('materialGroup')?.setValue(val);
        }
    }

    onRowVehicleTypeSelect(event: any): void {
        const id = event?.id ?? event?.value;
        const label = event?.vehicleType ?? event?.label;
        if (id && label && !this.vehicleTypes.some((o: any) => o.value === id)) {
            this.vehicleTypes = [{ label, value: id }, ...this.vehicleTypes];
        }
    }

    /** Called when a row's Sub Service typeahead fires. */
    onRowSubServiceTypeahead(index: number, event: { filter: string }): void {
        const serviceId = this.rateCharts.at(index).get('serviceId')?.value;
        if (!serviceId) return;
        this._initRowOpts(index);
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, event.filter, 'name', { sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: serviceId } } }).subscribe((res: any) => {
            this._transportRowOpts.get(index)!.subServiceIdOptions = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
            this.cdr.markForCheck();
        });
    }

    /** Called when a row's From Geo Type changes. Loads fromGeoName options for that row. */
    onRowFromGeoTypeChange(index: number, event: any): void {
        const geoTypeValue = event?.value;
        const config = this.getGeoConfig(geoTypeValue);
        this._initRowOpts(index);
        const slot = this._transportRowOpts.get(index)!;
        slot.fromGeoNameOptions = [];
        const row = this.rateCharts.at(index);
        row.patchValue({ fromGeoName: null });
        if (!row.get('toGeoType')?.value) {
            row.patchValue({ toGeoType: geoTypeValue });
            this.onRowToGeoTypeChange(index, { value: geoTypeValue });
        }
        if (config) {
            this.http.post<any>(environment.baseUrls.api + config.endpoint, { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' }).subscribe({
                next: (res: any) => {
                    slot.fromGeoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
                    this.cdr.markForCheck();
                },
                error: () => {
                    slot.fromGeoNameOptions = [];
                    this.cdr.markForCheck();
                }
            });
        } else {
            this.cdr.markForCheck();
        }
    }
    onRowToGeoTypeChange(index: number, event: any): void {
        const geoTypeValue = event?.value;
        const config = this.getGeoConfig(geoTypeValue);
        this._initRowOpts(index);
        const slot = this._transportRowOpts.get(index)!;
        slot.toGeoNameOptions = [];
        this.rateCharts.at(index).patchValue({ toGeoName: null });
        if (config) {
            this.http.post<any>(environment.baseUrls.api + config.endpoint, { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' }).subscribe({
                next: (res: any) => {
                    slot.toGeoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
                    this.cdr.markForCheck();
                },
                error: () => {
                    slot.toGeoNameOptions = [];
                    this.cdr.markForCheck();
                }
            });
        } else {
            this.cdr.markForCheck();
        }
    }

    /** Called when a row's From Geo Name typeahead fires. */
    onRowFromGeoTypeahead(index: number, event: { filter: string }): void {
        const row = this.rateCharts.at(index);
        const geoTypeValue = row.get('fromGeoType')?.value ?? row.get('geoType')?.value;
        const config = this.getGeoConfig(geoTypeValue);
        if (!config) return;
        this._initRowOpts(index);
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + config.endpoint, event.filter, config.optionValue, config.payload).subscribe((res: any) => {
            this._transportRowOpts.get(index)!.fromGeoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
            this.cdr.markForCheck();
        });
    }

    /** Called when a row's To Geo Name typeahead fires. */
    onRowToGeoTypeahead(index: number, event: { filter: string }): void {
        const row = this.rateCharts.at(index);
        const geoTypeValue = row.get('toGeoType')?.value ?? row.get('geoType')?.value;
        const config = this.getGeoConfig(geoTypeValue);
        if (!config) return;
        this._initRowOpts(index);
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + config.endpoint, event.filter, config.optionValue, config.payload).subscribe((res: any) => {
            this._transportRowOpts.get(index)!.toGeoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
            this.cdr.markForCheck();
        });
    }

    // --- Legacy dialog-based helpers (kept for NT section; transport dialog removed) ---
    editRateChart(index: number) {
        this.editRateChartRow(index);
    }
    updateRateChart() {
        /* no-op — replaced by saveRateChartRow() */
    }
    deleteRateChart(index: number) {
        this.deleteRateChartRow(index);
    }
    cancelRateChartEdit() {
        /* no-op — replaced by cancelRateChartRowEdit() */
    }

    // --- NT Rate Chart Methods ----------------------------------------
    addNtRateChartRow(): void {
        const group = this.fb.group(
            {
                materialGroup: [null],
                geoType: [null],
                GeoName: [null],
                startDate: [null],
                endDate: [null],
                freightRate: [null, [Validators.pattern(/^\d*\.?\d+$/)]],
                rateBasisCode: [null],
                rateBasisUom: [null],
                chargeTypeId: [null],
                serviceId: [null],
                subServiceId: [null],
                baseValue: [null, [Validators.pattern(/^\d*\.?\d+$/)]],
                incrementRate: [null, [Validators.pattern(/^\d*\.?\d+$/)]],
                baseUom: [null],
                includingChargeType: [[], Validators.required]
            },
            { validators: this.dateRangeValidator('startDate', 'endDate') }
        );
        this.bindRowChargeTypeValidation(group);
        this.ntRateCharts.push(group);
        this._updateNtRateChartsSignal();

        const newIdx = this.ntRateCharts.length - 1;
        this._initNtRowOpts(newIdx);
        this.ntEditingSet = new Set([...this.ntEditingSet, newIdx]);
        this._updateNtRateChartsSignal();
        this.cdr.markForCheck();
    }

    saveNtRateChartRow(index: number): void {
        const group = this.ntRateCharts.at(index) as FormGroup;
        group.markAllAsTouched();
        const v = group.value;
        const freightRateValid = v.freightRate !== null && v.freightRate !== undefined && v.freightRate !== '';
        if (group.invalid || !v.serviceId || !v.subServiceId || !v.geoType || !v.GeoName || !v.startDate || !v.endDate || !v.rateBasisCode || !freightRateValid) {
            this.utilityService.showWarn(this.t('validation.pleaseFillAllRequired', 'Please fill all required fields.'));
            return;
        }
        this.ntEditingSet = new Set([...this.ntEditingSet].filter((i) => i !== index));
        this.cdr.markForCheck();
    }

    editNtRateChartRow(index: number): void {
        this._initNtRowOpts(index);
        const rc = this.ntRateCharts.at(index).value;
        const slot = this._ntRowOpts.get(index)!;

        const geoName = rc.GeoName?.toString().trim();
        const geoType = rc.geoType;
        if (geoType && geoName) {
            const config = this.getGeoConfig(geoType);
            if (config) {
                this.loadGeoNameOptionsByName(geoType, geoName)?.subscribe((res: any) => {
                    const opts = this.mapGeoNameOptions(res?.data?.data || [], config);
                    slot.geoNameOptions = this.ensureStringOption(opts, geoName);
                    this.cdr.markForCheck();
                });
            }
        }

        if (rc.serviceId) {
            const payload = { select: { id: true, name: true }, sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: rc.serviceId } } };
            this.http.post<any>(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, payload).subscribe((res: any) => {
                slot.subServiceIdOptions = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
                this.cdr.markForCheck();
            });
        }

        this.ntEditingSet = new Set([...this.ntEditingSet, index]);
        this.cdr.markForCheck();
    }

    cancelNtRateChartRowEdit(index: number): void {
        const group = this.ntRateCharts.at(index) as FormGroup;
        const isEmpty = !group.get('serviceId')?.value && !group.get('geoType')?.value && !group.get('freightRate')?.value;
        if (isEmpty) {
            this.ntRateCharts.removeAt(index);
            this._updateNtRateChartsSignal();
            this._rebuildNtEditingSetAfterDelete(index);
        } else {
            this.ntEditingSet = new Set([...this.ntEditingSet].filter((i) => i !== index));
        }
        this.cdr.markForCheck();
    }

    deleteNtRateChartRow(index: number): void {
        this.ntRateCharts.removeAt(index);
        this._updateNtRateChartsSignal();
        this._rebuildNtEditingSetAfterDelete(index);
        this.cdr.markForCheck();
    }

    private _rebuildNtEditingSetAfterDelete(deletedIndex: number): void {
        const updated = new Set<number>();
        this.ntEditingSet.forEach((i) => {
            if (i < deletedIndex) updated.add(i);
            else if (i > deletedIndex) updated.add(i - 1);
        });
        this.ntEditingSet = updated;
        const newMap = new Map<number, { subServiceIdOptions: any[]; geoNameOptions: any[] }>();
        this._ntRowOpts.forEach((v, k) => {
            if (k < deletedIndex) newMap.set(k, v);
            else if (k > deletedIndex) newMap.set(k - 1, v);
        });
        this._ntRowOpts = newMap;
    }

    onNtRowServiceChange(index: number, event: any): void {
        const serviceId = event?.id ?? event?.value;
        const label = event?.nameCode ?? event?.name ?? event?.label;
        if (serviceId && label && !this.serviceIdOptions.some((o: any) => o.value === serviceId)) {
            this.serviceIdOptions = [{ label, value: serviceId }, ...this.serviceIdOptions];
        }
        this._initNtRowOpts(index);
        const slot = this._ntRowOpts.get(index)!;
        slot.subServiceIdOptions = [];
        this.ntRateCharts.at(index).get('subServiceId')?.setValue(null);
        if (serviceId) {
            const payload = { select: { id: true, name: true }, sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: serviceId } } };
            this.http.post<any>(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, payload).subscribe((res: any) => {
                slot.subServiceIdOptions = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
                const start = this.contractForm.get('contractStartDate')?.value;
                const end = this.contractForm.get('contractEndDate')?.value;
                const row = this.ntRateCharts.at(index);
                if (start && !row.get('startDate')?.value) row.get('startDate')?.setValue(start);
                if (end && !row.get('endDate')?.value) row.get('endDate')?.setValue(end);
                this.cdr.markForCheck();
            });
        } else {
            this.cdr.markForCheck();
        }
    }

    onNtRowSubServiceTypeahead(index: number, event: { filter: string }): void {
        const serviceId = this.ntRateCharts.at(index).get('serviceId')?.value;
        if (!serviceId) return;
        this._initNtRowOpts(index);
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + SUB_SERVICE_ENDPOINTS.GET_ALL, event.filter, 'name', { sortBy: 'name', sortOrder: 'asc', filters: { serviceMasterId: { equals: serviceId } } }).subscribe((res: any) => {
            this._ntRowOpts.get(index)!.subServiceIdOptions = (res?.data?.data || []).map((item: any) => ({ label: item.name, value: item.id }));
            this.cdr.markForCheck();
        });
    }

    onNtRowGeoTypeChange(index: number, event: any): void {
        const geoTypeValue = event?.value;
        const config = this.getGeoConfig(geoTypeValue);
        this._initNtRowOpts(index);
        const slot = this._ntRowOpts.get(index)!;
        slot.geoNameOptions = [];
        this.ntRateCharts.at(index).patchValue({ GeoName: null });
        if (config) {
            this.http.post<any>(environment.baseUrls.api + config.endpoint, { ...config.payload, sortBy: config.optionValue, sortOrder: 'asc' }).subscribe({
                next: (res: any) => {
                    const opts = this.mapGeoNameOptions(res?.data?.data || [], config);
                    slot.geoNameOptions = opts;
                    this.cdr.markForCheck();
                },
                error: () => {
                    slot.geoNameOptions = [];
                    this.cdr.markForCheck();
                }
            });
        } else {
            this.cdr.markForCheck();
        }
    }

    onNtRowGeoNameTypeahead(index: number, event: { filter: string }): void {
        const geoTypeValue = this.ntRateCharts.at(index).get('geoType')?.value;
        const config = this.getGeoConfig(geoTypeValue);
        if (!config) return;
        this._initNtRowOpts(index);
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + config.endpoint, event.filter, config.optionValue, config.payload).subscribe((res: any) => {
            this._ntRowOpts.get(index)!.geoNameOptions = this.mapGeoNameOptions(res?.data?.data || [], config);
            this.cdr.markForCheck();
        });
    }

    // --- Liability Methods --------------------------------------------
    editLiability(index: number) {
        this.tabularVisibility['liabilities'] = true;
        const liab = this.liabilities.at(index).value;
        // Load dependent dropdown options for edit mode
        if (liab.slaCategoryId) {
            this.loadServiceLevelOptions(liab.slaCategoryId);
        }
        if (liab.slaCategoryId && liab.serviceLevelId) {
            this.loadKpiOptions(liab.slaCategoryId, liab.serviceLevelId);
        }
        this.liabilitiesInputForm.patchValue({
            slaCategoryId: liab.slaCategoryId,
            serviceLevelId: liab.serviceLevelId,
            KPIId: liab.KPIId,
            periodCodeId: liab.periodCodeId,
            impactCodeId: liab.impactCodeId,
            applicable: liab.applicable
        });
        this.currentClauseDetails = Array.isArray(liab.clauseDetails) ? [...liab.clauseDetails] : [];
        this.clauseDetailEditIndex = null;
        this.liabilityEditIndex = index;
        if (this.currentClauseDetails.length === 0) {
            this.startAddClauseDetailRow();
        } else {
            this.clauseDetailInputForm.reset();
            this.isAddingClauseDetailRow = false;
            this.cdr.markForCheck();
        }
    }
    updateLiability() {
        if (this.liabilitiesInputForm.valid && this.liabilityEditIndex !== null) {
            const updatedValue = { ...this.liabilitiesInputForm.value, clauseDetails: [...this.currentClauseDetails] };
            this.liabilities.at(this.liabilityEditIndex).patchValue(updatedValue);
            this.liabilitiesInputForm.reset({ slaCategoryId: null, applicable: false });
            this.mainClauseCodeOptions = [];
            this.subClauseCodeOptions = [];
            this.currentClauseDetails = [];
            this.startAddClauseDetailRow();
        }
    }
    cancelLiabilityEdit() {
        this.liabilitiesInputForm.reset({ slaCategoryId: null, applicable: false });
        this.mainClauseCodeOptions = [];
        this.subClauseCodeOptions = [];
        this.currentClauseDetails = [];
        this.liabilityEditIndex = null;
        this.startAddClauseDetailRow();
    }
    deleteLiability(index: number) {
        this.liabilities.removeAt(index);
        if (this.liabilityEditIndex === index) {
            this.liabilitiesInputForm.reset({ slaCategoryId: null, applicable: false });
            this.mainClauseCodeOptions = [];
            this.subClauseCodeOptions = [];
            this.currentClauseDetails = [];
            this.liabilityEditIndex = null;
            this.startAddClauseDetailRow();
        }
    }

    // --- Diesel Methods -----------------------------------------------
    editDieselRow(index: number) {
        this.dieselEditingSet = new Set([...this.dieselEditingSet, index]);
        this.cdr.markForCheck();
    }

    saveDieselRow(index: number) {
        const group = this.diesels.at(index) as FormGroup;
        group.markAllAsTouched();
        if (group.invalid) {
            this.utilityService.showWarn(this.t('validation.pleaseFillAllRequired', 'Please fill all required fields.'));
            return;
        }
        this.dieselEditingSet = new Set([...this.dieselEditingSet].filter((i) => i !== index));
        this.cdr.markForCheck();
    }

    cancelDieselRowEdit(index: number) {
        const group = this.diesels.at(index) as FormGroup;
        const isEmpty = !group.get('baseValue')?.value && !group.get('baseDate')?.value && !group.get('fuelPercentageOfFreight')?.value;
        if (isEmpty) {
            this.diesels.removeAt(index);
            this._updateDieselsSignal();
            this._rebuildDieselEditingSetAfterDelete(index);
        } else {
            this.dieselEditingSet = new Set([...this.dieselEditingSet].filter((i) => i !== index));
        }
        this.cdr.markForCheck();
    }

    deleteDieselRow(index: number) {
        this.diesels.removeAt(index);
        this._updateDieselsSignal();
        this._rebuildDieselEditingSetAfterDelete(index);
        this.cdr.markForCheck();
    }

    private _rebuildDieselEditingSetAfterDelete(deletedIndex: number): void {
        const updated = new Set<number>();
        this.dieselEditingSet.forEach((i) => {
            if (i < deletedIndex) updated.add(i);
            else if (i > deletedIndex) updated.add(i - 1);
        });
        this.dieselEditingSet = updated;
    }

    // --- Exception Methods (Inline Row Edit) --------------------------
    loadZoneTypes() {
        this.globalService.getQuickCode({ filters: { codeType: 'ZoneType' }, select: { id: true, codeValue: true }, sortBy: 'codeValue', sortOrder: 'asc' }).subscribe((res: any) => {
            this.zoneTypeOptions = (res?.data?.data || []).map((item: any) => ({ label: item.codeValue, value: item.id }));
        });
    }

    /** Retrieve per-row area name options */
    getRowAreaNameOptions(index: number): any[] {
        return this._exceptionRowOpts.get(index)?.areaNameOptions || [];
    }

    onRowZoneTypeChange(index: number, event: any) {
        const group = this.exception.at(index) as FormGroup;
        group.patchValue({ areaName: [] });
        this._initExceptionRowOpts(index);
        this._exceptionRowOpts.get(index)!.areaNameOptions = [];
        const payload = this.buildExceptionAreaNamePayload(event?.value, group.get('geoType')?.value);
        if (payload) this.loadDeliveryZoneOdaOptions(payload, `areaName_${index}`);
    }

    onRowExceptionGeoTypeChange(index: number, event: any) {
        const group = this.exception.at(index) as FormGroup;
        group.patchValue({ areaName: [] });
        this._initExceptionRowOpts(index);
        this._exceptionRowOpts.get(index)!.areaNameOptions = [];
        const payload = this.buildExceptionAreaNamePayload(group.get('zoneTypeId')?.value, event?.value);
        if (payload) this.loadDeliveryZoneOdaOptions(payload, `areaName_${index}`);
    }

    onRowAreaNameTypeahead(index: number, event: any) {
        if (event?.filter && event?.filter?.length < 2) return;
        const group = this.exception.at(index) as FormGroup;
        const payload = this.buildExceptionAreaNamePayload(group.get('zoneTypeId')?.value, group.get('geoType')?.value, event?.filter);
        if (payload) this.loadDeliveryZoneOdaOptions(payload, `areaName_${index}`);
    }

    addExceptionTimeRow() {
        this.exception.push(
            this.fb.group({
                zoneTypeId: [null, Validators.required],
                geoType: [null, Validators.required],
                areaName: [[], Validators.required],
                additionDays: [null, [Validators.required, Validators.min(0)]],
                chargeRate: [null, [Validators.required, Validators.min(0)]],
                chargeType: [null, Validators.required],
                chargeBasis: [null, Validators.required]
            })
        );
        const newIdx = this.exception.length - 1;
        this.exceptionEditingSet = new Set([...this.exceptionEditingSet, newIdx]);
        this._initExceptionRowOpts(newIdx);
        this._updateExceptionsSignal();
        this.cdr.markForCheck();
    }

    editExceptionTimeRow(index: number) {
        const et = this.exception.at(index).value;
        // Load options for this specific row so it has the current selected items
        this._initExceptionRowOpts(index);
        const payload = this.buildExceptionAreaNamePayload(et.zoneTypeId, et.geoType);
        if (payload) this.loadDeliveryZoneOdaOptions(payload, `areaName_${index}`);

        this.exceptionEditingSet = new Set([...this.exceptionEditingSet, index]);
        this.cdr.markForCheck();
    }

    saveExceptionTimeRow(index: number) {
        const group = this.exception.at(index) as FormGroup;
        group.markAllAsTouched();

        if (group.invalid) {
            this.utilityService.showWarn(this.t('validation.pleaseFillAllRequired', 'Please fill all required fields.'));
            return;
        }

        // Check for duplicate Zone Type (optional, based on manual form logic)
        const currentZoneTypeId = group.get('zoneTypeId')?.value;
        const isDuplicate = this.exception.controls.some((c, i) => i !== index && c.value.zoneTypeId === currentZoneTypeId);
        if (isDuplicate) {
            this.utilityService.showWarn(`Zone Type already exists. Each Zone Type must be unique.`);
            return;
        }

        this.exceptionEditingSet = new Set([...this.exceptionEditingSet].filter((i) => i !== index));
        this.cdr.markForCheck();
    }

    cancelExceptionTimeRowEdit(index: number) {
        const group = this.exception.at(index) as FormGroup;
        const isEmpty = !group.get('zoneTypeId')?.value && !group.get('geoType')?.value && (!group.get('areaName')?.value || group.get('areaName')?.value.length === 0);
        if (isEmpty) {
            this.exception.removeAt(index);
            this._updateExceptionsSignal();
            this._rebuildExceptionEditingSetAfterDelete(index);
        } else {
            this.exceptionEditingSet = new Set([...this.exceptionEditingSet].filter((i) => i !== index));
        }
        this.cdr.markForCheck();
    }

    deleteExceptionTimeRow(index: number) {
        this.exception.removeAt(index);
        this._updateExceptionsSignal();
        this._rebuildExceptionEditingSetAfterDelete(index);
        this.cdr.markForCheck();
    }

    private _rebuildExceptionEditingSetAfterDelete(deletedIndex: number): void {
        const updated = new Set<number>();
        this.exceptionEditingSet.forEach((i) => {
            if (i < deletedIndex) updated.add(i);
            else if (i > deletedIndex) updated.add(i - 1);
        });
        this.exceptionEditingSet = updated;

        // Also shift row options map to keep them aligned
        const newRowOpts = new Map<number, { areaNameOptions: any[] }>();
        this._exceptionRowOpts.forEach((val, i) => {
            if (i < deletedIndex) newRowOpts.set(i, val);
            else if (i > deletedIndex) newRowOpts.set(i - 1, val);
        });
        this._exceptionRowOpts = newRowOpts;
    }

    // --- Clause Detail Methods ----------------------------------------
    private kpiRangeValidator(): ValidatorFn {
        return (group: AbstractControl): ValidationErrors | null => {
            const from = group.get('kpiFrom')?.value;
            const to = group.get('kpiTo')?.value;
            if (from === null || from === undefined || to === null || to === undefined) return null;
            if (Number(to) <= Number(from)) return { kpiToMustBeGreater: true };
            return null;
        };
    }

    private hasClauseDetailRangeOverlap(from: number, to: number, excludeIndex: number | null): boolean {
        return this.currentClauseDetails.some((row, idx) => {
            if (excludeIndex !== null && idx === excludeIndex) return false;
            return Number(from) <= Number(row.kpiTo) && Number(row.kpiFrom) <= Number(to);
        });
    }

    loadClauseDetailPeriodOptions(): void {
        this.globalService.getQuickCode({ filters: { codeType: 'PeriodCode' }, select: { id: true, codeValue: true }, sortBy: 'codeValue', sortOrder: 'asc' }).subscribe({
            next: (res: any) => {
                this.clauseDetailPeriodOptions = (res?.data?.data || []).map(
                    (item: any): DropdownOption => ({
                        label: item.codeValue,
                        value: item.id
                    })
                );
            },
            error: () => {
                this.clauseDetailPeriodOptions = [];
            }
        });
    }

    loadClauseDetailImpactOptions(): void {
        this.globalService.getQuickCode({ filters: { codeType: 'ImpactCode' }, select: { id: true, codeValue: true }, sortBy: 'codeValue', sortOrder: 'asc' }).subscribe((res: any) => {
            this.clauseDetailImpactOptions = (res?.data?.data || []).map((item: any) => ({
                label: item.codeValue,
                value: item.id
            }));
        });
    }

    addClauseDetailRow(): void {
        if (this.clauseDetailInputForm.invalid) return;
        const { kpiFrom, kpiTo, kpiUom, kpiPerfFrom, kpiPerfTo, chargeType, chargeValue, chargeBasis } = this.clauseDetailInputForm.value;
        if (this.hasClauseDetailRangeOverlap(Number(kpiFrom), Number(kpiTo), null)) {
            this.utilityService.showWarn('KPI range overlaps with an existing row. Ranges must not overlap.');
            return;
        }
        this.currentClauseDetails = [...this.currentClauseDetails, { kpiFrom, kpiTo, kpiUom, kpiPerfFrom, kpiPerfTo, chargeType, chargeValue, chargeBasis }];
        this.clauseDetailInputForm.reset();
        this.isAddingClauseDetailRow = false;
        this.cdr.markForCheck();
    }

    startAddClauseDetailRow(): void {
        this.clauseDetailEditIndex = null;
        this.clauseDetailInputForm.reset();
        this.isAddingClauseDetailRow = true;
        this.cdr.markForCheck();
    }

    editClauseDetailRow(index: number): void {
        this.isAddingClauseDetailRow = false;
        this.clauseDetailEditIndex = index;
        const row = this.currentClauseDetails[index];
        this.clauseDetailInputForm.patchValue({
            kpiFrom: row.kpiFrom,
            kpiTo: row.kpiTo,
            kpiUom: row.kpiUom,
            kpiPerfFrom: row.kpiPerfFrom,
            kpiPerfTo: row.kpiPerfTo,
            chargeType: row.chargeType,
            chargeValue: row.chargeValue,
            chargeBasis: row.chargeBasis
        });
        this.cdr.markForCheck();
    }

    updateClauseDetailRow(): void {
        if (this.clauseDetailInputForm.invalid || this.clauseDetailEditIndex === null) return;
        const { kpiFrom, kpiTo, kpiUom, kpiPerfFrom, kpiPerfTo, chargeType, chargeValue, chargeBasis } = this.clauseDetailInputForm.value;
        if (this.hasClauseDetailRangeOverlap(Number(kpiFrom), Number(kpiTo), this.clauseDetailEditIndex)) {
            this.utilityService.showWarn('KPI range overlaps with an existing row. Ranges must not overlap.');
            return;
        }
        const updated = [...this.currentClauseDetails];
        const existingRow = this.currentClauseDetails[this.clauseDetailEditIndex];
        updated[this.clauseDetailEditIndex] = { ...(existingRow?.id ? { id: existingRow.id } : {}), kpiFrom, kpiTo, kpiUom, kpiPerfFrom, kpiPerfTo, chargeType, chargeValue, chargeBasis };
        this.currentClauseDetails = updated;
        this.clauseDetailInputForm.reset();
        this.clauseDetailEditIndex = null;
        this.cdr.markForCheck();
    }

    deleteClauseDetailRow(index: number): void {
        this.currentClauseDetails = this.currentClauseDetails.filter((_, i) => i !== index);
        if (this.clauseDetailEditIndex === index) {
            this.clauseDetailEditIndex = null;
        }
        if (this.currentClauseDetails.length === 0) {
            this.startAddClauseDetailRow();
        } else {
            this.cdr.markForCheck();
        }
    }

    cancelClauseDetailEdit(): void {
        this.clauseDetailInputForm.reset();
        this.clauseDetailEditIndex = null;
        this.isAddingClauseDetailRow = false;
        if (this.currentClauseDetails.length === 0) {
            this.startAddClauseDetailRow();
        }
    }

    viewClauseDetails(index: number): void {
        const liab = this.liabilities.at(index).value;
        this.viewLiabilityInfo = {
            slaCategoryId: liab.slaCategoryId,
            serviceLevelId: liab.serviceLevelId,
            KPIId: liab.KPIId,
            periodCodeId: liab.periodCodeId,
            impactCodeId: liab.impactCodeId,
            applicable: liab.applicable
        };
        this.viewClauseDetailsData = Array.isArray(liab.clauseDetails) ? [...liab.clauseDetails] : [];
        this.viewClauseDetailsDialogVisible = true;
    }

    getClauseDetailUomLabel(value: string): string {
        return this._transitUomMap().get(String(value)) ?? String(value);
    }
    getClauseDetailPeriodLabel(value: string): string {
        return this._periodOptsMap().get(String(value)) ?? String(value);
    }
    getClauseDetailImpactLabel(id: string): string {
        return this._impactOptsMap().get(String(id)) ?? String(id);
    }

    onReset(): void {
        this.contractForm.reset();
        this.rateChartInputForm.reset();
        this.liabilitiesInputForm.reset();
        this.dieselInputForm.reset();
        this.exceptionInputForm.reset();
        this.clauseDetailInputForm.reset();
        this.rateCharts.clear();
        this._updateRateChartsSignal();
        this.ntRateChartInputForm.reset();
        this.ntRateCharts.clear();
        this._updateNtRateChartsSignal();
        this.liabilities.clear();
        this.diesels.clear();
        this._updateDieselsSignal();
        this.exception.clear();
        this.uploadedFiles = [];
        this.displayDocumentArray = [];
        this.rateChartEditIndex = null;
        this.liabilityEditIndex = null;
        this.dieselEditIndex = null;
        this.exceptionTimeEditIndex = null;
        this.exceptionAreaNameLabelOptions = [];
        this.termsAndConditionList = [];
        this.customTermInput = '';
        this.currentClauseDetails = [];
        this.clauseDetailEditIndex = null;
        this.isAddingClauseDetailRow = false;
    }
    onCancel(): void {
        this.router.navigate(['/masterData/creditControl/customer-contract']);
    }

    getMaterialLabel(val: any): string {
        if (!val) return '—';
        if (typeof val === 'object') return val.codeValue ?? val.label ?? val.nameCode ?? '—';
        return String(val);
    }
    getGeoLabel(id: string): string {
        return this._geoTypeMap().get(String(id)) ?? String(id);
    }
    getVehicleLabel(id: number): string {
        return this._vehicleTypeMap().get(String(id)) ?? String(id);
    }
    getChargeTypeLabel(id: number): string {
        return this._chargeTypeMap().get(String(id)) ?? '';
    }
    getIncludingChargeTypeLabel(ids: any): string {
        if (!ids) return '';
        if (Array.isArray(ids)) {
            if (ids.length === 0) return '';
            const map = this._chargeTypeMap();
            return ids.map((id) => map.get(String(id)) ?? String(id)).join(', ');
        }
        return this._chargeTypeMap().get(String(ids)) ?? '';
    }
    getServiceLabel(id: number): string {
        return this._serviceIdMap().get(String(id)) ?? String(id);
    }
    getSubServiceLabel(id: number): string {
        return this._allSubServMap().get(String(id)) ?? (id ? String(id) : 'Unknown');
    }
    getMaterialTypeLabel(val: any): string {
        if (!val) return '—';
        if (typeof val === 'object') return val.codeValue ?? val.label ?? val.nameCode ?? '—';
        return String(val);
    }
    getVehicleTypeLabel(id: number): string {
        return this._vehicleTypeMap().get(String(id)) ?? String(id);
    }
    getGeoTypeLabel(id: string): string {
        return this._geoTypeMap().get(String(id)) ?? String(id);
    }
    getFromGeoNameLabel(val: string): string {
        return this.getLabel(this.fromGeoNameOptions, val);
    }
    getGeoNameLabel(val: string): string {
        return this.getLabel(this.allGeoNames, val);
    }
    getToGeoNameLabel(val: string): string {
        return this.getLabel(this.toGeoNameOptions, val);
    }
    getMainClauseLabel(id: any): string {
        if (!id) return '';
        return this._mainClauseMap().get(String(id)) || this.slaServiceLevelCache[String(id)] || String(id);
    }
    getSubClauseLabel(id: any): string {
        if (!id) return '';
        return this._subClauseMap().get(String(id)) || this.slaKpiCache[String(id)] || String(id);
    }
    getSlaCategoryLabel(id: any): string {
        return this._typeOptsMap().get(String(id)) ?? '';
    }
    getSlaChargeTypeLabel(value: string): string {
        return this.getLabel(this.chargeTypeOption, value);
    }
    getSlaChargeBasisLabel(value: string): string {
        return this.getLabel(this.chargeBasisOption, value);
    }
    toggleTabularVisibility(fieldName: string): void {
        this.tabularVisibility[fieldName] = !this.tabularVisibility[fieldName];
    }
    getZoneTypeLabel(id: string): string {
        return this._zoneTypeMap().get(String(id)) ?? String(id);
    }
    getExceptionGeoTypeLabel(id: string): string {
        return this._geoTypeMap().get(String(id)) ?? String(id);
    }
    getExceptionAreaNameLabel(ids: any): string {
        const values = Array.isArray(ids) ? ids : ids ? [ids] : [];
        if (values.length === 0) return '';
        return values
            .map((id) => {
                const found = this.exceptionAreaNameLabelOptions.find((opt) => opt.value === id) || this.areaNameOptions.find((opt) => opt.value === id);
                return found ? found.label : id;
            })
            .join(', ');
    }
    getFuelCityLabel(ids: any[]): string {
        if (!ids || !Array.isArray(ids) || ids.length === 0) return '–';
        const map = this._dieselCityMap();
        return ids.map((id) => map.get(String(id)) ?? String(id)).join(', ');
    }

    private getOptionLabelText(option: any): string {
        return (option?.label ?? option?.name ?? option?.value ?? '').toString().trim();
    }

    private sanitizeSampleLovLabel(value: string): string {
        return (value || '')
            .toString()
            .replace(/\s*\([^)]*\)\s*$/, '')
            .trim();
    }

    private getFirstOptionLabel(options: any[]): string {
        if (!Array.isArray(options) || options.length === 0) return '';
        const found = options.find((opt) => this.getOptionLabelText(opt));
        return found ? this.getOptionLabelText(found) : '';
    }

    private getFirstSampleOptionLabel(options: any[]): string {
        return this.sanitizeSampleLovLabel(this.getFirstOptionLabel(options));
    }

    private getJoinedOptionLabels(options: any[], count: number = 2): string {
        if (!Array.isArray(options) || options.length === 0) return '';
        return options
            .map((opt) => this.getOptionLabelText(opt))
            .filter(Boolean)
            .slice(0, count)
            .join(',');
    }

    private getJoinedSampleOptionLabels(options: any[], count: number = 2): string {
        if (!Array.isArray(options) || options.length === 0) return '';
        return options
            .map((opt) => this.sanitizeSampleLovLabel(this.getOptionLabelText(opt)))
            .filter(Boolean)
            .slice(0, count)
            .join(',');
    }

    private getTransportGeoSample(): { fromGeoName: string; toGeoName: string } {
        const geoOptions = this.fromGeoNameOptions.length ? this.fromGeoNameOptions : this.toGeoNameOptions.length ? this.toGeoNameOptions : this.allGeoNames;
        const labels = (geoOptions || []).map((opt) => this.getOptionLabelText(opt)).filter(Boolean);

        const fromGeoName = labels[0] || '';
        const toGeoName = labels[1] || labels[0] || '';
        return { fromGeoName, toGeoName };
    }

    private getNtGeoNameSample(): string {
        if (this.geoNameOptions.length) return this.getFirstOptionLabel(this.geoNameOptions);
        if (this.allGeoNames.length) return this.getFirstOptionLabel(this.allGeoNames);
        return '';
    }

    // --- Excel Upload Methods -----------------------------------------

    downloadTransportSample(): void {
        // ExcelJS implementation for styled Excel
        const workbook = new ExcelJS.Workbook();

        // Transport Rate Chart Sheet
        const transportSheet = workbook.addWorksheet('Transport Rate Chart');
        const transportHeaders = [
            'Service*',
            'Sub Service*',
            'Material Group',
            'Vehicle Type',
            'Geo Type*',
            'From Geo Name*',
            'To Geo Name*',
            'KM*',
            'Transit UOM*',
            'Transit Time*',
            'Start Date* (YYYY-MM-DD)',
            'End Date* (YYYY-MM-DD)',
            'Rate*',
            'Rate Basis*',
            'Rate Basis UOM',
            'Base Value',
            'Increment Rate',
            'Charge Type',
            'Including Charge Type (comma separated)'
        ];
        transportSheet.addRow(transportHeaders);

        const transportGeo = this.getTransportGeoSample();
        const sampleRow = [
            this.getFirstSampleOptionLabel(this.serviceIdOptions),
            this.getFirstSampleOptionLabel(this.subServiceLov),
            this.getFirstSampleOptionLabel(this.materialGroups),
            this.getFirstSampleOptionLabel(this.vehicleTypes),
            this.getFirstSampleOptionLabel(this.geoTypeOptions),
            'New Delhi',
            'Jaipur',
            1400,
            this.getFirstSampleOptionLabel(this.transitUom),
            2,
            '2025-01-01',
            '2025-12-31',
            50000,
            this.getFirstSampleOptionLabel(this.rateBasisCodeOptions),
            this.getFirstSampleOptionLabel(this.rateBasisUomOptions),
            1000,
            100,
            this.getFirstSampleOptionLabel(this.chargeTypeOptions),
            this.getJoinedSampleOptionLabels(this.chargeTypeOptions, 2)
        ];
        transportSheet.addRow(sampleRow);
        // Style header
        transportSheet.getRow(1).eachCell((cell) => {
            cell.font = { bold: true };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFDDEBF7' }
            };
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
        });
        transportSheet.columns.forEach((col) => (col.width = 22));

        // Instructions Sheet
        const instructionsSheet = workbook.addWorksheet('Instructions');
        const instructionsData = [
            ['Column', 'Description'],
            ['Service*', 'Required. Must match an existing Service name exactly.'],
            ['Sub Service*', 'Required. Must match an existing Sub Service name exactly.'],
            ['Material Group', 'Optional. Must match an existing Material Group name.'],
            ['Vehicle Type', 'Optional. Must match an existing Vehicle Type.'],
            ['Geo Type*', 'Required. E.g. City, State, Country, ShipPoint.'],
            ['From Geo Name*', 'Required. Name of the origin location.'],
            ['To Geo Name*', 'Required. Name of the destination location.'],
            ['KM*', 'Required. Numeric distance in kilometers.'],
            ['Transit UOM*', 'Required. Must match a time UOM option (e.g. Days, Hours).'],
            ['Transit Time*', 'Required. Whole number (integer).'],
            ['Start Date* (YYYY-MM-DD)', 'Required. Format: YYYY-MM-DD'],
            ['End Date* (YYYY-MM-DD)', 'Required. Format: YYYY-MM-DD. Must be on or after Start Date.'],
            ['Rate*', 'Required. Numeric freight rate.'],
            ['Rate Basis*', 'Required. Must match a weight UOM (e.g. MT, KG).'],
            ['Rate Basis UOM', 'Optional. Must match an existing UOM option.'],
            ['Base Value', 'Optional. Numeric base value.'],
            ['Increment Rate', 'Optional. Numeric increment rate.'],
            ['Charge Type', 'Optional. Single-select charge type. Cannot also be selected in Services Included.'],
            ['Including Charge Type (comma separated)', 'Optional. Comma-separated charge type names.']
        ];
        instructionsSheet.addRows(instructionsData);
        // Style header
        instructionsSheet.getRow(1).eachCell((cell) => {
            cell.font = { bold: true };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFFFF2CC' }
            };
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
        });
        instructionsSheet.columns.forEach((col) => (col.width = 38));

        // LOV Sheet
        const lovSheet = workbook.addWorksheet('LOV');
        const lovHeaders = ['Service', 'Sub Service', 'Material Group', 'Vehicle Type', 'Geo Type', 'Transit UOM', 'Rate Basis', 'Rate Basis UOM', 'Charge Type', 'Including Charge Type'];
        lovSheet.addRow(lovHeaders);
        const maxLen = Math.max(
            this.serviceIdOptions.length,
            this.subServiceLov.length,
            this.materialGroups.length,
            this.vehicleTypes.length,
            this.geoTypeOptions.length,
            this.transitUom.length,
            this.chargeTypeOptions.length,
            this.rateBasisCodeOptions.length
        );
        for (let i = 0; i < maxLen; i++) {
            lovSheet.addRow([
                this.sanitizeSampleLovLabel(this.serviceIdOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.subServiceLov[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.materialGroups[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.vehicleTypes[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.geoTypeOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.transitUom[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.rateBasisCodeOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.rateBasisUomOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.chargeTypeOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.chargeTypeOptions[i]?.label || '')
            ]);
        }
        // Style header
        lovSheet.getRow(1).eachCell((cell) => {
            cell.font = { bold: true };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFD9EAD3' }
            };
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
        });
        lovSheet.columns.forEach((col) => (col.width = 28));

        // Download
        workbook.xlsx.writeBuffer().then((buffer) => {
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'transport_rate_chart_sample.xlsx';
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 500);
        });
    }

    downloadNtSample(): void {
        const workbook = new ExcelJS.Workbook();
        // NT Rate Chart Sheet
        const ntSheet = workbook.addWorksheet('NT Rate Chart');
        const ntHeaders = [
            'Service*',
            'Sub Service*',
            'Material Group',
            'Geo Type*',
            'Geo Name*',
            'Start Date* (YYYY-MM-DD)',
            'End Date* (YYYY-MM-DD)',
            'Rate*',
            'Rate Basis*',
            'Rate Basis UOM',
            'Base Value',
            'Increment Rate',
            'Charge Type',
            'Including Charge Type (comma separated)'
        ];
        ntSheet.addRow(ntHeaders);
        const sampleRow = [
            this.getFirstSampleOptionLabel(this.serviceIdOptions),
            this.getFirstSampleOptionLabel(this.subServiceLov),
            this.getFirstSampleOptionLabel(this.materialGroups),
            this.getFirstSampleOptionLabel(this.geoTypeOptions),
            'New Delhi',
            '2025-01-01',
            '2025-12-31',
            5000,
            this.getFirstSampleOptionLabel(this.rateBasisCodeOptions),
            this.getFirstSampleOptionLabel(this.rateBasisUomOptions),
            100,
            10,
            this.getFirstSampleOptionLabel(this.chargeTypeOptions),
            this.getJoinedSampleOptionLabels(this.chargeTypeOptions, 2)
        ];
        ntSheet.addRow(sampleRow);
        ntSheet.getRow(1).eachCell((cell) => {
            cell.font = { bold: true };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFDDEBF7' }
            };
            cell.alignment = {
                vertical: 'middle',
                horizontal: 'center'
            };
        });
        ntSheet.columns.forEach((col) => (col.width = 22));
        // Instructions Sheet
        const instructionsSheet = workbook.addWorksheet('Instructions');
        const instructionsData = [
            ['Column', 'Description'],
            ['Service*', 'Required. Must match an existing Service name exactly.'],
            ['Sub Service*', 'Required. Must match an existing Sub Service name exactly.'],
            ['Material Group', 'Optional. Must match an existing Material Group name.'],
            ['Geo Type*', 'Required. E.g. City, State, Country, ShipPoint.'],
            ['Geo Name*', 'Required. Name of the location.'],
            ['Start Date* (YYYY-MM-DD)', 'Required. Format: YYYY-MM-DD'],
            ['End Date* (YYYY-MM-DD)', 'Required. Format: YYYY-MM-DD. Must be on or after Start Date.'],
            ['Rate*', 'Required. Numeric freight rate.'],
            ['Rate Basis*', 'Required. Must match a weight UOM (e.g. MT, KG).'],
            ['Rate Basis UOM', 'Optional. Must match an existing UOM option.'],
            ['Base Value', 'Optional. Numeric base value.'],
            ['Increment Rate', 'Optional. Numeric increment rate.'],
            ['Charge Type', 'Optional. Single-select charge type. Cannot also be selected in Services Included.'],
            ['Including Charge Type (comma separated)', 'Optional. Comma-separated charge type names.']
        ];
        instructionsSheet.addRows(instructionsData);

        instructionsSheet.getRow(1).eachCell((cell) => {
            cell.font = { bold: true };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFFFF2CC' }
            };
            cell.alignment = {
                vertical: 'middle',
                horizontal: 'center'
            };
        });
        instructionsSheet.columns.forEach((col) => (col.width = 44));
        // LOV Sheet
        const lovSheet = workbook.addWorksheet('LOV');
        const lovHeaders = ['Service', 'Sub Service', 'Material Group', 'Geo Type', 'Rate Basis', 'Rate Basis UOM', 'Charge Type', 'Including Charge Type'];
        lovSheet.addRow(lovHeaders);
        const maxLen = Math.max(this.serviceIdOptions.length, this.subServiceLov.length, this.materialGroups.length, this.geoTypeOptions.length, this.chargeTypeOptions.length, this.rateBasisCodeOptions.length);
        for (let i = 0; i < maxLen; i++) {
            lovSheet.addRow([
                this.sanitizeSampleLovLabel(this.serviceIdOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.subServiceLov[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.materialGroups[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.geoTypeOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.rateBasisCodeOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.rateBasisUomOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.chargeTypeOptions[i]?.label || ''),
                this.sanitizeSampleLovLabel(this.chargeTypeOptions[i]?.label || '')
            ]);
        }
        lovSheet.getRow(1).eachCell((cell) => {
            cell.font = { bold: true };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFD9EAD3' }
            };
            cell.alignment = {
                vertical: 'middle',
                horizontal: 'center'
            };
        });
        lovSheet.columns.forEach((col) => (col.width = 22));
        workbook.xlsx.writeBuffer().then((buffer) => {
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'nt_rate_chart_sample.xlsx';
            link.click();
            setTimeout(() => {
                URL.revokeObjectURL(link.href);
            }, 500);
        });
    }

    onTransportExcelUpload(event: Event): void {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e: any) => {
            import('xlsx').then((XLSX) => {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array', cellDates: true });
                const sheet = workbook.Sheets[workbook.SheetNames[0]];
                const formattedRows: any[] = XLSX.utils.sheet_to_json(sheet, { raw: false, dateNF: 'yyyy-mm-dd', defval: '' });
                const rawRows: any[] = XLSX.utils.sheet_to_json(sheet, { raw: true, defval: '' });

                const maxLen = Math.max(formattedRows.length, rawRows.length);
                const normalized: any[] = [];

                for (let idx = 0; idx < maxLen; idx++) {
                    const fRow = formattedRows[idx] || {};
                    const rRow = rawRows[idx] || {};
                    const n: any = {};
                    const allKeys = Array.from(new Set([...Object.keys(fRow), ...Object.keys(rRow)]));

                    allKeys.forEach((k) => {
                        const cleanKey = k
                            .replace(/\*/g, '')
                            .replace(/\s*\([\s\S]*?\)/g, '')
                            .trim();

                        // Prefer raw Date instance if SheetJS parsed it
                        if (rRow[k] instanceof Date && !isNaN(rRow[k].getTime())) {
                            n[cleanKey] = rRow[k];
                            n[k] = rRow[k];
                        } else if (fRow[k] !== undefined && fRow[k] !== '') {
                            n[cleanKey] = fRow[k];
                            n[k] = fRow[k];
                        } else {
                            n[cleanKey] = rRow[k];
                            n[k] = rRow[k];
                        }
                    });
                    normalized.push(n);
                }

                this.transportExcelRows = normalized.map((row, idx) => this.validateTransportRow(row, idx + 2));
                this.transportValidated = false;
                this.transportExcelDialogVisible = true;
                this.cdr.markForCheck();
            });
        };
        reader.readAsArrayBuffer(file);
        (event.target as HTMLInputElement).value = '';
    }

    onNtExcelUpload(event: Event): void {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e: any) => {
            import('xlsx').then((XLSX) => {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array', cellDates: true });
                const sheet = workbook.Sheets[workbook.SheetNames[0]];
                const formattedRows: any[] = XLSX.utils.sheet_to_json(sheet, { raw: false, dateNF: 'yyyy-mm-dd', defval: '' });
                const rawRows: any[] = XLSX.utils.sheet_to_json(sheet, { raw: true, defval: '' });

                const maxLen = Math.max(formattedRows.length, rawRows.length);
                const normalized: any[] = [];

                for (let idx = 0; idx < maxLen; idx++) {
                    const fRow = formattedRows[idx] || {};
                    const rRow = rawRows[idx] || {};
                    const n: any = {};
                    const allKeys = Array.from(new Set([...Object.keys(fRow), ...Object.keys(rRow)]));

                    allKeys.forEach((k) => {
                        const cleanKey = k
                            .replace(/\*/g, '')
                            .replace(/\s*\([\s\S]*?\)/g, '')
                            .trim();

                        if (rRow[k] instanceof Date && !isNaN(rRow[k].getTime())) {
                            n[cleanKey] = rRow[k];
                            n[k] = rRow[k];
                        } else if (fRow[k] !== undefined && fRow[k] !== '') {
                            n[cleanKey] = fRow[k];
                            n[k] = fRow[k];
                        } else {
                            n[cleanKey] = rRow[k];
                            n[k] = rRow[k];
                        }
                    });
                    normalized.push(n);
                }

                this.ntExcelRows = normalized.map((row, idx) => this.validateNtRow(row, idx + 2));
                this.ntValidated = false;
                this.ntExcelDialogVisible = true;
                this.cdr.markForCheck();
            });
        };
        reader.readAsArrayBuffer(file);
        (event.target as HTMLInputElement).value = '';
    }

    // --- Validation Helpers -------------------------------------------
    private findOptionByLabel(options: any[], name: string): any | null {
        if (!name?.toString().trim()) return null;
        const val = name.toString().trim().toLowerCase();
        return options.find((opt) => opt.label?.toString().toLowerCase() === val || opt.name?.toString().toLowerCase() === val) || null;
    }

    private findOptionByLabelOrValue(options: any[], name: string): any | null {
        if (!name?.toString().trim()) return null;
        const val = name.toString().trim().toLowerCase();
        return options.find((opt) => opt.label?.toString().toLowerCase() === val || opt.value?.toString().toLowerCase() === val || opt.name?.toString().toLowerCase() === val) || null;
    }

    private getExcelRowValue(row: any, ...keys: string[]): any {
        if (!row || typeof row !== 'object') return undefined;
        // 1. Exact match on candidate keys
        for (const k of keys) {
            if (row[k] !== undefined && row[k] !== null && row[k] !== '') {
                return row[k];
            }
        }
        // 2. Normalized match (remove non-alphanumeric, lowercase)
        const normalizedCandidates = keys.map((k) => k.replace(/[^a-zA-Z0-9]/g, '').toLowerCase());
        const rowKeys = Object.keys(row);
        for (const rk of rowKeys) {
            const normRk = rk.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
            if (normalizedCandidates.includes(normRk)) {
                if (row[rk] !== undefined && row[rk] !== null && row[rk] !== '') {
                    return row[rk];
                }
            }
        }
        // 3. Substring match for candidates with length >= 4
        for (const rk of rowKeys) {
            const normRk = rk.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
            for (const cand of normalizedCandidates) {
                if (cand.length >= 4 && (normRk.startsWith(cand) || normRk.includes(cand))) {
                    if (row[rk] !== undefined && row[rk] !== null && row[rk] !== '') {
                        return row[rk];
                    }
                }
            }
        }
        return undefined;
    }

    private parseExcelDate(val: any): Date | null {
        if (val === undefined || val === null || val === '') return null;

        // 1. Native Date instance
        if (val instanceof Date) {
            if (isNaN(val.getTime())) return null;
            if (val.getUTCHours() === 0 && val.getUTCMinutes() === 0 && val.getUTCSeconds() === 0 && val.getHours() !== 0) {
                return new Date(val.getUTCFullYear(), val.getUTCMonth(), val.getUTCDate());
            }
            return new Date(val.getFullYear(), val.getMonth(), val.getDate());
        }

        // 2. Excel numeric serial date (e.g. 45658 or "45658")
        if (typeof val === 'number' || (typeof val === 'string' && /^\d+(\.\d+)?$/.test(val.trim()))) {
            const num = typeof val === 'number' ? val : parseFloat(val.trim());
            if (!isNaN(num) && num > 0 && num < 2958465) {
                const msPerDay = 86400 * 1000;
                const totalMs = Math.round((num - 25569) * msPerDay);
                const utcDate = new Date(totalMs);
                if (!isNaN(utcDate.getTime())) {
                    return new Date(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate());
                }
            }
        }

        const str = val.toString().trim();
        if (!str) return null;

        // 3. YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
        const ymdMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
        if (ymdMatch) {
            const y = parseInt(ymdMatch[1], 10);
            const m = parseInt(ymdMatch[2], 10) - 1;
            const d = parseInt(ymdMatch[3], 10);
            const dt = new Date(y, m, d);
            if (!isNaN(dt.getTime()) && dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) {
                return dt;
            }
        }

        // 4. DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
        const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[T\s].*)?$/);
        if (dmyMatch) {
            let part1 = parseInt(dmyMatch[1], 10);
            let part2 = parseInt(dmyMatch[2], 10);
            const y = parseInt(dmyMatch[3], 10);
            let d = part1;
            let m = part2 - 1;

            if (part1 <= 12 && part2 > 12) {
                d = part2;
                m = part1 - 1;
            }
            const dt = new Date(y, m, d);
            if (!isNaN(dt.getTime()) && dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) {
                return dt;
            }
        }

        // 5. DD-MMM-YYYY or DD MMM YYYY or DD-MMM-YY (e.g. 01-Jan-2025, 27-Oct-26, 15 Nov 2024)
        const monthMap: Record<string, number> = {
            jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
            jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
        };
        const dMmmYMatch = str.match(/^(\d{1,2})[-/\s]([a-zA-Z]{3,9})[-/\s](\d{2,4})$/);
        if (dMmmYMatch) {
            const d = parseInt(dMmmYMatch[1], 10);
            const mStr = dMmmYMatch[2].substring(0, 3).toLowerCase();
            let y = parseInt(dMmmYMatch[3], 10);
            if (y < 100) y += y < 50 ? 2000 : 1900;
            if (monthMap[mStr] !== undefined) {
                const dt = new Date(y, monthMap[mStr], d);
                if (!isNaN(dt.getTime())) return dt;
            }
        }

        // 6. MMM-DD-YYYY or MMM DD, YYYY (e.g. Oct 27, 2026)
        const mmmDYMatch = str.match(/^([a-zA-Z]{3,9})[-/\s](\d{1,2})[,\s]+(\d{2,4})$/);
        if (mmmDYMatch) {
            const mStr = mmmDYMatch[1].substring(0, 3).toLowerCase();
            const d = parseInt(mmmDYMatch[2], 10);
            let y = parseInt(mmmDYMatch[3], 10);
            if (y < 100) y += y < 50 ? 2000 : 1900;
            if (monthMap[mStr] !== undefined) {
                const dt = new Date(y, monthMap[mStr], d);
                if (!isNaN(dt.getTime())) return dt;
            }
        }

        // 7. General fallback
        const fallback = new Date(str);
        if (!isNaN(fallback.getTime())) {
            return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
        }

        return null;
    }

    // Returns "YYYY-MM-DD" string for storage or comparison. Returns null if invalid.
    private parseExcelDateString(val: any): string | null {
        const d = this.parseExcelDate(val);
        if (!d) return null;
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    private normalizeIncludingChargeTypeInput(value: any): string[] {
        if (value == null) return [];

        if (Array.isArray(value)) {
            return value
                .map((item: any) => {
                    if (typeof item === 'string') return item.trim();
                    if (item && typeof item === 'object') {
                        return (item.label ?? item.codeValue ?? item.name ?? item.value ?? item.id ?? '').toString().trim();
                    }
                    return String(item).trim();
                })

                .filter(Boolean);
        }

        return value
            .toString()
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
    }

    private getIncludingChargeTypeResponseLabels(value: any): string[] {
        if (!Array.isArray(value)) return [];
        return value
            .map((item: any) => {
                if (item == null) return '';
                if (typeof item === 'string') return item.trim();
                return (item.label ?? item.codeValue ?? item.name ?? item.value ?? '').toString().trim();
            })

            .filter(Boolean);
    }

    private validateTransportRow(row: any, rowNum: number): ExcelRow {
        const errors: string[] = [];

        if (!row['Service']?.toString().trim()) errors.push('Service is required');
        if (!row['Sub Service']?.toString().trim()) errors.push('Sub Service is required');
        // Vehicle Type is optional in current form
        if (!row['Geo Type']?.toString().trim()) errors.push('Geo Type is required');
        if (!row['From Geo Name']?.toString().trim()) errors.push('From Geo Name is required');
        if (!row['To Geo Name']?.toString().trim()) errors.push('To Geo Name is required');
        if (!row['Transit UOM']?.toString().trim()) errors.push('Transit UOM is required');
        if (!row['Rate Basis']?.toString().trim()) errors.push('Rate Basis is required');

        const km = parseFloat(row['KM']);
        if (row['KM'] === '' || row['KM'] === undefined || row['KM'] === null) errors.push('KM is required');
        else if (isNaN(km) || km < 0) errors.push('KM must be a non-negative number');

        const transitTime = parseInt(row['Transit Time'], 10);
        if (row['Transit Time'] === '' || row['Transit Time'] === undefined || row['Transit Time'] === null) errors.push('Transit Time is required');
        else if (isNaN(transitTime) || transitTime < 0) errors.push('Transit Time must be a non-negative integer');

        const freightRate = parseFloat(row['Rate']);
        if (row['Rate'] === '' || row['Rate'] === undefined || row['Rate'] === null) errors.push('Rate is required');
        else if (isNaN(freightRate) || freightRate < 0) errors.push('Rate must be a non-negative number');

        const baseValue = parseFloat(row['Base Value']);
        if (row['Base Value'] !== '' && row['Base Value'] !== undefined && row['Base Value'] !== null && (isNaN(baseValue) || baseValue < 0)) {
            errors.push('Base Value must be a non-negative number');
        }

        const incrementRate = parseFloat(row['Increment Rate']);
        if (row['Increment Rate'] !== '' && row['Increment Rate'] !== undefined && row['Increment Rate'] !== null && (isNaN(incrementRate) || incrementRate < 0)) {
            errors.push('Increment Rate must be a non-negative number');
        }

        const rawStartVal = this.getExcelRowValue(
            row,
            'Start Date',
            'StartDate',
            'Start_Date',
            'From Date',
            'FromDate',
            'Valid From',
            'ValidFrom',
            'Contract Start Date',
            'Effective Date'
        );
        const startDate = this.parseExcelDate(rawStartVal);
        if (rawStartVal === undefined || rawStartVal === null || rawStartVal === '') {
            errors.push('Start Date is required');
        } else if (!startDate) {
            errors.push(`Start Date "${rawStartVal}" is invalid — use YYYY-MM-DD or DD-MM-YYYY`);
        }

        const rawEndVal = this.getExcelRowValue(
            row,
            'End Date',
            'EndDate',
            'End_Date',
            'To Date',
            'ToDate',
            'Valid To',
            'ValidTo',
            'Valid Till',
            'ValidTill',
            'Contract End Date',
            'Expiry Date'
        );
        const endDate = this.parseExcelDate(rawEndVal);
        if (rawEndVal === undefined || rawEndVal === null || rawEndVal === '') {
            errors.push('End Date is required');
        } else if (!endDate) {
            errors.push(`End Date "${rawEndVal}" is invalid — use YYYY-MM-DD or DD-MM-YYYY`);
        }

        if (startDate && endDate && startDate > endDate) {
            errors.push('Start Date cannot be greater than End Date');
        }

        const chargeTypeStr = (row['Charge Type'] ?? row['ChargeTypeId'] ?? row['ChargeType'] ?? row['Charge Type Name'] ?? row['ChargeType '])?.toString().trim() || null;
        const includingChargeTypeStr = row['Including Charge Type']?.toString().trim() || null;
        if (chargeTypeStr && includingChargeTypeStr) {
            const incList = this.normalizeIncludingChargeTypeInput(includingChargeTypeStr);
            if (incList.map((s) => s.toLowerCase()).includes(chargeTypeStr.toLowerCase())) {
                errors.push(`Charge Type "${chargeTypeStr}" cannot also be selected in Services Included.`);
            }
        }

        return {
            rowNum,
            raw: row,
            errors,
            serverErrors: [],
            isValid: errors.length === 0,
            serverValid: false,
            validated: false,
            selected: errors.length === 0,
            editing: false,
            mapped: {
                service: row['Service']?.toString().trim() || null,
                subService: row['Sub Service']?.toString().trim() || null,
                materialGroup: (row['Material Group'] ?? row['Material Type'])?.toString().trim() || null,
                vehicleType: row['Vehicle Type']?.toString().trim() || null,
                geoType: row['Geo Type']?.toString().trim() || null,
                fromGeoName: row['From Geo Name']?.toString().trim() || null,
                toGeoName: row['To Geo Name']?.toString().trim() || null,
                km: isNaN(km) ? null : km,
                transitUom: row['Transit UOM']?.toString().trim() || null,
                transitTime: isNaN(transitTime) ? null : transitTime,
                startDate: startDate,
                endDate: endDate,
                freightRate: isNaN(freightRate) ? null : freightRate,
                rateBasisCode: row['Rate Basis']?.toString().trim() || null,
                rateBasisUom: (row['Rate Basis UOM'] ?? row['Rate Basis Uom'] ?? row['Rate Basis UOM '] ?? row['Rate Basis Uom '])?.toString().trim() || null,
                baseValue: row['Base Value'] === '' || row['Base Value'] === undefined || row['Base Value'] === null || isNaN(baseValue) ? null : baseValue,
                incrementRate: row['Increment Rate'] === '' || row['Increment Rate'] === undefined || row['Increment Rate'] === null || isNaN(incrementRate) ? null : incrementRate,
                incrementBase: row['Increment Base']?.toString().trim() || null,
                chargeType: chargeTypeStr,
                includingChargeType: includingChargeTypeStr
            }
        };
    }

    private validateNtRow(row: any, rowNum: number): ExcelRow {
        const errors: string[] = [];

        if (!row['Service']?.toString().trim()) errors.push('Service is required');
        if (!row['Sub Service']?.toString().trim()) errors.push('Sub Service is required');
        if (!row['Geo Type']?.toString().trim()) errors.push('Geo Type is required');
        if (!row['Geo Name']?.toString().trim()) errors.push('Geo Name is required');
        if (!row['Rate Basis']?.toString().trim()) errors.push('Rate Basis is required');

        const freightRate = parseFloat(row['Rate']);
        if (row['Rate'] === '' || row['Rate'] === undefined || row['Rate'] === null) errors.push('Rate is required');
        else if (isNaN(freightRate) || freightRate < 0) errors.push('Rate must be a non-negative number');

        const baseValue = parseFloat(row['Base Value']);
        if (row['Base Value'] !== '' && row['Base Value'] !== undefined && row['Base Value'] !== null && (isNaN(baseValue) || baseValue < 0)) {
            errors.push('Base Value must be a non-negative number');
        }

        const incrementRate = parseFloat(row['Increment Rate']);
        if (row['Increment Rate'] !== '' && row['Increment Rate'] !== undefined && row['Increment Rate'] !== null && (isNaN(incrementRate) || incrementRate < 0)) {
            errors.push('Increment Rate must be a non-negative number');
        }

        const rawStartVal = this.getExcelRowValue(
            row,
            'Start Date',
            'StartDate',
            'Start_Date',
            'From Date',
            'FromDate',
            'Valid From',
            'ValidFrom',
            'Contract Start Date',
            'Effective Date'
        );
        const startDate = this.parseExcelDate(rawStartVal);
        if (rawStartVal === undefined || rawStartVal === null || rawStartVal === '') {
            errors.push('Start Date is required');
        } else if (!startDate) {
            errors.push(`Start Date "${rawStartVal}" is invalid — use YYYY-MM-DD or DD-MM-YYYY`);
        }

        const rawEndVal = this.getExcelRowValue(
            row,
            'End Date',
            'EndDate',
            'End_Date',
            'To Date',
            'ToDate',
            'Valid To',
            'ValidTo',
            'Valid Till',
            'ValidTill',
            'Contract End Date',
            'Expiry Date'
        );
        const endDate = this.parseExcelDate(rawEndVal);
        if (rawEndVal === undefined || rawEndVal === null || rawEndVal === '') {
            errors.push('End Date is required');
        } else if (!endDate) {
            errors.push(`End Date "${rawEndVal}" is invalid — use YYYY-MM-DD or DD-MM-YYYY`);
        }

        if (startDate && endDate && startDate > endDate) {
            errors.push('Start Date cannot be greater than End Date');
        }

        // here am checking for all the headers
        const ntChargeTypeStr = (row['Charge Type'] ?? row['ChargeTypeId'] ?? row['ChargeType '])?.toString().trim() || null;
        const ntIncludingChargeTypeStr = row['Including Charge Type']?.toString().trim() || null;
        if (ntChargeTypeStr && ntIncludingChargeTypeStr) {
            const incList = this.normalizeIncludingChargeTypeInput(ntIncludingChargeTypeStr);
            if (incList.map((s) => s.toLowerCase()).includes(ntChargeTypeStr.toLowerCase())) {
                errors.push(`Charge Type "${ntChargeTypeStr}" cannot also be selected in Services Included.`);
            }
        }

        return {
            rowNum,
            raw: row,
            errors,
            serverErrors: [],
            isValid: errors.length === 0,
            serverValid: false,
            validated: false,
            selected: errors.length === 0,
            editing: false,
            mapped: {
                service: row['Service']?.toString().trim() || null,
                subService: row['Sub Service']?.toString().trim() || null,
                materialGroup: (row['Material Group'] ?? row['Material Type'])?.toString().trim() || null,
                geoType: row['Geo Type']?.toString().trim() || null,
                GeoName: row['Geo Name']?.toString().trim() || null,
                startDate: startDate,
                endDate: endDate,
                freightRate: isNaN(freightRate) ? null : freightRate,
                rateBasisCode: row['Rate Basis']?.toString().trim() || null,
                rateBasisUom: (row['Rate Basis UOM'] ?? row['Rate Basis Uom'] ?? row['Rate Basis UOM '] ?? row['Rate Basis Uom '])?.toString().trim() || null,
                baseValue: row['Base Value'] === '' || row['Base Value'] === undefined || row['Base Value'] === null || isNaN(baseValue) ? null : baseValue,
                incrementRate: row['Increment Rate'] === '' || row['Increment Rate'] === undefined || row['Increment Rate'] === null || isNaN(incrementRate) ? null : incrementRate,
                incrementBase: row['Increment Base']?.toString().trim() || null,
                chargeType: ntChargeTypeStr,
                includingChargeType: ntIncludingChargeTypeStr
            }
        };
    }

    // --- Duplicate key builders ---------------------------------------
    // Normalize any date value to "YYYY-MM-DD" for consistent comparison
    private normDateKey(val: any): string {
        if (!val) return '';
        if (val instanceof Date) {
            const y = val.getFullYear(),
                m = String(val.getMonth() + 1).padStart(2, '0'),
                d = String(val.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        }
        // ISO string like "2026-01-31T18:30:00.000Z" ? take date part only
        const s = String(val);
        return s.length > 10 ? s.substring(0, 10) : s;
    }

    private transportDuplicateKey(row: any): string {
        return [row.serviceId, row.subServiceId, row.vehicleTypeId, row.geoType, row.fromGeoName, row.toGeoName, row.baseValue ?? '', this.normDateKey(row.startDate), this.normDateKey(row.endDate)].join('||');
    }

    private ntDuplicateKey(row: any): string {
        return [row.serviceId, row.subServiceId, row.geoType, row.GeoName, row.baseValue ?? '', this.normDateKey(row.startDate), this.normDateKey(row.endDate)].join('||');
    }

    // --- Apply transport validation result to a row -------------------
    private applyTransportValidationResult(row: ExcelRow, result: TransportValidationResult): void {
        const errs: string[] = [];

        // Always reset resolved IDs before applying a fresh API response.
        row.mapped.serviceId = null;
        row.mapped.subServiceId = null;
        row.mapped.materialGroupId = null;
        row.mapped.vehicleTypeId = null;
        row.mapped.chargeTypeId = null;
        row.mapped.includingChargeTypeIds = [];

        // Service ? ID
        if (row.mapped.service) {
            if (result.serviceId) row.mapped.serviceId = result.serviceId;
            else errs.push(`Service "${row.mapped.service}" not found`);
        }

        // Sub Service ? ID
        if (row.mapped.subService) {
            if (result.subServiceId) row.mapped.subServiceId = result.subServiceId;
            else errs.push(`Sub Service "${row.mapped.subService}" not found`);
        }

        // Material Group -> ID / Value (optional)
        if (row.mapped.materialGroup) {
            if (result.materialGroupId) {
                row.mapped.materialGroupId = result.materialGroupId;
                row.mapped.materialGroup = result.materialGroup || row.mapped.materialGroup;
            } else if (result.materialGroup) {
                row.mapped.materialGroup = result.materialGroup;
            } else {
                errs.push(`Material Group "${row.mapped.materialGroup}" not found`);
            }
        }

        // Vehicle Type ? ID (optional)
        if (row.mapped.vehicleType) {
            if (result.vehicleTypeId) row.mapped.vehicleTypeId = result.vehicleTypeId;
            else errs.push(`Vehicle Type "${row.mapped.vehicleType}" not found`);
        }

        // Charge Type ? ID (optional)
        if (row.mapped.chargeType) {
            if (result.chargeTypeId) row.mapped.chargeTypeId = result.chargeTypeId;
            else errs.push(`Charge Type "${row.mapped.chargeType}" not found`);
        }

        // Geo Type ? plain string (e.g. "City")  table stores string
        row.mapped.geoType = result.geoType || row.mapped.geoType;

        // From Geo Name ? keep original string from Excel (table optionValue is the name string)
        // API returns fromGeoNameId to confirm existence; if null ? not found
        if (row.mapped.fromGeoName && !result.fromGeoNameId) errs.push(`From Geo Name "${row.mapped.fromGeoName}" not found`);
        row.mapped.fromGeoName = result.fromGeoName || row.mapped.fromGeoName;

        // From Delivery Zone ? plain string auto-resolved by backend (e.g. "Normal" or zone name)
        row.mapped.fromDeliveryZone = result.fromDeliveryZone || row.mapped.fromDeliveryZone;

        // To Geo Name ? keep original string from Excel
        if (row.mapped.toGeoName && !result.toGeoNameId) errs.push(`To Geo Name "${row.mapped.toGeoName}" not found`);
        row.mapped.toGeoName = result.toGeoName || row.mapped.toGeoName;

        // To Delivery Zone ? plain string auto-resolved by backend
        row.mapped.toDeliveryZone = result.toDeliveryZone || row.mapped.toDeliveryZone;

        // Transit UOM ? keep original string from Excel (table optionValue is label e.g. "Month (mo)")
        // API returns transitUomId to confirm existence; if null ? not found
        if (row.mapped.transitUom && !result.transitUomId) errs.push(`Transit UOM "${row.mapped.transitUom}" not found`);
        row.mapped.transitUom = result.transitUom || row.mapped.transitUom;

        // Rate Basis ? keep original string (table stores rateBasisCode e.g. "Milligram (mg)")
        if (row.mapped.rateBasisCode && !result.rateBasisId) errs.push(`Rate Basis "${row.mapped.rateBasisCode}" not found`);
        row.mapped.rateBasisCode = result.rateBasis || row.mapped.rateBasisCode;

        // Increment Base ? table stores as baseUom (same string label format)
        if (row.mapped.incrementBase) {
            if (!result.incrementBaseId) errs.push(`Increment Base "${row.mapped.incrementBase}" not found`);
            else row.mapped.baseUom = row.mapped.incrementBase; // map to table field name
        }

        // Including Charge Types ? array of IDs for table (key: includingChargeType)
        // API returns includingChargeTypeIds array; nulls = not found at that index
        if (row.mapped.includingChargeType) {
            const inputNames = this.normalizeIncludingChargeTypeInput(row.mapped.includingChargeType);
            if (inputNames.length > 0 && result.includingChargeTypeIds != null) {
                const nullIndices: number[] = [];
                inputNames.forEach((_, idx) => {
                    const id = result.includingChargeTypeIds?.[idx];
                    if (!id) nullIndices.push(idx);
                });
                if (nullIndices.length > 0) {
                    const notFound = nullIndices.map((i) => inputNames[i] || `item ${i + 1}`).join(', ');
                    errs.push(`Including Charge Type(s) not found: ${notFound}`);
                }
                // Store valid IDs  submitted as includingChargeType (array of IDs) to match table
                row.mapped.includingChargeTypeIds = (result.includingChargeTypeIds || []).filter((id): id is string => !!id);

                const responseLabels = this.getIncludingChargeTypeResponseLabels(result.includingChargeType);
                if (responseLabels.length) {
                    row.mapped.includingChargeType = responseLabels.join(',');
                }
            } else if (inputNames.length > 0) {
                errs.push(`One or more Including Charge Types not found`);
            }
        }

        // Mutual exclusion check between Charge Type and Including Charge Type
        if (row.mapped.chargeType && row.mapped.includingChargeType) {
            const incList = this.normalizeIncludingChargeTypeInput(row.mapped.includingChargeType);
            if (incList.map((s) => s.toLowerCase()).includes(row.mapped.chargeType.toLowerCase())) {
                errs.push(`Charge Type "${row.mapped.chargeType}" cannot also be selected in Services Included.`);
            }
        }

        if (errs.length) {
            row.serverErrors = errs;
            row.serverValid = false;
            row.selected = false;
            row.editing = true; // keep inputs editable  still has errors
        } else {
            row.serverErrors = [];
            row.serverValid = true;
            row.editing = false; // all resolved  switch to readonly display
            row.selected = true;
        }
    }

    // --- Apply NT validation result to a row -------------------------
    // --- Apply NT validation result to a row -------------------------
    private applyNtValidationResult(row: ExcelRow, result: NtValidationResult): void {
        const errs: string[] = [];

        // Always reset resolved IDs before applying a fresh API response.
        row.mapped.serviceId = null;
        row.mapped.subServiceId = null;
        row.mapped.materialGroupId = null;
        row.mapped.chargeTypeId = null;
        row.mapped.includingChargeTypeIds = [];

        // Service ? ID
        if (row.mapped.service) {
            if (result.serviceId) row.mapped.serviceId = result.serviceId;
            else errs.push(`Service "${row.mapped.service}" not found`);
        }

        // Sub Service ? ID
        if (row.mapped.subService) {
            if (result.subServiceId) row.mapped.subServiceId = result.subServiceId;
            else errs.push(`Sub Service "${row.mapped.subService}" not found`);
        }

        // Material Group -> ID / Value (optional)
        if (row.mapped.materialGroup) {
            if (result.materialGroupId) {
                row.mapped.materialGroupId = result.materialGroupId;
                row.mapped.materialGroup = result.materialGroup || row.mapped.materialGroup;
            } else if (result.materialGroup) {
                row.mapped.materialGroup = result.materialGroup;
            } else {
                errs.push(`Material Group "${row.mapped.materialGroup}" not found`);
            }
        }

        // Charge Type ? ID (optional)
        if (row.mapped.chargeType) {
            if (result.chargeTypeId) row.mapped.chargeTypeId = result.chargeTypeId;
            else errs.push(`Charge Type "${row.mapped.chargeType}" not found`);
        }

        // Geo Type ? plain string (e.g. "City")  table stores string
        row.mapped.geoType = result.geoType || row.mapped.geoType;

        // Geo Name ? keep original string from Excel (table optionValue is the name string, stored as GeoName)
        // API returns GeoNameId to confirm existence; if null ? not found
        if (row.mapped.GeoName && !result.GeoNameId) errs.push(`Geo Name "${row.mapped.GeoName}" not found`);
        row.mapped.GeoName = result.GeoName || row.mapped.GeoName;

        // Delivery Zone ? plain string auto-resolved by backend
        row.mapped.deliveryZone = result.deliveryZone || row.mapped.deliveryZone;

        // Rate Basis ? keep original string (stored as rateBasisCode)
        if (row.mapped.rateBasisCode && !result.rateBasisId) errs.push(`Rate Basis "${row.mapped.rateBasisCode}" not found`);
        row.mapped.rateBasisCode = result.rateBasis || row.mapped.rateBasisCode;

        // Increment Base ? table stores as baseUom (same string label format)
        if (row.mapped.incrementBase) {
            if (!result.incrementBaseId) errs.push(`Increment Base "${row.mapped.incrementBase}" not found`);
            else row.mapped.baseUom = row.mapped.incrementBase; // map to table field name
        }

        // Including Charge Types ? array of IDs for table (key: includingChargeType)
        if (row.mapped.includingChargeType) {
            const inputNames = this.normalizeIncludingChargeTypeInput(row.mapped.includingChargeType);
            if (inputNames.length > 0 && result.includingChargeTypeIds != null) {
                const nullIndices: number[] = [];
                inputNames.forEach((_, idx) => {
                    const id = result.includingChargeTypeIds?.[idx];
                    if (!id) nullIndices.push(idx);
                });
                if (nullIndices.length > 0) {
                    const notFound = nullIndices.map((i) => inputNames[i] || `item ${i + 1}`).join(', ');
                    errs.push(`Including Charge Type(s) not found: ${notFound}`);
                }
                row.mapped.includingChargeTypeIds = (result.includingChargeTypeIds || []).filter((id): id is string => !!id);

                const responseLabels = this.getIncludingChargeTypeResponseLabels(result.includingChargeType);
                if (responseLabels.length) {
                    row.mapped.includingChargeType = responseLabels.join(',');
                }
            } else if (inputNames.length > 0) {
                errs.push(`One or more Including Charge Types not found`);
            }
        }

        // Mutual exclusion check between Charge Type and Including Charge Type
        if (row.mapped.chargeType && row.mapped.includingChargeType) {
            const incList = this.normalizeIncludingChargeTypeInput(row.mapped.includingChargeType);
            if (incList.map((s) => s.toLowerCase()).includes(row.mapped.chargeType.toLowerCase())) {
                errs.push(`Charge Type "${row.mapped.chargeType}" cannot also be selected in Services Included.`);
            }
        }

        if (errs.length) {
            row.serverErrors = errs;
            row.serverValid = false;
            row.selected = false;
            row.editing = true; // keep inputs editable  still has errors
        } else {
            row.serverErrors = [];
            row.serverValid = true;
            row.editing = false; // all resolved  switch to readonly display
            row.selected = true;
        }
    }

    // --- VALIDATE Transport Excel (API call ? then dedup with resolved IDs) -----
    validateTransportExcel(): void {
        const selectedRows = this.transportExcelRows.filter((r) => r.isValid && (r.selected || !r.serverValid || r.editing || !r.validated));
        if (!selectedRows.length) return;

        selectedRows.forEach((r) => {
            r.serverErrors = [];
            r.serverValid = false;
            r.validated = false;
        });
        this.transportValidated = false;

        this.transportValidating = true;
        // Send only dropdown single-select + multi-select fields for validation.
        const payload = selectedRows.map((r, idx) => ({
            _rowIndex: idx,
            service: r.mapped.service,
            subService: r.mapped.subService,
            materialGroup: r.mapped.materialGroup,
            vehicleType: r.mapped.vehicleType,
            geoType: r.mapped.geoType,
            fromGeoName: r.mapped.fromGeoName,
            toGeoName: r.mapped.toGeoName,
            transitUom: r.mapped.transitUom,
            rateBasis: r.mapped.rateBasisCode,
            rateBasisUom: r.mapped.rateBasisUom,
            chargeType: r.mapped.chargeType,
            includingChargeType: this.normalizeIncludingChargeTypeInput(r.mapped.includingChargeType)
        }));

        this.http
            .post<any>(environment.baseUrls.api + 'contract/validate-rate-charts', { rateCharts: payload })

            .subscribe({
                next: (res: any) => {
                    this.transportValidating = false;
                    const results: TransportValidationResult[] = res?.data ?? selectedRows.map((_: any, i: number) => ({ _rowIndex: i }));

                    // Apply API results first  this resolves all IDs into row.mapped
                    results.forEach((result) => {
                        const row = selectedRows[result._rowIndex];
                        if (!row) return;
                        row.validated = true;
                        if (result.fromDeliveryZone) row.mapped.fromDeliveryZone = result.fromDeliveryZone;
                        if (result.toDeliveryZone) row.mapped.toDeliveryZone = result.toDeliveryZone;
                        this.applyTransportValidationResult(row, result);
                    });

                    // Now IDs are resolved  run dedup on rows that passed API validation
                    const apiValidRows = selectedRows.filter((r) => r.serverValid);

                    // Dedup within upload (against other api-valid rows)
                    const seenKeys = new Set<string>();
                    apiValidRows.forEach((r) => {
                        const key = this.transportDuplicateKey(r.mapped);
                        if (seenKeys.has(key)) {
                            r.serverErrors.push('Duplicate row  same combination already exists in this upload');
                            r.serverValid = false;
                            r.editing = true;
                            r.selected = false;
                        } else {
                            seenKeys.add(key);
                        }
                    });

                    // Dedup against already-saved table rows
                    const existingKeys = new Set<string>(this.rateCharts.controls.map((c) => this.transportDuplicateKey(c.value)));
                    apiValidRows
                        .filter((r) => r.serverValid)
                        .forEach((r) => {
                            if (existingKeys.has(this.transportDuplicateKey(r.mapped))) {
                                r.serverErrors.push('Duplicate row  this combination already exists in the rate chart table');
                                r.serverValid = false;
                                r.editing = true;
                                r.selected = false;
                            }
                        });

                    selectedRows.filter((r) => !r.validated).forEach((r) => (r.validated = true));
                    this.transportValidated = true;
                    this.cdr.markForCheck();
                },
                error: (err: any) => {
                    this.transportValidating = false;
                    const errMsg = err?.error?.message || 'Server validation failed. Please check your data or try again.';
                    selectedRows.forEach((r) => {
                        r.validated = true;
                        r.serverValid = false;
                        r.editing = true;
                        r.selected = false;
                        if (!r.serverErrors.includes(errMsg)) {
                            r.serverErrors.push(errMsg);
                        }
                    });
                    this.transportValidated = false;
                    this.cdr.markForCheck();
                }
            });
    }

    // --- SUBMIT Transport Excel ---------------------------------------
    submitTransportExcel(): void {
        const validRows = this.transportExcelRows.filter((r) => r.isValid && r.serverValid && !this.hasRowError(r) && r.selected);
        if (!validRows.length) return;
        validRows.forEach((r) => {
            this.rateCharts.push(
                this.fb.group(
                    {
                        // IDs resolved by API
                        serviceId: [r.mapped.serviceId ?? null],
                        subServiceId: [r.mapped.subServiceId ?? null],
                        materialGroup: [r.mapped.materialGroup ?? null],
                        vehicleTypeId: [r.mapped.vehicleTypeId ?? null],
                        chargeTypeId: [r.mapped.chargeTypeId ?? null],
                        // Strings used as-is (table dropdowns bind by label/value=string)
                        geoType: [r.mapped.geoType ?? null], // e.g. "City"
                        fromGeoName: [r.mapped.fromGeoName ?? null], // label string, not ID
                        // fromDeliveryZone: [r.mapped.fromDeliveryZone ?? null],  // auto from API e.g. "Normal"
                        toGeoName: [r.mapped.toGeoName ?? null], // label string, not ID
                        // toDeliveryZone: [r.mapped.toDeliveryZone ?? null],  // auto from API
                        transitUom: [r.mapped.transitUom ?? null], // label string e.g. "Month (mo)"
                        rateBasisCode: [r.mapped.rateBasisCode ?? null], // label string e.g. "Milligram (mg)"
                        rateBasisUom: [r.mapped.rateBasisUom ?? null],
                        baseUom: [r.mapped.baseUom ?? null], // label string (incrementBase)
                        // Numerics
                        km: [r.mapped.km],
                        transitTime: [r.mapped.transitTime],
                        freightRate: [r.mapped.freightRate],
                        baseValue: [r.mapped.baseValue],
                        incrementRate: [r.mapped.incrementRate],
                        // Dates  p-datepicker needs Date objects, convert from "YYYY-MM-DD" string
                        startDate: [this.convertToDate(r.mapped.startDate)],
                        endDate: [this.convertToDate(r.mapped.endDate)],
                        // Multi-select: array of IDs
                        includingChargeType: [r.mapped.includingChargeTypeIds ?? []],
                        reverse: [r.mapped.reverse || false]
                    },
                    { validators: this.dateRangeValidator('startDate', 'endDate') }
                )
            );
        });
        this._updateRateChartsSignal();

        // Remove the imported rows from transportExcelRows
        this.transportExcelRows = this.transportExcelRows.filter((r) => !validRows.includes(r));

        if (this.transportExcelRows.length === 0) {
            this.transportExcelDialogVisible = false;
            this.transportValidated = false;
            this.utilityService.showSuccess(this.t('info.allRateChartsImported', 'All rate charts imported successfully.'));
        } else {
            this.transportValidated = false;
            this.utilityService.showSuccess(
                this.t('info.partialRateChartsImported', `${validRows.length} verified row(s) imported successfully. Please fix the remaining ${this.transportExcelRows.length} row(s) and validate again.`)
            );
        }
        this.cdr.markForCheck();
    }

    // --- VALIDATE NT Excel (dedup + API call) -------------------------
    validateNtExcel(): void {
        const selectedRows = this.ntExcelRows.filter((r) => r.isValid && (r.selected || !r.serverValid || r.editing || !r.validated));
        if (!selectedRows.length) return;

        selectedRows.forEach((r) => {
            r.serverErrors = [];
            r.serverValid = false;
            r.validated = false;
        });
        this.ntValidated = false;

        this.ntValidating = true;
        // Send only dropdown single-select + multi-select fields for validation.
        const payload = selectedRows.map((r, idx) => ({
            _rowIndex: idx,
            service: r.mapped.service,
            subService: r.mapped.subService,
            materialGroup: r.mapped.materialGroup,
            geoType: r.mapped.geoType,
            GeoName: r.mapped.GeoName,
            rateBasis: r.mapped.rateBasisCode,
            rateBasisUom: r.mapped.rateBasisUom,
            chargeType: r.mapped.chargeType,
            includingChargeType: this.normalizeIncludingChargeTypeInput(r.mapped.includingChargeType)
        }));

        this.http
            .post<any>(environment.baseUrls.api + 'contract/validate-nt-rate-charts', { ntRateCharts: payload })

            .subscribe({
                next: (res: any) => {
                    this.ntValidating = false;
                    const results: NtValidationResult[] = res?.data ?? selectedRows.map((_: any, i: number) => ({ _rowIndex: i }));

                    // Apply API results first  this resolves all IDs into row.mapped
                    results.forEach((result) => {
                        const row = selectedRows[result._rowIndex];
                        if (!row) return;
                        row.validated = true;
                        if (result.deliveryZone) row.mapped.deliveryZone = result.deliveryZone;
                        this.applyNtValidationResult(row, result);
                    });

                    // Now IDs are resolved  run dedup on rows that passed API validation
                    const apiValidRows = selectedRows.filter((r) => r.serverValid);

                    // Dedup within upload
                    const seenKeys = new Set<string>();
                    apiValidRows.forEach((r) => {
                        const key = this.ntDuplicateKey(r.mapped);
                        if (seenKeys.has(key)) {
                            r.serverErrors.push('Duplicate row  same combination already exists in this upload');
                            r.serverValid = false;
                            r.editing = true;
                            r.selected = false;
                        } else {
                            seenKeys.add(key);
                        }
                    });

                    // Dedup against already-saved table rows
                    const existingKeys = new Set<string>(this.ntRateCharts.controls.map((c) => this.ntDuplicateKey(c.value)));
                    apiValidRows
                        .filter((r) => r.serverValid)
                        .forEach((r) => {
                            if (existingKeys.has(this.ntDuplicateKey(r.mapped))) {
                                r.serverErrors.push('Duplicate row  this combination already exists in the NT rate chart table');
                                r.serverValid = false;
                                r.editing = true;
                                r.selected = false;
                            }
                        });

                    selectedRows.filter((r) => !r.validated).forEach((r) => (r.validated = true));
                    this.ntValidated = true;
                    this.cdr.markForCheck();
                },
                error: (err: any) => {
                    this.ntValidating = false;
                    const errMsg = err?.error?.message || 'Server validation failed. Please check your data or try again.';
                    selectedRows.forEach((r) => {
                        r.validated = true;
                        r.serverValid = false;
                        r.editing = true;
                        r.selected = false;
                        if (!r.serverErrors.includes(errMsg)) {
                            r.serverErrors.push(errMsg);
                        }
                    });
                    this.ntValidated = false;
                    this.cdr.markForCheck();
                }
            });
    }

    // --- SUBMIT NT Excel ----------------------------------------------
    submitNtExcel(): void {
        const validRows = this.ntExcelRows.filter((r) => r.isValid && r.serverValid && !this.hasRowError(r) && r.selected);
        if (!validRows.length) return;
        validRows.forEach((r) => {
            this.ntRateCharts.push(
                this.fb.group(
                    {
                        // IDs resolved by API
                        serviceId: [r.mapped.serviceId ?? null],
                        subServiceId: [r.mapped.subServiceId ?? null],
                        materialGroup: [r.mapped.materialGroup ?? null],
                        chargeTypeId: [r.mapped.chargeTypeId ?? null],
                        // Strings used as-is (table dropdowns bind by label/value=string)
                        geoType: [r.mapped.geoType ?? null], // e.g. "City"
                        GeoName: [r.mapped.GeoName ?? null], // string, not ID
                        // deliveryZone: [r.mapped.deliveryZone ?? null],  // auto from API e.g. "Normal"
                        rateBasisCode: [r.mapped.rateBasisCode ?? null], // label string
                        rateBasisUom: [r.mapped.rateBasisUom ?? null],
                        baseUom: [r.mapped.baseUom ?? null], // label string (incrementBase)
                        // Numerics
                        freightRate: [r.mapped.freightRate],
                        baseValue: [r.mapped.baseValue],
                        incrementRate: [r.mapped.incrementRate],
                        // Dates  p-datepicker needs Date objects, convert from "YYYY-MM-DD" string
                        startDate: [this.convertToDate(r.mapped.startDate)],
                        endDate: [this.convertToDate(r.mapped.endDate)],
                        // Multi-select: array of IDs
                        includingChargeType: [r.mapped.includingChargeTypeIds ?? []],
                        reverse: [r.mapped.reverse || false]
                    },
                    { validators: this.dateRangeValidator('startDate', 'endDate') }
                )
            );
        });
        this._updateNtRateChartsSignal();

        // Remove the imported rows from ntExcelRows
        this.ntExcelRows = this.ntExcelRows.filter((r) => !validRows.includes(r));

        if (this.ntExcelRows.length === 0) {
            this.ntExcelDialogVisible = false;
            this.ntValidated = false;
            this.utilityService.showSuccess(this.t('info.allNtRateChartsImported', 'All Non-Transport rate charts imported successfully.'));
        } else {
            this.ntValidated = false;
            this.utilityService.showSuccess(
                this.t('info.partialNtRateChartsImported', `${validRows.length} verified row(s) imported successfully. Please fix the remaining ${this.ntExcelRows.length} row(s) and validate again.`)
            );
        }
        this.cdr.markForCheck();
    }

    removeTransportExcelRow(index: number): void {
        this.transportExcelRows.splice(index, 1);
        this.transportValidated = false;
        this.cdr.markForCheck();
    }

    removeNtExcelRow(index: number): void {
        this.ntExcelRows.splice(index, 1);
        this.ntValidated = false;
        this.cdr.markForCheck();
    }

    hasRowError(row: ExcelRow): boolean {
        // Show editable inputs if there are any errors OR if the user is actively editing
        // (editing stays true until a successful validate clears it)
        return row.errors.length > 0 || row.serverErrors.length > 0 || row.editing;
    }

    onTransportRowFieldChange(row: ExcelRow): void {
        const m = row.mapped;
        const errs: string[] = [];
        if (!m.service?.trim()) errs.push('Service is required');
        if (!m.subService?.trim()) errs.push('Sub Service is required');
        if (!m.geoType?.trim()) errs.push('Geo Type is required');
        if (!m.fromGeoName?.trim()) errs.push('From Geo Name is required');
        // if (!m.fromDeliveryZone?.trim()) errs.push('From Delivery Zone is required');
        if (!m.toGeoName?.trim()) errs.push('To Geo Name is required');
        // if (!m.toDeliveryZone?.trim()) errs.push('To Delivery Zone is required');
        if (!m.transitUom?.trim()) errs.push('Transit UOM is required');
        if (!m.rateBasisCode?.trim()) errs.push('Rate Basis is required');
        if (m.km === null || m.km === undefined || isNaN(Number(m.km))) errs.push('KM must be a non-negative number');
        if (m.transitTime === null || m.transitTime === undefined || isNaN(Number(m.transitTime))) errs.push('Transit Time must be a non-negative integer');
        if (m.freightRate === null || m.freightRate === undefined || isNaN(Number(m.freightRate))) errs.push('Rate must be a non-negative number');
        if (m.baseValue !== null && m.baseValue !== undefined && m.baseValue !== '' && isNaN(Number(m.baseValue))) errs.push('Base Value must be a non-negative number');
        if (m.incrementRate !== null && m.incrementRate !== undefined && m.incrementRate !== '' && isNaN(Number(m.incrementRate))) errs.push('Increment Rate must be a non-negative number');

        const startDate = this.parseExcelDate(m.startDate);
        const endDate = this.parseExcelDate(m.endDate);
        if (!m.startDate) {
            errs.push('Start Date is required');
        } else if (!startDate) {
            errs.push('Start Date is invalid — use YYYY-MM-DD or DD-MM-YYYY');
        }
        if (!m.endDate) {
            errs.push('End Date is required');
        } else if (!endDate) {
            errs.push('End Date is invalid — use YYYY-MM-DD or DD-MM-YYYY');
        }
        if (startDate && endDate && startDate > endDate) {
            errs.push('Start Date cannot be greater than End Date');
        }

        // Offline mutual exclusion check between Charge Type and Services Included
        if (m.chargeType && m.includingChargeType) {
            const incList = this.normalizeIncludingChargeTypeInput(m.includingChargeType);
            if (incList.map((s) => s.toLowerCase()).includes(m.chargeType.toLowerCase())) {
                errs.push(`Charge Type "${m.chargeType}" cannot also be selected in Services Included.`);
            }
        }

        row.errors = errs;
        row.isValid = errs.length === 0;
        // Keep row in editing mode  do NOT clear serverErrors or flip editing off.
        // Inputs stay visible until a successful validate response clears editing.
        row.editing = true;
        row.serverValid = false;
        row.validated = false;
        row.selected = false;
        this.transportValidated = false;
        this.cdr.markForCheck();
    }

    onNtRowFieldChange(row: ExcelRow): void {
        const m = row.mapped;
        const errs: string[] = [];
        if (!m.service?.trim()) errs.push('Service is required');
        if (!m.subService?.trim()) errs.push('Sub Service is required');
        if (!m.geoType?.trim()) errs.push('Geo Type is required');
        if (!m.GeoName?.trim()) errs.push('Geo Name is required');
        if (!m.rateBasisCode?.trim()) errs.push('Rate Basis is required');
        if (m.freightRate === null || m.freightRate === undefined || isNaN(Number(m.freightRate))) errs.push('Rate must be a non-negative number');
        if (m.baseValue !== null && m.baseValue !== undefined && m.baseValue !== '' && isNaN(Number(m.baseValue))) errs.push('Base Value must be a non-negative number');
        if (m.incrementRate !== null && m.incrementRate !== undefined && m.incrementRate !== '' && isNaN(Number(m.incrementRate))) errs.push('Increment Rate must be a non-negative number');

        const startDate = this.parseExcelDate(m.startDate);
        const endDate = this.parseExcelDate(m.endDate);
        if (!m.startDate) {
            errs.push('Start Date is required');
        } else if (!startDate) {
            errs.push('Start Date is invalid — use YYYY-MM-DD or DD-MM-YYYY');
        }
        if (!m.endDate) {
            errs.push('End Date is required');
        } else if (!endDate) {
            errs.push('End Date is invalid — use YYYY-MM-DD or DD-MM-YYYY');
        }
        if (startDate && endDate && startDate > endDate) {
            errs.push('Start Date cannot be greater than End Date');
        }

        // Offline mutual exclusion check between Charge Type and Services Included
        if (m.chargeType && m.includingChargeType) {
            const incList = this.normalizeIncludingChargeTypeInput(m.includingChargeType);
            if (incList.map((s) => s.toLowerCase()).includes(m.chargeType.toLowerCase())) {
                errs.push(`Charge Type "${m.chargeType}" cannot also be selected in Services Included.`);
            }
        }

        row.errors = errs;
        row.isValid = errs.length === 0;
        // Keep row in editing mode  do NOT clear serverErrors or flip editing off.
        // Inputs stay visible until a successful validate response clears editing.
        row.editing = true;
        row.serverValid = false;
        row.validated = false;
        row.selected = false;
        this.ntValidated = false;
        this.cdr.markForCheck();
    }

    private checkChargeTypeMutualExclusion(row: ExcelRow): string | null {
        if (row.mapped.chargeType && row.mapped.includingChargeType) {
            const incList = this.normalizeIncludingChargeTypeInput(row.mapped.includingChargeType);
            if (incList.map((s) => s.toLowerCase()).includes(row.mapped.chargeType.toLowerCase())) {
                return `Charge Type "${row.mapped.chargeType}" cannot also be selected in Services Included.`;
            }
        }
        return null;
    }

    // --- Row-level validate -------------------------------------------
    rowValidating: { [index: number]: boolean } = {};

    validateTransportRowSingle(index: number): void {
        const row = this.transportExcelRows[index];
        if (!row) return;
        this.rowValidating[index] = true;
        row.serverErrors = [];
        row.validated = false;

        // Offline check before API call
        const mutualExclusionErr = this.checkChargeTypeMutualExclusion(row);
        if (mutualExclusionErr) {
            this.rowValidating[index] = false;
            row.serverErrors = [mutualExclusionErr];
            row.serverValid = false;
            row.editing = true;
            row.selected = false;
            row.validated = true;
            this.transportValidated = false;
            this.cdr.markForCheck();
            return;
        }

        // Send only dropdown single-select + multi-select fields for validation.
        const payload = [
            {
                _rowIndex: 0,
                service: row.mapped.service,
                subService: row.mapped.subService,
                materialGroup: row.mapped.materialGroup,
                vehicleType: row.mapped.vehicleType,
                geoType: row.mapped.geoType,
                fromGeoName: row.mapped.fromGeoName,
                toGeoName: row.mapped.toGeoName,
                transitUom: row.mapped.transitUom,
                rateBasis: row.mapped.rateBasisCode,
                rateBasisUom: row.mapped.rateBasisUom,
                chargeType: row.mapped.chargeType,
                includingChargeType: this.normalizeIncludingChargeTypeInput(row.mapped.includingChargeType)
            }
        ];

        this.http
            .post<any>(environment.baseUrls.api + 'contract/validate-rate-charts', { rateCharts: payload })

            .subscribe({
                next: (res: any) => {
                    this.rowValidating[index] = false;
                    const results: TransportValidationResult[] = res?.data ?? [{ _rowIndex: 0 }];
                    const result = results[0];
                    if (!result) {
                        row.serverValid = true;
                        row.validated = true;
                        row.isValid = true;
                        row.selected = true;
                        row.editing = false;
                        this.cdr.markForCheck();
                        return;
                    }
                    row.validated = true;
                    if (result.fromDeliveryZone) row.mapped.fromDeliveryZone = result.fromDeliveryZone;
                    if (result.toDeliveryZone) row.mapped.toDeliveryZone = result.toDeliveryZone;
                    this.applyTransportValidationResult(row, result);

                    // Dedup only if API validation passed (IDs are now resolved)
                    if (row.serverValid) {
                        const otherRows = this.transportExcelRows.filter((_, i) => i !== index);
                        const isDupUpload = otherRows.some((r) => this.transportDuplicateKey(r.mapped) === this.transportDuplicateKey(row.mapped));
                        if (isDupUpload) {
                            row.serverErrors.push('Duplicate row  same combination already exists in this upload');
                            row.serverValid = false;
                            row.editing = true;
                            row.selected = false;
                        } else {
                            const isDupTable = this.rateCharts.controls.some((c) => this.transportDuplicateKey(c.value) === this.transportDuplicateKey(row.mapped));
                            if (isDupTable) {
                                row.serverErrors.push('Duplicate row  this combination already exists in the rate chart table');
                                row.serverValid = false;
                                row.editing = true;
                                row.selected = false;
                            }
                        }
                    }

                    if (row.serverValid) {
                        row.isValid = true;
                        row.selected = true;
                    }
                    this.transportValidated = this.transportExcelRows.every((r) => r.errors.length === 0 && r.serverErrors.length === 0 && r.validated);
                    this.cdr.markForCheck();
                },
                error: (err: any) => {
                    this.rowValidating[index] = false;
                    const errMsg = err?.error?.message || 'Server validation failed. Please check your data or try again.';
                    row.validated = true;
                    row.serverValid = false;
                    row.editing = true;
                    row.selected = false;
                    if (!row.serverErrors.includes(errMsg)) {
                        row.serverErrors.push(errMsg);
                    }
                    this.transportValidated = false;
                    this.cdr.markForCheck();
                }
            });
    }

    validateNtRowSingle(index: number): void {
        const row = this.ntExcelRows[index];
        if (!row) return;
        this.rowValidating[index] = true;
        row.serverErrors = [];
        row.validated = false;

        // Offline check before API call
        const mutualExclusionErr = this.checkChargeTypeMutualExclusion(row);
        if (mutualExclusionErr) {
            this.rowValidating[index] = false;
            row.serverErrors = [mutualExclusionErr];
            row.serverValid = false;
            row.editing = true;
            row.selected = false;
            row.validated = true;
            this.ntValidated = false;
            this.cdr.markForCheck();
            return;
        }

        // Send only dropdown single-select + multi-select fields for validation.
        const payload = [
            {
                _rowIndex: 0,
                service: row.mapped.service,
                subService: row.mapped.subService,
                materialGroup: row.mapped.materialGroup,
                geoType: row.mapped.geoType,
                GeoName: row.mapped.GeoName,
                rateBasis: row.mapped.rateBasisCode,
                rateBasisUom: row.mapped.rateBasisUom,
                chargeType: row.mapped.chargeType,
                includingChargeType: this.normalizeIncludingChargeTypeInput(row.mapped.includingChargeType)
            }
        ];

        this.http
            .post<any>(environment.baseUrls.api + 'contract/validate-nt-rate-charts', { ntRateCharts: payload })

            .subscribe({
                next: (res: any) => {
                    this.rowValidating[index] = false;
                    const results: NtValidationResult[] = res?.data ?? [{ _rowIndex: 0 }];
                    const result = results[0];
                    if (!result) {
                        row.serverValid = true;
                        row.validated = true;
                        row.isValid = true;
                        row.selected = true;
                        row.editing = false;
                        this.cdr.markForCheck();
                        return;
                    }
                    row.validated = true;
                    if (result.deliveryZone) row.mapped.deliveryZone = result.deliveryZone;
                    this.applyNtValidationResult(row, result);

                    // Dedup only if API validation passed (IDs are now resolved)
                    if (row.serverValid) {
                        const otherRows = this.ntExcelRows.filter((_, i) => i !== index);
                        const isDupUpload = otherRows.some((r) => this.ntDuplicateKey(r.mapped) === this.ntDuplicateKey(row.mapped));
                        if (isDupUpload) {
                            row.serverErrors.push('Duplicate row  same combination already exists in this upload');
                            row.serverValid = false;
                            row.editing = true;
                            row.selected = false;
                        } else {
                            const isDupTable = this.ntRateCharts.controls.some((c) => this.ntDuplicateKey(c.value) === this.ntDuplicateKey(row.mapped));
                            if (isDupTable) {
                                row.serverErrors.push('Duplicate row  this combination already exists in the NT rate chart table');
                                row.serverValid = false;
                                row.editing = true;
                                row.selected = false;
                            }
                        }
                    }

                    if (row.serverValid) {
                        row.isValid = true;
                        row.selected = true;
                    }
                    this.ntValidated = this.ntExcelRows.every((r) => r.errors.length === 0 && r.serverErrors.length === 0 && r.validated);
                    this.cdr.markForCheck();
                },
                error: (err: any) => {
                    this.rowValidating[index] = false;
                    const errMsg = err?.error?.message || 'Server validation failed. Please check your data or try again.';
                    row.validated = true;
                    row.serverValid = false;
                    row.editing = true;
                    row.selected = false;
                    if (!row.serverErrors.includes(errMsg)) {
                        row.serverErrors.push(errMsg);
                    }
                    this.ntValidated = false;
                    this.cdr.markForCheck();
                }
            });
    }

    closeTransportExcelDialog(): void {
        this.transportExcelDialogVisible = false;
        this.transportExcelRows = [];
        this.transportValidated = false;
    }
    closeNtExcelDialog(): void {
        this.ntExcelDialogVisible = false;
        this.ntExcelRows = [];
        this.ntValidated = false;
    }

    toggleAllTransportRows(checked: boolean): void {
        this.transportExcelRows.filter((r) => r.isValid && !this.hasRowError(r)).forEach((r) => (r.selected = checked));
    }
    toggleAllNtRows(checked: boolean): void {
        this.ntExcelRows.filter((r) => r.isValid && !this.hasRowError(r)).forEach((r) => (r.selected = checked));
    }

    getDisplayLabel(options: any[], id: any): string {
        if (!id && id !== 0) return '-';
        if (Array.isArray(id)) {
            if (id.length === 0) return '-';
            return id.map((v) => options.find((o) => o.value === v)?.label || v).join(', ') || '-';
        }
        return options.find((o) => o.value === id)?.label || id?.toString() || '-';
    }

    // uom dropdown typehead
    onMinimumChargeUomTypeahead(event: { filter: string }): void {
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + UOM_ENDPOINTS['GET_ALL'], event.filter, 'aliasName', { filters: { type: { codeValue: 'Weight' } } }).subscribe((res: any) => {
            this.minimumChargeUomOptions = [
                ...new Map<string, DropdownOption>(
                    (res?.data?.data || [])
                        .flatMap((i: any) =>
                            (i.optionDetails || []).map(
                                (o: any): DropdownOption => ({
                                    label: o.aliasName || o.value,
                                    value: o.value
                                })
                            )
                        )
                        .map((item: DropdownOption): [string, DropdownOption] => [item.value, item])
                ).values()
            ].sort((a, b) => a.label.localeCompare(b.label));
            this.cdr.markForCheck();
        });
    }

    onTransitUomTypeahead(event: { filter: string }): void {
        this.commonFunctionService.typeaheadDropdown(environment.baseUrls.api + UOM_ENDPOINTS['GET_ALL'], event.filter, 'aliasName', { filters: { type: { codeValue: 'Time' } } }).subscribe((res: any) => {
            this.transitUom = [
                ...new Map<string, DropdownOption>(
                    (res?.data?.data || [])
                        .flatMap((i: any) =>
                            (i.optionDetails || []).map(
                                (o: any): DropdownOption => ({
                                    label: o.aliasName || o.value,
                                    value: o.value
                                })
                            )
                        )
                        .map((item: DropdownOption): [string, DropdownOption] => [item.value, item])
                ).values()
            ].sort((a, b) => a.label.localeCompare(b.label));
            this.cdr.markForCheck();
        });
    }

    onRateBasisUomTypeahead(event: { filter: string }): void {
        this.commonFunctionService
            .typeaheadDropdown(environment.baseUrls.api + UOM_ENDPOINTS['GET_ALL'], event.filter, 'aliasName', { filters: { type: { codeValue: { in: ['Distance', 'Weight', 'Volume', 'Inventory'] } } } })
            .subscribe((res: any) => {
                this.rateBasisUomOptions = [
                    ...new Map<string, DropdownOption>(
                        (res?.data?.data || [])
                            .flatMap((i: any) =>
                                (i.optionDetails || []).map(
                                    (o: any): DropdownOption => ({
                                        label: o.aliasName || o.value,
                                        value: o.value
                                    })
                                )
                            )
                            .map((item: DropdownOption): [string, DropdownOption] => [item.value, item])
                    ).values()
                ].sort((a, b) => a.label.localeCompare(b.label));
                this.cdr.markForCheck();
            });
    }

    loadTermsAndConditions(): void {
        this.globalService
            .getQuickCode({
                filters: { codeType: 'Terms&Condition' },
                select: { id: true, codeValue: true },
                sortBy: 'codeValue',
                sortOrder: 'asc'
            })
            .subscribe((res: any) => {
                this.termsAndConditionOptions = (res?.data?.data || []).map((item: any) => ({
                    label: item.codeValue,
                    value: item.codeValue
                }));
            });
    }

    // QuickCode se row add karo
    addTermFromQuickCode(value: string): void {
        if (!value?.trim()) return;
        if (this.termsAndConditionList.includes(value.trim())) {
            this.utilityService.showWarn('This term already exists.');
            return;
        }
        this.termsAndConditionList = [...this.termsAndConditionList, value.trim()];
        this.contractForm.patchValue({ termsAndCondition: this.termsAndConditionList });
    }

    // User custom input se add karo
    addCustomTerm(): void {
        const val = this.customTermInput?.trim();
        if (!val) {
            this.utilityService.showWarn('Please enter a term.');
            return;
        }
        if (this.termsAndConditionList.includes(val)) {
            this.utilityService.showWarn('This term already exists.');
            return;
        }
        this.termsAndConditionList = [...this.termsAndConditionList, val];
        this.contractForm.patchValue({ termsAndCondition: this.termsAndConditionList });
        this.customTermInput = '';
    }

    // Delete karo
    deleteTerm(index: number): void {
        this.termsAndConditionList = this.termsAndConditionList.filter((_, i) => i !== index);
        this.contractForm.patchValue({ termsAndCondition: this.termsAndConditionList });
    }
}
