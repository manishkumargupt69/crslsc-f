import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { InputTextModule } from 'primeng/inputtext';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from 'src/environment/environment';
import { UtilityService } from 'src/app/layout/service/utility.service';

@Component({
  selector: 'app-table-setting-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    TextareaModule,
    InputTextModule],
  templateUrl: './table-setting-form.component.html',
  styleUrl: './table-setting-form.component.scss'
})

export class TableSettingFormComponent {
readonly translationService = inject(TranslationService);
readonly t = this.translationService.translate.bind(this.translationService);
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private utilityService = inject(UtilityService);
  private router = inject(Router);

  form!: FormGroup;
  jsonError: string = '';
  isSubmitting = false;

  ngOnInit(): void {
    this.form = this.fb.group({
      tableName: ['', Validators.required],
      settings: ['', Validators.required]
    });

    // Live JSON validation jab bhi settings change ho
    this.form.get('settings')?.valueChanges.subscribe(() => {
      this.validateJson();
    });
  }

  // JSON validate karo — error message set karo
  validateJson(): boolean {
    const raw = this.form.get('settings')?.value?.trim();
    if (!raw) {
      this.jsonError = '';
      return false;
    }
    try {
      JSON.parse(raw);
      this.jsonError = '';
      return true;
    } catch (e: any) {
      this.jsonError = this.t('errorMessages.invalidJsonFormat', 'Invalid JSON — please check the format.');
      return false;
    }
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (!this.validateJson()) {
      this.utilityService.showWarn(this.t('errorMessages.enterValidJsonInSettings', 'Please enter valid JSON in settings field.'));
      return;
    }

    const raw = this.form.get('settings')?.value?.trim();
    let parsedSettings: any;

    try {
      parsedSettings = JSON.parse(raw);
    } catch {
      this.utilityService.showWarn(this.t('errorMessages.invalidJsonFormat', 'Invalid JSON format.'));
      return;
    }

    // Payload mein settings object as-is bhejo — string nahi
    const payload = {
      tableName: this.form.get('tableName')?.value?.trim(),
      settings: parsedSettings  // ✅ object, string nahi
    };

    this.isSubmitting = true;
    this.http.post<any>(
      `${environment.baseUrls.api}tableSetting/save-tableSetting`,
      payload
    ).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.router.navigate(['/master/config/master-configs']);
      },
      error: () => {
        this.isSubmitting = false;
      }
    });
  }

  onReset(): void {
    this.form.reset();
    this.jsonError = '';
  }

  onCancel(): void {
    this.router.navigate(['/master/config/master-configs']);
  }

  // Pretty print karo JSON — user ke liye readable format
  formatJson(): void {
    const raw = this.form.get('settings')?.value?.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      this.form.get('settings')?.setValue(
        JSON.stringify(parsed, null, 2),
        { emitEvent: false }
      );
      this.jsonError = '';
    } catch {
      this.jsonError = this.t('errorMessages.cannotFormatInvalidJson', 'Cannot format — invalid JSON.');
    }
  }
}




