import { Injectable, signal } from '@angular/core';
import { GlobalFilters } from '../models/dashboard.model';
import { Subject } from 'rxjs';

export interface WidgetFilterOverride {
  widgetId: string;
  filters: {
    agent?: string | null;
    campaign?: string | null;
    callTypeCategory?: string | null;
    freshRepeat?: string | null;
  };
}

@Injectable({
  providedIn: 'root'
})
export class DashboardFilterService {
  // Global filter state
  globalFilters = signal<GlobalFilters | null>(null);

  // Widget specific overrides
  widgetOverrides = signal<Record<string, { agent?: string | null; campaign?: string | null; callTypeCategory?: string | null; freshRepeat?: string | null; }>>({});

  // Emits when filters change to trigger data reload or local re-process
  filtersChanged$ = new Subject<{ reloadData: boolean }>();

  setGlobalFilters(filters: GlobalFilters) {
    this.globalFilters.set(filters);
    this.filtersChanged$.next({ reloadData: true });
  }

  updateGlobalFilter(key: keyof GlobalFilters, value: any) {
    const current = this.globalFilters();
    if (current) {
      this.globalFilters.set({ ...current, [key]: value });
      this.filtersChanged$.next({ reloadData: true });
    }
  }

  setWidgetOverride(widgetId: string, override: { agent?: string | null; campaign?: string | null }) {
    const current = this.widgetOverrides();
    this.widgetOverrides.set({
      ...current,
      [widgetId]: { ...current[widgetId], ...override }
    });
    this.filtersChanged$.next({ reloadData: false });
  }

  getFiltersForWidget(widgetId: string, applicableGlobalFilters: string[]) {
    const globals = this.globalFilters();
    if (!globals) return null;

    const overrides = this.widgetOverrides()[widgetId] || {};

    const filteredGlobals = applicableGlobalFilters.reduce((acc, filterKey) => {
      acc[filterKey] = (globals as any)[filterKey];
      return acc;
    }, {} as any);

    return {
      global: filteredGlobals,
      widget: overrides
    };
  }

  // Pure function to mirror a date range to the future
  mirrorRangeToFuture(range: { from: string; to: string }): { from: string; to: string } {
    const fromDate = new Date(range.from);
    const toDate = new Date(range.to);
    const diffTime = Math.abs(toDate.getTime() - fromDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    // Future range starts from today
    const newFrom = new Date();
    const newTo = new Date();
    newTo.setDate(newTo.getDate() + diffDays);

    return {
      from: newFrom.toISOString().split('T')[0],
      to: newTo.toISOString().split('T')[0]
    };
  }
}
