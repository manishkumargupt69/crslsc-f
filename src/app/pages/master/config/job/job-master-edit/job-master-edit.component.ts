import { Component, inject, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { FormsModule, FormBuilder, Validators, ReactiveFormsModule, FormGroup, FormArray, FormControl } from '@angular/forms';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { environment } from 'src/environment/environment';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { ActivatedRoute, Router } from '@angular/router';
import { CheckboxModule } from 'primeng/checkbox';
import { TabViewModule } from 'primeng/tabview';
import { primeNgModules } from "@/importPrimeNg";
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TranslationService } from '@/core/i18n/translation.service';

type Id = string;

interface JobMasterTemplate {
    id: Id;
    jobNameId?: Id | null;
    jobName?: { codeValue?: string | null; nameCode?: string | null } | null;
    purposeId?: Id | null;
    descriptions?: string | null;
    sequence?: number | null;
    timeDuration?: number | null;
    mandatory?: boolean | null;
    resources?: boolean | null;
    equipments?: boolean | null;
    materials?: boolean | null;
    instructions?: boolean | null;
    jobType?: 'TRANSPORT' | 'NON_TRANSPORT' | null;
    jobLocation?: string | null;
    jobEquipment?: Array<{ equipmentId?: Id | null; locationId?: Id | null; quantity?: number | null; remark?: string | null }> | null;
    jobResources?: Array<{ resourceType?: string | null; roleId?: Id | null; baseUom?: string | null; baseQty?: number | null; qty?: number | null; remark?: string | null }> | null;
    materialIssues?: Array<{ itemId?: Id | null; articleId?: Id | null; buildingConfigurationId?: Id | null; uom?: string | null; quantity?: number | null } & Record<string, unknown>> | null;
    jobInstruction?: Array<{ instructionId?: Id | null; description?: string | null }> | null;
}

interface JobMasterDropdownOption {
    id: Id; // job master id (selected value sent as `jobNameId` in payload)
    codeValue: string;
    jobNameId?: Id | null; // reference only (from template)
    template: JobMasterTemplate;
}

@Component({
    selector: 'app-job-master-edit',
    standalone: true,
    imports: [CommonModule, DialogModule, DropdownModule, ButtonModule, InputTextModule, FormsModule, ReactiveFormsModule, CheckboxModule, TabViewModule, primeNgModules, LazyDropdownComponent],
    templateUrl: './job-master-edit.component.html',
    styleUrl: './job-master-edit.component.scss'
})
export class JobMasterEditComponent implements OnInit {
    jobForm!: FormGroup;

    private readonly jobMasterSearchInclude = {
        TaskMaster: { include: { taskActions: true, taskInstructions: true } },
        jobEquipment: {
            select: {
                id: true,
                equipmentId: true,
                remark: true,
                quantity: true,
                locationId: true,
                equipment: { select: { nameCode: true } },
                location: { select: { codeValue: true } }
            }
        },
        jobResources: {
            select: {
                id: true,
                resourceType: true,
                roleId: true,
                baseQty: true,
                qty: true,
                remark: true,
                baseUom: true,
                role: { select: { nameCode: true } }
            }
        },
        materialIssues: {
            select: {
                id: true,
                itemId: true,
                articleId: true,
                buildingConfigurationId: true,
                uom: true,
                quantity: true,
                article: { select: { nameCode: true } },
                item: { select: { nameCode: true } },
                buildingConfiguration: { select: { codeValue: true } }
            }
        },
        jobInstruction: {
            select: {
                id: true,
                instructionId: true,
                description: true,
                instruction: { select: { nameCode: true } }
            }
        },
        purpose: {
            select: {
                id: true,
                codeValue: true,
                codeType: true
            }
        },
        jobName: {
            select: {
                id: true,
                moduleName: true,
                codeValue: true
            }
        }
    } as const;

    private readonly jobMasterSearchPayloadBase = {
        limit: 25,
        page: 1,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        include: this.jobMasterSearchInclude
    } as const;

    constructor(
        private fb: FormBuilder,
    ) {
        this.jobForm = this.fb.group({
            serviceId: [null, Validators.required],
            subServiceId: [null, Validators.required],
            jobLocation: [null],
            jobNameId: [null, Validators.required],
            jobType: [null, Validators.required],
            purposeId: [null],
            descriptions: [''],
            sequence: [1],
            timeDuration: [0],
            mandatory: [true],
            resources: [false],
            equipments: [false],
            materials: [false],
            instructions: [false],
            jobEquipment: this.fb.array([]),
            jobResources: this.fb.array([]),
            materialIssues: this.fb.array([]),
            jobInstruction: this.fb.array([])
        });
        // Set conditional validator for jobLocation
        this.jobForm.get('jobType')?.valueChanges.subscribe((jobType) => {
            const jobLocationControl = this.jobForm.get('jobLocation');
            if (jobType === 'NON_TRANSPORT') {
                jobLocationControl?.setValidators([Validators.required]);
            } else {
                jobLocationControl?.clearValidators();
            }
            jobLocationControl?.updateValueAndValidity();
        });
    }

    viewOnly = false;
    viewMode: 'list' | 'tabs' = 'tabs'; // Toggle between list and tabs view

    resourceTypeOptions = [
        { label: 'BASE', value: 'BASE' },
        { label: 'INCREMENTAL', value: 'INCREMENTAL' }
    ];

    itemConditionOptions = [
        { label: 'NEW', value: 'NEW' },
        { label: 'USED', value: 'USED' }
    ];

    jobTypeOptions = [
        { label: 'TRANSPORT', value: 'TRANSPORT' },
        { label: 'NON_TRANSPORT', value: 'NON_TRANSPORT' }
    ];

    jobLocationOptions = [
        { label: 'Branch', value: 'Branch' },
        { label: 'Delivery', value: 'Delivery' },
        { label: 'Hub', value: 'Hub' },
        { label: 'Pickup', value: 'Pickup' }
    ];

    // Per-row selected option data for lazy dropdowns (index-aligned with FormArray).
    // Typed with `| undefined` so that array index access includes undefined, allowing safe `?.` in templates.
    resourceRowOptions: Array<{ role?: any; uom?: any } | undefined> = [];
    equipmentRowOptions: Array<{ equipment?: any; location?: any } | undefined> = [];
    materialRowOptions: Array<{ buildingConfig?: any; article?: any; item?: any } | undefined> = [];
    instructionRowOptions: Array<{ instruction?: any } | undefined> = [];

    // UOM response transform: API returns [{options: ['kg','g',...]}], flatten for lazy dropdown
    readonly uomResponseTransform = (res: any): any[] =>
        (res?.data?.data || []).flatMap((item: any) =>
            (item.optionDetails || []).map((option: any) => ({ label: option.aliasName || option.value, value: option.value }))
        );

    // Static payloads for lazy dropdowns
    readonly lazyPayloads = {
        role: { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
        uom: {
            filters: { type: { codeValue: 'Weight' } }, select: {
                "id": true,
                "typeId": true,
                "description": true,
                "type": { select: { codeType: true, id: true } },
                "options": true

            }, sortBy: 'options', sortOrder: 'asc'
        },
        equipment: { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true }, filters: { itemType: { codeValue: 'Equipment' } } },
        location: { limit: 25, page: 1, sortBy: 'codeValue', sortOrder: 'asc', select: { id: true, codeType: true, codeValue: true }, filters: { codeType: 'EquipmentUseLocation' } },
        buildingConfig: { limit: 25, page: 1, sortBy: 'codeValue', sortOrder: 'asc', select: { id: true, codeType: true, codeValue: true }, filters: { codeType: 'Building Configuration' } },
        article: { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
        instruction: { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, name: true, nameCode: true, description: true } }
    } as const;

    // Item payload is dynamic (filtered by purpose), update in onPurposeChange
    itemLazyPayload: any = { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true, uom: true } };

    // Centralized API endpoints as a class property
    endpoints = {
        searchService: 'service/search-service',
        searchSubService: 'subService/search-subService',
        quickCode: 'quick/search-generalCode',
        searchJobMaster: 'jobMaster/search-jobMaster',
        updateJob: 'job/update-job',
        addJob: 'job/add-job',
        getRoles: 'role/search-role',
        getItems: 'item/search-item',
        getInstructions: 'instruction/search-instruction',
        getArticles: 'article/search-article',
        getProcessesLevel: 'processLevel/search-processLevel',
        uom: 'uom/search-uom'
    };

    get jobEquipment(): FormArray {
        return this.jobForm.get('jobEquipment') as FormArray;
    }

    get jobResources(): FormArray {
        return this.jobForm.get('jobResources') as FormArray;
    }

    get materialIssues(): FormArray {
        return this.jobForm.get('materialIssues') as FormArray;
    }

    get jobInstruction(): FormArray {
        return this.jobForm.get('jobInstruction') as FormArray;
    }

    private commonFunctionService = inject(CommonFunctionService);

    initialState: any;
    errorMessage: string = '';
    isMobile = false;
    jobId: string = '';
    addEditType: 'Save' | 'Update' = 'Save';
    processLevelOptions: any[] = [];
    selectedPurpose: any = null;
    materialField: { label: string, type: string, key: string } = { label: '', type: '', key: '' };
    private http = inject(HttpClient);
    private utilityService = inject(UtilityService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);

    // selectedOptionData for header lazy dropdowns (used for edit/view prefill)
    serviceSelectedOption: any = null;
    subServiceSelectedOption: any = null;
    jobNameSelectedOption: any = null;
    purposeSelectedOption: any = null;

    // Dynamic payload for sub-service (depends on selected service)
    subServiceLazyPayload: any = null;

    // Static payloads for header lazy dropdowns
    readonly servicePayload = {
        include: { serviceName: true, SubService: { orderBy: { name: 'asc' } } },
        sortBy: 'nameCode', sortOrder: 'asc'
    };
    readonly purposeLazyPayload = {
        limit: 25, page: 1, sortBy: 'codeValue', sortOrder: 'asc',
        select: { id: true, codeType: true, codeValue: true },
        filters: { codeType: 'ItemPurpose' }
    };
    // Job master payload needs the full include for template prefill on selection
    jobMasterLazyPayload: any = {
        limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc',
        include: this.jobMasterSearchInclude
    };

    // Toggle between list and tabs view
    toggleViewMode() {
        this.viewMode = this.viewMode === 'list' ? 'tabs' : 'list';
    }

    // Check if any detail section is enabled
    get hasDetailSections(): boolean {
        return this.jobForm.get('equipments')?.value === true ||
            this.jobForm.get('resources')?.value === true ||
            this.jobForm.get('materials')?.value === true ||
            this.jobForm.get('instructions')?.value === true;
    }

    // ── Service ────────────────────────────────────────────────────────────────
    /** Called when user picks a service from the lazy dropdown. */
    onServiceOptionSelect(option: any) {
        this.serviceSelectedOption = option;
        this.subServiceSelectedOption = null;
        this.jobForm.get('subServiceId')?.setValue(null);
        if (option) {
            this.subServiceLazyPayload = {
                limit: 25, page: 1, sortBy: 'name', sortOrder: 'asc',
                filters: { serviceMasterId: option.id }
            };
        } else {
            this.subServiceLazyPayload = null;
        }
    }

    /** Keeps subServiceLazyPayload in sync when serviceId is set programmatically (reset/prefill). */
    onServiceChange(clearSubService = false) {
        const selectedServiceId = this.jobForm.get('serviceId')?.value;
        if (selectedServiceId) {
            this.subServiceLazyPayload = {
                limit: 25, page: 1, sortBy: 'name', sortOrder: 'asc',
                filters: { serviceMasterId: selectedServiceId }
            };
        } else {
            this.subServiceLazyPayload = null;
        }
        if (clearSubService) {
            this.jobForm.get('subServiceId')?.setValue(null);
            this.subServiceSelectedOption = null;
        }
    }

    // ── Job Name ───────────────────────────────────────────────────────────────
    /** Called when user picks a job master from the lazy dropdown. */
    onJobMasterOptionSelect(option: any) {
        this.jobNameSelectedOption = option;
        if (!option || this.viewOnly || this.addEditType !== 'Save') return;
        // Sync purpose selectedOptionData so the purpose lazy dropdown label shows correctly
        // after prefillFromJobMasterTemplate patches purposeId.
        if (option.purpose) {
            this.purposeSelectedOption = option.purpose;
            this.selectedPurpose = { label: option.purpose.codeValue, value: option.purpose.id };
        } else {
            this.purposeSelectedOption = null;
            this.selectedPurpose = null;
        }
        this.prefillFromJobMasterTemplate(option as JobMasterTemplate);
    }

    // ── Purpose ────────────────────────────────────────────────────────────────
    /** Called when user picks a purpose from the lazy dropdown. */
    onPurposeOptionSelect(option: any) {
        this.purposeSelectedOption = option;
        if (option) {
            this.selectedPurpose = { label: option.codeValue, value: option.id };
        } else {
            this.selectedPurpose = null;
        }
        this.refreshMaterialField();
        this.updateItemLazyPayload();
    }

    toggleCheckbox(controlName: string): void {
        const control = this.jobForm.get(controlName);
        if (control) {
            control.setValue(!control.value);
        }
    }

    ngOnInit(): void {
        this.checkMobile();
        window.addEventListener('resize', this.checkMobile.bind(this));
        if (window.history.state && window.history.state.row) {
            this.addEditType = 'Update';
        } else {
            this.addEditType = 'Save';
        }
        this.loadProcessLevelOptions();
        // Use navigation state for edit/view data
        const state = window.history.state;
        if (state && state.viewOnly) {
            this.viewOnly = true;
        }
        if (state && state.row) {
            // Store initial state for reset
            this.initialState = JSON.parse(JSON.stringify(state.row));
            this.jobId = state.row.id || '';
            // Set header selectedOptionData for lazy dropdowns from the row data
            this.serviceSelectedOption = state.row.serviceId
                ? { id: state.row.serviceId, nameCode: state.row.service?.nameCode ?? '' }
                : null;
            this.subServiceSelectedOption = state.row.subServiceId
                ? { id: state.row.subServiceId, name: state.row.subService?.name ?? '' }
                : null;
            this.jobNameSelectedOption = state.row.jobNameId
                ? { id: state.row.jobNameId, nameCode: state.row.jobName?.nameCode ?? '' }
                : null;
            this.purposeSelectedOption = state.row.purposeId && state.row.purpose
                ? state.row.purpose
                : null;
            // Pre-set selectedPurpose so processLevelOptions callback can use it
            if (this.purposeSelectedOption) {
                this.selectedPurpose = { label: this.purposeSelectedOption.codeValue, value: this.purposeSelectedOption.id };
            }

            // Patch values
            setTimeout(() => {
                this.jobForm.patchValue({
                    serviceId: state.row.serviceId || null,
                    subServiceId: state.row.subServiceId || null,
                    jobNameId: state.row.jobNameId || null,
                    purposeId: state.row.purposeId || null,
                    descriptions: state.row.descriptions || '',
                    timeDuration: state.row.timeDuration || 0,
                    jobType: state.row.jobType || null,
                    jobLocation: state.row.jobLocation || null,
                    instructions: state.row.instructions || false,
                    sequence: state.row.sequence || 1,
                    mandatory: state.row.mandatory || false,
                    resources: state.row.resources || false,
                    equipments: state.row.equipments || false,
                    materials: state.row.materials || false,
                });

                // Set sub-service payload from prefilled serviceId
                this.onServiceChange(false);

                if (this.initialState.jobEquipment && Array.isArray(this.initialState.jobEquipment)) {
                    this.initialState.jobEquipment.forEach((row: any) => {
                        this.jobEquipment.push(this.fb.group({
                            equipmentId: [row.equipmentId, Validators.required],
                            locationId: [row.locationId || null, Validators.required],
                            quantity: [row.quantity || 0, [Validators.required]],
                            remark: [row.remark || '']
                        }));
                        this.equipmentRowOptions.push({
                            equipment: row.equipmentId ? { nameCode: row.equipment?.nameCode ?? '', id: row.equipmentId } : null,
                            location: row.locationId ? { codeValue: row.location?.codeValue ?? '', id: row.locationId } : null
                        });
                    });
                }

                if (this.initialState.jobResources && Array.isArray(this.initialState.jobResources)) {
                    this.initialState.jobResources.forEach((row: any) => {
                        this.jobResources.push(this.fb.group({
                            resourceType: [row.resourceType, Validators.required],
                            roleId: [row.roleId, Validators.required],
                            baseUom: [row.baseUom, Validators.required],
                            baseQty: [row.baseQty, [Validators.required]],
                            qty: [row.qty, [Validators.required]],
                            remark: [row.remark || '']
                        }));
                        this.resourceRowOptions.push({
                            role: row.roleId ? { nameCode: row.role?.nameCode ?? '', id: row.roleId } : null,
                            uom: row.baseUom ? { label: row.baseUom, value: row.baseUom } : null
                        });
                    });
                }

                if (this.initialState.materialIssues && Array.isArray(this.initialState.materialIssues)) {
                    this.initialState.materialIssues.forEach((row: any) => {
                        this.materialIssues.push(this.fb.group({
                            itemId: [row.itemId, Validators.required],
                            articleId: [row.articleId],
                            buildingConfigurationId: [row.buildingConfigurationId],
                            uom: [row.uom, Validators.required],
                            quantity: [row.quantity, [Validators.required]],
                        }));
                        this.materialRowOptions.push({
                            item: row.itemId ? { nameCode: row.item?.nameCode ?? '', id: row.itemId } : null,
                            article: row.articleId ? { nameCode: row.article?.nameCode ?? '', id: row.articleId } : null,
                            buildingConfig: row.buildingConfigurationId ? { codeValue: row.buildingConfiguration?.codeValue ?? '', id: row.buildingConfigurationId } : null
                        });
                    });
                }

                if (this.initialState.jobInstruction && Array.isArray(this.initialState.jobInstruction)) {
                    this.initialState.jobInstruction.forEach((row: any) => {
                        this.jobInstruction.push(this.fb.group({
                            instructionId: [row.instructionId, Validators.required],
                            description: [row.description, Validators.required]
                        }));
                        this.instructionRowOptions.push({
                            instruction: row.instructionId ? { nameCode: row.instruction?.nameCode ?? '', id: row.instructionId } : null
                        });
                    });
                }

                if (this.viewOnly) {
                    this.jobForm.disable({ emitEvent: false });
                }
            }, 0);
        }
    }

    resetForm() {
        if (this.initialState) {
            this.jobForm.patchValue({
                serviceId: this.initialState.serviceId || null,
                subServiceId: this.initialState.subServiceId || null,
                jobNameId: this.initialState.jobNameId || null,
                purposeId: this.initialState.purposeId || null,
                descriptions: this.initialState.descriptions || '',
                timeDuration: this.initialState.timeDuration || 0,
                jobType: this.initialState.jobType || null,
                jobLocation: this.initialState.jobLocation || null,
                instructions: this.initialState.instructions || false,
                sequence: this.initialState.sequence || 1,
                mandatory: this.initialState.mandatory || false,
                resources: this.initialState.resources || false,
                equipments: this.initialState.equipments || false,
                materials: this.initialState.materials || false,
            });
            // Restore header lazy dropdown selected options
            this.serviceSelectedOption = this.initialState.serviceId
                ? { id: this.initialState.serviceId, nameCode: this.initialState.service?.nameCode ?? '' }
                : null;
            this.subServiceSelectedOption = this.initialState.subServiceId
                ? { id: this.initialState.subServiceId, name: this.initialState.subService?.name ?? '' }
                : null;
            this.jobNameSelectedOption = this.initialState.jobNameId
                ? { id: this.initialState.jobNameId, nameCode: this.initialState.jobName?.nameCode ?? '' }
                : null;
            this.purposeSelectedOption = this.initialState.purpose ?? null;
            this.selectedPurpose = this.purposeSelectedOption
                ? { label: this.purposeSelectedOption.codeValue, value: this.purposeSelectedOption.id }
                : null;
            this.onServiceChange(false);
            this.updateItemLazyPayload();
        }
    }

    checkMobile() {
        this.isMobile = window.innerWidth <= 965;
    }

    private resetFormArray(formArray: FormArray) {
        while (formArray.length > 0) {
            formArray.removeAt(0);
        }
    }

    private prefillFromJobMasterTemplate(template: JobMasterTemplate) {
        this.jobForm.patchValue({
            purposeId: template?.purposeId ?? null,
            descriptions: template?.descriptions ?? '',
            timeDuration: template?.timeDuration ?? 0,
            jobType: template?.jobType ?? null,
            jobLocation: template?.jobLocation ?? null,
            instructions: template?.instructions ?? false,
            sequence: template?.sequence ?? 1,
            mandatory: template?.mandatory ?? false,
            resources: template?.resources ?? false,
            equipments: template?.equipments ?? false,
            materials: template?.materials ?? false,
        });

        this.onPurposeChange(template?.purposeId ?? null);

        this.resetFormArray(this.jobEquipment);
        this.equipmentRowOptions = [];
        (template?.jobEquipment || []).forEach((row: any) => {
            this.jobEquipment.push(this.fb.group({
                equipmentId: [row?.equipmentId ?? null, Validators.required],
                locationId: [row?.locationId ?? null, Validators.required],
                quantity: [row?.quantity ?? 0, [Validators.required]],
                remark: [row?.remark ?? '']
            }));
            this.equipmentRowOptions.push({
                equipment: row?.equipmentId ? { nameCode: row?.equipment?.nameCode ?? '', id: row.equipmentId } : null,
                location: row?.locationId ? { codeValue: row?.location?.codeValue ?? '', id: row.locationId } : null
            });
        });

        this.resetFormArray(this.jobResources);
        this.resourceRowOptions = [];
        (template?.jobResources || []).forEach((row: any) => {
            this.jobResources.push(this.fb.group({
                resourceType: [row?.resourceType ?? null, Validators.required],
                roleId: [row?.roleId ?? null, Validators.required],
                baseUom: [row?.baseUom ?? null, Validators.required],
                baseQty: [row?.baseQty ?? 0, [Validators.required]],
                qty: [row?.qty ?? 0, [Validators.required]],
                remark: [row?.remark ?? '']
            }));
            this.resourceRowOptions.push({
                role: row?.roleId ? { nameCode: row?.role?.nameCode ?? '', id: row.roleId } : null,
                uom: row?.baseUom ? { label: row.baseUom, value: row.baseUom } : null
            });
        });

        this.resetFormArray(this.materialIssues);
        this.materialRowOptions = [];
        (template?.materialIssues || []).forEach((row: any) => {
            this.materialIssues.push(this.fb.group({
                itemId: [row?.itemId ?? null, Validators.required],
                articleId: [row?.articleId ?? null],
                buildingConfigurationId: [row?.buildingConfigurationId ?? null],
                uom: [row?.uom ?? null, Validators.required],
                quantity: [row?.quantity ?? 0, [Validators.required]],
            }));
            this.materialRowOptions.push({
                item: row?.itemId ? { nameCode: row?.item?.nameCode ?? '', id: row.itemId } : null,
                article: row?.articleId ? { nameCode: row?.article?.nameCode ?? '', id: row.articleId } : null,
                buildingConfig: row?.buildingConfigurationId ? { codeValue: row?.buildingConfiguration?.codeValue ?? '', id: row.buildingConfigurationId } : null
            });
        });

        this.resetFormArray(this.jobInstruction);
        this.instructionRowOptions = [];
        (template?.jobInstruction || []).forEach((row: any) => {
            this.jobInstruction.push(this.fb.group({
                instructionId: [row?.instructionId ?? null, Validators.required],
                description: [row?.description ?? '', Validators.required]
            }));
            this.instructionRowOptions.push({
                instruction: row?.instructionId ? { nameCode: row?.instruction?.nameCode ?? '', id: row.instructionId } : null
            });
        });
    }

    onBuildingConfigurationDropdownTypeahead(event: any) {
        this.loadBuildingConfigurationOptions(event?.filter ?? '');
    }

    loadBuildingConfigurationOptions(searchTerm: string = '') {
        const url = environment.baseUrls.api + this.endpoints.quickCode;
        const payload: any = {
            limit: 25,
            page: 1,
            sortBy: "codeValue", sortOrder: "asc",
            select: { id: true, codeType: true, codeValue: true },
            filters: { codeType: 'Building Configuration' }

        };
        if (searchTerm && searchTerm?.length < 2) {
            return;
        }
        if (searchTerm) {
            payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
        }
        if (payload.filter) {
            delete payload.filter;
        }

        this.commonFunctionService.postApi(url, payload)
            .subscribe((response: any) => {
                // kept for legacy; row dropdowns now use lazy dropdown
            }, (error: any) => {
            });
    }

    parameterKeyMap: any = {
        'Cleaning': 'buildingConfigurationId',
        'Packing': 'articleId'
    };

    parameterKeys: any = ['buildingConfigurationId', 'articleId'];

    onPurposeChange(value?: any) {
        // Called by loadProcessLevelOptions callback; selectedPurpose may already be set from
        // onPurposeOptionSelect (user interaction) or from ngOnInit prefill.
        if (!this.selectedPurpose && value) {
            // Reconstruct from purposeSelectedOption (available if lazy dropdown fired optionSelect)
            if (this.purposeSelectedOption?.id === value) {
                this.selectedPurpose = { label: this.purposeSelectedOption.codeValue, value: this.purposeSelectedOption.id };
            }
        }
        this.refreshMaterialField();
        this.updateItemLazyPayload();
    }

    /** Resolves materialField from processLevelOptions based on selectedPurpose. */
    private refreshMaterialField() {
        this.materialField = { label: '', type: '', key: '' };
        const selectedPurposeLevel = this.processLevelOptions.find(
            (p: any) => p?.parameterName === this.selectedPurpose?.label
        );
        if (selectedPurposeLevel) {
            this.materialField = {
                label: selectedPurposeLevel.parameterValue,
                type: selectedPurposeLevel.parameterName,
                key: this.parameterKeyMap[selectedPurposeLevel.parameterName]
            };
        }
    }

    /** Updates itemLazyPayload based on the current selectedPurpose. */
    private updateItemLazyPayload() {
        if (this.selectedPurpose?.label) {
            this.itemLazyPayload = { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true, uom: true }, filters: { purpose: { codeValue: this.selectedPurpose.label } } };
        } else {
            this.itemLazyPayload = { limit: 25, page: 1, sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true, uom: true } };
        }
    }

    loadProcessLevelOptions(searchTerm: string = '') {
        const url = environment.baseUrls.api + this.endpoints.getProcessesLevel;
        const payload: any = {
            limit: 25,
            page: 1,
            sortBy: "module.nameCode", sortOrder: "asc",
            select: { id: true, parameterName: true, parameterValue: true, module: true, subModule: true },
            filters: { 'module.nameCode': 'Job Master', 'subModule.nameCode': 'Create JobMaster' }
        };
        if (searchTerm && searchTerm?.length < 2) {
            return;
        }
        if (searchTerm) {
            payload.filters = { ...payload.filters, codeValue: { contains: searchTerm } };
        }
        if (payload.filter) {
            delete payload.filter;
        }

        this.commonFunctionService.postApi(url, payload)
            .subscribe((response: any) => {
                this.processLevelOptions = response?.data?.data || [];
                this.onPurposeChange(this.jobForm.get('purposeId')?.value);
            }, (error: any) => {
                this.processLevelOptions = this.processLevelOptions || [];
            });
    }

    onLocationDropdownTypeahead(event: any) {
        // kept for legacy; row dropdowns now use lazy dropdown
    }

    loadLocationOptions(searchTerm: string = '') {
        // kept for legacy; row dropdowns now use lazy dropdown
    }

    onInstructionSelect(option: any, index: number) {
        if (option) {
            const descriptionControl = (this.jobInstruction.at(index) as FormGroup).get('description') as FormControl;
            descriptionControl.setValue(option.description || '');
            this.instructionRowOptions[index] = { ...this.instructionRowOptions[index], instruction: option };
        }
    }

    onItemSelect(option: any, index: number) {
        if (option) {
            const uomControl = (this.materialIssues.at(index) as FormGroup).get('uom') as FormControl;
            uomControl.setValue(option.uom || '');
            this.materialRowOptions[index] = { ...this.materialRowOptions[index], item: option };
        }
    }


    addEquipmentRow() {
        this.jobEquipment.push(
            this.fb.group({
                equipmentId: [null, Validators.required],
                locationId: [null, Validators.required],
                quantity: [0, [Validators.required]],
                remark: ['']
            })
        );
        this.equipmentRowOptions.push({ equipment: null, location: null });
    }

    removeEquipmentRow(index: number) {
        this.jobEquipment.removeAt(index);
        this.equipmentRowOptions.splice(index, 1);
    }


    addResourceRow() {
        this.jobResources.push(
            this.fb.group({
                resourceType: [null, Validators.required],
                roleId: [null, Validators.required],
                baseUom: [null, Validators.required],
                baseQty: [0, [Validators.required]],
                qty: [0, [Validators.required]],
                remark: ['']
            })
        );
        this.resourceRowOptions.push({ role: null, uom: null });
    }

    removeResourceRow(index: number) {
        this.jobResources.removeAt(index);
        this.resourceRowOptions.splice(index, 1);
    }

    isSubmitDisabled(): boolean {
        return this.jobForm.invalid;
    }

    addMaterialIssueRow() {
        this.materialIssues.push(
            this.fb.group({
                itemId: [null, Validators.required],
                articleId: [null],
                buildingConfigurationId: [null],
                uom: [null, Validators.required],
                quantity: [0, [Validators.required]],
            })
        );
        this.materialRowOptions.push({ buildingConfig: null, article: null, item: null });
    }

    removeMaterialIssueRow(index: number) {
        this.materialIssues.removeAt(index);
        this.materialRowOptions.splice(index, 1);
    }

    addInstructionRow() {
        this.jobInstruction.push(
            this.fb.group({
                instructionId: [null, Validators.required],
                description: ['', Validators.required]
            })
        );
        this.instructionRowOptions.push({ instruction: null });
    }

    removeInstructionRow(index: number) {
        this.jobInstruction.removeAt(index);
        this.instructionRowOptions.splice(index, 1);
    }


    saveJob(reload: boolean = false) {
        const serviceId = this.jobForm.get('serviceId')?.value;
        const subServiceId = this.jobForm.get('subServiceId')?.value;
        const jobNameId = this.jobForm.get('jobNameId')?.value;
        const purposeId = this.jobForm.get('purposeId')?.value;
        const descriptions = this.jobForm.get('descriptions')?.value;
        const timeDuration = this.jobForm.get('timeDuration')?.value;
        const instructions = this.jobForm.get('instructions')?.value;
        const sequence = this.jobForm.get('sequence')?.value;
        const mandatory = this.jobForm.get('mandatory')?.value;
        const jobType = this.jobForm.get('jobType')?.value;
        const jobLocation = this.jobForm.get('jobLocation')?.value;
        const resources = this.jobForm.get('resources')?.value;
        const equipments = this.jobForm.get('equipments')?.value;
        const materials = this.jobForm.get('materials')?.value;
        const jobEquipment = this.jobEquipment.value;
        const jobResources = this.jobResources.value;
        const materialIssues = this.materialIssues.value;
        const jobInstruction = this.jobInstruction.value;

        if (!serviceId || !subServiceId || !jobNameId) {
            this.errorMessage = this.t('errorMessages.allFieldsRequired', 'All fields are required.');
            return;
        }
        materialIssues.forEach((material: any) => {
            Object.keys(material).forEach((key) => {
                if (this.parameterKeys.includes(key) && key !== this.materialField.key) {
                    delete material[key];
                }
            });
        });
        const id = window?.history?.state?.row?.id;
        const payload = {
            serviceId: serviceId,
            subServiceId: subServiceId,
            jobNameId: jobNameId,
            purposeId: purposeId,
            descriptions: descriptions,
            timeDuration: timeDuration,
            jobType: jobType,
            jobLocation: jobLocation,
            instructions: instructions,
            sequence: sequence,
            mandatory: mandatory,
            resources: resources,
            equipments: equipments,
            materials: materials,
            jobEquipment: jobEquipment,
            jobResources: jobResources,
            materialIssues: materialIssues,
            jobInstruction: jobInstruction
        };
        if (id) {
            const url = environment.baseUrls.api + this.endpoints.updateJob + '/' + id;
            this.http.put(url, payload).subscribe({
                next: (response: any) => {
                    this.utilityService.showSuccess(this.t('common.jobUpdated', 'Job updated successfully.'));
                    if (!reload) {
                        this.clearForm();
                    } else {
                        this.router.navigate(['/master/config/job']);
                    }
                },
                error: (err) => {
                    this.errorMessage = err?.error?.message || this.t('errorMessages.failedToUpdateJob', 'Failed to update job.');
                }
            });
        } else {
            const url = environment.baseUrls.api + this.endpoints.addJob;
            this.http.post(url, payload).subscribe({
                next: (response: any) => {
                    this.utilityService.showSuccess(this.t('common.jobAdded', 'Job added successfully.'));
                    if (!reload) {
                        this.clearForm();
                    } else {
                        this.router.navigate(['/master/config/job']);
                    }
                },
                error: (err) => {
                    this.errorMessage = err?.error?.message || this.t('errorMessages.failedToAddJob', 'Failed to add job.');
                }
            });
        }

    }

    clearForm() {
        this.jobForm.reset({
            serviceId: null,
            subServiceId: null,
            jobLocation: null,
            jobNameId: null,
            jobType: null,
            purposeId: null,
            descriptions: '',
            sequence: 1,
            timeDuration: 0,
            mandatory: true,
            resources: false,
            equipments: false,
            materials: false,
            instructions: false,
        });
        while (this.jobEquipment.length > 0) this.jobEquipment.removeAt(0);
        while (this.jobResources.length > 0) this.jobResources.removeAt(0);
        while (this.materialIssues.length > 0) this.materialIssues.removeAt(0);
        while (this.jobInstruction.length > 0) this.jobInstruction.removeAt(0);
        this.resourceRowOptions = [];
        this.equipmentRowOptions = [];
        this.materialRowOptions = [];
        this.instructionRowOptions = [];
        this.serviceSelectedOption = null;
        this.subServiceSelectedOption = null;
        this.jobNameSelectedOption = null;
        this.purposeSelectedOption = null;
        this.selectedPurpose = null;
        this.subServiceLazyPayload = null;
        this.addEditType = 'Save';
        this.jobId = '';
        this.initialState = null;
        this.errorMessage = '';
    }

    cancelEdit() {
        this.router.navigate(['/master/config/job']);
    }
}
