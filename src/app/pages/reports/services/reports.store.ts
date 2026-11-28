import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Subscription, finalize } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { CategoryDef, PageDef, ReportDef, ReportsConfig } from '../models/reports.models';
import { flattenFilters, isVisible, translateFilterLabel, translateReportName } from '../models/reports.util';
import { FileDownloadService } from './file-download.service';
import { ReportExecutionService } from './report-execution.service';
import { ReportsConfigService } from './reports-config.service';
import { ReportForm, buildReportForm, defaultsOf, errorMessage } from './report-form.factory';

const DEFAULT_PAGE: PageDef = { title: 'Reports' };

@Injectable()
export class ReportsStore {
  private configSvc = inject(ReportsConfigService);
  private exec = inject(ReportExecutionService);
  private files = inject(FileDownloadService);
  private utility = inject(UtilityService);
  private i18n = inject(TranslationService);
  private destroyRef = inject(DestroyRef);
  private formSub?: Subscription;

  readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  readonly config = signal<ReportsConfig | null>(null);
  readonly categoryId = signal<string | null>(null);
  readonly reportId = signal<string | null>(null);
  readonly search = signal('');
  readonly formatId = signal<string | null>('xlsx');
  readonly form = signal<ReportForm | null>(null);
  readonly hiddenKeys = signal<ReadonlySet<string>>(new Set());
  readonly generating = signal(false);
  readonly error = signal<string | null>(null);

  readonly page = computed(() => this.config()?.page ?? DEFAULT_PAGE);
  readonly categories = computed<CategoryDef[]>(() => this.config()?.categories ?? []);
  readonly category = computed(() => this.categories().find(c => c.id === this.categoryId()) ?? null);
  readonly reports = computed<ReportDef[]>(() => {
    this.i18n.language();
    const q = this.search().trim().toLowerCase();
    const list = this.category()?.reports ?? [];
    return q
      ? list.filter(r => {
          const translated = translateReportName(this.i18n, r).toLowerCase();
          return r.name.toLowerCase().includes(q) || translated.includes(q) || r.id.toLowerCase().includes(q);
        })
      : list;
  });
  readonly report = computed(() => this.category()?.reports.find(r => r.id === this.reportId()) ?? null);
  readonly issues = computed(() => this.report()?.configIssues ?? []);
  readonly canGenerate = computed(() => !!this.report() && !this.generating() && !this.issues().length && !!this.formatId());

  constructor() {
    this.destroyRef.onDestroy(() => this.formSub?.unsubscribe());
    this.configSvc.load().subscribe({
      next: cfg => {
        this.config.set(cfg);
        const firstCategory = cfg.categories[0];
        this.categoryId.set(firstCategory?.id ?? null);
        if (firstCategory?.reports?.[0]) {
          this.selectReport(firstCategory.reports[0].id);
        }
        this.status.set('ready');
      },
      error: () => this.status.set('error'),
    });
  }

  selectCategory(id: string) {
    if (id === this.categoryId()) return;
    this.categoryId.set(id);
    this.search.set('');
    const firstReport = this.category()?.reports[0];
    if (firstReport) {
      this.selectReport(firstReport.id);
    } else {
      this.clearReport();
    }
  }

  navigateToReport(categoryId: string, reportId: string) {
    const categoryChanged = this.categoryId() !== categoryId;
    this.categoryId.set(categoryId);
    this.search.set('');
    if (categoryChanged && this.reportId() === reportId) {
      this.reportId.set(null);
    }
    this.selectReport(reportId);
  }

  selectReport(id: string) {
    const report = this.category()?.reports.find(r => r.id === id);
    if (!report || report.id === this.reportId()) return;
    this.formSub?.unsubscribe();
    const form = buildReportForm(report);
    this.formSub = form.valueChanges.subscribe(() => this.syncVisibility(report, form));
    this.reportId.set(id);
    this.formatId.set(report.defaultOutputFormat ?? 'xlsx');
    this.error.set(null);
    this.form.set(form);
    this.syncVisibility(report, form);
  }

  resetFilters() {
    const report = this.report();
    const form = this.form();
    if (!report || !form) return;
    form.reset(defaultsOf(report));
    this.syncVisibility(report, form);
    this.error.set(null);
  }

  generate() {
    const report = this.report();
    const form = this.form();
    const format = this.formatId();
    if (!report || !form || !format || this.generating() || this.issues().length) return; // duplicate-submit guard

    form.markAllAsTouched();
    if (form.invalid) {
      const requiredMissing: string[] = [];
      const otherErrors: string[] = [];
      const filters = flattenFilters(report);

      for (const f of filters) {
        if (this.hiddenKeys().has(f.key)) continue;
        const c = form.controls[f.key];
        if (c?.errors) {
          const fieldLabel = translateFilterLabel(this.i18n, f);
          if (c.errors['required']) {
            requiredMissing.push(fieldLabel);
          } else {
            otherErrors.push(errorMessage(f, c.errors, fieldLabel));
          }
        }
      }

      let errorMsg = '';
      if (requiredMissing.length === 1) {
        errorMsg = this.i18n.translate('errorMessages.fieldIsRequired', `${requiredMissing[0]} is required.`, { field: requiredMissing[0] });
      } else if (requiredMissing.length > 1) {
        errorMsg = this.i18n.translate('errorMessages.pleaseFillAllRequiredFilters', `Please fill all required filters: ${requiredMissing.join(', ')}.`, { fields: requiredMissing.join(', ') });
      }

      if (otherErrors.length > 0) {
        errorMsg = errorMsg ? `${errorMsg} (${otherErrors.join(', ')})` : otherErrors.join(', ');
      }

      if (!errorMsg) {
        errorMsg = this.i18n.translate('errorMessages.pleaseFillAllRequiredFilters', 'Please fill all required filters correctly.');
      }

      this.error.set(errorMsg);
      this.utility.showError(errorMsg);
      return;
    }
    this.error.set(null);
    this.generating.set(true);

    this.exec
      .generate(report, format, this.collectValues(report, form))
      .pipe(finalize(() => this.generating.set(false)))
      .subscribe({
        next: result => {
          try {
            if (result.url) {
              this.files.downloadFromUrl(result.url, result.filename);
              this.utility.showSuccess(result.message || 'Report generated successfully.');
            } else if (result.blob) {
              this.files.download(result.blob, result.filename);
              this.utility.showSuccess('Report generated successfully.');
            }
          } catch (e) {
            this.error.set((e as Error).message);
            this.utility.showError((e as Error).message);
          }
        },
        error: (e: Error) => {
          this.error.set(e.message);
          this.utility.showError(e.message || 'Failed to generate report.');
        },
      });
  }

  private collectValues(report: ReportDef, form: ReportForm): Record<string, unknown> {
    const hidden = this.hiddenKeys();
    const raw = form.getRawValue();
    return Object.fromEntries(flattenFilters(report).filter(f => !hidden.has(f.key)).map(f => [f.key, raw[f.key]]));
  }

  private syncVisibility(report: ReportDef, form: ReportForm) {
    const values = form.getRawValue();
    const hidden = new Set<string>();
    for (const g of report.filterGroups) {
      const groupHidden = !isVisible(g.visibility, values);
      for (const f of g.filters) if (groupHidden || !isVisible(f.visibility, values)) hidden.add(f.key);
    }
    for (const f of flattenFilters(report)) {
      const c = form.controls[f.key];
      const off = hidden.has(f.key) || !!f.disabled;
      if (off && c.enabled) c.disable({ emitEvent: false });
      else if (!off && c.disabled) c.enable({ emitEvent: false });
    }
    const prev = this.hiddenKeys();
    if (prev.size !== hidden.size || [...hidden].some(k => !prev.has(k))) this.hiddenKeys.set(hidden);
  }

  private clearReport() {
    this.formSub?.unsubscribe();
    this.reportId.set(null);
    this.form.set(null);
    this.formatId.set(null);
    this.error.set(null);
  }
}
