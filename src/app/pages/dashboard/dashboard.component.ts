import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { TooltipModule } from 'primeng/tooltip';
import { TranslatePipe } from '@/core/i18n';
import { SessionStore } from '@/core/session';

export interface DashboardMetric {
  id: string;
  titleKey: string;
  value: string | number;
  change: string;
  changePositive: boolean;
  icon: string;
  colorClass: string;
}

export interface RecentActivityItem {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  icon: string;
  badgeClass: string;
}

export interface QuickActionItem {
  id: string;
  labelKey: string;
  descriptionKey: string;
  icon: string;
  routerLink: string;
  permission?: string;
}

/**
 * Enterprise Dashboard Overview Component.
 * Follows AGENTS.md Rule 1 (Signal-First APIs & OnPush) and Rule 2 (SessionStore context).
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CardModule, ButtonModule, TooltipModule, TranslatePipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  private readonly router = inject(Router);
  readonly sessionStore = inject(SessionStore);

  readonly user = computed(() => this.sessionStore.user());
  readonly activeCompany = computed(() => this.sessionStore.activeCompany());
  readonly activeBranch = computed(() => this.sessionStore.activeBranch());

  readonly welcomeName = computed(() => this.user()?.name || 'Administrator');

  readonly metrics = signal<DashboardMetric[]>([
    {
      id: 'shipments-total',
      titleKey: 'navbar.operations',
      value: '1,420',
      change: '+14% from last month',
      changePositive: true,
      icon: 'pi pi-box',
      colorClass: 'metric-blue',
    },
    {
      id: 'in-transit',
      titleKey: 'common.status',
      value: '386',
      change: '+6% active on route',
      changePositive: true,
      icon: 'pi pi-truck',
      colorClass: 'metric-amber',
    },
    {
      id: 'delivery-rate',
      titleKey: 'common.operationSuccess',
      value: '98.4%',
      change: '+2.1% SLA compliance',
      changePositive: true,
      icon: 'pi pi-check-circle',
      colorClass: 'metric-emerald',
    },
    {
      id: 'active-clients',
      titleKey: 'navbar.clients',
      value: '124',
      change: 'Active enterprise accounts',
      changePositive: true,
      icon: 'pi pi-users',
      colorClass: 'metric-indigo',
    },
  ]);

  readonly recentActivities = signal<RecentActivityItem[]>([
    {
      id: 'act-1',
      title: 'New Quick Code Created',
      subtitle: 'Code Value "CONTAINER_40FT" added by Admin',
      time: '10 minutes ago',
      icon: 'pi pi-tags',
      badgeClass: 'badge-blue',
    },
    {
      id: 'act-2',
      title: 'Client Profile Updated',
      subtitle: 'Acme Corp shipping address verified',
      time: '45 minutes ago',
      icon: 'pi pi-users',
      badgeClass: 'badge-emerald',
    },
    {
      id: 'act-3',
      title: 'Branch Hub Synchronized',
      subtitle: 'North Hub inventory audit passed',
      time: '2 hours ago',
      icon: 'pi pi-building',
      badgeClass: 'badge-amber',
    },
  ]);

  readonly quickActions = signal<QuickActionItem[]>([
    {
      id: 'qa-quick-codes',
      labelKey: 'navbar.quickCodes',
      descriptionKey: 'info.loadingData',
      icon: 'pi pi-tags',
      routerLink: '/masters/quick-codes',
      permission: 'QUICK_CODE_VIEW',
    },
    {
      id: 'qa-clients',
      labelKey: 'navbar.clients',
      descriptionKey: 'group.basicInfo',
      icon: 'pi pi-users',
      routerLink: '/masters/clients',
      permission: 'CLIENT_VIEW',
    },
    {
      id: 'qa-roles',
      labelKey: 'navbar.roles',
      descriptionKey: 'group.accessControl',
      icon: 'pi pi-shield',
      routerLink: '/settings/roles',
      permission: 'ROLE_MANAGE',
    },
  ]);

  onNavigate(link: string): void {
    void this.router.navigateByUrl(link);
  }
}
