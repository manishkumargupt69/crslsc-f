import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { ChipsModule } from 'primeng/chips';
import { CheckboxModule } from 'primeng/checkbox';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { DocTypeService } from '../doc-type.service';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-doc-type-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    LazyDropdownComponent,
    CheckboxModule,
    ChipsModule
  ],
  templateUrl: './doc-type-form.component.html',
  styleUrl: './doc-type-form.component.scss'
})
export class DocTypeFormComponent {
  private utilityService = new UtilityService();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  editForm!: FormGroup;
  selectedDocumentTypeOption: any = null;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  endpoints = { quickCode: QUICK_CODE_ENDPOINTS.GET_ALL };

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private docTypeService: DocTypeService
  ) {}

  ngOnInit(): void {
    this.editForm = this.fb.group({
      documentTypeId: [null, Validators.required],
      description: [''],
      category: [[], Validators.required]
    });

    const state = window.history.state;
    if (state && state.row) {
      this.addEditType = 'Update';
      this.docTypeService.detailDocType(state.row.id, {
        include: { documentType: { select: { id: true, codeValue: true } } }
      }).subscribe((res: any) => {
        const data = res?.data?.data || {};
        this.editForm.patchValue({
          documentTypeId: data.documentType?.id || null,
          description: data.description || '',
          category: data.category || []
        });
        if (data.documentType) {
          this.selectedDocumentTypeOption = {
            id: data.documentType.id,
            codeValue: data.documentType.codeValue
          };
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

  onSubmit() {
    if (this.editForm.valid) {
      this.onUpdateTripsheet();
    }
  }

  onCancel() {
    this.router.navigate(['/masterData/admin/doc-type']);
  }

  private onUpdateTripsheet() {
    if (this.editForm.valid) {
      const id = window?.history?.state?.row?.id;
      const data = {
        documentTypeId: this.editForm.value.documentTypeId,
        description: this.editForm.value.description,
        category: this.editForm.value.category || []
      };
      if (id) {
        this.docTypeService.updateDocType(id, data).subscribe({
          next: () => {
            this.router.navigate(['/masterData/admin/doc-type']);
          }
        });
      } else {
        this.docTypeService.addDocType(data).subscribe({
          next: () => {
            this.router.navigate(['/masterData/admin/doc-type']);
          }
        });
      }
    }
  }
}
