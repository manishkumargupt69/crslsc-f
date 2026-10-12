import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import { CheckboxModule } from 'primeng/checkbox';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { ProcessService } from '../process.service';
import { DEPARTMENT_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-process-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InputTextModule, ButtonModule, CheckboxModule, LazyDropdownComponent],
  templateUrl: './process-form.component.html',
  styleUrl: './process-form.component.scss',
  encapsulation: ViewEncapsulation.None
})

export class ProcessFormComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private utilityService = new UtilityService();
  editForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  tabularFieldData: { [key: string]: any[] } = {};
  isReadOnly = false;
  selectedDepartmentOption: any = null;
  departmentEndpoint = DEPARTMENT_ENDPOINTS.GET_ALL;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private processService: ProcessService
  ) { }

  ngOnInit(): void {
    this.editForm = this.fb.group({
      name: ['', Validators.required],
      departmentId: ['', Validators.required],
      description: ['', Validators.required]
    });
    const state = window.history.state;
    if (state && state.row) {
      this.addEditType = 'Update';
      this.getProcessDetails(state.row.id);
    } else {
      this.addEditType = 'Save';
    }
    if (state && state.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  get departmentPayload(): any {
    return { sortBy: 'nameCode', sortOrder: 'asc' };
  }

  getProcessDetails(id: string): void {
    const payload = {
      include: {
        department: { select: { id: true, nameCode: true } }
      }
    };

    this.processService.detailProcess(id, payload).subscribe((res: any) => {
      const data = res?.data?.data || res?.data || {};
      this.patchFormWithInitialValue(data);
    });
  }

  patchFormWithInitialValue(initialValue: any): void {
    if (!initialValue) return;

    this.selectedDepartmentOption = initialValue.department
      ? { ...initialValue.department, id: initialValue.departmentId || initialValue.department.id }
      : null;

    this.editForm.patchValue({
      name: initialValue.name || '',
      departmentId: initialValue.departmentId || initialValue.department?.id || null,
      description: initialValue.description || ''
    }, { emitEvent: false });

    this.editForm.updateValueAndValidity();
  }

  onSubmit() {
    if (this.editForm.valid) {
      this.onUpdateProcess();
    }
  }

  onCancel() {
    this.router.navigate(['/masterData/operation/process']);
  }

  onReset(): void {
    this.editForm.reset({
      name: '',
      departmentId: null,
      description: ''
    });
    this.selectedDepartmentOption = null;
  }

  onUpdateProcess() {
    if (this.editForm.valid) {
      const id = window?.history?.state?.row?.id;
      const data = {
        name: this.editForm.value.name,
        departmentId: this.editForm.value.departmentId,
        description: this.editForm.value.description
      };
      if (id) {
        this.processService.updateProcess(id, data).subscribe({
          next: () => {
            this.router.navigate(['/masterData/operation/process']);
          }
        });
      } else {
        this.processService.addProcess(data).subscribe({
          next: () => {
            this.router.navigate(['/masterData/operation/process']);
          }
        });
      }
    }
  }

  onDepartmentValueChange(departmentId: any): void {
    this.editForm.get('departmentId')?.setValue(departmentId);
  }

  onDepartmentSelect(option: any): void {
    this.selectedDepartmentOption = option;
  }

}




