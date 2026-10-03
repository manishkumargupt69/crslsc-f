import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TabsModule } from 'primeng/tabs';
import { TooltipModule } from 'primeng/tooltip';
import { Subject, takeUntil } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import { ConfigService } from '../../services/config.service';

export const FORM_FIELD_LABELS: Record<string, Record<string, string>> = {
  BookingForm: {
    customerPRRef: 'Customer Ref',
    brDateTime: 'Booking Date/Time',
    gcTypeId: 'CN Type',
    gcDate: 'CN Date',
    customerId: 'Customer',
    loadWeightUom: 'Load Weight UOM',
    loadWeight: 'Load Weight',
    customerCode: 'Customer Code',
    customerName: 'Customer Name',
    transportServiceTypeId: 'Transport Service Type',
    transportSubService: 'Transport Sub Service',
    bookingBranchId: 'Booking Branch',
    servingBranchId: 'Serving Branch',
    deliveryBranchId: 'Delivery Branch',
    vehicleTypeId: 'Vehicle Type',
    bookingLocationDisplay: 'Booking Location',
    brStatusId: 'Booking Status',
    customerContractId: 'Customer Contract',
    BookingService: 'Booking Service',
  },
};

export const FORM_TAB_LABELS: Record<string, Record<string, string>> = {
  BookingForm: {
    general: 'General',
    charges: 'Charges',
    items: 'Items',
    pickup: 'Pickup Details',
    delivery: 'Delivery Details',
  },
};

@Component({
  selector: 'app-config-form-list',
  standalone: true,
  templateUrl: './config-form-list.component.html',
  styleUrls: ['./config-form-list.component.scss'],
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    ButtonModule,
    TooltipModule,
    TabsModule,
    InputTextModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigFormListComponent implements OnInit, OnDestroy {
  private readonly configService = inject(ConfigService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  readonly t = this.translationService.translate.bind(this.translationService);

  configList: any[] = [];
  searchTerm = '';
  selectedConfig: any = null;
  expandedKey: string | null = null;
  isLoading = false;

  ngOnInit(): void {
    this.fetchConfigList();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  fetchConfigList(): void {
    this.isLoading = true;
    this.configService
      .getConfigFormList({})
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.isLoading = false;
          this.configList = res?.data?.data || [];
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoading = false;
          this.configList = [];
          this.cdr.markForCheck();
        },
      });
  }

  get fieldRows(): any[] {
    return this.applySearch(this.configList.filter((c) => c.configType !== 'tab' && !c.tabKey));
  }

  get tabRows(): any[] {
    return this.applySearch(this.configList.filter((c) => c.configType === 'tab' || !!c.tabKey));
  }

  private applySearch(rows: any[]): any[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((cfg) => {
      const target = this.getTargetLabel(cfg).toLowerCase();
      const form = (cfg.formName || '').toLowerCase();
      const key = (cfg.key || cfg.tabKey || '').toLowerCase();
      return target.includes(term) || form.includes(term) || key.includes(term);
    });
  }

  selectConfig(cfg: any): void {
    this.selectedConfig = cfg;
    this.cdr.markForCheck();
  }

  onSearch(term: string): void {
    this.searchTerm = term;
    this.cdr.markForCheck();
  }

  toggleExpand(prefix: string, i: number): void {
    const key = `${prefix}-${i}`;
    this.expandedKey = this.expandedKey === key ? null : key;
    this.cdr.markForCheck();
  }

  isExpanded(prefix: string, i: number): boolean {
    return this.expandedKey === `${prefix}-${i}`;
  }

  createConfig(): void {
    this.router.navigate(['/masters/config/master-configs'], {
      queryParams: { tab: 'config-form', mode: 'add' },
    });
  }

  editData(row: any): void {
    if (!row) return;
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masters/config/master-configs'], {
      queryParams: { tab: 'config-form', mode: 'edit', id: selected.id },
      state: { initialConfig: selected },
    });
  }

  deleteConfig(cfg: any): void {
    if (!cfg || !cfg.id) return;
    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteFormConfig',
        'Are you sure you want to delete this configuration rule?',
      ),
      header: this.t('dialogs.confirmDeleteHeader', 'Confirm Deletion'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.configService
          .deleteConfigFormList(cfg.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Configuration rule deleted successfully',
              });
              this.fetchConfigList();
              if (this.selectedConfig === cfg) {
                this.selectedConfig = null;
              }
            },
            error: (err: any) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err?.error?.message || 'Failed to delete configuration',
              });
            },
          });
      },
    });
  }

  getTargetLabel(cfg: any): string {
    const form = cfg.formName || 'BookingForm';
    if (cfg.configType === 'tab' || cfg.tabKey) {
      const k = cfg.tabKey || cfg.key;
      return FORM_TAB_LABELS[form]?.[k] || k || '-';
    }
    return FORM_FIELD_LABELS[form]?.[cfg.key] || cfg.key || '-';
  }

  getConditionFieldLabel(formName: string, fieldKey: string): string {
    return FORM_FIELD_LABELS[formName]?.[fieldKey] || fieldKey || fieldKey;
  }

  flattenConditions(condition: any): Array<{ field: string; operator: string; values: string[] }> {
    if (!condition) return [];
    if (condition.operator && Array.isArray(condition.rules)) {
      return condition.rules.flatMap((r: any) => this.flattenConditions(r));
    }
    if (condition.field) {
      const raw = condition.value;
      const values: string[] = Array.isArray(raw)
        ? raw.map(String)
        : raw != null
          ? [String(raw)]
          : [];
      return [{ field: condition.field, operator: condition.operator || '=', values }];
    }
    if (typeof condition === 'object') {
      return Object.keys(condition).map((k) => ({
        field: k,
        operator: 'IN',
        values: Array.isArray(condition[k]) ? condition[k].map(String) : [String(condition[k])],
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
      const val = Array.isArray(condition.value)
        ? condition.value.join(', ')
        : String(condition.value ?? '');
      return `${lbl} ${condition.operator} "${val}"`;
    }
    return JSON.stringify(condition);
  }
}
