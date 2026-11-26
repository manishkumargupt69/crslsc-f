import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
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

export interface GlobalSearchResult {
  category: CategoryDef;
  report: ReportDef;
}

@Component({
  selector: 'rpt-category-nav',
  standalone: true,
  imports: [FormsModule, Button, IconField, InputIcon, InputText, TooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rpt-cat-pane flex flex-col h-full bg-surface-card border-r border-surface-border select-none">
      <!-- Pane Header -->
      <div class="rpt-pane-header flex items-center justify-between px-2.5 py-1.5 border-b border-surface-border bg-slate-50/70 shrink-0">
        @if (!collapsed()) {
          <div class="flex items-center gap-2 min-w-0">
            <i class="pi pi-th-large text-primary text-sm"></i>
            <span class="text-xs font-bold text-slate-700 tracking-wide uppercase truncate">
              {{ t('label.reportModules', 'Report Modules') }}
            </span>
            <span class="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700 font-semibold">
              {{ categories().length }}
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
        <!-- Global Search across all modules -->
        <div class="rpt-search-wrapper p-1.5 border-b border-surface-border bg-surface-ground/30 shrink-0 relative">
          <p-iconfield styleClass="w-full">
            <p-inputicon styleClass="pi pi-search text-xs text-slate-400" />
            <input
              pInputText
              type="text"
              class="w-full text-xs !h-7 !py-1"
              [placeholder]="t('label.searchAllReports', 'Search all reports...')"
              [ngModel]="searchQuery()"
              (ngModelChange)="onSearchChange($event)"
              (focus)="onSearchFocus()"
              (blur)="onSearchBlur()" />
            @if (searchQuery()) {
              <button
                type="button"
                class="absolute right-2 top-1.5 text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer text-xs"
                (mousedown)="$event.preventDefault()"
                (click)="clearSearch()">
                <i class="pi pi-times"></i>
              </button>
            }
          </p-iconfield>

          <!-- Search Results Dropdown Overlay -->
          @if (isDropdownOpen()) {
            <div
              class="rpt-search-dropdown absolute left-1.5 right-1.5 top-full mt-1 bg-white rounded-md border border-slate-200 shadow-lg z-50 max-h-64 overflow-y-auto"
              role="listbox">
              @if (searchResults().length > 0) {
                @for (item of searchResults(); track item.report.id) {
                  <div
                    class="rpt-search-result-item flex items-center gap-2 px-2.5 py-1.5 cursor-pointer transition-colors border-b last:border-b-0 border-slate-100 hover:bg-slate-50"
                    (mousedown)="selectSearchResult(item)">
                    <div class="w-6 h-6 rounded flex items-center justify-center shrink-0 bg-primary-50 text-primary-600">
                      <i [class]="icon(item.report.icon)" class="text-xs"></i>
                    </div>
                    <div class="flex flex-col min-w-0 flex-1">
                      <span class="text-xs font-medium text-slate-800 truncate">
                        {{ reportName(item.report) }}
                      </span>
                      <span class="text-[10px] text-slate-400 truncate">
                        {{ categoryLabel(item.category) }}
                      </span>
                    </div>
                    <i class="pi pi-arrow-right text-[10px] text-slate-400 shrink-0"></i>
                  </div>
                }
              } @else {
                <div class="p-3 text-center text-slate-400">
                  <i class="pi pi-search-minus text-base mb-1 text-slate-300"></i>
                  <p class="text-xs m-0">
                    {{ t('label.noReportsFound', 'No reports found') }}
                  </p>
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- Categories Navigation List -->
      <nav class="flex-1 min-h-0 overflow-y-auto p-1 space-y-0.5" aria-label="Report modules">
        @for (c of categories(); track c.id) {
          @if (!collapsed()) {
            <button
              type="button"
              class="rpt-cat-item w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left transition-all duration-150 border-0 cursor-pointer"
              [class.is-active]="c.id === selectedId()"
              [attr.aria-current]="c.id === selectedId() ? 'true' : null"
              (click)="select.emit(c.id)">
              <div
                class="rpt-cat-icon w-6 h-6 rounded flex items-center justify-center shrink-0 transition-colors"
                [class.bg-primary]="c.id === selectedId()"
                [class.text-white]="c.id === selectedId()"
                [class.bg-slate-100]="c.id !== selectedId()"
                [class.text-slate-600]="c.id !== selectedId()">
                <i [class]="icon(c.icon)" class="text-xs"></i>
              </div>
              <span class="rpt-cat-label flex-1 text-xs font-medium truncate" [class.text-primary-700]="c.id === selectedId()" [class.font-semibold]="c.id === selectedId()">
                {{ categoryLabel(c) }}
              </span>
              <span
                class="rpt-cat-badge text-[10px] min-w-[1.25rem] px-1.5 py-0.5 rounded-full text-center shrink-0 font-semibold"
                [class.bg-primary-100]="c.id === selectedId()"
                [class.text-primary-700]="c.id === selectedId()"
                [class.bg-slate-100]="c.id !== selectedId()"
                [class.text-slate-500]="c.id !== selectedId()">
                {{ c.reports.length }}
              </span>
            </button>
          } @else {
            <button
              type="button"
              class="w-9 h-9 rounded-md flex items-center justify-center mx-auto transition-all duration-150 border-0 cursor-pointer"
              [class.bg-primary]="c.id === selectedId()"
              [class.text-white]="c.id === selectedId()"
              [class.shadow-xs]="c.id === selectedId()"
              [class.text-slate-600]="c.id !== selectedId()"
              [class.hover:bg-slate-100]="c.id !== selectedId()"
              (click)="select.emit(c.id)"
              [pTooltip]="categoryLabel(c)"
              tooltipPosition="right">
              <i [class]="icon(c.icon)" class="text-sm"></i>
            </button>
          }
        }
      </nav>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      height: 100%;
      min-height: 0;
      overflow: hidden;
    }
    .rpt-cat-pane {
      background: var(--surface-card, #ffffff);
    }
    .rpt-cat-item {
      background: transparent;
      color: var(--text-color, #1e293b);
    }
    .rpt-cat-item:hover {
      background: var(--surface-hover, rgba(0, 0, 0, 0.04));
    }
    .rpt-cat-item.is-active {
      background: rgba(var(--primary-color-rgb, 59, 130, 246), 0.1);
      color: var(--primary-color, #2563eb);
      border-left: 3px solid var(--primary-color, #2563eb);
    }
  `],
})
export class ReportCategoryNavComponent {
  readonly categories = input.required<CategoryDef[]>();
  readonly selectedId = input<string | null>(null);
  readonly collapsed = input<boolean>(false);

  readonly select = output<string>();
  readonly selectReport = output<{ categoryId: string; reportId: string }>();
  readonly toggleCollapse = output<void>();

  private readonly i18n = inject(TranslationService);
  readonly icon = piIcon;

  readonly searchQuery = signal<string>('');
  readonly isDropdownOpen = signal<boolean>(false);

  readonly searchResults = computed<GlobalSearchResult[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return [];
    const results: GlobalSearchResult[] = [];
    for (const cat of this.categories()) {
      const catLabel = this.categoryLabel(cat).toLowerCase();
      for (const rep of cat.reports ?? []) {
        const repName = this.reportName(rep).toLowerCase();
        const repDesc = (rep.description ?? '').toLowerCase();
        if (
          repName.includes(q) ||
          catLabel.includes(q) ||
          repDesc.includes(q) ||
          rep.id.toLowerCase().includes(q)
        ) {
          results.push({ category: cat, report: rep });
        }
      }
    }
    return results;
  });

  onSearchChange(val: string) {
    this.searchQuery.set(val);
    this.isDropdownOpen.set(val.trim().length > 0);
  }

  onSearchFocus() {
    if (this.searchQuery().trim().length > 0) {
      this.isDropdownOpen.set(true);
    }
  }

  onSearchBlur() {
    setTimeout(() => {
      this.isDropdownOpen.set(false);
    }, 200);
  }

  clearSearch() {
    this.searchQuery.set('');
    this.isDropdownOpen.set(false);
  }

  selectSearchResult(item: GlobalSearchResult) {
    this.selectReport.emit({ categoryId: item.category.id, reportId: item.report.id });
    this.clearSearch();
  }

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

