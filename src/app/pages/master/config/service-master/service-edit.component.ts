import { Component, OnInit, inject } from '@angular/core';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { TranslationService } from 'src/app/core/i18n/translation.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { ConfigService } from '../config.service';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { CommonFunctionService } from 'src/app/shared/services/common-function.service';
import { CheckboxModule } from 'primeng/checkbox';
import { LazyDropdownComponent } from 'src/app/shared/lazy-dropdown/lazy-dropdown.component';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
@Component({
    selector: 'app-service-edit',
    templateUrl: './service-edit.component.html',
    styleUrl: './service-edit.component.scss',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, ButtonModule, DropdownModule, CheckboxModule, LazyDropdownComponent],
})
export class ServiceEditComponent implements OnInit {
    private translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    private utilityService = inject(UtilityService);

    // Centralized API endpoints as a class property
    endpoints = {
        quickCode: 'quick/search-generalCode',
        updateService: 'config/update-service',
        addService: 'service/add-service',
        searchService: 'item/search-item',
        // Add more endpoints here as needed
    };
    private typeaheadTimeout: any;
    addEditType: 'Save' | 'Update' = 'Save';
    viewOnly = false;
    url = environment.baseUrls.api + this.endpoints.addService;

    serviceEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
    servicePayload = { filters: { codeType: 'Service' }, sortBy: 'codeValue', sortOrder: 'asc' };
    editForm!: FormGroup;
    serviceCode = '';
    codeValue = '';
    loading = false;
    updateSuccess = false;
    cnTypeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
    cnTypePayload = { filters: { codeType: 'CNType' }, sortBy: 'codeValue', sortOrder: 'asc' };

    selectedServiceOption: any = null;
    selectedCnTypeOption: any = null;

    constructor(
        private fb: FormBuilder,
        private route: ActivatedRoute,
        private router: Router,
        private configService: ConfigService,
        private http: HttpClient,
        private commonFunctionService: CommonFunctionService
    ) { }

    ngOnInit(): void {
        this.editForm = this.fb.group({
            serviceNameId: [null, Validators.required],
            codeValue: [{ value: '', disabled: true }, Validators.required],
            description: ['', Validators.required],
            cnTypeId: [null]
        });

        const state = window.history.state;
        this.viewOnly = state?.viewOnly === true;
        if (state?.row) {
            this.addEditType = 'Update';
            const data = state.row;
            this.selectedServiceOption = data.serviceName ? {
                ...data.serviceName,
                codeValue: data.serviceName.codeValue
            } : null;
            this.selectedCnTypeOption = data.cnType || null;
            this.editForm.patchValue({
                serviceNameId: data.serviceNameId || null,
                description: data.description || '',
                cnTypeId: data.cnTypeId || null
            });
            if (this.viewOnly) {
                this.editForm.disable({ emitEvent: false });
            }
        } else {
            this.addEditType = 'Save';
        }
    }

    onSubmit() {
        if (!this.viewOnly && this.editForm.valid) {
            this.onUpdateService();
            // this.router.navigate(['/master/config/service']);
        }
    }

    onCancel() {
        this.router.navigate(['/master/config/service']);
    }

    onUpdateService() {
        if (!this.viewOnly && this.editForm.valid) {
            this.loading = true;
            const id = window?.history?.state?.row?.id;
            const data = {
                serviceNameId: this.editForm.value.serviceNameId,
                description: this.editForm.value.description,
                cnTypeId: this.editForm.value.cnTypeId
            };
            // Example usage of endpoints.updateService if you want to use it here
            // const endpoint = `${environment.baseUrls.api}${endpoints.updateService}`;
            if(id){
                this.configService.updateService(id, data).subscribe({
                    next: () => {
                        this.updateSuccess = true;
                        this.loading = false;
                        this.utilityService.showSuccess(this.t('errorMessages.serviceUpdatedSuccess', 'Service updated successfully'));
                        this.router.navigate(['/master/config/service']); // Navigate after successful update
                    },
                    error: () => {
                        this.updateSuccess = false;
                        this.loading = false;
                        this.utilityService.showError(this.t('errorMessages.errorUpdatingService', 'Error updating service'));
                    }
                });
            }else {
                this.http.post(this.url, data).subscribe({
                    next: () => {
                        this.loading = false;
                        this.updateSuccess = true;
                        this.utilityService.showSuccess(this.t('errorMessages.serviceAddedSuccess', 'Service added successfully'));
                        this.router.navigate(['/master/config/service']);
                    },
                    error: (err) => {
                        this.loading = false;
                        this.updateSuccess = false;
                        const errorMessage = err?.error?.message || this.t('errorMessages.failedToAddService', 'Failed to add service.');
                        this.utilityService.showError(errorMessage);
                    }
                });

            }
            
        }
    }

    onServiceChange(event: any) { }
}
