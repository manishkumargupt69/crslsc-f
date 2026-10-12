import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { VisibilityService } from '../cn-tracking.service';
import { ButtonModule } from 'primeng/button';
import { GlobalService } from '@/pages/masterData/global/global.service';

@Component({
    selector: 'app-customer-goods-tracking',
    standalone: true,
    imports: [CommonModule, FormsModule, InputTextModule, ButtonModule],
    templateUrl: './customer-goods-tracking.component.html',
    styleUrl: './customer-goods-tracking.component.scss'
})
export class CustomerGoodsTrackingComponent {
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    showAllDetails: boolean = false;
    gcNumber: string = '';
    trackingTimeline: any[] = [];
    loading = false;
    searched = false;
    selectedStep: number | null = null;
    allStatuses: any[] = [];
    showInfo = false;

    constructor(
        private trackingService: VisibilityService,
        private quickService: GlobalService
    ) {}

    onViewDetail() {
        this.showAllDetails = !this.showAllDetails;
    }

    onGcInput() {
        if (this.gcNumber) {
            this.trackingTimeline = [];
            this.searched = false;
        } else {
            this.trackingTimeline = [];
            this.searched = false;
        }
    }

    onStepHover(index: number) {
        this.selectedStep = index;
    }

    onStepLeave() {
        this.selectedStep = null;
    }

    onGcSearch() {
        this.searched = false;
        this.trackingTimeline = [];
        this.loading = true;
        this.selectedStep = null;
        const statusPayload = { filters: { codeType: 'CNStatus' }, sortBy: 'moduleName', sortOrder: 'asc' };
        this.quickService.getQuickCode(statusPayload).subscribe({
            next: (statusRes: any) => {
                this.allStatuses = Array.isArray(statusRes?.data?.data) ? statusRes.data.data.sort((a: any, b: any) => Number(a.moduleName) - Number(b.moduleName)) : [];
                const gcPayload = {
                    page: 1,
                    limit: 25,
                    filters: { cnNumber: this.gcNumber },
                    include: {
                        fromBranch: true,
                        toLocation: true,
                        gc: {
                            include: {
                                bookingBranch: true,
                                servingBranch: true
                            }
                        }
                    }
                };
                this.trackingService.getPackageTrackingInfo(gcPayload).subscribe({
                    next: (res: any) => {
                        this.trackingTimeline = Array.isArray(res?.data?.data) ? res.data.data : [];
                        this.loading = false;
                        this.searched = true;
                        this.showInfo = !!this.trackingTimeline?.length;
                    },
                    error: () => {
                        this.trackingTimeline = [];
                        this.loading = false;
                        this.searched = true;
                        this.showInfo = false;
                    }
                });
            },
            error: () => {
                this.allStatuses = [];
                this.loading = false;
                this.searched = true;
                this.showInfo = false;
            }
        });
    }

    getTrackingForStatus(statusValue: string) {
        return (this.trackingTimeline || []).find((t: any) => t.status?.toLowerCase() === statusValue?.toLowerCase());
    }

    getLastCompletedStatusIndex(): number {
        if (!this.trackingTimeline || !this.trackingTimeline.length || !this.allStatuses || !this.allStatuses.length) return -1;
        let lastIndex = -1;
        for (let i = 0; i < this.allStatuses.length; i++) {
            const codeValue = this.allStatuses[i].codeValue?.toLowerCase();
            if ((this.trackingTimeline as any[]).some((t: any) => t.status?.toLowerCase() === codeValue)) {
                lastIndex = i;
            }
        }
        return lastIndex;
    }
}
