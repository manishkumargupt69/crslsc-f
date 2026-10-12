import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, ViewEncapsulation, OnDestroy, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { DropdownModule } from 'primeng/dropdown';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { CheckboxModule } from 'primeng/checkbox';
import { environment } from 'src/environment/environment';
import { ConfigService } from '../../config.service';
import { Subject, takeUntil } from 'rxjs';
import { COMPONENT_ENDPOINTS } from '@/apiEndPoint';
import { GlobalService } from '@/pages/masterData/global/global.service';

@Component({
  selector: 'app-process-level-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    DropdownModule,
    CheckboxModule,
    LazyDropdownComponent],
  templateUrl: './process-level-form.component.html',
  styleUrl: './process-level-form.component.scss',
  encapsulation: ViewEncapsulation.None
})

export class ProcessLevelFormComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();
  private isPopulating = false;
  private processLevelId: string | null = null;

  editForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  
  selectedModuleOption: any = null;
  selectedSubModuleOption: any = null;
  selectedComponentOption: any = null;
  get processScopeOptions(): any[] {
    return [
      { label: this.t('label.company', 'Company'), value: 'Company' },
      { label: this.t('label.moduleName', 'Module'), value: 'Module' }
    ];
  }

  selectedModuleId: string | null = null;
  selectedSubModuleId: string | null = null;

  // API endpoints
  endpoints: any = {
    component: COMPONENT_ENDPOINTS.GET_ALL
  };

  get modulePayload() {
    return {
      sortBy: 'componentName',
      sortOrder: 'asc',
      filters: { componentType: 'Module' }
    };
  }

  get subModulePayload() {
    return {
      sortBy: 'componentName',
      sortOrder: 'asc',
      filters: this.selectedModuleId ? { componentType: 'Sub-Module', parentId: this.selectedModuleId } : { componentType: 'Sub-Module', parentId: '' }
    };
  }

  get componentPayload() {
    return {
      sortBy: 'componentName',
      sortOrder: 'asc',
      filters: this.selectedSubModuleId ? { componentType: 'Component', parentId: this.selectedSubModuleId } : { componentType: 'Component', parentId: '' }
    };
  }

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private activatedRoute: ActivatedRoute,
    private http: HttpClient,
    private globalService: GlobalService,
    private configService: ConfigService
  ) { }

  ngOnInit(): void {
    this.initializeForm();
    const state = window.history.state;

    if (state && state.row && state.row.id) {
      this.processLevelId = state.row.id;
      this.addEditType = 'Update';
      this.getProcessLevelDetail(state.row.id);
    } else {
      this.addEditType = 'Save';
      this.processLevelId = null;
    }

    if (state && state.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  private initializeForm(): void {
    this.editForm = this.fb.group({
      moduleId: ['', Validators.required],
      subModuleId: ['', Validators.required],
      componentId: [''],
      processScope: ['', Validators.required],
      parameterName: ['', [Validators.required]],
      parameterValue: ['', [Validators.required]],
      impact: ['', Validators.required],
      remark: ['', Validators.required]
    });

    this.editForm.get('moduleId')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((moduleId: string) => {
      this.selectedModuleId = moduleId;
      if (!this.isPopulating) {
        this.editForm.patchValue({ subModuleId: '', componentId: '' }, { emitEvent: false });
      }
    });

    this.editForm.get('subModuleId')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((subModuleId: string) => {
      this.selectedSubModuleId = subModuleId;
      if (!this.isPopulating) {
        this.editForm.patchValue({ componentId: '' }, { emitEvent: false });
      }
    });
  }

  private getProcessLevelDetail(id: string): void {
    if (!id) return;
    this.configService.getProcessDetail(id).subscribe({
      next: (res: any) => {
        const data = res?.data?.data;
        if (data) {
          this.populateFormWithData(data);
        }
      }
    });
  }

  private populateFormWithData(data: any): void {
    this.isPopulating = true;
    this.selectedModuleOption = { id: data.moduleId, componentName: data.moduleName };
    this.selectedSubModuleOption = { id: data.subModuleId, componentName: data.subModuleName };
    this.selectedComponentOption = { id: data.componentId, componentName: data.componentName };
    this.selectedModuleId = data.moduleId;
    this.selectedSubModuleId = data.subModuleId;

    this.editForm.patchValue({
      moduleId: data.moduleId,
      subModuleId: data.subModuleId,
      componentId: data.componentId,
      processScope: data.processScope,
      parameterName: data.parameterName,
      parameterValue: data.parameterValue,
      impact: data.impact,
      remark: data.remark,
    }, { emitEvent: false });

    this.isPopulating = false;
    this.selectedModuleId = data.moduleId;
  }


  onSubmit(): void {
    if (this.editForm.valid) {
      this.onUpdateProcessLevel();
    }
  }

  onCancel(): void {
    this.router.navigateByUrl('/master/config/master-configs');
  }

  private onUpdateProcessLevel(): void {
    if (!this.editForm.valid) return;

    const payload = {
      moduleId: this.editForm.value.moduleId,
      subModuleId: this.editForm.value.subModuleId,
      componentId: this.editForm.value.componentId,
      processScope: this.editForm.value.processScope,
      parameterName: this.editForm.value.parameterName,
      parameterValue: this.editForm.value.parameterValue,
      impact: this.editForm.value.impact,
      remark: this.editForm.value.remark
    };

    if (this.processLevelId) {
      this.configService.updateProcessLevel(this.processLevelId, payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: any) => {
            this.router.navigateByUrl('/master/config/master-configs');
          },
          error: () => {
          }
        });
    } else {
      this.configService.addProcessLevel(payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.router.navigateByUrl('/master/config/master-configs');
          },
          error: () => {
          }
        });
    }
  }

  resetForm(): void {
    this.editForm.reset({
      moduleId: '',
      subModuleId: '',
      componentId: '',
      processScope: '',
      parameterName: '',
      parameterValue: '',
      impact: '',
      remark: ''
    });
    this.selectedModuleId = null;
    this.selectedSubModuleId = null;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}



