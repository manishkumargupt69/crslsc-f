import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, inject } from '@angular/core';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { primeNgModules } from '@/importPrimeNg';
import { DRIVER_MASTER_ENDPOINTS, LOCATION_ENDPOINTS, VEHICLE_ENDPOINTS } from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TripsheetService } from '../tripsheet.service';

@Component({
  selector: 'app-tripsheet-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, primeNgModules, LazyDropdownComponent],
  templateUrl: './tripsheet-form.component.html',
  styleUrl: './tripsheet-form.component.scss'
})
export class TripsheetFormComponent implements OnInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private utilityService = new UtilityService();

  editForm!: FormGroup;
  loading = false;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;

  vehicleEndpoint = VEHICLE_ENDPOINTS.GET_ALL;
  driverEndpoint = DRIVER_MASTER_ENDPOINTS.GET_ALL;
  locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;

  vehiclePayload = { sortBy: 'vehicleNumber', sortOrder: 'asc', filters: { ownershipType: 'Own', trailer: false, vehicleStatus: { codeValue: 'DNA' } } };
  driverPayload = { sortBy: 'nameCode', sortOrder: 'asc', filters: { status: { codeValue: 'Available' } } };
  locationPayload = { sortBy: 'nameCode', sortOrder: 'asc' };

  vehicleSelectedOptionData: any = null;
  driverSelectedOptionData: any = null;
  branchSelectedOptionData: any = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private tripsheetService: TripsheetService
  ) { }

  ngOnInit(): void {
    this.editForm = this.fb.group({
      vehicleId: [null, Validators.required],
      driverId: [null, Validators.required],
      fromDate: [null, Validators.required],
      toDate: [null],
      branchId: [null, Validators.required],
    });
    const state = window.history.state;
    if (state && state.row) {
      this.addEditType = 'Update';
      // If editing, fetch detail and patch form
      this.tripsheetService.detailTripsheet(state.row.id, {
        include: {
          vehicle: { select: { id: true, vehicleNumber: true } },
          driver: { select: { id: true, nameCode: true } },
          status: { select: { id: true, codeValue: true } },
          branch: { select: { id: true, nameCode: true } }
        }
      }).subscribe((res: any) => {
        const data = res?.data?.data || {};
        this.vehicleSelectedOptionData = data.vehicle || null;
        this.driverSelectedOptionData = data.driver || null;
        this.branchSelectedOptionData = data.branch || null;
        this.editForm.patchValue({
          vehicleId: data.vehicle?.id || null,
          driverId: data.driver?.id || null,
          fromDate: data.fromDate ? new Date(data.fromDate) : null,
          toDate: data.toDate ? new Date(data.toDate) : null,
          branchId: data.branch?.id || null,
        });
      });
    } else {
      this.addEditType = 'Save';
    }
    if (state && state.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  onSubmit() {
    if (this.editForm.valid) {
      this.onUpdateTripsheet();
    }
  }

  onCancel() {
    this.router.navigate(['/masterData/fleet/tripsheet']);
  }

  onUpdateTripsheet() {
    if (this.editForm.valid) {
      this.loading = true;
      const id = window?.history?.state?.row?.id;
      const data = {
        vehicleId: this.editForm.value.vehicleId,
        driverId: this.editForm.value.driverId,
        fromDate: this.editForm.value.fromDate,
        toDate: this.editForm.value.toDate,
        branchId: this.editForm.value.branchId
      };
      if (id) {
        this.tripsheetService.updateTripsheet(id, data).subscribe({
          next: () => {
            this.loading = false;
            this.router.navigate(['/masterData/fleet/tripsheet']);
          },
          error: () => {
            this.loading = false;
          }
        });
      } else {
        this.tripsheetService.addTripsheet(data).subscribe({
          next: () => {
            this.loading = false;
            this.router.navigate(['/masterData/fleet/tripsheet']);
          },
          error: () => {
            this.loading = false;
          }
        });
      }
    }
  }

}




