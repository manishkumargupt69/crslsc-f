import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FORMULA_FIELD_CONFIG } from '@/pages/utility/formula-master.config';
import { FormulaMasterService, type FormulaMasterCreateInput, type FormulaMasterUpdatePatch } from '../formula-master.service';
import { FormulaMasterRecord, FormulaToken } from '../formula-master.models';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { CardModule } from 'primeng/card';
import { TooltipModule } from 'primeng/tooltip';
import { TableModule } from 'primeng/table';
import { UtilityService } from '@/layout/service/utility.service';
import { primeNgModules } from '@/importPrimeNg';

type Mode = 'add' | 'edit';

interface SavedFormulaEntry {
  rateBasis: string;
  type?: string;
  documentTypeId: string;
  documentTypeLabel: string;
  tokens: FormulaToken[];
}

/** Rate token is always the default starting token in every formula */
const RATE_TOKEN: FormulaToken = { type: 'field', value: 'rate', display: 'Rate' };

@Component({
  selector: 'app-formula-master-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [],
  imports: [
    CommonModule,
    primeNgModules,
    ReactiveFormsModule,
    DropdownModule,
    ButtonModule,
    CardModule,
    TooltipModule,
    TableModule],
  templateUrl: './formula-master-form.component.html',
  styleUrl: './formula-master-form.component.scss'
})
export class FormulaMasterFormComponent {
  private readonly route          = inject(ActivatedRoute);
  private readonly router         = inject(Router);
  private readonly fb             = inject(FormBuilder);
  private readonly service        = inject(FormulaMasterService);
  private readonly utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly mode      = signal<Mode>('add');
  readonly recordId  = signal<string | null>(null);

  readonly documentTypeOptions = signal<Array<{ label: string; value: string }>>([]);
  readonly rateBasisOptions    = signal<Array<{ label: string; value: string }>>([]);

  // ── Default formula starts with Rate token ─────────────────────────
  readonly tokens        = signal<FormulaToken[]>([{ ...RATE_TOKEN }]);
  readonly savedFormulas = signal<SavedFormulaEntry[]>([]);
  readonly editingIndex  = signal<number | null>(null);

  // ── Number buffer: digits typed but not yet committed as a token ────
  readonly numberBuffer  = signal<string>('');

  readonly form: FormGroup = this.fb.group({
    documentTypeId: [null, Validators.required],
    rateBasis:      [null, Validators.required],
    type:    [null, Validators.required]
  });

  /** Fields from config — Rate is NOT included here, it's hardcoded separately */
  computableFields: Array<{ key: string; label: string }> = [];

 readonly formulaTypeOptions: Array<{ label: string; value: string }> = [
    { label: 'BUY', value: 'BUY' },
    { label: 'SELL', value: 'SELL' }
  ];

  readonly operatorButtons: Array<{ display: string; value: string }> = [
    { display: '+', value: '+' },
    { display: '-', value: '-' },
    { display: '×', value: '*' },
    { display: '÷', value: '/' }
  ];

  /** Number pad digits 1-9 then 0, plus decimal */
  readonly numberPadButtons: string[] = ['1','2','3','4','5','6','7','8','9','0','.'];

  readonly formulaPreview = computed(() => this.service.toFormulaText(this.tokens()));

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.mode.set('edit');
      this.recordId.set(id);
      this.service.getById(id).subscribe((row) => {
        if (!row) {
          this.utilityService.showWarn(
            this.t('messages.recordNotFound', 'Record not found.')
          );
          this.router.navigate(['/master/formula-master']);
          return;
        }
        this.patchFromRecord(row);
      });
    }

    const state: any = window.history.state;
    if (state?.viewOnly) {
      this.form.disable({ emitEvent: false });
    }

    this.searchDocumentType('');
    this.searchRateBasis('');
  }

  // ── Doc type change ────────────────────────────────────────────────
  onDocTypeChange(event: any) {
    this.tokens.set([{ ...RATE_TOKEN }]);
    this.numberBuffer.set('');
    const docLabel =
      this.documentTypeOptions().find(o => o.value === event.value)?.label ?? '';
    this.computableFields = FORMULA_FIELD_CONFIG[docLabel] || [];
  }

  /** Returns only config fields (Rate is separate/hardcoded in template) */
  getConfigFields(): Array<{ key: string; label: string }> {
    return this.computableFields || [];
  }

  // ── Filter events ──────────────────────────────────────────────────
  onDocumentTypeFilter(event: any) { this.searchDocumentType(event?.filter ?? ''); }
  onRateBasisFilter(event: any)    { this.searchRateBasis(event?.filter ?? '');    }

  // ── Number pad logic ───────────────────────────────────────────────

  /**
   * Append a digit/decimal to the buffer.
   * Guards:
   *  - Only one decimal point allowed
   *  - Cannot start with a second decimal
   */
  appendToNumberBuffer(digit: string) {
    const current = this.numberBuffer();
    if (digit === '.') {
      // Prevent multiple decimals
      if (current.includes('.')) return;
      // Leading decimal → treat as "0."
      if (current === '') {
        this.numberBuffer.set('0.');
        return;
      }
    }
    this.numberBuffer.set(current + digit);
  }

  /**
   * Commit the buffered number as a single token.
   * Clears the buffer after committing.
   */
  commitNumberToken() {
    const buf = this.numberBuffer().trim();
    if (!buf || buf === '.' || buf === '0.') return;
    this.tokens.set([
      ...this.tokens(),
      { type: 'number', value: buf, display: buf }
    ]);
    this.numberBuffer.set('');
  }

  /** Clear only the number buffer (backspace within buffer) */
  bufferBackspace() {
    const buf = this.numberBuffer();
    if (buf.length > 0) {
      this.numberBuffer.set(buf.slice(0, -1));
    }
  }

  // ── Token builders ─────────────────────────────────────────────────
  addRateField() {
    this._flushBuffer();
    this.tokens.set([...this.tokens(), { ...RATE_TOKEN }]);
  }

  addFieldFromConfig(field: { key: string; label: string }) {
    this._flushBuffer();
    this.tokens.set([...this.tokens(), { type: 'field', value: field.key, display: field.label }]);
  }

  addOperatorToken(display: string, value: string) {
    this._flushBuffer();
    this.tokens.set([...this.tokens(), { type: 'operator', value, display }]);
  }

  /** Remove last token; if buffer has content, clear buffer first */
  backspace() {
    if (this.numberBuffer().length > 0) {
      this.bufferBackspace();
      return;
    }
    const next = [...this.tokens()];
    next.pop();
    this.tokens.set(next);
  }

  /** Clear all tokens then restore Rate as default starting token */
  clearTokens() {
    this.tokens.set([{ ...RATE_TOKEN }]);
    this.numberBuffer.set('');
  }

  // ── List management ────────────────────────────────────────────────
  addToList() {
    this._flushBuffer();
    this.form.markAllAsTouched();
    if (this.form.invalid || this.tokens().length === 0) {
      this.utilityService.showWarn(
        this.t(
          'errorMessages.requiredValidation',
          'Please fill all required fields and build a formula.'
        )
      );
      return;
    }

    const docTypeId = this.form.get('documentTypeId')?.value;
    const docLabel  =
      this.documentTypeOptions().find(o => o.value === docTypeId)?.label ?? '';

    const entry: SavedFormulaEntry = {
      rateBasis:         this.form.get('rateBasis')?.value,
      type:       this.form.get('type')?.value,
      documentTypeId:    docTypeId,
      documentTypeLabel: docLabel,
      tokens:            [...this.tokens()]
    };

    const idx = this.editingIndex();
    if (idx !== null) {
      const list = [...this.savedFormulas()];
      list[idx] = entry;
      this.savedFormulas.set(list);
      this.editingIndex.set(null);
    } else {
      this.savedFormulas.set([...this.savedFormulas(), entry]);
    }

    this.tokens.set([{ ...RATE_TOKEN }]);
    this.numberBuffer.set('');
    this.form.reset();
    this.computableFields = [];
  }

  editRow(index: number) {
    const row = this.savedFormulas()[index];
    this.form.patchValue({
      documentTypeId: row.documentTypeId,
      rateBasis:      row.rateBasis,
      type:    row.type
    });
    this.computableFields = FORMULA_FIELD_CONFIG[row.documentTypeLabel] || [];
    this.tokens.set([...row.tokens]);
    this.numberBuffer.set('');
    this.editingIndex.set(index);
  }

  removeRow(index: number) {
    const list = [...this.savedFormulas()];
    list.splice(index, 1);
    this.savedFormulas.set(list);
    if (this.editingIndex() === index) {
      this.editingIndex.set(null);
      this.tokens.set([{ ...RATE_TOKEN }]);
      this.numberBuffer.set('');
      this.form.reset();
      this.computableFields = [];
    }
  }

  // ── Reset all ──────────────────────────────────────────────────────
  clear() {
    this.form.reset();
    this.tokens.set([{ ...RATE_TOKEN }]);
    this.savedFormulas.set([]);
    this.editingIndex.set(null);
    this.computableFields = [];
    this.numberBuffer.set('');
  }

  // ── Bulk save ──────────────────────────────────────────────────────
  saveAll() {
    this._flushBuffer();
    const id = this.recordId();

    if (this.mode() === 'edit' && id) {
      const patch = this.buildUpdatePatch();
      if (!patch) return;

      this.service.update(id, patch).subscribe((res) => {
        if (res) {
          this.utilityService.showSuccess(
            res?.message || this.t('messages.updatedSuccessfully', 'Updated successfully.')
          );
          this.router.navigate(['/master/config/master-configs']);
        } else {
          this.utilityService.showError(this.t('messages.updateFailed', 'Update failed.'));
        }
      });
      return;
    }

    const rows = this.buildCreateRows();
    if (rows.length === 0) {
      this.utilityService.showWarn(
        this.t('messages.noFormulasToSave', 'Please add at least one formula before saving.')
      );
      return;
    }

    this.service.create(rows).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(
          res?.message ||
          this.t('messages.savedSuccessfully', 'Saved successfully.')
        );
        this.router.navigate(['/master/config/master-configs']);
      },
      error: (err: any) => {
        this.utilityService.showError(
          err?.error?.message ||
          this.t('messages.saveFailed', 'Save failed.')
        );
      }
    });
  }

  cancel() {
    this.router.navigate(['/master/config/master-configs']);
  }

  // ── Private helpers ────────────────────────────────────────────────

  /** Auto-commit any pending number buffer before adding other tokens */
  private _flushBuffer() {
    const buf = this.numberBuffer().trim();
    if (buf && buf !== '.' && buf !== '0.') {
      this.tokens.set([
        ...this.tokens(),
        { type: 'number', value: buf, display: buf }
      ]);
      this.numberBuffer.set('');
    }
  }

  private patchFromRecord(row: FormulaMasterRecord) {
    const record: any = Array.isArray(row) ? row[0] : row;
    if (!record) return;

    const entry: SavedFormulaEntry = {
      rateBasis: record.rateBasis,
      documentTypeId: record.documentTypeId,
      type: record.type,
      documentTypeLabel: record.documentTypeLabel ?? '',
      tokens: Array.isArray(record.tokens) && record.tokens.length ? [...record.tokens] : [{ ...RATE_TOKEN }]
    };

    this.form.patchValue({ documentTypeId: entry.documentTypeId, rateBasis: entry.rateBasis, type: entry.type }, { emitEvent: false });
    this.computableFields = FORMULA_FIELD_CONFIG[entry.documentTypeLabel] || [];
    this.tokens.set([...entry.tokens]);
    this.savedFormulas.set([entry]);
  }

  private buildEntryFromForm(): SavedFormulaEntry | null {
    if (this.form.invalid || this.tokens().length === 0) return null;

    const docTypeId = this.form.get('documentTypeId')?.value;
    const docLabel = this.documentTypeOptions().find((o) => o.value === docTypeId)?.label ?? '';

    return {
      rateBasis: this.form.get('rateBasis')?.value,
      documentTypeId: docTypeId,
      type: this.form.get('type')?.value,
      documentTypeLabel: docLabel,
      tokens: [...this.tokens()]
    };
  }

  private toCreateInput(entry: SavedFormulaEntry): FormulaMasterCreateInput {
    return {
      documentTypeId: entry.documentTypeId,
      documentTypeLabel: entry.documentTypeLabel,
      type: entry.type,
      rateBasis: entry.rateBasis,
      tokens: entry.tokens
    } as FormulaMasterCreateInput;
  }

  private buildCreateRows(): FormulaMasterCreateInput[] {
    const list = this.savedFormulas();
    if (list.length > 0) return list.map((e) => this.toCreateInput(e));

    const single = this.buildEntryFromForm();
    if (!single) this.form.markAllAsTouched();
    return single ? [this.toCreateInput(single)] : [];
  }

  private buildUpdatePatch(): FormulaMasterUpdatePatch | null {
    const fromForm = this.buildEntryFromForm();
    const source = fromForm ?? this.savedFormulas()[0];
    if (!source) {
      this.form.markAllAsTouched();
      this.utilityService.showWarn(
        this.t(
          'errorMessages.requiredValidation',
          'Please fill all required fields and build a formula.'
        )
      );
      return null;
    }

    return {
      documentTypeId: source.documentTypeId,
      rateBasis: source.rateBasis,
      type: source.type,
      tokens: source.tokens
    } as FormulaMasterUpdatePatch;
  }

  private searchDocumentType(term: string) {
    this.service.searchDocumentTypes(term)
      .subscribe(opts => this.documentTypeOptions.set(opts || []));
  }

  private searchRateBasis(term: string) {
    this.service.searchRateBasis(term)
      .subscribe(opts => this.rateBasisOptions.set(opts || []));
  }
}



