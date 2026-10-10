import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';

import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { WorkItemSkillMappingService } from './work-item-skill-mapping.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';

import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-work-item-skill-mapping-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    LazyDropdownComponent,
    ButtonModule
  ],
  templateUrl: './work-item-skill-mapping-form.component.html'
})
export class WorkItemSkillMappingFormComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private utilityService = inject(UtilityService);
  private mappingService = inject(WorkItemSkillMappingService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private destroy$ = new Subject<void>();

  mappingForm!: FormGroup;
  isEditMode = false;
  viewOnly = false;
  mappingId: string | null = null;
  returnUrl = '/masterData/fleet-maintenance/work-item-skill-mapping';

  selectedWorkGroupOption: any;

  workGroupPayload = {
    sortBy: 'description', sortOrder: 'asc',
    select: { id: true, description: true, itemWorkGroup: { select: { id: true, codeValue: true } } }
  };

  constructor() {
    const nav = this.router.getCurrentNavigation();
    const info = (nav?.extras as any)?.info || window.history.state?.info;
    if (info?.viewOnly) {
      this.viewOnly = true;
    }
    if (info?.returnUrl) {
      this.returnUrl = info.returnUrl;
    }

    const initialValue = info?.initialValue || window.history.state?.initialValue || null;
    if (initialValue && initialValue.id) {
      this.isEditMode = true;
      this.mappingId = initialValue.id;
    }

    this.initForm();

    // Pre-fill from initialValue if editing
    if (initialValue) {
      const wg = initialValue.workGroup;
      const wgId = initialValue.workGroupId || wg?.id;
      if (wg) {
        const label = wg.itemWorkGroup?.codeValue || wg.description || '';
        this.selectedWorkGroupOption = {
          id: wg.id || wgId,
          displayLabel: label,
          itemWorkGroup: wg.itemWorkGroup
        };
      }
      if (wgId) {
        this.mappingForm.patchValue({ workGroupId: wgId });
      }
    }
  }

  ngOnInit() {
    if (this.isEditMode && this.mappingId) {
      this.loadDetails(this.mappingId);
    }
  }

  initForm() {
    this.mappingForm = this.fb.group({
      workGroupId: [null, Validators.required]
    });

    if (this.viewOnly) {
      this.mappingForm.disable();
    }
  }

  loadDetails(id: string) {
    this.mappingService.getDetails(id).subscribe((res: any) => {
      const data = res?.data?.data || res?.data || res;
      if (data) {
        const wg = data.workGroup;
        const wgId = wg?.id || data.workGroupId;
        if (wg) {
          const label = wg.itemWorkGroup?.codeValue || wg.description || '';
          this.selectedWorkGroupOption = {
            id: wg.id || wgId,
            displayLabel: label,
            itemWorkGroup: wg.itemWorkGroup
          };
        }
        if (wgId) {
          this.mappingForm.patchValue({ workGroupId: wgId });
        }
      }
    });
  }

  workGroupTransform = (res: any) => {
    const data = res?.data?.data || res?.data || res || [];
    return data.map((item: any) => ({
      ...item,
      displayLabel: item.itemWorkGroup?.codeValue || item.description || ''
    }));
  };

  onWorkGroupSelect(option: any) {
    this.selectedWorkGroupOption = option;
  }

  save() {
    if (this.mappingForm.invalid) {
      this.mappingForm.markAllAsTouched();
      this.utilityService.showError(this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.'));
      return;
    }

    const formValue = this.mappingForm.getRawValue();
    const payload = { workGroupId: formValue.workGroupId };

    if (this.isEditMode && this.mappingId) {
      this.mappingService.update(this.mappingId, payload).subscribe({
        next: () => {
          this.cancel();
        }
      });
    } else {
      this.mappingService.create(payload).subscribe({
        next: () => {
          this.cancel();
        }
      });
    }
  }

  cancel() {
    this.router.navigateByUrl(this.returnUrl);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
