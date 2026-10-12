import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { IntroduceWidget } from '@/pages/dashboard/saas/components/introducewidget';
import { UpgradeWidget } from '@/pages/dashboard/saas/components/upgradewidget';
import { MyWorkspaceWidget } from '@/pages/dashboard/saas/components/myworkspacewidget';
import { ProjectOverviewWidget } from '@/pages/dashboard/saas/components/projectoverviewwidget';

@Component({
    selector: 'app-dashboard-saas',
    standalone: true,
    imports: [IntroduceWidget, UpgradeWidget, MyWorkspaceWidget, ProjectOverviewWidget],
    template: `
        <div style="width: 100%; display: flex; justify-content: center; align-items: center; gap: 16px; margin-bottom: 24px;">
            <button (click)="goToDashboard('analytics')" title="Go to Analytics Dashboard" style="background: #fff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.10); min-width: 180px; height: 44px; display: flex; align-items: center; justify-content: center; border: 1px solid #2196f3; color: #2196f3; font-weight: 500; font-size: 16px; cursor: pointer;">
                Analytics Dashboard
            </button>
            <button (click)="goToDashboard('sales')" title="Go to Sales Dashboard" style="background: #fff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.10); min-width: 180px; height: 44px; display: flex; align-items: center; justify-content: center; border: 1px solid #e91e63; color: #e91e63; font-weight: 500; font-size: 16px; cursor: pointer;">
                Sales Dashboard
            </button>
        </div>
        <div class="grid grid-cols-12 gap-8 mt-1">
        <div class="col-span-12 md:col-span-8">
            <introduce-widget />
        </div>
        <div class="col-span-12 md:col-span-4">
            <upgrade-widget />
        </div>
        <div class="col-span-12">
            <my-workspace-widget />
        </div>
        <div class="col-span-12">
            <project-overview-widget />
        </div>
    </div>
     
    `
})
export class DashboardSaas {
    constructor(private router: Router) { }
    goToDashboard(type: 'analytics' | 'sales') {
        this.router.navigate([`/dashboards/${type}`]);
    }
}
