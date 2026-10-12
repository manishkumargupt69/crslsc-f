import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import type { ColDef } from 'ag-grid-community';
import { Subject, takeUntil } from 'rxjs';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { InspectionFormResponseItem, InspectionFormSearchResponse } from './questionnaire-form.model';
import { QuestionnaireFormService } from './questionnaire-form.service';
import { DynamicFormConfig } from '../form-config/form-config.model';
import { FormConfigRenderComponent } from '../form-config/form-config-render.component';

@Component({
  selector: 'app-questionnaire-form',
  standalone: true,
  providers: [ConfirmationService],
  imports: [CommonModule, MasterListComponent, ConfirmDialogModule, DialogModule, FormConfigRenderComponent],
  templateUrl: './questionnaire-form.component.html',
  styleUrl: './questionnaire-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class QuestionnaireFormComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly questionnaireFormService = inject(QuestionnaireFormService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly destroy$ = new Subject<void>();

  rowData: InspectionFormResponseItem[] = [];
  totalItems = 0;
  lastPayload = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '', filters: undefined as object | undefined };
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';
  showViewDialog = false;
  selectedInspection: InspectionFormResponseItem | null = null;
  selectedFormConfig: DynamicFormConfig | null = null;
  selectedInitialAnswers: Record<string, string | string[] | Date | null> | null = null;
  lastSelectedRows: InspectionFormResponseItem[] = [];

  columnDefs: ColDef[] = [];

  defaultColDef: ColDef = {
    resizable: true,
    editable: false,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  exportFn = (payload: object) => this.questionnaireFormService.search(this.buildPayload(payload));

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || 'Master';
        this.componentName = sessionStorage.getItem('currentComponent') || 'Questionnaire Form';
      }
      this.setToolbarPermissions();
    });

    this.getData();
  }

  buildPayload(extra: object = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { documentId: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      include: {
        inspectionFormConfig: {
          select: {
            heading: true,
            title: true,
            module: { select: { componentName: true } },
            subModule: { select: { componentName: true } },
            component: { select: { componentName: true } },
            status: { select: { codeValue: true, id: true } }
          }
        },
        status: { select: { codeValue: true } },
        questionaryConfig: {
          select: {
            heading: true,
            headingHi: true,
            title: true,
            titleHi: true,
            formId: true,
            sections: true,
            sectionsHi: true,
            module: { select: { componentName: true } },
            subModule: { select: { componentName: true } },
            component: { select: { componentName: true } },
            status: { select: { codeValue: true, id: true } }
          }
        }
      },
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra
    };
  }

  onTablePayload(payload: Partial<typeof this.lastPayload>): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData();
  }

  onSelectionChange(row: InspectionFormResponseItem | InspectionFormResponseItem[] | null): void {
    this.lastSelectedRows = Array.isArray(row) ? row : row ? [row] : [];
  }

  viewData(row: InspectionFormResponseItem | InspectionFormResponseItem[] | null): void {
    const selected = this.getSingleRow(row);
    if (!selected) {
      this.getData();
      return;
    }

    this.selectedInspection = selected;
    this.selectedFormConfig = this.mapRenderConfig(selected);
    this.selectedInitialAnswers = this.mapInitialAnswers(selected);

    if (!this.selectedFormConfig) {
      this.utilityService.showWarn(this.t('errorMessages.inspectionResponseDataNotAvailable', 'Inspection response data is not available for view.'));
      return;
    }

    this.showViewDialog = true;
  }

  closeViewDialog(): void {
    this.showViewDialog = false;
    this.selectedInspection = null;
    this.selectedFormConfig = null;
    this.selectedInitialAnswers = null;
  }

  confirmDelete(items: string[] | string | InspectionFormResponseItem[] | InspectionFormResponseItem): void {
    const idArray = Array.isArray(items)
      ? items.map((item) => typeof item === 'string' ? item : item?.id).filter((id): id is string => !!id)
      : typeof items === 'string'
        ? [items]
        : items?.id
          ? [items.id]
          : [];

    if (!idArray.length) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
      );
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        'Are you sure you want to delete {count} record(s)?',
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.questionnaireFormService.delete(idArray).pipe(takeUntil(this.destroy$)).subscribe({
          next: () => {
            this.getData();
          },
          error: (error) => {
            console.error('Delete questionnaire form error:', error);
          }
        });
      }
    });
  }

  private setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read') || !permissions.length;
    this.showDelete = permissions.includes('delete') || !permissions.length;
  }

  private getData(): void {
    this.questionnaireFormService.search(this.buildPayload()).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: InspectionFormSearchResponse) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      },
      error: (error) => {
        this.utilityService.showError(error?.error?.message || error?.message);
      }
    });
  }

  private getSingleRow(row: InspectionFormResponseItem | InspectionFormResponseItem[] | null): InspectionFormResponseItem | null {
    return Array.isArray(row) ? row[0] ?? null : row ?? null;
  }

  private mapInitialAnswers(detail: InspectionFormResponseItem): Record<string, string | string[] | Date | null> {
    const answers: Record<string, string | string[] | Date | null> = {};

    if (detail?.inspectionDate) {
      answers['inspectionDate'] = detail.inspectionDate;
    }

    const responsesArray = Array.isArray(detail.responses) ? detail.responses : [];
    responsesArray.forEach((section) => {
      (section.questions || []).forEach((question) => {
        const controlName = `question_${question.questionId}`;
        const answer = question.answer;
        if (Array.isArray(answer)) {
          answers[controlName] = answer;
        } else {
          answers[controlName] = answer as string | null;
        }
      });
    });

    return answers;
  }

  private mapRenderConfig(detail: InspectionFormResponseItem): DynamicFormConfig | null {
    const config = detail.questionaryConfig || detail.inspectionFormConfig;
    if (!config) {
      return null;
    }

    const responsesArray = Array.isArray(detail.responses) ? detail.responses : [];

    if (responsesArray.length > 0) {
      return {
        id: detail.inspectionFormConfigId,
        formId: detail.inspectionFormConfigId,
        heading: config.heading || '',
        headingHi: config.headingHi,
        title: config.title || '',
        titleHi: config.titleHi,
        moduleId: '',
        subModuleId: '',
        componentId: '',
        inspectionDate: !!detail.inspectionDate,
        sectionsHi: config.sectionsHi,
        sections: responsesArray.map((section, sectionIndex) => ({
          id: section.sectionId || sectionIndex + 1,
          title: section.sectionTitle,
          questions: (section.questions || []).map((question, questionIndex) => ({
            id: question.questionId || questionIndex + 1,
            question: question.question,
            fieldType: (question.fieldType as any) || 'text',
            mandatory: !!question.mandatory,
            photoRequired: !!question.photoRequired,
            options: Array.isArray(question.answer)
              ? question.answer.map((option) => String(option))
              : typeof question.answer === 'string' && question.answer
                ? [question.answer]
                : []
          }))
        }))
      };
    } else {
      const sections = Array.isArray(config.sections) ? config.sections : [];
      return {
        id: config.id || detail.inspectionFormConfigId,
        formId: config.formId || detail.inspectionFormConfigId,
        heading: config.heading || '',
        headingHi: config.headingHi,
        title: config.title || '',
        titleHi: config.titleHi,
        moduleId: config.moduleId || '',
        subModuleId: config.subModuleId || '',
        componentId: config.componentId || '',
        inspectionDate: !!config.inspectionDate,
        sectionsHi: config.sectionsHi,
        sections: sections.map((section: any, sectionIndex: number) => ({
          id: section.id || sectionIndex + 1,
          title: section.title,
          questions: (section.questions || []).map((question: any, questionIndex: number) => ({
            id: question.id || questionIndex + 1,
            question: question.question,
            fieldType: question.fieldType || 'text',
            mandatory: !!question.mandatory,
            photoRequired: !!question.photoRequired,
            options: Array.isArray(question.options) ? question.options : []
          }))
        }))
      };
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}



