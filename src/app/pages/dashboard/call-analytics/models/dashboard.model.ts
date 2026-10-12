export interface DateRange {
  from: string;
  to: string;
  preset?: string;
}

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterState {
  selected: string | null;
  options: FilterOption[];
}

export interface GlobalFilters {
  dateRange: DateRange;
  agent: FilterState;
  callTypeCategory: FilterState;
  campaign: FilterState;
  freshRepeat: FilterState;
}

export interface WidgetFilters {
  agent?: {
    selected: any;
    optionsRef?: string;
  };
  campaign?: any;
  callTypeCategory?: any;
  freshRepeat?: any;
}

export interface RankedBarDatum {
  label: string;
  count: number;
  isTop: boolean;
}

export interface AgentBreakdown {
  word: string;
  count: number;
}

export interface GroupedBarDatum {
  agent: string;
  agentId: string;
  positiveWordCount: number;
  breakdown: AgentBreakdown[];
}

export interface DonutDatum {
  label: string;
  count: number;
  percentage: number;
}

export interface FollowupRow {
  agentId: string;
  campaign: string;
  committedDate: string;
}

export interface Widget {
  id: string;
  title: string;
  chartType: 'bar' | 'groupedBar' | 'donut' | 'pie' | 'table';
  orientation?: 'horizontal' | 'vertical';
  sort?: 'desc' | 'asc';
  highlightTopN?: number;
  topColor?: string;
  secondaryColor?: string;
  drilldown?: boolean;
  rankBy?: string;
  dateLogic?: {
    direction: string;
    defaultPreset: string;
    mirrorOf: string;
    from: string;
    to: string;
  };
  sortable?: boolean;
  defaultSortField?: string;
  defaultSortOrder?: 'asc' | 'desc';
  columns?: { field: string; header: string; type?: string }[];
  applicableGlobalFilters: string[];
  widgetFilters: WidgetFilters;
  data: RankedBarDatum[] | GroupedBarDatum[] | DonutDatum[] | FollowupRow[] | any[];
}

export interface DashboardConfig {
  meta: {
    dashboardName: string;
    generatedAt: string;
    refreshMode: string;
    refreshIntervalMinutes: number;
  };
  widgets: Widget[];
}
