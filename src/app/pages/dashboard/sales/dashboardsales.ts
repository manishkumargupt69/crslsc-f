import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { StatsWidget } from '@/pages/dashboard/sales/components/statswidget';
import { ContactWidget } from '@/pages/dashboard/sales/components/contactwidget';
import { OrderGraphWidget } from '@/pages/dashboard/sales/components/ordergraphwidget';
import { CustomTimelineWidget } from '@/pages/dashboard/sales/components/customtimelinewidget';
import { SalesTableWidget } from '@/pages/dashboard/sales/components/salestablewidget';
import { ChatWidget } from '@/pages/dashboard/sales/components/chatwidget';
import { ActivityWidget } from '@/pages/dashboard/sales/components/activitywidget';
import { BestSellersWidget } from '@/pages/dashboard/sales/components/bestsellerswidget';

@Component({
    selector: 'app-dashboard-sales',
    standalone: true,
    imports: [StatsWidget, ContactWidget, OrderGraphWidget, CustomTimelineWidget, SalesTableWidget, ChatWidget, ActivityWidget, BestSellersWidget],
    template: `
        <div style="width: 100%; display: flex; justify-content: center; align-items: center; gap: 16px; margin-bottom: 24px;">
            <button (click)="goToDashboard('analytics')" title="Go to Analytics Dashboard" style="background: #fff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.10); min-width: 180px; height: 44px; display: flex; align-items: center; justify-content: center; border: 1px solid #2196f3; color: #2196f3; font-weight: 500; font-size: 16px; cursor: pointer;">
                Analytics Dashboard
            </button>
            <button (click)="goToDashboard('saas')" title="Go to Saas Dashboard" style="background: #fff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.10); min-width: 180px; height: 44px; display: flex; align-items: center; justify-content: center; border: 1px solid #4caf50; color: #4caf50; font-weight: 500; font-size: 16px; cursor: pointer;">
                Saas Dashboard
            </button>
        </div>
        <div class="grid grid-cols-12 gap-8">
        <stats-widget />
        <div class="col-span-12 lg:col-span-6">
            <contact-widget />
        </div>
        <div class="col-span-12 lg:col-span-6">
            <order-graph-widget />
        </div>
        <div class="col-span-12 lg:col-span-6">
            <custom-timeline-widget />
        </div>
        <div class="col-span-12 md:col-span-12 lg:col-span-6">
            <sales-table-widget />
        </div>
        <div class="col-span-12 lg:col-span-6">
            <chat-widget />
        </div>
        <div class="col-span-12 lg:col-span-3">
            <activity-widget />
        </div>
        <div class="col-span-12 lg:col-span-3">
            <best-sellers-widget />
        </div>
    </div>
     
    `
})
export class DashboardSales {
    constructor(private router: Router) { }
    goToDashboard(type: 'analytics' | 'saas') {
        this.router.navigate([`/dashboards/${type}`]);
    }
}
