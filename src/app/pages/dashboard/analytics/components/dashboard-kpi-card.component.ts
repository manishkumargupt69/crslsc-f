import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Tag } from 'primeng/tag';
import { Tooltip } from 'primeng/tooltip';
import { Skeleton } from 'primeng/skeleton';
import { TranslationService } from '@/core/i18n/translation.service';
import { MetricCardData } from '../dashboardanalytics.service';

@Component({
  selector: 'app-dashboard-kpi-card',
  standalone: true,
  imports: [CommonModule, Tag, Tooltip, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="bg-white border border-slate-200 rounded-xl p-3 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer relative overflow-hidden min-w-0"
      (click)="onCardClick()">
      <!-- Card top color accent -->
      <div
        class="absolute top-0 left-0 right-0 h-[3px]"
        [style.background]="card().accentColor || '#0f8f8e'">
      </div>

      <!-- Header: Title & Icon Box -->
      <div class="flex items-center justify-between gap-2 mb-2 min-w-0">
        <span class="text-xs font-bold text-[#0c3155] truncate tracking-tight" [title]="titleText">
          {{ titleText }}
        </span>
        <div
          class="w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0"
          [ngClass]="card().iconBoxClass || 'bg-teal-50 text-teal-700'">
          <i [class]="card().icon"></i>
        </div>
      </div>

      <!-- Main Metric Value & Status Tag -->
      <div class="flex items-center justify-between gap-1.5 mb-1.5 min-w-0">
        <ng-container *ngIf="card().isLoading; else liveMainMetric">
          <div class="flex flex-col gap-1 py-0.5">
            <p-skeleton width="64px" height="22px" borderRadius="4px"></p-skeleton>
            <p-skeleton width="48px" height="12px" borderRadius="3px"></p-skeleton>
          </div>
          <p-skeleton width="56px" height="20px" borderRadius="12px"></p-skeleton>
        </ng-container>
        <ng-template #liveMainMetric>
          <div
            class="flex flex-col gap-0.5 min-w-0 flex-1 cursor-help"
            [pTooltip]="card().mainTooltip"
            tooltipPosition="top">
            <span class="text-xl font-extrabold text-[#0c3155] leading-tight truncate">
              {{ card().mainValue }}
            </span>
            <span
              *ngIf="card().mainLabel"
              class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
              {{ card().mainLabel }}
            </span>
          </div>
          <p-tag
            *ngIf="card().highlightBadge"
            [value]="card().highlightBadge"
            [severity]="getTagSeverity(card().badgeType)"
            [pTooltip]="card().badgeTooltip"
            tooltipPosition="left"
            class="shrink-0 text-[11px] font-semibold">
          </p-tag>
        </ng-template>
      </div>

      <!-- Breakdown Stats Row -->
      <div
        class="flex items-center gap-1.5 flex-nowrap my-1 w-full min-h-[22px] overflow-hidden">
        <ng-container *ngIf="card().isLoading; else liveStats">
          <p-skeleton width="72px" height="18px" borderRadius="4px"></p-skeleton>
          <p-skeleton width="58px" height="18px" borderRadius="4px"></p-skeleton>
        </ng-container>
        <ng-template #liveStats>
          <span
            *ngFor="let s of card().stats"
            class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium leading-tight whitespace-nowrap cursor-help shrink-0 max-w-full overflow-hidden transition-all duration-150 border hover:-translate-y-0.5 hover:shadow-sm"
            [ngClass]="getStatChipClass(s.badgeClass)"
            [pTooltip]="s.tooltip"
            tooltipPosition="top">
            <span class="w-1.5 h-1.5 rounded-full shrink-0 bg-current opacity-75"></span>
            <span class="truncate text-slate-500 font-medium">{{ s.label }}:</span>
            <span class="font-bold shrink-0 text-[#0c3155]">{{ s.value }}</span>
          </span>
        </ng-template>
      </div>

      <!-- Footer Trend / Note (Optional - hidden by default) -->
      <div
        *ngIf="showFooter() && card().trendText"
        class="text-[11.5px] text-slate-500 truncate flex items-center gap-1.5 pt-1.5 border-t border-dashed border-slate-100 mt-0.5 cursor-help"
        [pTooltip]="card().trendTooltip"
        tooltipPosition="bottom">
        <i [class]="card().trendIcon || 'pi pi-chart-line'"></i>
        <span class="truncate">{{ card().trendText }}</span>
      </div>
    </div>
  `
})
export class DashboardKpiCardComponent {
  private readonly translationService = inject(TranslationService);

  readonly card = input.required<MetricCardData>();
  readonly showFooter = input<boolean>(false);
  readonly cardClick = output<MetricCardData>();

  get titleText(): string {
    const c = this.card();
    if (c.titleKey) {
      return this.translationService.translate(c.titleKey, c.title);
    }
    return c.title;
  }

  onCardClick(): void {
    this.cardClick.emit(this.card());
  }

  getTagSeverity(type?: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast' | undefined {
    switch (type) {
      case 'primary':
      case 'info':
        return 'info';
      case 'warning':
      case 'warn':
        return 'warn';
      case 'success':
        return 'success';
      case 'danger':
        return 'danger';
      case 'secondary':
        return 'secondary';
      case 'contrast':
        return 'contrast';
      default:
        return 'info';
    }
  }

  getStatChipClass(badgeClass?: string): string {
    switch (badgeClass) {
      case 'stat-available':
      case 'stat-closed':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200/80';
      case 'stat-trip':
        return 'bg-sky-50 text-sky-800 border-sky-200/80';
      case 'stat-progress':
      case 'stat-maint':
        return 'bg-amber-50 text-amber-800 border-amber-200/80';
      case 'stat-dnd':
      case 'stat-draft':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'stat-cancel':
        return 'bg-rose-50 text-rose-800 border-rose-200/80';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  }
}
