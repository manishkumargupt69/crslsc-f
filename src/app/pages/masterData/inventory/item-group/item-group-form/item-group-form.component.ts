import { Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { Textarea } from 'primeng/inputtextarea';
import { TranslationService } from '@/core/i18n/translation.service';
import { ItemGroupService } from '../itemGroup.service';
import { DEPARTMENT_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-item-group-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    Textarea,
    ButtonModule,
    LazyDropdownComponent
  ],
  templateUrl: './item-group-form.component.html',
  styleUrl: './item-group-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class ItemGroupFormComponent implements OnInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  editForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  selectedDepartmentOption: any = null;
  departmentEndpoint = DEPARTMENT_ENDPOINTS.GET_ALL;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private itemGroupService: ItemGroupService,
    private utilityService: UtilityService
  ) { }

  ngOnInit(): void {
    this.editForm = this.fb.group({
      itemGroupName: ['', [Validators.required, Validators.pattern(/^.{2,100}$/)]],
      departmentId: [null, Validators.required],
      description: ['', [Validators.maxLength(500)]]
    });

    const state = window.history.state;
    if (state?.row?.id) {
      this.addEditType = 'Update';
      this.getItemGroupDetails(state.row.id);
    }
    if (state?.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  getItemGroupDetails(id: string): void {
    const payload = {
      include: {
        department: { select: { id: true, nameCode: true } }
      }
    };
    this.itemGroupService.detailItemGroup(id, payload).subscribe((res: any) => {
      const data = res?.data?.data || res?.data || {};
      this.patchFormWithInitialValue(data);
    });
  }

  get departmentPayload(): any {
    return { sortBy: 'nameCode', sortOrder: 'asc' };
  }

  patchFormWithInitialValue(initialValue: any): void {
    if (!initialValue) {
      return;
    }

    this.selectedDepartmentOption = initialValue.department
      ? { ...initialValue.department, id: initialValue.departmentId || initialValue.department.id }
      : null;

    this.editForm.patchValue(
      {
        itemGroupName: initialValue.itemGroupName || initialValue.name || '',
        departmentId: initialValue.departmentId || initialValue.department?.id || null,
        description: initialValue.description || ''
      },
      { emitEvent: false }
    );
  }

  onSubmit() {
    if (this.editForm.valid) {
      this.onSaveOrUpdate();
    }
  }

  onCancel() {
    this.router.navigate(['/masterData/inventory/item-group']);
  }

  onReset(): void {
    this.editForm.reset({
      itemGroupName: '',
      departmentId: null,
      description: ''
    });
    this.selectedDepartmentOption = null;
  }

  onSaveOrUpdate() {
    if (!this.editForm.valid) {
      this.editForm.markAllAsTouched();
      return;
    }

    const id = window?.history?.state?.row?.id;
    const data = {
      itemGroupName: this.editForm.value.itemGroupName,
      departmentId: this.editForm.value.departmentId,
      description: this.editForm.value.description
    };

    if (id) {
      this.itemGroupService.updateItemGroup(id, data).subscribe({
        next: () => {
          this.router.navigate(['/masterData/inventory/item-group']);
        }
      });
      return;
    }

    this.itemGroupService.addItemGroup(data).subscribe({
      next: () => {
        this.router.navigate(['/masterData/inventory/item-group']);
      }
    });
  }

  onDepartmentValueChange(departmentId: any): void {
    this.editForm.get('departmentId')?.setValue(departmentId);
  }

  onDepartmentSelect(option: any): void {
    this.selectedDepartmentOption = option;
  }

}
