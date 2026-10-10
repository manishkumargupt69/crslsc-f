import { Component, OnInit, OnDestroy, inject, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule, AbstractControl } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';

import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { MultiSelectModule } from 'primeng/multiselect';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

import { TranslationService } from '@/core/i18n/translation.service';
import { ApiClientService } from '@/core/api/api-client.service';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SkillService } from './skill.service';

@Component({
  selector: 'app-skill-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    MultiSelectModule,
    LazyDropdownComponent,
    ConfirmDialogModule
  ],
  providers: [ConfirmationService],
  templateUrl: './skill-form.component.html',
  styleUrl: './skill.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class SkillFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly skillService = inject(SkillService);
  private readonly apiClient = inject(ApiClientService);
  private readonly utilityService = inject(UtilityService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly translationService = inject(TranslationService);

  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly destroy$ = new Subject<void>();
  private readonly skillSetSearch$ = new Subject<string>();

  editForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  isPopulating = false;

  initialValue: any = {};
  returnUrl = '/master/skill';
  selectedWorkGroupOption: any = null;

  skillSetOptions: any[] = [];
  skillSetCache = new Map<string, any>();
  workGroupPayload = {
    sortBy: 'description',
    sortOrder: 'asc',
    select: {
      id: true,
      description: true,
      itemWorkGroup: {
        select: { id: true, codeValue: true }
      }
    }
  };

  workSubGroupPayload: any = {};

  // Transform options from itemWorkGroup/search-itemWorkGroup to set displays
  workGroupResponseTransform = (res: any) => {
    const data = res?.data?.data || res?.data || res || [];
    if (Array.isArray(data)) {
      data.forEach((item: any) => {
        item.displayLabel = item.itemWorkGroup?.codeValue || item.description || '';
      });
    }
    return data;
  };

  // Transform options from itemWorkSubGroup/search-itemWorkSubGroup
  workSubGroupResponseTransform = (res: any) => {
    const data = res?.data?.data || res?.data || res || [];
    if (Array.isArray(data)) {
      data.forEach((item: any) => {
        item.codeValue = item.itemWorkSubGroup?.codeValue || '';
      });
    }
    return data;
  };

  constructor() {
    const navigation = this.router.getCurrentNavigation();
    const info = navigation?.extras?.info || history.state?.info;
    if (info) {
      this.initialValue = info.initialValue || {};
      this.returnUrl = info.returnUrl || '/master/skill';
      this.viewOnly = !!info.viewOnly;
    } else {
      this.initialValue = history.state?.row || {};
      this.returnUrl = '/master/skill';
      this.viewOnly = !!history.state?.viewOnly;
    }
  }

  set viewOnly(val: boolean) {
    this.isReadOnly = val;
  }

  ngOnInit(): void {
    this.initForm();
    this.loadSkillSetOptions();

    // Set up debounced search for skillSets
    this.skillSetSearch$
      .pipe(
        debounceTime(400),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(searchTerm => {
        this.loadSkillSetOptions(searchTerm);
      });

    // Set up workSubGroup payload dependency
    this.editForm.get('workGroupId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(workGroupId => {
        this.updateWorkSubGroupPayload(workGroupId);
      });

    if (this.initialValue?.id) {
      this.addEditType = 'Update';
      this.loadSkillDetails(this.initialValue.id);
    } else {
      this.addEditType = 'Save';
    }

    if (this.isReadOnly) {
      this.editForm.disable({ emitEvent: false });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  initForm(): void {
    this.editForm = this.fb.group({
      workGroupId: [null, Validators.required],
      details: this.fb.array([], Validators.required)
    });
  }

  get detailsArray(): FormArray {
    return this.editForm.get('details') as FormArray;
  }

  updateWorkSubGroupPayload(workGroupId: string): void {
    this.workSubGroupPayload = {
      page: 0,
      limit: 100,
      sortOrder: 'asc',
      sortBy: "itemWorkSubGroup.codeValue",
      select: {
        id: true,
        itemWorkSubGroup: {
          select: {
            id: true,
            codeValue: true
          }
        }
      },
      filters: workGroupId ? { itemWorkGroupMasterId: workGroupId } : {}
    };
  }

  loadSkillSetOptions(searchTerm: string = ''): void {
    const payload = {
      filters: {
        codeType: 'SkillSet',
        ...(searchTerm ? { codeValue: { contains: searchTerm } } : {})
      },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    };
    this.apiClient.post<any>('quick/search-generalCode', payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          const items = res?.data?.data || res?.data || res || [];
          // Update cache with fetched items
          if (Array.isArray(items)) {
            items.forEach((item: any) => {
              if (item.id) {
                this.skillSetCache.set(item.id, item);
              }
            });
          }

          // Gather all selected IDs from the form array details
          const selectedIds = new Set<string>();
          if (this.editForm) {
            const detailsValue = this.detailsArray.getRawValue() || [];
            detailsValue.forEach((detail: any) => {
              if (Array.isArray(detail.skillSets)) {
                detail.skillSets.forEach((id: string) => selectedIds.add(id));
              }
            });
          }

          // Merge currently selected options from cache into option list if they are missing
          const merged = [...items];
          selectedIds.forEach((id: string) => {
            if (!merged.some(m => m.id === id)) {
              const cached = this.skillSetCache.get(id);
              if (cached) {
                merged.push(cached);
              }
            }
          });

          this.skillSetOptions = merged;
        },
        error: (err) => {
          console.error('Error fetching skill set options', err);
        }
      });
  }

  onSkillSetFilter(event: any): void {
    const searchTerm = event?.filter || '';
    if (searchTerm && searchTerm.length > 0 && searchTerm.length < 2) {
      return;
    }
    this.skillSetSearch$.next(searchTerm);
  }

  loadSkillDetails(id: string): void {
    this.isPopulating = true;
    this.skillService.getSkillDetails(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          const data = res?.data?.data || res?.data;
          if (data) {
            // Set work group option display
            if (data.workGroup) {
              this.selectedWorkGroupOption = {
                id: data.workGroup.id,
                displayLabel: data.workGroup?.itemWorkGroup?.codeValue || ''
              };
            }

            this.editForm.patchValue({
              workGroupId: data.workGroupId || data.workGroup?.id
            }, { emitEvent: true });

            // Clear details array and populate
            this.detailsArray.clear();
            if (Array.isArray(data.details)) {
              data.details.forEach((detail: any) => {
                const subGroup = detail.workSubGroup;

                // Cache detail skillSets so their labels are preserved in the multi-select
                if (Array.isArray(detail.skillSets)) {
                  detail.skillSets.forEach((ss: any) => {
                    const skillSetObj = ss.skillSet || ss;
                    if (skillSetObj && skillSetObj.id) {
                      this.skillSetCache.set(skillSetObj.id, {
                        id: skillSetObj.id,
                        codeValue: skillSetObj.codeValue || '',
                        codeType: skillSetObj.codeType || 'SkillSet'
                      });
                    }
                  });
                }

                const skillSetsMapped = Array.isArray(detail.skillSets)
                  ? detail.skillSets.map((ss: any) => ss.skillSetId || ss.id)
                  : [];

                const row = this.fb.group({
                  id: [detail.id || null],
                  workSubGroupId: [subGroup?.id || null, Validators.required],
                  selectedWorkSubGroupData: [subGroup ? {
                    id: subGroup.id,
                    codeValue: subGroup.itemWorkSubGroup?.codeValue || ''
                  } : null],
                  skillDescription: [detail.skillDescription || '', Validators.required],
                  skillSets: [skillSetsMapped, Validators.required]
                });

                if (this.isReadOnly) {
                  row.disable({ emitEvent: false });
                }

                this.detailsArray.push(row);
              });
            }
          }
          this.isPopulating = false;
        },
        error: (err) => {
          this.isPopulating = false;
          this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadSkillDetails', 'Failed to load skill details'));
        }
      });
  }

  onWorkGroupChange(value: any): void {
    this.editForm.get('workGroupId')?.setValue(value);
    // Clear detail rows on workGroupId change as they depend on it
    if (!this.isPopulating && this.detailsArray.length > 0) {
      this.detailsArray.clear();
    }
  }

  onWorkGroupSelect(event: any): void {
    this.selectedWorkGroupOption = event;
  }

  onWorkSubGroupSelect(row: AbstractControl, event: any): void {
    row.get('selectedWorkSubGroupData')?.setValue(event);
  }

  addDetailRow(): void {
    const row = this.fb.group({
      id: [null],
      workSubGroupId: [null, Validators.required],
      selectedWorkSubGroupData: [null],
      skillDescription: ['', Validators.required],
      skillSets: [[], Validators.required]
    });

    if (this.isReadOnly) {
      row.disable({ emitEvent: false });
    }

    this.detailsArray.push(row);
  }

  confirmDeleteDetailRow(index: number): void {
    this.confirmationService.confirm({
      message: this.t('dialogs.deleteRowConfirmation', 'Are you sure you want to delete this row?'),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.detailsArray.removeAt(index);
        this.editForm.markAsDirty();
      }
    });
  }

  getFormTitle(): string {
    if (this.isReadOnly) {
      return this.t('label.viewSkill', 'View Skill');
    }
    return this.addEditType === 'Save'
      ? this.t('label.addSkill', 'Add Skill')
      : this.t('label.editSkill', 'Edit Skill');
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  resetForm(): void {
    this.editForm.reset();
    this.selectedWorkGroupOption = null;
    this.detailsArray.clear();

    if (this.initialValue?.id) {
      this.loadSkillDetails(this.initialValue.id);
    }
  }

  onSubmit(): void {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    const formValue = this.editForm.getRawValue();

    // Map payload into relational shape
    const payload = {
      workGroupId: formValue.workGroupId,
      details: formValue.details.map((detail: any) => ({
        ...(detail.id ? { id: detail.id } : {}),
        workSubGroupId: detail.workSubGroupId,
        skillDescription: detail.skillDescription,
        skillSets: detail.skillSets.map((id: string) => ({ skillSetId: id }))
      }))
    };

    if (this.initialValue?.id) {
      this.skillService.updateSkill(this.initialValue.id, payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res) => {
            this.utilityService.showSuccess(res?.message || this.t('errorMessages.skillUpdatedSuccess', 'Skill updated successfully'));
            this.router.navigateByUrl(this.returnUrl);
          },
          error: (err) => {
            this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateSkill', 'Failed to update skill'));
          }
        });
    } else {
      this.skillService.addSkill(payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res) => {
            this.utilityService.showSuccess(res?.message || this.t('errorMessages.skillCreatedSuccess', 'Skill created successfully'));
            this.router.navigateByUrl(this.returnUrl);
          },
          error: (err) => {
            this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToCreateSkill', 'Failed to create skill'));
          }
        });
    }
  }
}
