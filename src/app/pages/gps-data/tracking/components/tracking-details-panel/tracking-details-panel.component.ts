import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  computed,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { CalendarModule } from 'primeng/calendar';
import { DropdownModule } from 'primeng/dropdown';

import { TrackingFacade } from '@/pages/gps-data/tracking/tracking.facade';
import {
  ActivityRangePreset,
  ActivityTab,
  Vehicle,
  VehicleActivityDetails,
  VehicleActivityItem
} from '@/pages/gps-data/tracking/tracking.model';

interface RangePresetOption {
  label: string;
  value: ActivityRangePreset;
}

@Component({
  selector: 'app-tracking-details-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, CalendarModule, DropdownModule],
  templateUrl: './tracking-details-panel.component.html',
  styleUrls: ['./tracking-details-panel.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TrackingDetailsPanelComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) vehicle!: Vehicle;
  @Output() closed = new EventEmitter<void>();

  private readonly trackingFacade = inject(TrackingFacade);
  private readonly destroy$ = new Subject<void>();

  readonly isLoading = signal(false);
  readonly details = signal<VehicleActivityDetails | null>(null);
  readonly selectedTab = signal<ActivityTab>('all');
  readonly selectedRange = signal<ActivityRangePreset>('yesterday');
  readonly customFrom = signal<Date | null>(null);
  readonly customTo = signal<Date | null>(null);
  readonly isFilterSectionOpen = signal(true);

  readonly rangeOptions: RangePresetOption[] = [
    { label: 'Yesterday', value: 'yesterday' },
    { label: 'Last 24 Hours', value: 'last24Hours' },
    { label: 'Last Week', value: 'lastWeek' },
    { label: 'Last Month', value: 'lastMonth' },
    { label: 'Custom Range', value: 'custom' }
  ];

  readonly tabOptions: { label: string; value: ActivityTab }[] = [
    { label: 'All', value: 'all' },
    { label: 'Movement', value: 'movement' },
    { label: 'Stoppages', value: 'stoppage' },
    { label: 'Alerts', value: 'alert' }
  ];

  readonly filteredItems = computed(() => {
    const tab = this.selectedTab();
    const details = this.details();
    if (!details) return [];
    if (tab === 'all') return details.items;
    return details.items.filter(item => item.type === tab);
  });

  get tabCounts(): Record<ActivityTab, number> {
    const details = this.details();
    const items = details?.items ?? [];
    return {
      all: items.length,
      movement: items.filter(item => item.type === 'movement').length,
      stoppage: items.filter(item => item.type === 'stoppage').length,
      alert: items.filter(item => item.type === 'alert').length
    };
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['vehicle']?.currentValue) {
      this.selectedTab.set('all');
      this.selectRange('yesterday');
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  selectTab(tab: ActivityTab): void {
    this.selectedTab.set(tab);
  }

  toggleFilterSection(): void {
    this.isFilterSectionOpen.update(value => !value);
  }

  getTabClass(tab: ActivityTab): string {
    switch (tab) {
      case 'movement':
        return 'trk-detail__tab--movement';
      case 'stoppage':
        return 'trk-detail__tab--stoppage';
      case 'alert':
        return 'trk-detail__tab--alert';
      default:
        return 'trk-detail__tab--all';
    }
  }

  selectRange(preset: ActivityRangePreset): void {
    this.selectedRange.set(preset);
    const { from, to } = this.resolveRange(preset);
    this.customFrom.set(from);
    this.customTo.set(to);

    if (preset !== 'custom') {
      this.loadDetails(from, to);
    }
  }

  applyCustomRange(): void {
    const from = this.customFrom();
    const to = this.customTo();
    if (!from || !to) return;
    this.loadDetails(from, to);
  }

  getItemIcon(item: VehicleActivityItem): string {
    switch (item.type) {
      case 'movement':
        return 'pi pi-arrow-right';
      case 'stoppage':
        return 'pi pi-stop-circle';
      case 'alert':
        return 'pi pi-bell';
      default:
        return 'pi pi-circle';
    }
  }

  getItemAccent(item: VehicleActivityItem): string {
    switch (item.type) {
      case 'movement':
        return '#0f766e';
      case 'stoppage':
        return '#dc2626';
      case 'alert':
        return '#d97706';
      default:
        return '#64748b';
    }
  }

  private loadDetails(from: Date, to: Date): void {
    if (!this.vehicle?.id) return;
    this.isLoading.set(true);
    this.details.set(null);

    this.trackingFacade.getVehicleActivityDetails(this.vehicle.id, from, to)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (details) => {
          this.details.set(details);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
        }
      });
  }

  private resolveRange(preset: ActivityRangePreset): { from: Date; to: Date } {
    const now = new Date();

    switch (preset) {
      case 'yesterday': {
        const from = new Date(now);
        from.setDate(from.getDate() - 1);
        from.setHours(0, 0, 0, 0);
        const to = new Date(from);
        to.setHours(23, 59, 59, 999);
        return { from, to };
      }
      case 'last24Hours':
        return { from: new Date(now.getTime() - 24 * 60 * 60 * 1000), to: now };
      case 'lastWeek':
        return { from: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), to: now };
      case 'lastMonth':
        return { from: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), to: now };
      case 'custom':
      default:
        return {
          from: this.customFrom() ?? new Date(now.getTime() - 24 * 60 * 60 * 1000),
          to: this.customTo() ?? now
        };
    }
  }
}
