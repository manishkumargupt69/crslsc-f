import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TabViewModule } from 'primeng/tabview';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TranslationService } from '@/core/i18n/translation.service';
import { ActionToolbarComponent } from '@/shared/action-toolbar.component';
import { GlobalSearchComponent } from '@/shared/global-search.component';
import { MasterDataService } from '@/pages/booking-request/services/master-data.service';
import { FORM_FIELD_LABELS } from '@/shared/constant-data';
import { FORM_TAB_LABELS } from '../config-form/config-form.component';

@Component({
  selector: 'app-config-form-list',
  templateUrl: './config-form-list.component.html',
  styleUrls: ['./config-form-list.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    ButtonModule,
    TooltipModule,
    ActionToolbarComponent,
    GlobalSearchComponent,
    ConfirmDialogModule,
    ToastModule,
    TabViewModule,
  ],
  providers: [ConfirmationService, MessageService],
})
export class ConfigFormListComponent implements OnInit {

  configList:     any[]        = [];
  searchTerm      = '';
  selectedConfig: any          = null;
  /** Index is prefixed: 'f-{i}' for field rows, 't-{i}' for tab rows */
  expandedKey: string | null   = null;

  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  constructor(
    private masterDataService: MasterDataService,
    private router:            Router,
    private confirmationService: ConfirmationService,
    private messageService:    MessageService,
  ) {}

  ngOnInit(): void { this.fetchConfigList(); }

  fetchConfigList(): void {
    this.masterDataService.getConfigFormList({}).subscribe({
      next:  (res: any) => { this.configList = res?.data?.data || []; },
      error: () => {},
    });
  }

  // ── Separate filtered lists for each table ───────────────────────────────
  get fieldRows(): any[] {
    return this.applySearch(
      this.configList.filter(c => c.configType !== 'tab' && !c.tabKey)
    );
  }

  get tabRows(): any[] {
    return this.applySearch(
      this.configList.filter(c => c.configType === 'tab' || !!c.tabKey)
    );
  }

  private applySearch(rows: any[]): any[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(cfg => {
      const target = this.getTargetLabel(cfg).toLowerCase();
      const form   = (cfg.formName || '').toLowerCase();
      const key    = (cfg.key || cfg.tabKey || '').toLowerCase();
      return target.includes(term) || form.includes(term) || key.includes(term);
    });
  }

  // ── Selection / expansion ────────────────────────────────────────────────
  selectConfig(cfg: any): void { this.selectedConfig = cfg; }
  onSearch(term: string): void  { this.searchTerm = term; }

  toggleExpand(prefix: string, i: number): void {
    const key = `${prefix}-${i}`;
    this.expandedKey = this.expandedKey === key ? null : key;
  }

  isExpanded(prefix: string, i: number): boolean {
    return this.expandedKey === `${prefix}-${i}`;
  }

  // ── Navigation ───────────────────────────────────────────────────────────
  createConfig(): void { this.router.navigate(['/operations/config-form']); }

  editData(row: any): void {
    if (!row) return;
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/operations/config-form'], {
      state: { initialConfig: selected, returnUrl: this.router.url },
    });
  }

  deleteConfig(cfg: any): void {
    if (!cfg || !cfg.id) return;
    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: 1 }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.masterDataService.deleteConfigFormList(cfg.id).subscribe({
          next: () => {
            this.fetchConfigList();
            if (this.selectedConfig === cfg) {
              this.selectedConfig = null;
            }
          },
        });
      },
    });
  }

  // ── Label helpers ────────────────────────────────────────────────────────
  getTargetLabel(cfg: any): string {
    const form = cfg.formName || 'BookingForm';
    if (cfg.configType === 'tab' || cfg.tabKey) {
      const k = cfg.tabKey || cfg.key;
      return FORM_TAB_LABELS[form]?.[k] || k || '—';
    }
    return FORM_FIELD_LABELS[form]?.[cfg.key] || cfg.key || '—';
  }

  getConditionFieldLabel(formName: string, fieldKey: string): string {
    return FORM_FIELD_LABELS[formName]?.[fieldKey] || fieldKey || fieldKey;
  }

  flattenConditions(condition: any): { field: string; operator: string; values: string[] }[] {
    if (!condition) return [];
    if (condition.operator && Array.isArray(condition.rules)) {
      return condition.rules.flatMap((r: any) => this.flattenConditions(r));
    }
    if (condition.field) {
      const raw = condition.value;
      const values: string[] = Array.isArray(raw) ? raw.map(String) : raw != null ? [String(raw)] : [];
      return [{ field: condition.field, operator: condition.operator || '=', values }];
    }
    if (typeof condition === 'object') {
      return Object.keys(condition).map(k => ({
        field:    k,
        operator: 'IN',
        values:   Array.isArray(condition[k]) ? condition[k].map(String) : [String(condition[k])],
      }));
    }
    return [];
  }

  hasConditions(cfg: any): boolean {
    return !!cfg.condition && Object.keys(cfg.condition).length > 0;
  }

  getLogicLabel(cfg: any): string {
    return cfg.condition?.operator || cfg.operator || 'AND';
  }

  readableCondition(condition: any, formName = 'BookingForm'): string {
    if (!condition) return '';
    if (condition.operator && Array.isArray(condition.rules)) {
      return `${condition.operator}( ${condition.rules.map((r: any) => this.readableCondition(r, formName)).join(' , ')} )`;
    }
    if (condition.field) {
      const lbl = this.getConditionFieldLabel(formName, condition.field);
      const val = Array.isArray(condition.value) ? condition.value.join(', ') : String(condition.value ?? '');
      return `${lbl} ${condition.operator} "${val}"`;
    }
    return JSON.stringify(condition);
  }
}