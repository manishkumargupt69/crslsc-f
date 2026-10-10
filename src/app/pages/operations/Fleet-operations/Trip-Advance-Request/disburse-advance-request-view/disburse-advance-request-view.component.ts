import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { TableModule } from 'primeng/table';

import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { TripAdvanceRequestService } from '../trip-advance-request.service';

@Component({
  selector: 'app-disburse-advance-request-view',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    TableModule
  ],
  templateUrl: './disburse-advance-request-view.component.html'
})
export class DisburseAdvanceRequestViewComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private utilityService = inject(UtilityService);
  private tripAdvanceRequestService = inject(TripAdvanceRequestService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  recordId: string | null = null;
  viewForm!: FormGroup;
  disbursements: any[] = [];

  ngOnInit(): void {
    this.initForm();
    const state = window.history.state;
    if (state?.row) {
      this.recordId = state.row.id;
      // Pre-fill from grid state immediately to guarantee data visibility
      this.patchForm(state.row);
      this.loadDetail(this.recordId!);
      this.loadDisbursements(this.recordId!);
    } else {
      this.onCancel();
    }
  }

  private initForm(): void {
    this.viewForm = this.fb.group({
      advanceRequestNo: [''],
      vehicleNumber: [''],
      tripNumber: [''],
      driverName: [''],
      advanceAmount: [null],
      advancePurpose: [''],
      status: [''],
      remarks: ['']
    });
    // Strictly read-only form
    this.viewForm.disable();
  }

  private patchForm(data: any): void {
    // If data has an advanceRequest object, it means it's the disbursement record from the grid state.
    const reqData = data.advanceRequest ? data.advanceRequest : data;

    let purposeName = reqData.advancePurpose?.subAdvType || reqData.advancePurpose?.name || reqData.advancePurpose?.codeValue;

    // Fallback: Find purpose name inside advanceType.subAdvTypes if standard relation is null
    if (!purposeName && reqData.advancePurposeId && reqData.advanceType?.subAdvTypes) {
      const found = reqData.advanceType.subAdvTypes.find((s: any) => s.id === reqData.advancePurposeId);
      if (found) {
        purposeName = found.subAdvType || found.name || found.codeValue;
      }
    }

    purposeName = purposeName || reqData.advancePurposeId || data.advancePurposeId || '';

    this.viewForm.patchValue({
      advanceRequestNo: reqData.advanceRequestNo || '',
      vehicleNumber: reqData.vehicleNumber || reqData.vehicle?.vehicleNumber || '',
      tripNumber: reqData.tripNumber || reqData.tripNo || '',
      driverName: reqData.driverName || reqData.driver?.name || '',
      advanceAmount: reqData.advanceAmount || null,
      advancePurpose: purposeName,
      status: reqData.status?.codeValue || reqData.status || '',
      remarks: reqData.remarks || ''
    });
  }

  private loadDetail(id: string): void {
    const payload = {
      include: {
        vehicle: true,
        advancePurpose: { include: { advanceType: true } },
        advanceType: { include: { subAdvTypes: true } },
        hsdSource: true,
        fuelVendor: true,
        status: true
      }
    };
    this.tripAdvanceRequestService.detailTripAdvance(id, payload).subscribe({
      next: (res: any) => {
        let data = res?.data?.data || res?.data || {};
        if (Array.isArray(data)) {
          data = data[0] || {};
        }
        if (data && Object.keys(data).length > 0) {
          this.patchForm(data);
        }
      }
    });
  }

  private loadDisbursements(id: string): void {
    const payload = {
      filters: { id: { equals: id } },
      include: {
        disburses: true
      }
    };
    this.tripAdvanceRequestService.getTripAdvanceRequests(payload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || [];
        const record = data[0] || {};
        this.disbursements = record.disburses || [];
      }
    });
  }

  onCancel(): void {
    this.router.navigate(['/operations/fleet-operations/trip-advance-request/disburse-advance-request']);
  }
}
