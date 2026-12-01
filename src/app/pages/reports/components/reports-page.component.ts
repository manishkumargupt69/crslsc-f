import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { ProgressSpinner } from 'primeng/progressspinner';
import { Select } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { TranslationService } from '@/core/i18n/translation.service';
import { piIcon } from '../models/reports.icons';
import { ReportsStore } from '../services/reports.store';
import { DynamicFilterFormComponent } from './dynamic-filter-form.component';
import { ReportCategoryNavComponent } from './report-category-nav.component';
import { ReportListComponent } from './report-list.component';
import { ShipperReportPanelComponent } from './shipper-report-panel.component';

@Component({
  selector: 'rpt-reports-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    Button,
    Message,
    ProgressSpinner,
    Select,
    TooltipModule,
    ReportCategoryNavComponent,
    ReportListComponent,
    DynamicFilterFormComponent,
    ShipperReportPanelComponent,
  ],
  providers: [ReportsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rpt-page-root select-none">
      <!-- Main Workbench Area -->
      @switch (store.status()) {
        @case ('loading') {
          <div class="flex flex-col items-center justify-center flex-1 h-full bg-white rounded-md border border-slate-200 shadow-2xs gap-3">
            <p-progressspinner styleClass="w-9 h-9" strokeWidth="4" />
            <p class="text-xs text-slate-500 m-0">Loading reports configuration…</p>
          </div>
        }
        @case ('error') {
          <div class="p-4 bg-white rounded-md border border-red-200 shadow-2xs">
            <p-message severity="error">
              Unable to load reports configuration. Please try again or refresh the page.
            </p-message>
          </div>
        }
        @default {
          <div class="rpt-workbench flex bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
            <!-- SECTION 1: Report Headings / Categories (Modules) -->
            <div
              class="rpt-pane-1 shrink-0 h-full overflow-hidden transition-[width] duration-150"
              [style.width.px]="section1Collapsed() ? 48 : section1Width()">
              <rpt-category-nav
                [categories]="store.categories()"
                [selectedId]="store.categoryId()"
                [collapsed]="section1Collapsed()"
                (select)="onSelectCategory($event)"
                (selectReport)="onSelectReportFromNav($event)"
                (toggleCollapse)="toggleSection1()" />
            </div>

            <!-- SPLITTER 1: Draggable handle between Section 1 and Section 2 -->
            @if (!section1Collapsed()) {
              <div
                class="pane-splitter shrink-0"
                (mousedown)="startResize1($event)"
                (dblclick)="resetSection1Width()"
                [pTooltip]="t('tooltips.dragToResize', 'Drag to resize (double-click to reset)')"
                tooltipPosition="right"></div>
            }

            <!-- SECTION 2: Reports List under that Module -->
            <div
              class="rpt-pane-2 shrink-0 h-full overflow-hidden transition-[width] duration-150"
              [style.width.px]="section2Collapsed() ? 48 : section2Width()">
              <rpt-report-list
                [category]="store.category()"
                [reports]="store.reports()"
                [selectedId]="store.reportId()"
                [search]="store.search()"
                [collapsed]="section2Collapsed()"
                (searchChange)="store.search.set($event)"
                (select)="store.selectReport($event)"
                (toggleCollapse)="toggleSection2()" />
            </div>

            <!-- SPLITTER 2: Draggable handle between Section 2 and Section 3 -->
            @if (!section2Collapsed()) {
              <div
                class="pane-splitter shrink-0"
                (mousedown)="startResize2($event)"
                (dblclick)="resetSection2Width()"
                [pTooltip]="t('tooltips.dragToResize', 'Drag to resize (double-click to reset)')"
                tooltipPosition="left"></div>
            }

            <!-- SECTION 3: Filters & Generation Panel (Workspace) -->
            <div
              class="rpt-pane-3 flex flex-col bg-slate-50/40 h-full overflow-hidden"
              [class.flex-1]="!section3Collapsed()"
              [class.min-w-0]="!section3Collapsed()"
              [class.!w-12]="section3Collapsed()"
              [class.!shrink-0]="section3Collapsed()">
              @if (!section3Collapsed()) {
                <!-- Section 3 Header (Fixed / Non-scrolling) -->
                <div class="rpt-pane-header flex items-center justify-between px-3 py-1.5 border-b border-surface-border bg-white shadow-2xs shrink-0">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="text-xs font-bold text-slate-700 uppercase tracking-wide truncate">
                      {{ t('label.generalFilters', 'General Filters') }}
                    </span>
                  </div>

                  <div class="flex items-center gap-1">
                    @if (store.report()) {
                      <p-button
                        icon="pi pi-refresh"
                        [text]="true"
                        [rounded]="true"
                        size="small"
                        styleClass="w-7 h-7 !p-0 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                        [disabled]="store.generating()"
                        (onClick)="store.resetFilters()"
                        [pTooltip]="t('buttons.resetFilters', 'Reset filters')"
                        tooltipPosition="bottom" />
                    }
                    <p-button
                      [icon]="isMaximized() ? 'pi pi-window-minimize' : 'pi pi-window-maximize'"
                      [text]="true"
                      [rounded]="true"
                      size="small"
                      styleClass="w-7 h-7 !p-0 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                      (onClick)="toggleMaximize()"
                      [pTooltip]="isMaximized() ? t('tooltips.restoreSection', 'Restore section') : t('tooltips.maximizeSection', 'Maximize section')"
                      tooltipPosition="bottom" />
                    <p-button
                      icon="pi pi-angle-double-right"
                      [text]="true"
                      [rounded]="true"
                      size="small"
                      styleClass="w-7 h-7 !p-0 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                      (onClick)="toggleSection3()"
                      [pTooltip]="t('tooltips.collapseSection', 'Collapse section')"
                      tooltipPosition="left" />
                  </div>
                </div>

                <!-- Section 3 Scrollable Body (Filters scroll here independently) -->
                <div class="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
                  @if (store.report(); as report) {
                    <!-- Config Warnings -->
                    @for (issue of store.issues(); track issue) {
                      <p-message severity="warn" styleClass="w-full text-xs">
                        {{ issue }}
                      </p-message>
                    }

                    <!-- Dynamic Filter Form -->
                    @if (store.form(); as form) {
                      <div class="bg-white p-2.5 rounded-md border border-slate-200 shadow-2xs">
                        @if (report.id === 'shipper-report') {
                          <rpt-shipper-report-panel [report]="report" [form]="form" />
                        } @else {
                          <rpt-filter-form [report]="report" [form]="form" [hidden]="store.hiddenKeys()" [isDynamic]="isFullPage()" />
                        }
                      </div>
                    }
                  } @else {
                    <!-- Empty State: No report selected -->
                    <div class="flex flex-col items-center justify-center h-full min-h-[220px] p-6 text-center bg-white rounded-md border border-slate-200">
                      <div class="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                        <i class="pi pi-sliders-h text-lg"></i>
                      </div>
                      <h3 class="text-xs font-bold text-slate-800 m-0 mb-1">
                        {{ t('label.noReportSelected', 'No Report Selected') }}
                      </h3>
                      <p class="text-[11px] text-slate-500 max-w-xs m-0">
                        {{ t('label.selectReportPrompt', 'Choose any report from the list to configure filters and generate documents.') }}
                      </p>
                    </div>
                  }
                </div>

                <!-- Sticky Footer Action Bar (Pinned & Always Visible at Bottom) -->
                <div class="rpt-footer-bar flex items-center justify-end px-3 py-1.5 bg-white border-t border-surface-border shadow-xs shrink-0 z-10">
                  <div class="flex items-center gap-2">
                    <!-- Format Dropdown on same generate report section card just before that button -->
                    <p-select
                      [options]="formatDropdownOptions()"
                      [ngModel]="store.formatId()"
                      (ngModelChange)="store.formatId.set($event)"
                      optionLabel="label"
                      optionValue="id"
                      appendTo="body"
                      size="small"
                      styleClass="rpt-format-select !h-8 !w-32"
                      [disabled]="!store.report() || store.generating()">
                      <ng-template #selectedItem let-selectedOption>
                        @if (selectedOption) {
                          <div class="flex items-center gap-1.5 text-xs font-semibold">
                            <i [class]="formatIcon(selectedOption.id)" [style.color]="formatColor(selectedOption.id)"></i>
                            <span>{{ selectedOption.label }}</span>
                          </div>
                        }
                      </ng-template>
                      <ng-template #item let-option>
                        <div class="flex items-center gap-2 text-xs py-0.5">
                          <i [class]="formatIcon(option.id)" [style.color]="formatColor(option.id)"></i>
                          <span class="font-medium">{{ option.label }}</span>
                          <span class="text-[10px] text-slate-400 uppercase ml-auto">.{{ option.extension }}</span>
                        </div>
                      </ng-template>
                    </p-select>

                    <!-- Generate Report Button -->
                    <p-button
                      [label]="t('buttons.generateReport', 'Generate Report')"
                      icon="pi pi-download"
                      severity="primary"
                      size="small"
                      styleClass="text-xs !h-8 !py-1 !px-3"
                      [loading]="store.generating()"
                      [disabled]="!store.canGenerate()"
                      (onClick)="store.generate()" />
                  </div>
                </div>
              } @else {
                <!-- Collapsed Section 3 Vertical Rail -->
                <div class="flex-1 flex flex-col items-center justify-between py-2 bg-white h-full border-l border-surface-border">
                  <p-button
                    icon="pi pi-angle-double-left"
                    [text]="true"
                    [rounded]="true"
                    size="small"
                    styleClass="w-7 h-7 !p-0 text-primary"
                    (onClick)="toggleSection3()"
                    [pTooltip]="t('tooltips.expandSection', 'Expand section')"
                    tooltipPosition="left" />
                  <div class="flex flex-col items-center gap-2 text-slate-400">
                    <i class="pi pi-sliders-h text-sm"></i>
                    <span class="text-[10px] uppercase font-bold text-slate-500 tracking-wider [writing-mode:vertical-rl] rotate-180">
                      {{ t('label.filters', 'Filters') }}
                    </span>
                  </div>
                  <div></div>
                </div>
              }
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 1 0%;
      height: calc(100dvh - 8.2rem);
      max-height: calc(100dvh - 8.2rem);
      min-height: 0;
      overflow: hidden;
      box-sizing: border-box;
    }

    @media (max-width: 991px) {
      :host {
        height: calc(100dvh - 7.4rem);
        max-height: calc(100dvh - 7.4rem);
      }
    }

    .rpt-page-root {
      display: flex;
      flex-direction: column;
      flex: 1;
      height: 100%;
      min-height: 0;
      width: 100%;
      overflow: hidden;
      padding: 0;
      margin: 0;
      box-sizing: border-box;
      background: var(--surface-ground, #f8fafc);
    }

    .rpt-workbench {
      display: flex;
      flex: 1;
      height: 100%;
      min-height: 0;
      width: 100%;
      overflow: hidden;
      box-sizing: border-box;
      background: var(--surface-card, #ffffff);
      border: 1px solid var(--surface-border, #e2e8f0);
      border-radius: 6px;
    }

    .pane-splitter {
      width: 6px;
      cursor: col-resize;
      position: relative;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
      background-color: transparent;

      &::after {
        content: '';
        width: 2px;
        height: 100%;
        background-color: var(--surface-border, #e2e8f0);
        transition: background-color 0.15s ease, width 0.15s ease;
      }

      &:hover::after,
      &:active::after {
        background-color: var(--primary-color, #3b82f6);
        width: 4px;
      }
    }

    :host ::ng-deep {
      .rpt-format-select.p-select {
        height: 32px !important;
        min-height: 32px !important;
        font-size: 0.8125rem !important;

        .p-select-label {
          padding: 0.25rem 0.5rem !important;
          font-size: 0.8125rem !important;
          display: flex !important;
          align-items: center !important;
        }

        .p-select-dropdown {
          width: 1.75rem !important;
        }
      }
    }
  `],
})
export class ReportsPageComponent {
  readonly store = inject(ReportsStore);
  private readonly i18n = inject(TranslationService);
  readonly icon = piIcon;

  readonly section1Width = signal<number>(240);
  readonly section1Collapsed = signal<boolean>(false);
  readonly section2Width = signal<number>(260);
  readonly section2Collapsed = signal<boolean>(false);
  readonly section3Collapsed = signal<boolean>(false);
  readonly isMaximized = signal<boolean>(false);

  private isDragging1 = false;
  private isDragging2 = false;
  private startX = 0;
  private initialWidth1 = 0;
  private initialWidth2 = 0;

  readonly isFullPage = computed(() => this.isMaximized() || (this.section1Collapsed() && this.section2Collapsed()));

  readonly formatDropdownOptions = computed(() => {
    const report = this.store.report();
    if (!report?.outputFormats?.length) {
      return [
        { id: 'pdf', label: 'PDF', extension: 'pdf' },
        { id: 'xlsx', label: 'Excel', extension: 'xlsx' },
        { id: 'csv', label: 'CSV', extension: 'csv' },
      ];
    }
    return report.outputFormats;
  });

  formatIcon(id?: string): string {
    switch (id?.toLowerCase()) {
      case 'pdf': return 'pi pi-file-pdf';
      case 'xlsx':
      case 'xls':
      case 'excel': return 'pi pi-file-excel';
      case 'csv': return 'pi pi-file';
      default: return 'pi pi-file';
    }
  }

  formatColor(id?: string): string {
    switch (id?.toLowerCase()) {
      case 'pdf': return '#dc2626';
      case 'xlsx':
      case 'xls':
      case 'excel': return '#16a34a';
      case 'csv': return '#2563eb';
      default: return '#64748b';
    }
  }

  t(key: string, fallback: string): string {
    return this.i18n.translate(key, fallback);
  }

  onSelectCategory(id: string) {
    this.store.selectCategory(id);
    if (this.section2Collapsed()) {
      this.section2Collapsed.set(false);
    }
  }

  onSelectReportFromNav(event: { categoryId: string; reportId: string }) {
    this.store.navigateToReport(event.categoryId, event.reportId);
    if (this.section2Collapsed()) {
      this.section2Collapsed.set(false);
    }
    if (this.section3Collapsed()) {
      this.section3Collapsed.set(false);
    }
  }

  toggleSection1() {
    this.section1Collapsed.update(v => !v);
  }

  toggleSection2() {
    this.section2Collapsed.update(v => !v);
  }

  toggleSection3() {
    this.section3Collapsed.update(v => !v);
  }

  toggleMaximize() {
    if (this.isMaximized()) {
      this.section1Collapsed.set(false);
      this.section2Collapsed.set(false);
      this.isMaximized.set(false);
    } else {
      this.section1Collapsed.set(true);
      this.section2Collapsed.set(true);
      this.section3Collapsed.set(false);
      this.isMaximized.set(true);
    }
  }

  resetLayout() {
    this.section1Width.set(240);
    this.section2Width.set(260);
    this.section1Collapsed.set(false);
    this.section2Collapsed.set(false);
    this.section3Collapsed.set(false);
    this.isMaximized.set(false);
  }

  resetSection1Width() {
    this.section1Width.set(240);
  }

  resetSection2Width() {
    this.section2Width.set(260);
  }

  startResize1(event: MouseEvent) {
    event.preventDefault();
    this.isDragging1 = true;
    this.startX = event.clientX;
    this.initialWidth1 = this.section1Width();

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isDragging1) return;
      const delta = e.clientX - this.startX;
      const newWidth = Math.max(160, Math.min(450, this.initialWidth1 + delta));
      this.section1Width.set(newWidth);
    };

    const onMouseUp = () => {
      this.isDragging1 = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }

  startResize2(event: MouseEvent) {
    event.preventDefault();
    this.isDragging2 = true;
    this.startX = event.clientX;
    this.initialWidth2 = this.section2Width();

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isDragging2) return;
      const delta = e.clientX - this.startX;
      const newWidth = Math.max(200, Math.min(550, this.initialWidth2 + delta));
      this.section2Width.set(newWidth);
    };

    const onMouseUp = () => {
      this.isDragging2 = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }
}
