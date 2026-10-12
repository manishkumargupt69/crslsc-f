import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy,
  inject, ChangeDetectorRef, effect
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormGroup } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
// import { SimpleLazyDropdownComponent } from '@/pages/fleet-maintenance/job-sheet-managment/job-sheet-form/simple-lazy-dropdown/simple-lazy-dropdown.component';
import type { DropdownOption } from '../../job-sheet.interfaces';
import type { VehicleDropdowType } from '../../job-sheet-facade.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { JobSheetFormStore } from '../../job-sheet-form.store';

@Component({
  selector: 'app-step1-basic-info',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, primeNgModules, LazyDropdownComponent],
  templateUrl: './step1-basic-info.component.html'
})
export class Step1BasicInfoComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly store = inject(JobSheetFormStore, { optional: true });

  @Input({ required: true }) formGroup!: FormGroup;
  @Input() locationOptions: DropdownOption[] = [];
  @Input() jobSheetTypeOptions: DropdownOption[] = [];
  @Input() vehicleOptions: VehicleDropdowType[] = [];
  @Input() workshopTypeOptions: DropdownOption[] = [];
  @Input() workshopOptions: DropdownOption[] = [];
  @Input() supervisorOptions: DropdownOption[] = [];
  @Input() tyreSupervisorOptions: DropdownOption[] = [];
  @Input() storeOptions: DropdownOption[] = [];
  @Input() vehicleInfo: any = null;
  @Input() driverInfo: any = null;
  @Input() lastKm = 0;
  @Input() kmRun = 0;
  @Input() minExpectedCompletionDate: Date | null = null;
  @Input() isReadOnly = false;
  @Input() jobSheetStatus?: string | null = null;

  // Inputs for supervisor configurations & parent selected options
  @Input() hubSupervisorRoleName = '';
  @Input() tyreSupervisorRoleName = '';
  @Input() selectedLocationCompanyId: string | null = null;

  @Input() selectedLocationOption: any = null;
  @Input() selectedTypeOption: any = null;
  @Input() selectedVehicleOption: any = null;
  @Input() selectedWorkshopOption: any = null;
  @Input() selectedStoreOption: any = null;
  @Input() selectedSupervisorOption: any = null;
  @Input() selectedTyreSupervisorOption: any = null;

  @Output() locationFilter = new EventEmitter<any>();
  @Output() locationChange = new EventEmitter<any>();
  @Output() vehicleSelect = new EventEmitter<any>();
  @Output() vehicleFilter = new EventEmitter<any>();
  @Output() workshopFilter = new EventEmitter<any>();
  @Output() vehicleInDateSelect = new EventEmitter<Date>();
  @Output() storeFilter = new EventEmitter<any>();
  @Output() storeChange = new EventEmitter<any>();

  // Lazy selection outputs
  @Output() locationSelect = new EventEmitter<any>();
  @Output() typeSelect = new EventEmitter<any>();
  @Output() workshopSelect = new EventEmitter<any>();
  @Output() storeSelect = new EventEmitter<any>();
  @Output() supervisorSelect = new EventEmitter<any>();
  @Output() tyreSupervisorSelect = new EventEmitter<any>();

  constructor() {
    if (this.store) {
      effect(() => {
        this.store?.initialValue();
        this.store?.jobSheetId();
        this.cdr.markForCheck();
      });
    }
  }

  get isVehicleDisabled(): boolean {
    if (this.isReadOnly) {
      return true;
    }
    const status = this.getJobSheetStatus();
    if (!status) {
      return false;
    }
    return status.toLowerCase().trim() !== 'draft';
  }

  private getJobSheetStatus(): string {
    if (this.jobSheetStatus && this.jobSheetStatus !== '-') {
      return this.jobSheetStatus;
    }
    const initVal = this.store?.initialValue();
    if (!initVal) return '';
    const statusObj = initVal.status;
    if (typeof statusObj === 'string') return statusObj;
    if (statusObj?.codeValue) return statusObj.codeValue;
    if (statusObj?.nameCode) return statusObj.nameCode;
    if (statusObj?.name) return statusObj.name;
    if (initVal.statusName) return initVal.statusName;
    if (initVal.statusCodeValue) return initVal.statusCodeValue;
    if (initVal.statusCode) return initVal.statusCode;
    if (initVal.approvalStatus) return initVal.approvalStatus;
    return '';
  }

  // Endpoints
  locationEndpoint = 'location/search-location';
  jobSheetTypeEndpoint = 'quick/search-generalCode';
  vehicleEndpoint = 'vehicle/search-vehicle';
  workshopEndpoint = 'vendor/search-vendor';
  storeEndpoint = 'store/search-store';
  employeeEndpoint = 'user/search-user';

  // Payloads
  locationPayload = {
    page: 1,
    limit: 100,
    include: {
      branchStatus: { select: { codeValue: true } },
      branchTypes: { include: { type: { select: { codeValue: true } } } },
      postalCode: { select: { code: true } },
      state: { select: { nameCode: true } },
      city: { select: { name: true } },
      branchManager: { select: { nameCode: true } },
      zone: { select: { nameCode: true } }
    }
  };

  jobSheetTypePayload = {
    sortBy: 'codeValue',
    sortOrder: 'asc',
    select: {
      id: true,
      codeValue: true,
    },
    filters: { codeType: 'JobSheetType' }
  };

  vehiclePayload = {
    page: 1,
    limit: 100,
    select: {
      id: true,
      vehicleNumber: true,
      "totalTyres": true,
      ownershipType: true,
      initialKm: true,
      modelId: true,
      makeId: true,
      vehicleStatus: { select: { codeValue: true } },
      vehicleType: { select: { vehicleType: true } },
      make: { select: { nameCode: true } },
      model: { select: { modelName: true } }
    },
    filters: {
      ownershipType: 'Own'
    }
  };

  workshopPayload = {
    page: 1,
    limit: 25,
    select: {
      id: true,
      nameCode: true
    }
  };

  get storePayload(): any {
    const locId = this.formGroup.get('locationId')?.value;
    return {
      page: 1,
      limit: 25,
      filters: { locationId: locId },
      select: {
        storeName: true,
        id: true,
        contactPerson: { select: { nameCode: true } },
        location: { select: { nameCode: true } }
      }
    };
  }

  get supervisorPayload(): any {
    const branchId = this.formGroup.get('locationId')?.value;
    const filters: any = {
      userCompany: {
        some: {
          userRole: {
            some: {
              role: {
                roleName: { equals: this.hubSupervisorRoleName }
              }
            }
          }
        }
      }
    };
    if (branchId) {
      filters.userCompany.some.userBranch = {
        some: {
          branchId: { equals: branchId }
        }
      };
    }
    return {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters,
      select: {
        id: true,
        name: true,
        nameCode: true
      }
    };
  }

  get tyreSupervisorPayload(): any {
    const branchId = this.formGroup.get('locationId')?.value;
    const filters: any = {
      userCompany: {
        some: {
          userRole: {
            some: {
              role: {
                roleName: { equals: this.tyreSupervisorRoleName }
              }
            }
          }
        }
      }
    };
    if (branchId) {
      filters.userCompany.some.userBranch = {
        some: {
          branchId: { equals: branchId }
        }
      };
    }
    return {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters,
      select: {
        id: true,
        name: true,
        nameCode: true
      }
    };
  }

  // Response transforms
  locationResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      label: item.nameCode || item.branchName || item.name || 'Unknown Location',
      value: item.id,
      companyId: item.companyId || null
    }));
  };

  jobSheetTypeResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      label: item.codeValue,
      value: item.id,
      typeCode: item.codeValue
    }));
  };

  vehicleResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      ...item,
      label: item.vehicleNumber || 'Unknown Vehicle',
      value: item.id,
      vehicle: item
    }));
  };

  workshopResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      label: item.nameCode || 'Unknown',
      value: item.id
    }));
  };

  storeResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((s: any) => ({
      label: s.storeName,
      value: s.id
    }));
  };

  supervisorResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      label: item.nameCode || item.name || 'Unknown',
      value: item.id,
      name: item.name || item.nameCode || ''
    }));
  };

  tyreSupervisorResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      label: item.nameCode || item.name || 'Unknown',
      value: item.id
    }));
  };
}
