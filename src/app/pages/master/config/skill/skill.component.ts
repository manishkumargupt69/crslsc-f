import { Component, inject, OnInit, OnDestroy, ViewEncapsulation } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { UtilityService } from '@/layout/service/utility.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { Subject, takeUntil, forkJoin } from 'rxjs';
import { ConfigService } from '../config.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
    selector: 'app-skill',
    standalone: true,
    imports: [MasterListComponent, ConfirmDialogModule],
    providers: [ConfirmationService],
    templateUrl: './skill.component.html',
    styleUrl: './skill.component.scss',
    encapsulation: ViewEncapsulation.None
})
export class SkillComponent implements OnInit, OnDestroy {

    private router = inject(Router);
    private confirmationService = inject(ConfirmationService);
    private utilityService = inject(UtilityService);
    private config_Service = inject(ConfigService);
    private roleManagementService = inject(RoleManagementService);
    private destroy$ = new Subject<void>();
    private commonfunctionservice = inject(CommonFunctionService);
    private route = inject(ActivatedRoute);
    private translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);


    rowData: any[] = [];
    totalItems: number = 0;
    lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'createdAt', sortOrder: 'desc' };

    showAdd = false;
    showEdit = false;
    showDelete = false;
    showView = false;
    moduleName = '';
    componentName = '';

    generalCodeMap = new Map<string, string>();

    columnDefs: any[] = [];
    //  [
    //     {
    //         field: 'skillSetId',
    //         headerName: 'Skill Set',
    //         valueFormatter: (params: any) => this.generalCodeMap.get(params.value) || params.value || '',
    //         checkboxSelection: true,
    //         headerCheckboxSelection: true
    //     },
    //     {
    //         field: 'workGroupId',
    //         headerName: 'Work Group',
    //         valueFormatter: (params: any) => this.generalCodeMap.get(params.value) || params.value || ''
    //     },
    //     { field: 'skillDescription', headerName: 'Description' }
    // ];

    defaultColDef = {
        resizable: true,
        editable: true,
        sortable: true,
        filter: true,
        flex: 1,
        minWidth: 150,
        suppressSorting: false,
        suppressFilterSync: true
    };

    gridOptions = {
        rowSelection: {
            mode: 'multiRow',
            checkboxes: true,
            headerCheckbox: true
        }
    };

    exportFn = (payload: any) => {
        return this.config_Service.getAllSkills(this.buildPayload(payload));
    };

    buildPayload(extra = {}) {
        return {
            page: this.lastPayload.page,
            limit: this.lastPayload.limit,
            ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
            sortBy: this.lastPayload.sortBy || 'createdAt',
            sortOrder: this.lastPayload.sortOrder || 'desc',

            include: {
                "workGroup": {
                    "select": {
                        "itemWorkGroup": {
                            "select": {
                                "id": true,
                                "moduleName": true,
                                "codeType": true,
                                "codeValue": true,
                                "description": true,
                            }
                        },
                        "description": true
                    }
                },
                details: {
                    select: {
                        id: true,
                        skillSets: {
                            select: {
                                skillSet:
                                {
                                    select: {
                                        id: true,
                                        codeType: true,
                                        codeValue: true
                                    }
                                }
                            }
                        },
                        //  workGroups: { select: { workGroup: { select: { codeValue: true } } } }
                    }
                }

            },
            ...extra,
            ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {})
        };
    }

    ngOnInit() {
        // 1. Parse route params for permission check
        this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
            if (params['moduleName'] && params['componentName']) {
                this.moduleName = params['moduleName'];
                this.componentName = params['componentName'];
                sessionStorage.setItem('currentModule', this.moduleName);
                sessionStorage.setItem('currentComponent', this.componentName);
            } else {
                this.moduleName = sessionStorage.getItem('currentModule') || '';
                this.componentName = sessionStorage.getItem('currentComponent') || '';
            }
            this.setToolbarPermissions();
        });

        this.roleManagementService.accessControl$.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.setToolbarPermissions();
        });

        // 2. Load general codes to resolve UUIDs
        // this.skillService
        //     .getGeneralCodes()
        //     .pipe(takeUntil(this.destroy$))
        //     .subscribe({
        //         next: (res) => {
        //             const data = res?.data?.data || res?.data || [];
        //             if (Array.isArray(data)) {
        //                 data.forEach((item: any) => {
        //                     if (item.id && item.codeValue) {
        //                         this.generalCodeMap.set(item.id, item.codeValue);
        //                     }
        //                 });
        //             }
        //             // Force Ag-Grid to refresh formatters
        //             this.rowData = [...this.rowData];
        //         },
        //         error: (err) => console.error('Error loading general codes', err)
        //     });

        // // 3. Listen to skills reactive state
        // this.skillService.skills$.pipe(takeUntil(this.destroy$)).subscribe((data) => {
        //     this.rowData = data;
        // });

        // this.skillService.totalRecords$.pipe(takeUntil(this.destroy$)).subscribe((total) => {
        //     this.totalItems = total;
        // });

        // 4. Initial API Load
        this.getData(this.lastPayload);
    }

    setToolbarPermissions() {
        const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
        this.showView = permissions.includes('read');
        this.showAdd = permissions.includes('write');
        this.showEdit = permissions.includes('write');
        this.showDelete = permissions.includes('delete');
    }

    getData(payload: any) {
        this.config_Service.getAllSkills(this.buildPayload(payload)).subscribe(response => {
            this.rowData = response?.data?.data || [];
            this.totalItems = response?.data?.totalRecords || 0;
        });
    }

    onTablePayload(payload: any) {
        this.lastPayload = { ...this.lastPayload, ...payload };
        this.getData(this.lastPayload);
    }

    async addData() {

        this.router.navigate(['/master/skill/skill-form'], {
            info: {
                master: 'skill',
                initialValue: {},
                returnUrl: this.router.url
            }
        } as any);
    }

    editData(row: any) {
        if (!row) {
            this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
            return;
        }
        const selected = Array.isArray(row) ? row[0] : row;
        if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
            this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
            return;
        }
        this.router.navigate(['/master/skill/skill-form'], {
            info: {
                master: 'skill',
                initialValue: selected,
                returnUrl: this.router.url
            }
        } as any);
    }

    viewData(row: any) {
        if (!row) {
            this.utilityService.showWarn(this.t('errorMessages.selectRowToView', 'Please select a row to view.'));
            return;
        }
        const selected = Array.isArray(row) ? row[0] : row;
        this.router.navigate(['/master/skill/skill-form'], {
            info: {
                master: 'skill',
                initialValue: selected,
                returnUrl: this.router.url,
                viewOnly: true
            }
        } as any);
    }

    confirmDelete(item: string | any | any[]) {
        const idArray = Array.isArray(item) ? item.map((row: any) => row.id || row).filter((id: any) => !!id) : typeof item === 'string' ? [item] : item && typeof item === 'object' && item.id ? [item.id] : [];

        if (idArray.length === 0) {
            this.utilityService.showWarn(
                this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
            );
            return;
        }

        this.confirmationService.confirm({
            message: this.t(
                'dialogs.confirmDeleteRecords',
                'Are you sure you want to delete {count} record(s)?',
                { count: idArray.length }
            ),
            header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                const deleteCalls = idArray.map((id) => this.config_Service.deleteSkill(id));
                forkJoin(deleteCalls).subscribe({
                    next: () => {
                        this.getData(this.lastPayload);
                    }
                });
            }
        });
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
