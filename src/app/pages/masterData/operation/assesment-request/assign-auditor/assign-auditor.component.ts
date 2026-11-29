import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges, OnDestroy, ViewEncapsulation, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { OperationService } from '../../operation.service';
import { USER_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-assign-auditor',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    TextareaModule,
    LazyMultiselectDropdownComponent
  ],
  templateUrl: './assign-auditor.component.html',
  styleUrl: './assign-auditor.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class AssignAuditorComponent implements OnChanges, OnDestroy {
  private readonly translationService = inject(TranslationService);
  private readonly operationService = inject(OperationService);
  private readonly utilityService = inject(UtilityService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() visible = false;
  @Input() assessmentId: string | null = null;
  @Input() assessment: any = null;

  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() saved = new EventEmitter<any>();

  readonly userEndpoint = USER_ENDPOINTS.GET_ALL;
  readonly userPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    "filters": {
      "isActive": true,
      "userCompany.userRole.role.roleName": {
        "in": ["LSP Assessor"]
      }
    }
  };

  selectedAuditorIds: string[] = [];
  selectedAuditorsData: any[] = [];
  remarks = '';
  isSaving = false;
  submitted = false;

  get assessmentInfo(): { assessmentNo?: string; serviceName?: string } | null {
    if (!this.assessment) return null;
    return {
      assessmentNo: this.assessment.assessmentNo,
      serviceName: this.assessment.service?.nameCode
    };
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible'] && this.visible) {
      this.resetForm();
      if (this.assessment) {
        if (this.assessment.auditors?.length) {
          this.selectedAuditorIds = this.assessment.auditors.map((a: any) => a.auditorId);
          this.selectedAuditorsData = this.assessment.auditors.map((a: any) => a.auditor);
        }
        this.remarks = this.assessment.remarks;
      }
    }
  }

  closeDialog(): void {
    this.visible = false;
    this.visibleChange.emit(false);
    this.resetForm();
  }

  private resetForm(): void {
    this.selectedAuditorIds = [];
    this.selectedAuditorsData = [];
    this.remarks = '';
    this.submitted = false;
    this.isSaving = false;
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    this.submitted = true;
    if (!this.selectedAuditorIds.length) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneAuditor', 'Please select at least one auditor.')
      );
      return;
    }

    const targetId = this.assessmentId;
    if (!targetId) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToAssign', 'Please select a row to assign.')
      );
      return;
    }

    const payload = {
      auditorIds: this.selectedAuditorIds,
      remarks: this.remarks
    };

    this.isSaving = true;
    this.operationService
      .assignAuditor(targetId, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.isSaving = false;
          this.utilityService.showSuccess(
            res?.message || this.t('info.auditorAssignedSuccess', 'Auditor assigned successfully.')
          );
          this.saved.emit(res);
          this.closeDialog();
        },
        error: (err: any) => {
          this.isSaving = false;
          this.utilityService.showError(
            err?.error?.message || this.t('info.auditorAssignedError', 'Failed to assign Auditor')
          );
          this.cdr.markForCheck();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
