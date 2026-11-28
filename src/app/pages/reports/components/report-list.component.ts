import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { TranslationService } from '@/core/i18n/translation.service';
import { CategoryDef, ReportDef } from '../models/reports.models';
import { piIcon } from '../models/reports.icons';
import { translateCategoryLabel, translateReportName } from '../models/reports.util';

@Component({
  selector: 'rpt-report-list',
  standalone: true,
  imports: [FormsModule, Button, IconField, InputIcon, InputText, TooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rpt-list-pane flex flex-col h-full bg-surface-card border-r border-surface-border select-none">
      <!-- Pane Header -->
      <div class="rpt-pane-header flex items-center justify-between px-2.5 py-1.5 border-b border-surface-border bg-slate-50/70 shrink-0">
        @if (!collapsed()) {
          <div class="flex items-center gap-2 min-w-0">
            <i class="pi pi-file-text text-primary text-sm"></i>
            <span class="text-xs font-bold text-slate-700 tracking-wide uppercase truncate">
              {{ category() ? categoryLabel(category()!) : t('label.reports', 'Reports') }}
            </span>
            <span class="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700 font-semibold">
              {{ reports().length }}
            </span>
          </div>
          <p-button
            icon="pi pi-angle-double-left"
            [text]="true"
            [rounded]="true"
            size="small"
            styleClass="w-7 h-7 !p-0 text-slate-500 hover:text-slate-800"
            (onClick)="toggleCollapse.emit()"
            [pTooltip]="t('tooltips.collapseSection', 'Collapse section')"
            tooltipPosition="top" />
        } @else {
          <p-button
            icon="pi pi-angle-double-right"
            [text]="true"
            [rounded]="true"
            size="small"
            styleClass="w-7 h-7 !p-0 mx-auto text-primary"
            (onClick)="toggleCollapse.emit()"
            [pTooltip]="t('tooltips.expandSection', 'Expand section')"
            tooltipPosition="right" />
        }
      </div>

      @if (!collapsed()) {
        <!-- Search Input Bar -->
        <div class="p-1.5 border-b border-surface-border bg-surface-ground/30 shrink-0">
          <p-iconfield styleClass="w-full">
            <p-inputicon styleClass="pi pi-search text-xs text-slate-400" />
            <input
              pInputText
              type="text"
              class="w-full text-xs !h-7 !py-1"
              [placeholder]="t('label.searchReports', 'Search reports...')"
              [ngModel]="search()"
              (ngModelChange)="searchChange.emit($event)" />
            @if (search()) {
              <button
                type="button"
                class="absolute right-2 top-1.5 text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer text-xs"
                (click)="searchChange.emit('')">
                <i class="pi pi-times"></i>
              </button>
            }
          </p-iconfield>
        </div>

        <!-- Reports Cards List -->
        <div class="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-1" role="list">
          @if (reports().length) {
            @for (r of reports(); track r.id) {
              <div
                class="rpt-report-card w-full flex items-center gap-2 px-2.5 py-2 rounded-md border transition-all duration-150 cursor-pointer"
                [class.is-active]="r.id === selectedId()"
                [attr.aria-selected]="r.id === selectedId()"
                (click)="select.emit(r.id)">
                <div
                  class="rpt-card-icon w-6 h-6 rounded flex items-center justify-center shrink-0 transition-colors"
                  [class.bg-primary]="r.id === selectedId()"
                  [class.text-white]="r.id === selectedId()"
                  [class.bg-slate-100]="r.id !== selectedId()"
                  [class.text-slate-600]="r.id !== selectedId()">
                  <i [class]="icon(r.icon)" class="text-xs"></i>
                </div>
                <span
                  class="text-xs font-medium text-slate-800 truncate flex-1 min-w-0"
                  [class.text-primary-700]="r.id === selectedId()"
                  [class.font-semibold]="r.id === selectedId()">
                  {{ reportName(r) }}
                </span>
                <i class="pi pi-chevron-right text-[10px] text-slate-400 shrink-0"></i>
              </div>
            }
          } @else {
            <div class="flex flex-col items-center justify-center p-6 text-center text-slate-400">
              <i class="pi pi-search-minus text-2xl mb-2 text-slate-300"></i>
              <p class="text-xs m-0">
                {{ search() ? t('label.noReportsFound', 'No reports found') : t('label.noReportsInCategory', 'No reports available in this category') }}
              </p>
            </div>
          }
        </div>
      } @else {
        <!-- Collapsed Vertical Rail -->
        <div class="flex-1 flex flex-col items-center justify-center py-4 text-slate-400 gap-3">
          <i class="pi pi-file-text text-sm"></i>
          <span class="text-[10px] uppercase font-bold text-slate-500 tracking-wider [writing-mode:vertical-rl] rotate-180">
            {{ category()?.label || 'Reports' }}
          </span>
          <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold">
            {{ reports().length }}
          </span>
        </div>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      height: 100%;
      min-height: 0;
      overflow: hidden;
    }
    .rpt-list-pane {
      background: var(--surface-card, #ffffff);
    }
    .rpt-report-card {
      background: var(--surface-card, #ffffff);
      border-color: var(--surface-border, #e2e8f0);
    }
    .rpt-report-card:hover {
      border-color: var(--primary-color, #3b82f6);
      background: var(--surface-hover, rgba(0, 0, 0, 0.02));
    }
    .rpt-report-card.is-active {
      border-color: var(--primary-color, #2563eb);
      background: rgba(var(--primary-color-rgb, 59, 130, 246), 0.08);
      box-shadow: 0 0 0 1px var(--primary-color, #2563eb);
    }
  `],
})
export class ReportListComponent {
  readonly category = input<CategoryDef | null>(null);
  readonly reports = input.required<ReportDef[]>();
  readonly selectedId = input<string | null>(null);
  readonly search = input<string>('');
  readonly collapsed = input<boolean>(false);

  readonly searchChange = output<string>();
  readonly select = output<string>();
  readonly toggleCollapse = output<void>();

  private readonly i18n = inject(TranslationService);
  readonly icon = piIcon;

  t(key: string, fallback: string): string {
    return this.i18n.translate(key, fallback);
  }

  categoryLabel(c: CategoryDef): string {
    this.i18n.language();
    return translateCategoryLabel(this.i18n, c);
  }

  reportName(r: ReportDef): string {
    this.i18n.language();
    return translateReportName(this.i18n, r);
  }
}
