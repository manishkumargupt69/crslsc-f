import { Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { CommonModule } from '@angular/common';
import { TranslationService } from '@/core/i18n/translation.service';
import { TripAdvanceService } from '../tripAdvanceService';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-trip-advance-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InputTextModule, ButtonModule, LazyDropdownComponent],
  templateUrl: './trip-advance-form.component.html',
  styleUrl: './trip-advance-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class TripAdvanceFormComponent implements OnInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  editForm!: FormGroup;
  selectedAdvanceTypeOption: any = null;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  endpoints: any = {
    advanceType: QUICK_CODE_ENDPOINTS.GET_ALL
  };

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private tripAdvanceService: TripAdvanceService
  ) { }

  ngOnInit(): void {
    this.editForm = this.fb.group({
      advanceTypeId: ['', Validators.required],
      description: ['']
    });

    // app-lazy-dropdown will load advance types; seed selected option when editing

    const state = window.history.state;
    if (state && state.row) {
      this.addEditType = 'Update';
      const payload = {
        include: {
          advanceType: { select: { codeValue: true } }
        }
      };
      this.tripAdvanceService.detailTripAdvance(state.row.id, payload).subscribe((res: any) => {
        const data = res?.data?.data || {};
        this.editForm.patchValue({
          advanceTypeId: data.advanceTypeId || '',
          description: data.description || ''
        });
        if (data.advanceType) {
          this.selectedAdvanceTypeOption = { id: data.advanceTypeId || data.advanceType?.id, codeValue: data.advanceType.codeValue };
        }
      });
    } else {
      this.addEditType = 'Save';
    }

    if (state && state.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  onSubmit(): void {
    if (this.editForm.valid) {
      this.onUpdateTripAdvance();
    }
  }

  onCancel(): void {
    this.router.navigate(['/masterData/fleet/trip-advance-master']);
  }

  onUpdateTripAdvance(): void {
    if (this.editForm.valid) {
      const id = window?.history?.state?.row?.id;
      const data = {
        advanceTypeId: this.editForm.value.advanceTypeId,
        description: this.editForm.value.description
      };
      if (id) {
        this.tripAdvanceService.updateTripAdvance(id, data).subscribe({
          next: () => {
            this.router.navigate(['/masterData/fleet/trip-advance-master']);
          },
          error: () => {
          }
        });
      } else {
        this.tripAdvanceService.addTripAdvance(data).subscribe({
          next: (response: any) => {
            this.router.navigate(['/masterData/fleet/trip-advance-master']);
          },
          error: (err: any) => {
          }
        });
      }
    }
  }

}