import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { CommonModule } from '@angular/common';
import { CheckboxModule } from 'primeng/checkbox';
import { FileUploadComponent, FileUploadConfig } from '@/shared/components/file-upload';
import { DatePickerModule } from 'primeng/datepicker';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { CommonFunctionService } from 'src/app/shared/services/common-function.service';
import { ProcurementService } from '../procurement.service';
import { MobileCountryInputComponent } from '@/shared/components/mobile-country-input/mobile-country-input.component';
import { GlobalService } from '@/pages/masterData/global/global.service';
import { AuthService } from '@/pages/auth/auth.service';

@Component({
  selector: 'app-vendor-team-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FileUploadComponent,
    InputTextModule,
    ButtonModule,
    DropdownModule,
    CheckboxModule,
    DatePickerModule,
    MobileCountryInputComponent
  ],
  templateUrl: './vendor-team-form.component.html',
  styleUrl: './vendor-team-form.component.scss',
  encapsulation: ViewEncapsulation.None
})

export class VendorTeamFormComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private utilityService = new UtilityService();
  editForm!: FormGroup;

  get genderOptions(): any[] {
    return [
      { label: this.t('label.male', 'Male'), value: 'MALE' },
      { label: this.t('label.female', 'Female'), value: 'FEMALE' },
      { label: this.t('label.other', 'Other'), value: 'OTHERS' }
    ];
  }

  roleOptions: any[] = [];
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  isEditMode = false;
  teamMemberId: string | null = null;
  displayDocumentArray: any[] = [];
  uploadedFiles: any[] = [];

  endpoints = {
    role: 'role/search-role',
  };

  fileUploadConfig: FileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.doc', '.jpg', '.jpeg', '.png', '.docx'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: true
  };

  documentTypeOptionsConfig: any = {
    apiUrl: environment.baseUrls.api + 'quick/search-generalCode',
    payload: {
      filters: { codeType: 'DocumentType' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    },
    labelField: 'codeValue',
    valueField: 'id'
  };

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private procurementService: ProcurementService,
    private http: HttpClient,
    private commonFunctionService: CommonFunctionService,
    private globalService: GlobalService,
    private authService: AuthService
  ) { }

  ngOnInit(): void {
    this.initForm();
    this.loadRoleOptions();

    const state = window.history.state;
    if (state && state.row && state.row.id) {
      this.isEditMode = true;
      this.teamMemberId = state.row.id;
      this.addEditType = 'Update';
      this.getTeamMemberDetails(state.row.id);
    } else {
      this.addEditType = 'Save';
    }
  }

  initForm(): void {
    this.editForm = this.fb.group({
      teamMember: ['', Validators.required],
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      dob: [null, Validators.required],
      fatherName: ['', Validators.required],
      gender: ['', Validators.required],
      roleId: ['', Validators.required],
      aadharNo: ['', [Validators.required, Validators.pattern(/^\d{12}$/)]],
      panNo: ['', Validators.pattern(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/)],
      countryId: [null],
      mobile: [''],
      doj: [null],
      lastWorkingDate: [null],
      email: ['', [Validators.required, Validators.email]],
      autoUser: [true]
    });
  }

  getTeamMemberDetails(id: string): void {
    if (!id) return;

    const apiPayload = {
      page: 1,
      limit: 10,
      filters: { id: { equals: id } },
      include: {
        attachments: true,
        role: { select: { nameCode: true } }
      }
    };

    this.procurementService.getTeam(apiPayload).subscribe({
      next: (res: any) => {
        const teamMemberData = res?.data?.data?.[0];
        if (teamMemberData) {
          this.patchFormWithData(teamMemberData);
        }
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message);
      }
    });
  }

  patchFormWithData(data: any): void {
    if (!data) return;

    this.editForm.patchValue({
      teamMember: data.teamMember || '',
      firstName: data.firstName || '',
      lastName: data.lastName || '',
      dob: data.dob ? new Date(data.dob) : null,
      fatherName: data.fatherName || '',
      gender: data.gender || '',
      roleId: data.roleId || '',
      aadharNo: data.aadharNo || '',
      panNo: data.panNo || '',
      countryId: data.countryId || null,
      mobile: data.mobile || '',
      doj: data.doj ? new Date(data.doj) : null,
      lastWorkingDate: data.lastWorkingDate ? new Date(data.lastWorkingDate) : null,
      email: data.email || '',
      autoUser: data.autoUser !== undefined && data.autoUser !== null ? Boolean(data.autoUser) : true
    }, { emitEvent: false });

    if (data.attachments && Array.isArray(data.attachments)) {
      this.displayDocumentArray = data.attachments;
    }

    this.editForm.updateValueAndValidity();
  }

  onFilesChange(files: any[]): void {
    const newFiles = files.filter(f => f && f.originalFile);
    if (newFiles && newFiles.length) {
      this.uploadedFiles = newFiles;
    }
  }

  onFilePreview(file: any): void {
    // Implement preview logic if needed
  }

  onFileDownload(file: any): void {
    // Implement download logic if needed
  }

  onFileDelete(fileId: string): void {
    // File deletion is handled in the file-upload component
  }

  cleanPayload(payload: any): any {
    return Object.fromEntries(
      Object.entries(payload).filter(([key, value]) =>
        value !== null && value !== '' && value !== undefined
      )
    );
  }

  onSubmit(): void {
    if (!this.editForm.valid) {
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields'));
      return;
    }

    const vendorId = this.authService.getVendorId();

    if (!vendorId) {
      this.utilityService.showWarn(this.t('errorMessages.vendorIdNotFound', 'Vendor ID not found. Please login again.'));
      return;
    }

    const formValue = this.editForm.value;

    // Add vendorId to the payload
    const cleanedData = this.cleanPayload({
      ...formValue,
      vendorId: vendorId
    });

    // Prepare FormData
    const formData = new FormData();
    formData.append('data', JSON.stringify(cleanedData));

    // Append files
    if (this.uploadedFiles.length) {
      this.uploadedFiles.forEach((item: any) => {
        const uniqueId = item.id;
        const meta = { ...item, uniqueId };
        const fileName = item.originalFile instanceof File ? item.originalFile.name : 'unnamed_blob';
        formData.append('files', item.originalFile, `${uniqueId}_${fileName}`);
        formData.append('filesMeta', JSON.stringify(meta));
      });
    }

    // Submit using ProcurementService
    const request$ = this.isEditMode && this.teamMemberId
      ? this.procurementService.updateTeam(this.teamMemberId, formData)
      : this.procurementService.addTeam(formData);

    request$.subscribe({
      next: () => {
        this.router.navigate(['/procurement/vendorTeam']);
      }
    });
  }

  onCancel(): void {
    this.router.navigate(['/procurement/vendorTeam']);
  }

  onReset(): void {
    this.editForm.reset();
    this.uploadedFiles = [];
    this.displayDocumentArray = [];
  }

  loadRoleOptions(): void {
    this.globalService.getRole({
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.roleOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id
      }));
    });
  }

  onRoleDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.role}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'nameCode',
      { sortBy: 'nameCode', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.roleOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.nameCode,
      }));
    });
  }
}




