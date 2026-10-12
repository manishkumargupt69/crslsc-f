import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { ChipsModule } from 'primeng/chips';
import { InputNumberModule } from 'primeng/inputnumber';
import { DropdownModule } from 'primeng/dropdown';
import { MultiSelectModule } from 'primeng/multiselect';
import { TextareaModule } from 'primeng/textarea';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { FileUploadComponent, UploadedFile, FileUploadConfig, DropdownOptionsConfig } from '@/shared/components/file-upload/file-upload.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { OrderManagementService } from '../../order-management.service';
import { GN, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { environment } from 'src/environment/environment';

enum DEPS_Type {
  Damage = 'Damage',
  Shortage = 'Shortage',
  Excess = 'Excess',
  Pilferage = 'Pilferage'
}

@Component({
  selector: 'app-deps-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    ConfirmDialogModule,
    DatePickerModule,
    ChipsModule,
    InputNumberModule,
    DropdownModule,
    MultiSelectModule,
    TextareaModule,
    TagModule,
    TooltipModule,
    LazyDropdownComponent,
    FileUploadComponent
  ],
  templateUrl: './deps-form.component.html',
  styleUrl: './deps-form.component.scss'
})
export class DepsFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private orderService = inject(OrderManagementService);
  private utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  form!: FormGroup;
  editId: string | null = null;
  isReadOnly: boolean = false;
  returnUrl: string = '/order-management/deps';
  showDetails = true;

  // Endpoint and Payload for CN dropdown (GN.GET_ALL)
  readonly cnEndpoint = GN.GET_ALL;
  readonly cnPayload = {
    sortBy: 'gcNumber',
    sortOrder: 'asc',
    filters: { gcStatus: { codeValue: 'Confirmed' } },
    select: {
      id: true,
      gcNumber: true,
      gcDate: true,
      gcStatus: { select: { codeValue: true } },
      gcType: { select: { codeValue: true } },
      rdd: true,
      edd: true,
      pickupDateTime: true,
      totalPackages: true,
      totalWeight: true,
      totalVolume: true,
      loadWeightUom: true,
      riskCover: { select: { codeValue: true } },
      billingParty: { select: { nameCode: true } },
      serviceNetwork: { select: { name: true } },
      transportServiceType: { select: { serviceName: { select: { nameCode: true } } } },
      bookingId: true,
      bookingBranchId: true,
      deliveryBranchId: true,
      customerId: true,
      consignorId: true,
      consignorName: true,
      consigneeId: true,
      consigneeName: true,
      customerName: true,
      consignorCode: true,
      consigneeCode: true,
      customerCode: true,
      shipmentDetails: { select: { ghuName: true, ghuDescription: true, quantity: true, goodsValue: true, weight: true } },
      bookingBranch: { select: { branchName: true, nameCode: true } },
      deliveryBranch: { select: { branchName: true, nameCode: true } },
      customer: { select: { name: true, nameCode: true } },
      booking: { select: { bookingNo: true } }
    }
  };
  selectedCnData: any = null;
  shipmentDetailsOptions: Array<{ ghuName: string; quantity: number }> = [];

  // QuickCode Endpoints and Payloads for Incidents
  readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly depsTypeOptions = [
    { label: DEPS_Type.Damage, value: DEPS_Type.Damage },
    { label: DEPS_Type.Shortage, value: DEPS_Type.Shortage },
    { label: DEPS_Type.Excess, value: DEPS_Type.Excess },
    { label: DEPS_Type.Pilferage, value: DEPS_Type.Pilferage }
  ];
  readonly depsReasonPayload = { filters: { codeType: 'DEPSReasonMaster' }, sortBy: 'codeValue', sortOrder: 'asc' };
  readonly incidentLocationPayload = { filters: { codeType: 'DepsIncidentLocation' }, sortBy: 'codeValue', sortOrder: 'asc' };
  readonly incidentEventPayload = { filters: { codeType: 'DepsIncidentEvent' }, sortBy: 'codeValue', sortOrder: 'asc' };

  readonly reportedByOptions = [
    { label: 'Internal', value: 'Internal' },
    { label: 'Customer', value: 'Customer' }
  ];

  readonly uploadConfig: FileUploadConfig = {
    maxFileSize: 20,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.mp4', '.avi', '.mov', '.xlsx', '.xls'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: true
  };

  readonly documentTypeOptionsConfig: DropdownOptionsConfig = {
    apiUrl: environment.baseUrls.api + QUICK_CODE_ENDPOINTS.GET_ALL,
    payload: { filters: { codeType: 'DocumentType' }, sortBy: 'codeValue', sortOrder: 'asc' },
    labelField: 'codeValue',
    valueField: 'id'
  };

  get incidents(): FormArray {
    return this.form.get('incidents') as FormArray;
  }

  toggleDetails(): void {
    this.showDetails = !this.showDetails;
  }

  ngOnInit(): void {
    const navState = window.history.state?.info || window.history.state;
    if (navState) {
      this.isReadOnly = !!navState.viewOnly;
      if (navState.initialValue) {
        this.editId = navState.initialValue.id || null;
      }
    }

    this.initForm();

    if (this.editId) {
      this.loadDepsDetail(this.editId);
    } else if (navState?.initialValue) {
      this.patchFormValues(navState.initialValue);
    } else {
      this.addIncident();
    }
  }

  private initForm(): void {
    this.form = this.fb.group({
      cnId: [{ value: null, disabled: this.isReadOnly }, Validators.required],
      bookingRequestId: [{ value: null, disabled: true }],
      bookingNo: [{ value: '', disabled: true }],
      bookingBranchId: [{ value: null, disabled: true }],
      bookingBranchName: [{ value: '', disabled: true }],
      deliveryBranchId: [{ value: null, disabled: true }],
      deliveryBranchName: [{ value: '', disabled: true }],
      customerId: [{ value: null, disabled: true }],
      customerName: [{ value: '', disabled: true }],
      consignorId: [{ value: null, disabled: true }],
      consignorName: [{ value: '', disabled: true }],
      consigneeId: [{ value: null, disabled: true }],
      consigneeName: [{ value: '', disabled: true }],
      remarks: [{ value: '', disabled: this.isReadOnly }],
      incidents: this.fb.array([])
    });
  }

  createIncidentGroup(data: any = {}): FormGroup {
    return this.fb.group({
      id: [data.id || null],
      depsType: [{ value: data.depsType || '', disabled: this.isReadOnly }, Validators.required],
      depsReasonId: [{ value: data.depsReasonId || null, disabled: this.isReadOnly }],
      depsReasonOption: [data.depsReason || data.depsReasonOption || null],
      incidentLocation: [{ value: data.incidentLocation || null, disabled: this.isReadOnly }],
      incidentLocationOption: [data.incidentLocationOption || (data.incidentLocation ? { codeValue: data.incidentLocation } : null)],
      incidentEvent: [{ value: data.incidentEvent || null, disabled: this.isReadOnly }],
      incidentEventOption: [data.incidentEventOption || (data.incidentEvent ? { codeValue: data.incidentEvent } : null)],
      incidentDateTime: [{ value: data.incidentDateTime ? new Date(data.incidentDateTime) : new Date(), disabled: this.isReadOnly }, Validators.required],
      incidentReportingDateTime: [{ value: data.incidentReportingDateTime ? new Date(data.incidentReportingDateTime) : new Date(), disabled: this.isReadOnly }],
      incidentDescription: [{ value: data.incidentDescription || '', disabled: this.isReadOnly }],
      incidentReportedBy: [{ value: data.incidentReportedBy || 'Internal', disabled: this.isReadOnly }],
      customerRefNo: [{ value: data.customerRefNo || '', disabled: this.isReadOnly }],
      incidentClaimAmount: [{ value: data.incidentClaimAmount ?? 0, disabled: this.isReadOnly }],
      incidentPkgQty: [{ value: data.incidentPkgQty ?? 0, disabled: this.isReadOnly }],
      packageNumbers: [{ value: Array.isArray(data.packageNumbers) ? data.packageNumbers : [], disabled: this.isReadOnly }],
      cnInvoiceQty: [{ value: data.cnInvoiceQty ?? null, disabled: this.isReadOnly }],
      cnInvoiceValue: [{ value: data.cnInvoiceValue ?? null, disabled: this.isReadOnly }],
      sealStatus: [{ value: data.sealStatus || '', disabled: this.isReadOnly }],
      files: [data.files || data.photosVideos || []],
      collapsed: [false]
    });
  }

  addIncident(): void {
    const group = this.createIncidentGroup();
    this.incidents.push(group);
    this.cdr.markForCheck();
  }

  removeIncident(index: number, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (this.incidents.length <= 1) {
      this.utilityService.showWarn(this.t('errorMessages.atLeastOneIncident', 'At least one incident is required'));
      return;
    }
    this.incidents.removeAt(index);
    this.cdr.markForCheck();
  }

  toggleCollapse(index: number, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    const group = this.incidents.at(index) as FormGroup;
    const current = group.get('collapsed')?.value;
    group.get('collapsed')?.setValue(!current);
    this.cdr.markForCheck();
  }

  onDepsTypeSelect(depsType: string, index: number): void {
    const group = this.incidents.at(index) as FormGroup;
    group.get('depsType')?.setValue(depsType);
    group.get('packageNumbers')?.setValue([]);
    this.cdr.markForCheck();
  }

  isShipmentBasedIncident(index: number): boolean {
    return this.isShipmentBasedType(this.incidents.at(index).get('depsType')?.value);
  }

  private isShipmentBasedType(depsType: string): boolean {
    return [DEPS_Type.Pilferage, DEPS_Type.Shortage, DEPS_Type.Damage].includes(depsType as DEPS_Type);
  }

  private setShipmentDetailsOptions(shipmentDetails: any): void {
    this.shipmentDetailsOptions = Array.isArray(shipmentDetails)
      ? shipmentDetails.filter((detail: any) => detail?.ghuName)
      : [];
  }

  onIncidentFilesChange(files: UploadedFile[], index: number): void {
    const group = this.incidents.at(index) as FormGroup;
    group.get('files')?.setValue(files);
    this.cdr.markForCheck();
  }

  onCnSelect(option: any): void {
    this.selectedCnData = option;
    if (!option) {
      this.setShipmentDetailsOptions([]);
      this.incidents.controls.forEach((control) => control.get('packageNumbers')?.setValue([]));
      this.form.patchValue({
        bookingRequestId: null,
        bookingNo: '',
        bookingBranchId: null,
        bookingBranchName: '',
        deliveryBranchId: null,
        deliveryBranchName: '',
        customerId: null,
        customerName: '',
        consignorId: null,
        consignorName: '',
        consigneeId: null,
        consigneeName: ''
      });
      return;
    }

    this.setShipmentDetailsOptions(option.shipmentDetails);
    this.incidents.controls.forEach((control) => control.get('packageNumbers')?.setValue([]));
    this.form.patchValue({
      bookingRequestId: option.bookingId || option.bookingRequestId || null,
      bookingNo: option.booking?.bookingNo || '',
      bookingBranchId: option.bookingBranchId || null,
      bookingBranchName: option.bookingBranch?.nameCode || option.bookingBranch?.branchName || '',
      deliveryBranchId: option.deliveryBranchId || null,
      deliveryBranchName: option.deliveryBranch?.nameCode || option.deliveryBranch?.branchName || '',
      customerId: option.customerId || null,
      customerName: option.customer?.nameCode || option.customer?.name || '',
      consignorId: option.consignorId || null,
      consignorName: option.consignorName || '',
      consigneeId: option.consigneeId || null,
      consigneeName: option.consigneeName || ''
    });
    this.cdr.markForCheck();
  }

  private loadDepsDetail(id: string): void {
    this.orderService.detailDeps(id, {
      include: {
        cn: {
          select: {
            id: true, gcNumber: true, gcDate: true, rdd: true, edd: true, pickupDateTime: true, totalPackages: true,
            totalWeight: true,
            totalVolume: true,
            gcType: { select: { codeValue: true } },
            booking: { select: { bookingNo: true } },
            serviceNetwork: { select: { name: true } },
            transportServiceType: { select: { serviceName: { select: { nameCode: true } } } },
            billingParty: { select: { nameCode: true } },
            riskCover: { select: { codeValue: true } },
            shipmentDetails: { select: { ghuName: true, ghuDescription: true, quantity: true, goodsValue: true, weight: true } },
          }
        },
        bookingRequest: { select: { bookingNo: true } },
        bookingBranch: { select: { branchName: true, nameCode: true } },
        deliveryBranch: { select: { branchName: true, nameCode: true } },
        customer: { select: { name: true, nameCode: true } },
        incidents: {
          include: {
            depsReason: { select: { id: true, codeValue: true } }
          }
        }
      }
    }).subscribe({
      next: (res: any) => {
        const data = res?.data?.data;
        if (data) {
          this.patchFormValues(data);
        }
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.failedToLoadDetails', 'Failed to load DEPS details'));
      }
    });
  }

  private patchFormValues(data: any): void {
    if (!data) return;

    const gcNum = data.cn?.gcNumber || data.gcNumber || data.cnNumber;
    const cnIdValue = data.cnId || data.cn?.id || null;

    if (data.cn || cnIdValue) {
      this.selectedCnData = {
        ...(data.cn || {}),
        ...data,
        id: cnIdValue,
        gcNumber: gcNum || cnIdValue
      };
    }

    this.setShipmentDetailsOptions(data.shipmentDetails || data.cn?.shipmentDetails);

    this.form.patchValue({
      cnId: cnIdValue,
      bookingRequestId: data.bookingRequestId || data.bookingId || null,
      bookingNo: data.booking?.bookingNo || data.bookingRequest?.bookingNo || data.bookingNo || '',
      bookingBranchId: data.bookingBranchId || null,
      bookingBranchName: data.bookingBranch?.nameCode || data.bookingBranch?.branchName || '',
      deliveryBranchId: data.deliveryBranchId || null,
      deliveryBranchName: data.deliveryBranch?.nameCode || data.deliveryBranch?.branchName || '',
      customerId: data.customerId || null,
      customerName: data.customer?.nameCode || data.customer?.name || data.customerName || '',
      consignorId: data.consignorId || null,
      consignorName: data.consignorName || data.consignor?.nameCode || '',
      consigneeId: data.consigneeId || null,
      consigneeName: data.consigneeName || data.consignee?.nameCode || '',
      remarks: data.remarks || ''
    });

    const incidentList = data.incidents || data.OM_DEPS_Incident || [];
    this.incidents.clear();
    if (Array.isArray(incidentList) && incidentList.length > 0) {
      incidentList.forEach((inc: any) => {
        this.incidents.push(this.createIncidentGroup(inc));
      });
    } else {
      this.addIncident();
    }

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
    }
    this.showDetails = true;
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields'));
      return;
    }

    const rawValues = this.form.getRawValue();

    const invalidPackageCount = (rawValues.incidents || []).find((inc: any, index: number) =>
      this.isShipmentBasedIncident(index) && (inc.packageNumbers || []).length !== Number(inc.incidentPkgQty || 0)
    );
    if (invalidPackageCount) {
      this.utilityService.showWarn(this.t('errorMessages.packageCountMismatch', 'Selected package count must match Incident Pkg Qty'));
      return;
    }

    const incidentPayloads = (rawValues.incidents || []).map((inc: any) => {
      const files = inc.files || [];
      const photosVideos = files.map((f: any) => ({
        id: f.id,
        name: f.name,
        attachmentUrl: f.attachmentUrl || f.signedUrl || f.objectURL,
        signedUrl: f.signedUrl,
        type: f.type,
        size: f.size,
        documentType: f.documentType || '',
        documentNumber: f.documentNumber || '',
        description: f.description || ''
      }));

      return {
        ...(inc.id ? { id: inc.id } : {}),
        depsType: inc.depsType,
        depsReasonId: inc.depsReasonId || null,
        incidentLocation: typeof inc.incidentLocation === 'object' ? inc.incidentLocation?.codeValue || inc.incidentLocation?.id : inc.incidentLocation,
        incidentEvent: typeof inc.incidentEvent === 'object' ? inc.incidentEvent?.codeValue || inc.incidentEvent?.id : inc.incidentEvent,
        incidentDateTime: inc.incidentDateTime ? new Date(inc.incidentDateTime).toISOString() : new Date().toISOString(),
        incidentReportingDateTime: inc.incidentReportingDateTime ? new Date(inc.incidentReportingDateTime).toISOString() : new Date().toISOString(),
        incidentDescription: inc.incidentDescription || '',
        incidentReportedBy: inc.incidentReportedBy || 'Internal',
        customerRefNo: inc.incidentReportedBy === 'Customer' ? (inc.customerRefNo || '') : null,
        incidentClaimAmount: Number(inc.incidentClaimAmount) || 0,
        incidentPkgQty: Number(inc.incidentPkgQty) || 0,
        packageNumbers: Array.isArray(inc.packageNumbers) ? inc.packageNumbers : [],
        cnInvoiceQty: inc.cnInvoiceQty != null ? Number(inc.cnInvoiceQty) : null,
        cnInvoiceValue: inc.cnInvoiceValue != null ? Number(inc.cnInvoiceValue) : null,
        sealStatus: inc.sealStatus || '',
        photosVideos: photosVideos
      };
    });

    const payloadJSON = {
      cnId: rawValues.cnId,
      bookingRequestId: rawValues.bookingRequestId,
      bookingBranchId: rawValues.bookingBranchId,
      deliveryBranchId: rawValues.deliveryBranchId,
      customerId: rawValues.customerId,
      consignorId: rawValues.consignorId,
      consignorName: rawValues.consignorName,
      consigneeId: rawValues.consigneeId,
      consigneeName: rawValues.consigneeName,
      remarks: rawValues.remarks,
      incidents: incidentPayloads
    };

    // Construct FormData
    const formData = new FormData();
    formData.append('data', JSON.stringify(payloadJSON));

    // Append file objects and file metadata into FormData
    (rawValues.incidents || []).forEach((inc: any, i: number) => {
      const files = inc.files || [];
      files.forEach((f: any) => {
        const originalFile = f.originalFile instanceof File ? f.originalFile : (f instanceof File ? f : null);
        if (originalFile) {
          const uniqueId = f.id || Date.now().toString(36);
          const fileName = f.name ? `${uniqueId}_${f.name}` : originalFile.name;
          formData.append('files', originalFile, fileName);
          const meta = {
            ...f,
            uniqueId: uniqueId,
            incidentIndex: i,
            id: f.id || null,
            name: fileName,
            size: originalFile.size,
            type: originalFile.type,
            documentType: f.documentType || '',
            documentNumber: f.documentNumber || '',
            description: f.description || ''
          };
          formData.append('filesMeta', JSON.stringify(meta));
        }
      });
    });

    if (this.editId) {
      this.orderService.updateDeps(this.editId, formData).subscribe({
        next: (res: any) => {
          this.utilityService.showSuccess(res?.message);
          this.router.navigate([this.returnUrl]);
        },
        error: (err: any) => {
          this.utilityService.showError(err?.error?.message);
        }
      });
    } else {
      this.orderService.addDeps(formData).subscribe({
        next: (res: any) => {
          this.utilityService.showSuccess(res?.message);
          this.router.navigate([this.returnUrl]);
        },
        error: (err: any) => {
          this.utilityService.showError(err?.error?.message);
        }
      });
    }
  }

  onReset(): void {
    this.form.reset();
    this.selectedCnData = null;
    this.setShipmentDetailsOptions([]);
    this.incidents.clear();
    this.addIncident();
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.cdr.markForCheck();
  }

  goBack(): void {
    this.router.navigate([this.returnUrl]);
  }
}
