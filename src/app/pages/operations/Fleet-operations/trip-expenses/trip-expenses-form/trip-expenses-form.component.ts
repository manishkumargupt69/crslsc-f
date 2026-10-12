import { Component, OnInit, inject, OnDestroy, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { CalendarModule } from 'primeng/calendar';
import { DialogModule } from 'primeng/dialog';
import { UtilityService } from '@/layout/service/utility.service';
import { FleetOperationsService } from '../../fleet-operations.service';
import { TripExpensesService } from '../trip-expenses.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { FileUploadComponent, FileUploadConfig, DropdownOptionsConfig } from '@/shared/components/file-upload';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { environment } from 'src/environment/environment';

@Component({
    selector: 'app-trip-expenses-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, LazyDropdownComponent, InputTextModule, InputNumberModule, ButtonModule, TextareaModule, CalendarModule, DialogModule, FileUploadComponent],
    templateUrl: './trip-expenses-form.component.html'
})
export class TripExpensesFormComponent implements OnInit, OnDestroy, OnChanges {
    private fb = inject(FormBuilder);
    private utilityService = inject(UtilityService);
    private fleetOperationsService = inject(FleetOperationsService);
    private tripExpensesService = inject(TripExpensesService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);
    private destroy$ = new Subject<void>();
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);

    editForm!: FormGroup;
    tripDetails: any = null;
    isSubmitting = false;
    addEditType: 'Save' | 'Update' = 'Save';
    @Input() editId: string | null = null;
    @Input() isViewMode = false;
    isReadOnly = false;
    isEditMode = false;
    expenseId: string | null = null;

    uploadedFiles: any[] = [];
    displayDocumentArray: any[] = [];
    fileUploadConfig: FileUploadConfig = {
        maxFileSize: 10,
        allowedFileTypes: ['.pdf', '.jpg', '.jpeg', '.png'],
        multipleFiles: true,
        showPreview: true,
        showDownload: true,
        showDelete: true,
        viewMode: 'both',
        groupByDocumentType: true
    };

    documentTypeOptionsConfig: any = {
        apiUrl: environment.baseUrls.api + QUICK_CODE_ENDPOINTS.GET_ALL,
        payload: {
            filters: { codeType: 'DocumentType' },
            sortBy: 'codeValue',
            sortOrder: 'asc'
        },
        labelField: 'codeValue',
        valueField: 'id'
    };

    returnUrl = '/operations/fleet-operations/trip-expenses';
    selectedVehicleOption: any = null;
    selectedExpenseTypeOption: any = null;
    showNoTripDialog = false;

    vehicleEndpoint = this.tripExpensesService.dropdownEndpoints.vehicle;
    quickCodeEndpoint = this.tripExpensesService.dropdownEndpoints.quickCode;

    constructor() {
        const nav = this.router.getCurrentNavigation();
        const info = nav?.extras?.info as any;
        if (info) {
            if (info.initialValue) {
                this.expenseId = info.initialValue.id;
            }
            if (info.viewOnly) {
                this.isReadOnly = true;
            }
            if (info.returnUrl) {
                this.returnUrl = info.returnUrl;
            }
        }
    }

    ngOnInit(): void {
        this.initForm();
        const state = window.history.state;
        const queryParams = this.route.snapshot.queryParams;
        this.returnUrl = queryParams['returnUrl'] || this.returnUrl || '/operations/fleet-operations/trip-expenses';

        const rowId = state?.row?.id || this.expenseId || this.editId;
        const isViewOnly = state?.viewOnly || this.isReadOnly || this.isViewMode;

        if (rowId) {
            this.isEditMode = !isViewOnly;
            this.expenseId = rowId;
            this.addEditType = isViewOnly ? 'Save' : 'Update';
            this.getTripExpenseDetails(rowId);
        } else {
            this.addEditType = 'Save';
        }

        if (isViewOnly) {
            this.isReadOnly = true;
            this.editForm.disable({ emitEvent: false });
        }
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['isViewMode'] && !changes['isViewMode'].firstChange) {
            this.isViewMode = changes['isViewMode'].currentValue;
            this.isReadOnly = this.isViewMode;
            this.isEditMode = !this.isViewMode;
            if (this.isReadOnly && this.editForm) {
                this.editForm.disable({ emitEvent: false });
            } else if (!this.isReadOnly && this.editForm) {
                this.editForm.enable({ emitEvent: false });
            }
        }

        if (changes['editId'] && !changes['editId'].firstChange) {
            const newId = changes['editId'].currentValue;
            this.editId = newId;
            this.expenseId = newId;
            this.isReadOnly = this.isViewMode;
            this.isEditMode = !this.isViewMode;
            if (newId) {
                this.getTripExpenseDetails(newId);
            } else {
                if (this.editForm) {
                    this.editForm.reset();
                }
            }
        }
    }

    initForm(): void {
        this.editForm = this.fb.group({
            vehicleId: [null, Validators.required],
            tripNumber: [{ value: '', disabled: true }],
            driverNameCode: [{ value: '', disabled: true }],
            fleet: [{ value: '', disabled: true }],
            segment: [{ value: '', disabled: true }],
            expenseTypeId: [null, Validators.required],
            expenseDate: [null, Validators.required],
            expenseAmount: [null, [Validators.required, Validators.min(1)]],
            remarks: [''],
            tripId: [''],
            vehicleNumber: [''],
            expenseStatus: ['Unsettled'],
            approvalStatus: ['Pending']
        });
    }

    getTripExpenseDetails(id: string): void {
        if (!id) return;

        this.tripExpensesService
            .getTripExpenseDetail(id, {
                include: {
                    attachments: true,
                    expenseType: true,
                    status: true,
                    trip: {
                        include: {
                            driver: true,
                            vehicle: {
                                include: {
                                    fleetTraffic: true,
                                    segment: true
                                }
                            }
                        }
                    }
                }
            })
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (res: any) => {
                    const data = res?.data?.data || res?.data || res;
                    this.patchFormWithInitialValue(data);
                },
                error: () => this.utilityService.showError(this.t('errorMessages.failedToFetchDetails', 'Failed to fetch details.'))
            });
    }

    patchFormWithInitialValue(initialValue: any): void {
        if (!initialValue) return;

        this.selectedVehicleOption = { id: initialValue.vehicleId, vehicleNumber: initialValue.vehicleNumber || initialValue.trip?.vehicleNumber || initialValue.trip?.vehicle?.vehicleNumber || '' };
        this.selectedExpenseTypeOption = initialValue.expenseType || null;

        if (initialValue.trip) {
            this.tripDetails = initialValue.trip;
        }

        this.editForm.patchValue(
            {
                vehicleId: initialValue.vehicleId,
                tripNumber: initialValue.tripNumber || initialValue.trip?.tripNumber || initialValue.trip?.tripNo || '',
                driverNameCode: initialValue.driverNameCode || initialValue.trip?.driverName || initialValue.trip?.driver?.nameCode || '',
                fleet: initialValue.fleet || initialValue.trip?.fleetTraffic || initialValue.trip?.fleetTrafficName || initialValue.trip?.vehicle?.fleetTraffic?.fleetTrafficName || '',
                segment: initialValue.segment || initialValue.trip?.segment?.codeValue || initialValue.trip?.segment || initialValue.trip?.vehicle?.segment?.codeValue || '',
                expenseTypeId: initialValue.expenseTypeId,
                expenseDate: initialValue.expenseDate ? new Date(initialValue.expenseDate) : null,
                expenseAmount: initialValue.expenseAmount,
                remarks: initialValue.remarks || initialValue.remark || '',
                tripId: initialValue.tripId || initialValue.trip?.id || '',
                vehicleNumber: initialValue.vehicleNumber || initialValue.trip?.vehicleNumber || '',
                expenseStatus: initialValue.expenseStatus || 'Unsettled',
                approvalStatus: initialValue.status?.codeValue || initialValue.approvalStatus || 'Pending'
            },
            { emitEvent: false }
        );

        if (initialValue.attachments && Array.isArray(initialValue.attachments)) {
            this.uploadedFiles = initialValue.attachments;
            this.displayDocumentArray = initialValue.attachments.map((file: any) => ({
                ...file,
                fileName: file.fileName || file.name,
                fileSize: file.fileSize || file.size
            }));
        }

        this.editForm.updateValueAndValidity();
    }

    onVehicleValueChange(vehicleId: any): void {
        this.editForm.get('vehicleId')?.setValue(vehicleId);
        this.editForm.get('vehicleId')?.markAsTouched();
        this.onVehicleChange(vehicleId);
    }

    onVehicleSelect(option: any): void {
        this.selectedVehicleOption = option;
    }

    onExpenseTypeValueChange(expenseTypeId: any): void {
        this.editForm.get('expenseTypeId')?.setValue(expenseTypeId);
        this.editForm.get('expenseTypeId')?.markAsTouched();
    }

    onExpenseTypeSelect(option: any): void {
        this.selectedExpenseTypeOption = option;
    }

    onVehicleChange(vehicleId: any): void {
        if (!vehicleId) {
            this.clearTripDetails();
            return;
        }

        const fetchTrip = (filters: any = {}) => {
            this.fleetOperationsService
                .getTripDetailsByVehicle(vehicleId, filters, {
                    driver: true,
                    vehicle: {
                        include: {
                            fleetTraffic: true,
                            segment: true
                        }
                    }
                })
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (res: any) => {
                        const tripRecords = res?.data?.data || [];
                        if (tripRecords.length > 0) {
                            const trip = tripRecords[0];
                            this.tripDetails = trip;
                            this.editForm.patchValue({
                                tripId: trip.id || trip.tripId || '',
                                vehicleNumber: trip.vehicleNumber || trip.vehicle?.vehicleNumber || '',
                                tripNumber: trip.tripNumber || trip.tripNo || '',
                                driverNameCode: trip.driverName || trip.driver?.nameCode || '',
                                fleet: trip.fleetTraffic || trip.fleetTrafficName || trip.vehicle?.fleetTraffic?.fleetTrafficName || '',
                                segment: trip.segment?.codeValue || trip.segment || trip.vehicle?.segment?.codeValue || ''
                            });
                        } else {
                            if ('endDate' in filters) {
                                fetchTrip({});
                            } else {
                                this.clearTripDetails();
                                this.showNoTripDialog = true;
                            }
                        }
                    },
                    error: () => {
                        this.utilityService.showError(this.t('errorMessages.failedToFetchTripDetails', 'Failed to fetch trip details.'));
                        this.clearTripDetails();
                    }
                });
        };

        fetchTrip({ startDate: { not: null }, endDate: { equals: null } });
    }

    private clearTripDetails(): void {
        this.tripDetails = null;
        this.editForm.patchValue({
            tripId: '',
            vehicleNumber: '',
            tripNumber: '',
            driverNameCode: '',
            fleet: '',
            segment: ''
        });
    }

    onNoTripDialogClose(): void {
        this.showNoTripDialog = false;
    }

    onFilesChange(files: any[]): void {
        const newFiles = files.filter((f) => f && f.originalFile);
        if (newFiles && newFiles.length) { this.uploadedFiles = newFiles; }
    }

    onFilePreview(file: any): void {
        if (file?.url) {
            window.open(file.url, '_blank');
        }
    }

    onFileDownload(file: any): void {
        if (file?.url) {
            const link = document.createElement('a');
            link.href = file.url;
            link.download = file.name || 'download';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    }

    onFileDelete(file: any): void {
        this.uploadedFiles = this.uploadedFiles.filter((f) => f.id !== file.id);
    }

    onCancel(): void {
        this.router.navigateByUrl(this.returnUrl);
    }

    onReset(): void {
        this.editForm.reset();
        if (this.isEditMode && this.expenseId) {
            this.getTripExpenseDetails(this.expenseId);
        } else {
            this.editForm.patchValue({
                expenseStatus: 'Unsettled',
                approvalStatus: 'Pending'
            });
            this.clearTripDetails();
            this.selectedVehicleOption = null;
            this.selectedExpenseTypeOption = null;
            this.uploadedFiles = [];
            this.displayDocumentArray = [];
        }
    }

    buildPayload() {
        const formValue = this.editForm.getRawValue();
        return {
            ...formValue,
            remark: formValue.remarks || '',
            remarks: formValue.remarks || ''
        };
    }

    onSubmit(isSubmitAction: boolean = false): void {
        if (this.editForm.invalid) {
            this.editForm.markAllAsTouched();
            return;
        }

        this.isSubmitting = true;
        const payload = this.buildPayload();
        payload.submit = isSubmitAction;
        console.log('@@@ Submitting payload:', payload);

        const formData = new FormData();
        formData.append('data', JSON.stringify(payload));
        this.uploadedFiles.length && (this.uploadedFiles || []).forEach((item) => {
            const uniqueId = item.id;
            const meta = { ...item, uniqueId };
            if (item.originalFile instanceof File) {
                const fileName = item.originalFile.name;
                formData.append('files', item.originalFile, `${uniqueId}_${fileName}`);
            }
            formData.append('filesMeta', JSON.stringify(meta));
        });

        const request$ = this.isEditMode && this.expenseId ? this.tripExpensesService.updateTripExpense(this.expenseId, formData) : this.tripExpensesService.addTripExpense(formData);

        request$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.utilityService.showSuccess(
                    isSubmitAction
                        ? this.t('info.tripExpenseSubmitted', 'Trip Expense Request submitted successfully.')
                        : this.isEditMode
                            ? this.t('info.tripExpenseUpdated', 'Trip Expense Request updated successfully.')
                            : this.t('common.success', 'Record saved successfully.')
                );
                this.router.navigateByUrl(this.returnUrl);
            },
            error: () => {
                this.isSubmitting = false;
            }
        });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
