import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { Subject, takeUntil } from 'rxjs';
import { COMPONENT_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { FormFieldComponent } from '@/shared/components/form-field/form-field.component';
import { FormShellComponent } from '@/shared/components/form-shell/form-shell.component';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { ConfigService } from '../../../services/config.service';

@Component({
  selector: 'app-process-level-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    InputTextModule,
    SelectModule,
    ButtonModule,
  ],
  templateUrl: './process-level-form.component.html',
  styleUrl: './process-level-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProcessLevelFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly apiClient = inject(ApiClientService);
  private readonly configService = inject(ConfigService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  editForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  isSubmitting = false;
  processLevelId: string | null = null;

  moduleOptions: Array<{ label: string; value: string }> = [];
  subModuleOptions: Array<{ label: string; value: string }> = [];
  componentOptions: Array<{ label: string; value: string }> = [];

  readonly processScopeOptions = [
    { label: 'Company', value: 'Company' },
    { label: 'Module', value: 'Module' },
  ];

  ngOnInit(): void {
    this.initializeForm();
    this.loadModules();

    const routeId = this.route.snapshot.paramMap.get('id');
    const state = window.history.state;
    const targetId = routeId ? parseInt(routeId, 10) : (state?.row?.id || null);

    if (targetId) {
      this.processLevelId = targetId;
      this.addEditType = 'Update';
      this.getProcessLevelDetail(targetId);
    }

    if (state?.viewOnly || this.route.snapshot.queryParamMap.get('mode') === 'view') {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initializeForm(): void {
    this.editForm = this.fb.group({
      moduleId: ['', Validators.required],
      subModuleId: ['', Validators.required],
      componentId: [''],
      processScope: ['', Validators.required],
      parameterName: ['', Validators.required],
      parameterValue: ['', Validators.required],
      impact: ['', Validators.required],
      remark: ['', Validators.required],
    });

    this.editForm
      .get('moduleId')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((moduleId: string) => {
        this.editForm.patchValue({ subModuleId: '', componentId: '' }, { emitEvent: false });
        if (moduleId) {
          this.loadSubModules(moduleId);
        } else {
          this.subModuleOptions = [];
          this.componentOptions = [];
          this.cdr.markForCheck();
        }
      });

    this.editForm
      .get('subModuleId')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((subModuleId: string) => {
        this.editForm.patchValue({ componentId: '' }, { emitEvent: false });
        if (subModuleId) {
          this.loadComponents(subModuleId);
        } else {
          this.componentOptions = [];
          this.cdr.markForCheck();
        }
      });
  }

  private loadModules(): void {
    this.apiClient
      .post<any>(COMPONENT_ENDPOINTS.GET_ALL, {
        sortBy: 'componentName',
        sortOrder: 'asc',
        filters: { componentType: 'Module' },
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe((res: any) => {
        const data = res?.data?.data || [];
        this.moduleOptions = data.map((item: any) => ({
          label: item.componentName,
          value: item.id,
        }));
        this.cdr.markForCheck();
      });
  }

  private loadSubModules(moduleId: string): void {
    this.apiClient
      .post<any>(COMPONENT_ENDPOINTS.GET_ALL, {
        sortBy: 'componentName',
        sortOrder: 'asc',
        filters: { componentType: 'Sub-Module', parentId: moduleId },
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe((res: any) => {
        const data = res?.data?.data || [];
        this.subModuleOptions = data.map((item: any) => ({
          label: item.componentName,
          value: item.id,
        }));
        this.cdr.markForCheck();
      });
  }

  private loadComponents(subModuleId: string): void {
    this.apiClient
      .post<any>(COMPONENT_ENDPOINTS.GET_ALL, {
        sortBy: 'componentName',
        sortOrder: 'asc',
        filters: { componentType: 'Component', parentId: subModuleId },
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe((res: any) => {
        const data = res?.data?.data || [];
        this.componentOptions = data.map((item: any) => ({
          label: item.componentName,
          value: item.id,
        }));
        this.cdr.markForCheck();
      });
  }

  private getProcessLevelDetail(id: string): void {
    this.configService
      .getProcessDetail(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const data = res?.data?.data;
          if (data) {
            this.editForm.patchValue(
              {
                moduleId: data.moduleId,
                subModuleId: data.subModuleId,
                componentId: data.componentId,
                processScope: data.processScope,
                parameterName: data.parameterName,
                parameterValue: data.parameterValue,
                impact: data.impact,
                remark: data.remark,
              },
              { emitEvent: false },
            );
            if (data.moduleId) this.loadSubModules(data.moduleId);
            if (data.subModuleId) this.loadComponents(data.subModuleId);
            this.cdr.markForCheck();
          }
        },
      });
  }

  onSubmit(): void {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    const payload = this.editForm.getRawValue();
    this.isSubmitting = true;

    const request$ = this.processLevelId
      ? this.configService.updateProcessLevel(this.processLevelId, payload)
      : this.configService.addProcessLevel(payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res?.message || 'Process level saved successfully',
        });
        this.router.navigate([ROUTE_ENDPOINTS.MASTERS.CONFIG.MASTER_CONFIGS], {
          queryParams: { tab: 'process-level' },
        });
      },
      error: (err: any) => {
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to save process level',
        });
        this.cdr.markForCheck();
      },
    });
  }

  onCancel(): void {
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.CONFIG.MASTER_CONFIGS], {
      queryParams: { tab: 'process-level' },
    });
  }
}
