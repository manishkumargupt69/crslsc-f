import { Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { OemService } from '../oem.service';

@Component({
  selector: 'app-oem-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule
  ],
  templateUrl: './oem-form.component.html',
  styleUrl: './oem-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class OemFormComponent implements OnInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  editForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private oemService: OemService,
    private utilityService: UtilityService
  ) { }

  ngOnInit(): void {
    this.editForm = this.fb.group({
      name: ['', [Validators.required, Validators.pattern(/^.{2,100}$/)]]
    });

    const state = window.history.state;
    if (state?.row?.id) {
      this.addEditType = 'Update';
      this.getOemDetails(state.row.id);
    }
    if (state?.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  getOemDetails(id: string): void {
    this.oemService.detailOem(id).subscribe((res: any) => {
      const data = res?.data?.data || res?.data || {};
      this.patchFormWithInitialValue(data);
    });
  }

  patchFormWithInitialValue(initialValue: any): void {
    if (!initialValue) {
      return;
    }

    this.editForm.patchValue(
      {
        name: initialValue.name || ''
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
    this.router.navigate(['/masterData/inventory/oem']);
  }

  onReset(): void {
    this.editForm.reset({
      name: ''
    });
  }

  onSaveOrUpdate() {
    if (!this.editForm.valid) {
      this.editForm.markAllAsTouched();
      return;
    }

    const id = window?.history?.state?.row?.id;
    const data = {
      name: this.editForm.value.name
    };

    if (id) {
      this.oemService.updateOem(id, data).subscribe({
        next: () => {
          this.router.navigate(['/masterData/inventory/oem']);
        }
      });
      return;
    }

    this.oemService.addOem(data).subscribe({
      next: () => {
        this.router.navigate(['/masterData/inventory/oem']);
      }
    });
  }
}
