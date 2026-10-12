import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, combineLatest } from 'rxjs';
import { takeUntil, switchMap, debounceTime, tap, finalize } from 'rxjs/operators';

import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { DatePickerModule } from 'primeng/datepicker';
import { ChartModule } from 'primeng/chart';
import { TableModule } from 'primeng/table';
import { CardModule } from 'primeng/card';
import { TooltipModule } from 'primeng/tooltip';

import { DashboardFilterService } from './services/dashboard-filter.service';
import { DashboardDataService } from './services/dashboard-data.service';
import { DashboardConfig, Widget, GlobalFilters, WidgetFilters } from './models/dashboard.model';


import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-call-analytics',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule,
    SelectModule,
    SelectButtonModule,
    DatePickerModule,
    ChartModule,
    TableModule,
    CardModule,
    TooltipModule
  ],
  templateUrl: './call-analytics.component.html',
  styleUrls: ['./call-analytics.component.scss']
})
export class CallAnalyticsComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();

  filterService = inject(DashboardFilterService);
  dataService = inject(DashboardDataService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  isLoading = true;
  config!: DashboardConfig;
  
  // Local state for the template
  get quickDateRanges(): any[] {
    return [
      { key: 'today',      label: this.t('label.today', 'Today') },
      { key: 'yesterday',  label: this.t('label.yesterday', 'Yesterday') },
      { key: 'last7days',  label: this.t('label.last7Days', 'Last 7 Days'),  isDefault: true },
      { key: 'last30days', label: this.t('label.last30Days', 'Last 30 Days') },
      { key: 'thisMonth',  label: this.t('label.thisMonth', 'This Month') },
      { key: 'lastMonth',  label: this.t('label.lastMonth', 'Last Month') },
      { key: 'custom',     label: this.t('label.customRange', 'Custom Range') }
    ];
  }
  
  globalFilters: GlobalFilters = {
    dateRange: {
      preset: 'last7days',
      from: new Date(new Date().setDate(new Date().getDate() - 6)).toISOString(),
      to: new Date().toISOString()
    },
    agent: { selected: null, options: [] },
    callTypeCategory: { selected: null, options: [] },
    campaign: { selected: null, options: [] },
    freshRepeat: { selected: 'ALL', options: [
      { label: 'All', value: 'ALL' },
      { label: 'Fresh', value: 'FRESH' },
      { label: 'Repeat', value: 'REPEAT' }
    ]}
  };
  customDateRange: Date[] = [];
  
  // Hardcoded UI configurations for each widget type
  private readonly WIDGET_TEMPLATES: Record<string, Partial<Widget>> = {
    'top_positive_words': {
      title: 'Top Positive Words',
      chartType: 'bar',
      orientation: 'horizontal',
      sort: 'desc',
      highlightTopN: 1,
      drilldown: true
    },
    'top_negative_words': {
      title: 'Top Negative Words',
      chartType: 'bar',
      orientation: 'horizontal',
      sort: 'desc',
      highlightTopN: 1,
      drilldown: true
    },
    'top_stopwords': {
      title: 'Top Stopwords',
      chartType: 'bar',
      orientation: 'horizontal',
      sort: 'desc',
      highlightTopN: 1,
      drilldown: true
    },
    'positive_words_by_top5_category': {
      title: 'Positive Words by Category',
      chartType: 'bar',
      orientation: 'horizontal',
      sort: 'desc',
      highlightTopN: 1
    },
    'call_distribution_fresh_repeat': {
      title: 'Fresh vs Repeat',
      chartType: 'pie'
    },
    'next_followup_committed': {
      title: 'Next Followup Committed',
      chartType: 'table',
      sortable: true,
      defaultSortField: 'committedDate',
      defaultSortOrder: 'asc',
      columns: [
        { field: 'agentId', header: 'Agent Id' },
        { field: 'campaign', header: 'Campaign' },
        { field: 'committedDate', header: 'Date', type: 'date' }
      ]
    }
  };
  
  widgets: any[] = [];
  widgetData: Record<string, any> = {};
  widgetCharts: Record<string, any> = {};
  rawData: any = null;

  ngOnInit() {
    const initialPayload = {
      fromDate: this.globalFilters.dateRange.from,
      toDate: this.globalFilters.dateRange.to
    };

    this.dataService.getDashboardConfig(initialPayload).pipe(
      takeUntil(this.destroy$)
    ).subscribe(config => {
      this.config = config as any;
      
      // Extract dynamic dropdown options from the returned data
      this.extractDynamicFilters(config);
      
      // Store raw widgets data for local filtering
      this.rawData = JSON.parse(JSON.stringify(config));
      
      this.filterService.setGlobalFilters(this.globalFilters);
      this.isLoading = false;

      // Subscribe to filter changes to reload widgets
      this.filterService.filtersChanged$.pipe(
        takeUntil(this.destroy$),
        debounceTime(300)
      ).subscribe((event: any) => {
        if (event && event.reloadData) {
          this.isLoading = true;
          const payload = {
            fromDate: this.globalFilters.dateRange.from,
            toDate: this.globalFilters.dateRange.to
          };
          this.dataService.getDashboardConfig(payload).subscribe(newConfig => {
            this.rawData = JSON.parse(JSON.stringify(newConfig));
            this.applyLocalFilters();
            this.isLoading = false;
          });
        } else {
          // Local filter only
          this.applyLocalFilters(event.widgetId);
        }
      });

      this.applyLocalFilters();
    });
  }

  extractDynamicFilters(widgets: any[]) {
    const agents = new Map<string, string>();
    const campaigns = new Map<string, string>();
    const callTypes = new Set<string>();

    widgets.forEach(widget => {
      const widgetAgents = new Map<string, string>();
      const widgetCampaigns = new Map<string, string>();

      if (widget.data && Array.isArray(widget.data)) {
        widget.data.forEach((d: any) => {
          if (d.agentId) {
            const label = d.agentName ? `${d.agentName} (${d.agentId})` : d.agentId;
            agents.set(d.agentId, label);
            widgetAgents.set(d.agentId, label);
          }
          const campId = d.campaignId || d.campaign;
          if (campId) {
            campaigns.set(campId, d.campaignName || d.campaign || campId);
            widgetCampaigns.set(campId, d.campaignName || d.campaign || campId);
          }
          if (d.callTypeCategory) {
            callTypes.add(d.callTypeCategory);
          }
        });
      }
      
      // Ensure widgetFilters object is initialized for the template
      const template = this.WIDGET_TEMPLATES[widget.id] || {};
      Object.assign(widget, template);
      widget.widgetFilters = {
        agent: { 
          selected: null,
          options: Array.from(widgetAgents.entries()).map(([value, label]) => ({ label, value }))
        },
        campaign: { 
          selected: null,
          options: Array.from(widgetCampaigns.entries()).map(([value, label]) => ({ label, value }))
        }
      };
    });

    this.globalFilters.agent.options = Array.from(agents.entries()).map(([value, label]) => ({ label, value }));
    this.globalFilters.campaign.options = Array.from(campaigns.entries()).map(([value, label]) => ({ label, value }));
    this.globalFilters.callTypeCategory.options = Array.from(callTypes).map(val => ({ label: val, value: val }));
  }

  applyLocalFilters(targetWidgetId?: string) {
    if (!this.rawData) return;
    const overrides = this.filterService.widgetOverrides();
    
    // Ensure this.widgets is initialized with a copy of rawData if empty
    if (this.widgets.length === 0) {
      this.widgets = this.rawData.map((rawWidget: any) => ({
        ...this.WIDGET_TEMPLATES[rawWidget.id],
        id: rawWidget.id,
        widgetFilters: rawWidget.widgetFilters || {
          agent: { selected: null, options: [] },
          campaign: { selected: null, options: [] }
        }
      }));
    }
    
    this.widgets.forEach(widget => {
      // If a specific widget was changed, skip others
      if (targetWidgetId && widget.id !== targetWidgetId) return;
      
      const rawWidget = this.rawData.find((r: any) => r.id === widget.id);
      if (!rawWidget) return;
      
      const widgetOverride = overrides[widget.id];
      let filteredData = JSON.parse(JSON.stringify(rawWidget.data));
      
      if (widgetOverride && Array.isArray(filteredData)) {
        const agentFilter = widgetOverride.agent;
        const campaignFilter = widgetOverride.campaign;
        
        filteredData = filteredData.filter((d: any) => {
          let match = true;
          if (agentFilter && d.agentId && d.agentId !== agentFilter) match = false;
          
          // Use campaignId if it exists, otherwise fall back to campaign (for legacy data)
          const dataCampaignId = d.campaignId || d.campaign;
          if (campaignFilter && dataCampaignId !== campaignFilter) match = false;
          
          return match;
        });
      }
      
      // Aggregate after filtering for charts
      if (widget.chartType === 'bar' || widget.chartType === 'pie' || widget.chartType === 'donut') {
         const aggregated = new Map<string, any>();
         filteredData.forEach((d: any) => {
           if (aggregated.has(d.label)) {
              aggregated.get(d.label).count += d.count;
           } else {
              aggregated.set(d.label, { ...d });
           }
         });
         filteredData = Array.from(aggregated.values());
      }
      
      // Selectively update widgetData and widgetCharts to avoid full dashboard re-renders
      this.widgetData[widget.id] = filteredData;
      if (widget.chartType === 'bar' || widget.chartType === 'groupedBar' || widget.chartType === 'donut' || widget.chartType === 'pie') {
        const tempWidget = { ...widget, data: filteredData };
        this.widgetCharts[widget.id] = this.buildChartData(tempWidget as any);
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // --- Filter Actions ---

  onDateRangePresetChange() {
    const preset = this.globalFilters.dateRange.preset;
    if (preset === 'custom') {
      // Don't update global filters yet, wait for user to select range
      return;
    }
    
    // Compute dates based on preset
    const to = new Date();
    const from = new Date();
    
    switch (preset) {
      case 'today':
        from.setHours(0, 0, 0, 0);
        break;
      case 'yesterday':
        from.setDate(from.getDate() - 1);
        from.setHours(0, 0, 0, 0);
        to.setDate(to.getDate() - 1);
        to.setHours(23, 59, 59, 999);
        break;
      case 'last7days':
        from.setDate(from.getDate() - 6);
        from.setHours(0, 0, 0, 0);
        break;
      case 'last30days':
        from.setDate(from.getDate() - 29);
        from.setHours(0, 0, 0, 0);
        break;
      case 'thisMonth':
        from.setDate(1);
        from.setHours(0, 0, 0, 0);
        break;
      case 'lastMonth':
        from.setMonth(from.getMonth() - 1);
        from.setDate(1);
        from.setHours(0, 0, 0, 0);
        to.setDate(0); // last day of previous month
        to.setHours(23, 59, 59, 999);
        break;
    }

    this.filterService.updateGlobalFilter('dateRange', {
      preset,
      from: from.toISOString(),
      to: to.toISOString()
    });
  }

  onCustomDateSelect() {
    if (this.customDateRange && this.customDateRange.length === 2 && this.customDateRange[1]) {
      this.filterService.updateGlobalFilter('dateRange', {
        preset: 'custom',
        from: this.customDateRange[0].toISOString(),
        to: this.customDateRange[1].toISOString()
      });
    }
  }

  onGlobalFilterChange(key: keyof GlobalFilters, event: any) {
    this.filterService.updateGlobalFilter(key, this.globalFilters[key]);
  }

  onWidgetFilterChange(widgetId: string, filterKey: string, event: any) {
    const override: any = {};
    override[filterKey] = event.value;
    this.filterService.setWidgetOverride(widgetId, override);
  }

  // --- Data Processing ---

  processWidgetsData(widgets: Widget[]) {
    widgets.forEach(w => {
      this.widgetData[w.id] = w.data;
      if (w.chartType === 'bar' || w.chartType === 'groupedBar' || w.chartType === 'donut' || w.chartType === 'pie') {
        this.widgetCharts[w.id] = this.buildChartData(w);
      }
    });
  }

  buildChartData(widget: Widget) {
    const data = widget.data;
    const isHorizontal = widget.orientation === 'horizontal'; // JSON says horizontal, but we will make it vertical to match old theme if they want "bars also show like that". Actually I will just force vertical (remove indexAxis: 'y') or style it exactly like the old theme.
    
    if (widget.chartType === 'bar') {
      const labels = data.map((d: any) => d.label);
      const counts = data.map((d: any) => d.count);
      let bgColors: string[] = [];
      
      if (widget.id === 'top_positive_words' || widget.id === 'positive_words_by_top5_category') {
        bgColors = data.map((d: any) => d.isTop ? '#22C55E' : '#BBF7D0');
      } else if (widget.id === 'top_negative_words') {
        bgColors = data.map((d: any) => d.isTop ? '#EF4444' : '#FECACA');
      } else if (widget.id === 'top_stopwords') {
        bgColors = data.map((d: any) => d.isTop ? '#64748B' : '#E2E8F0');
      } else {
        const palette = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#14B8A6', '#F97316', '#06B6D4'];
        bgColors = data.map((_: any, i: number) => palette[i % palette.length]);
      }

      return {
        data: {
          labels,
          datasets: [{
            data: counts,
            backgroundColor: bgColors,
            borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
            barThickness: 26
          }]
        },
        options: {
          maintainAspectRatio: false,
          layout: { padding: 10 },
          plugins: {
            legend: { display: false },
            tooltip: { enabled: true }
          },
          scales: {
            x: {
              ticks: { color: '#64748B', font: { size: 11 } },
              grid: { display: false }
            },
            y: {
              beginAtZero: true,
              ticks: { color: '#64748B', font: { size: 11 } },
              grid: { color: '#E2E8F0' },
              border: { dash: [4, 4], display: false }
            }
          }
        }
      };
    } 
    else if (widget.chartType === 'donut' || widget.chartType === 'pie') {
      const labels = data.map((d: any) => d.label);
      const counts = data.map((d: any) => d.count);
      
      return {
        data: {
          labels,
          datasets: [{
            data: counts,
            backgroundColor: ['#F59E0B', '#10B981', '#3B82F6', '#EF4444'],
            hoverBackgroundColor: ['#D97706', '#059669', '#2563EB', '#DC2626'],
            borderWidth: 2,
            borderColor: '#ffffff',
            radius: '65%' // Scaled down further to guarantee it fits in the card
          }]
        },
        options: {
          maintainAspectRatio: false,
          cutout: widget.chartType === 'pie' ? '0%' : '70%',
          layout: { padding: { top: 0, bottom: 0, left: 10, right: 10 } },
          plugins: {
            legend: { 
              display: true,
              position: 'right',
              labels: {
                color: '#64748B',
                usePointStyle: true,
                boxWidth: 8,
                font: { size: 10 }
              }
            }
          }
        }
      };
    }
    else if (widget.chartType === 'groupedBar') {
      const agents = data.map((d: any) => d.agent);
      // Determine all unique words across all agents
      const wordSet = new Set<string>();
      data.forEach((d: any) => d.breakdown.forEach((b: any) => wordSet.add(b.word)));
      const words = Array.from(wordSet);

      const datasets = words.map((word, i) => {
        const counts = data.map((d: any) => {
          const breakdown = d.breakdown.find((b: any) => b.word === word);
          return breakdown ? breakdown.count : 0;
        });
        
        const colors = ['#3B82F6', '#10B981', '#F59E0B', '#6366F1', '#EC4899'];
        return {
          label: word,
          data: counts,
          backgroundColor: colors[i % colors.length],
          borderRadius: 3
        };
      });

      return {
        data: {
          labels: agents,
          datasets: datasets
        },
        options: {
          maintainAspectRatio: false,
          layout: { padding: 10 },
          plugins: { 
            legend: { 
              position: 'bottom',
              labels: { color: '#64748B', usePointStyle: true, boxWidth: 8, font: { size: 11 } }
            } 
          },
          scales: {
            x: { 
              stacked: true,
              ticks: { color: '#64748B', font: { size: 11 } },
              grid: { display: false }
            },
            y: { 
              stacked: true, 
              beginAtZero: true,
              ticks: { color: '#64748B', font: { size: 11 } },
              grid: { color: '#E2E8F0' },
              border: { dash: [4, 4], display: false }
            }
          }
        }
      };
    }

    return null;
  }
}