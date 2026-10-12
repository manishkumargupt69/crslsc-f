import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { VisibilityService } from '../cn-tracking.service';
import { environment } from 'src/environment/environment';
import { Observable, of } from 'rxjs';
import tripTrackingMockData from '../mock-data/trip-tracking.mock.json';
import { TrackingInlineMapComponent, TrackingInlineMapPoint } from '@/shared/components/tracking-inline-map/tracking-inline-map.component';

type TripMilestoneKey = 'tripPlanned' | 'tripLoaded' | 'tripStarted' | 'inTransit' | 'unloaded' | 'tripEnded';

interface TripBasicInfoCard {
    tripNumber: string;
    vehicleNumber: string;
    driverName: string;
    totalWeight: string;
    packageCount: string;
    totalCns: string;
    fcaNumbers: string;
    bookingNumbers: string;
    cnNumbers: string;
    routeInfo: string;
}

interface TripMilestoneItem {
    key: TripMilestoneKey;
    label: string;
    completed: boolean;
    status: string;
    timeStamp: string | null;
}

interface TripVisibilityResponse {
    basicInfo: {
        tripNumber?: string;
        vehicleNumber?: string;
        driverName?: string;
        totalWeight?: string;
        packageCount?: string;
        totalCns?: string;
        fcaNumbers?: string[];
        bookingNumbers?: string[];
        cnNumbers?: string[];
        routeInfo?: string;
    };
    milestoneEvents: Array<{
        status: string;
        timeStamp: string | null;
    }>;
}

interface TripEventItem {
    status: string;
    timeStamp: string | null;
}

@Component({
    selector: 'app-trip-visibility',
    standalone: true,
    imports: [CommonModule, FormsModule, InputTextModule, ButtonModule, TrackingInlineMapComponent],
    templateUrl: './trip-visibility.component.html',
    styleUrl: './trip-visibility.component.scss'
})
export class TripVisibilityComponent {
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    private readonly useDummyTrackingData = environment.useDummyTrackingData;
    tripNumber = '';
    loading = false;
    searched = false;
    showInfo = false;
    selectedMilestoneKey: TripMilestoneKey | null = null;

    basicInfo: TripBasicInfoCard = this.getEmptyBasicInfo();
    milestoneTimeline: TripMilestoneItem[] = [];
    eventLog: TripEventItem[] = [];
    mapPoints: TrackingInlineMapPoint[] = [];

    rawPayload: any = null;
    eventLogRaw: any[] = [];

    constructor(private trackingService: VisibilityService) {}

    onTripInput(): void {
        this.resetTrackingView();
    }

    onMilestoneClick(milestone: TripMilestoneItem): void {
        this.selectedMilestoneKey = milestone.key;
    }

    get tripProgressPercent(): number {
        if (!this.milestoneTimeline.length) {
            return 0;
        }
        const completed = this.milestoneTimeline.filter((item) => item.completed).length;
        return Math.round((completed / this.milestoneTimeline.length) * 100);
    }

    get tripLatestStatus(): string {
        const completed = this.milestoneTimeline.filter((item) => item.completed);
        if (!completed.length) {
            return this.t('label.pending', 'Pending');
        }
        const latest = completed[completed.length - 1];
        const rawStatus = this.getDisplayValue(latest.status || latest.label, this.t('label.pending', 'Pending'));
        return this.getTripNormalizedStatus(rawStatus);
    }

    onTripSearch(): void {
        if (!this.tripNumber) {
            return;
        }

        this.loading = true;
        this.resetTrackingView();

        const payload = {
            tripNumber: this.tripNumber
        };

        this.getTripTrackingResponse(payload).subscribe({
            next: (res: any) => {
                const responseData = this.extractResponseData(res);

                if (responseData?.basicInfo || responseData?.milestoneEvents) {
                    this.applyTripTrackingResponse(responseData);
                    this.loading = false;
                    this.searched = true;
                    this.showInfo = true;
                    return;
                }

                const filteredRows = Array.isArray(responseData) ? responseData : responseData ? [responseData] : [];

                if (!filteredRows.length) {
                    this.loading = false;
                    this.searched = true;
                    this.showInfo = false;
                    return;
                }

                const response = this.buildResponseFromApi(filteredRows);
                this.applyTripTrackingResponse(response);

                this.loading = false;
                this.searched = true;
                this.showInfo = true;
            },
            error: () => {
                this.loading = false;
                this.searched = true;
                this.showInfo = false;
            }
        });
    }

    private getTripTrackingResponse(payload: { tripNumber: string }): Observable<any> {
        if (this.useDummyTrackingData) {
            const requestedTrip = String(payload.tripNumber || '')
                .trim()
                .toLowerCase();
            const mockTrip = String((tripTrackingMockData as any)?.tripNumber || '')
                .trim()
                .toLowerCase();
            const data = requestedTrip && requestedTrip === mockTrip ? tripTrackingMockData : null;
            return of({ data: { data } });
        }

        return this.trackingService.getTripTrackingInfo(payload);
    }

    private extractResponseData(res: any): any {
        return res?.data?.data ?? res?.data ?? res;
    }

    getDisplayValue(value: unknown, fallback = '-'): string {
        if (value === null || value === undefined) {
            return fallback;
        }
        const normalized = String(value).trim();
        if (!normalized || normalized.toLowerCase() === 'null' || normalized.toLowerCase() === 'undefined') {
            return fallback;
        }
        return normalized;
    }

    private resetTrackingView(): void {
        this.showInfo = false;
        this.searched = false;
        this.basicInfo = this.getEmptyBasicInfo();
        this.milestoneTimeline = [];
        this.selectedMilestoneKey = null;
        this.eventLog = [];
        this.mapPoints = [];
        this.rawPayload = null;
        this.eventLogRaw = [];
    }

    private getEmptyBasicInfo(): TripBasicInfoCard {
        return {
            tripNumber: '-',
            vehicleNumber: '-',
            driverName: '-',
            totalWeight: '-',
            packageCount: '-',
            totalCns: '-',
            fcaNumbers: '-',
            bookingNumbers: '-',
            cnNumbers: '-',
            routeInfo: '-'
        };
    }

    private applyTripTrackingResponse(payload: any): void {
        this.rawPayload = payload;
        this.eventLogRaw = (payload?.eventLog || []).slice().sort((a: any, b: any) => this.getDateValue(b?.timeStamp || b?.createdAt) - this.getDateValue(a?.timeStamp || a?.createdAt));

        const basicInfo = payload?.basicInfo || payload?.tripInfo || payload?.summary || {};
        const fcaNumbers = Array.isArray(basicInfo.fcaNumbers) ? basicInfo.fcaNumbers.join(', ') : '-';
        const bookingNumbers = Array.isArray(basicInfo.bookingNumbers) ? basicInfo.bookingNumbers.join(', ') : '-';
        const cnNumbers = Array.isArray(basicInfo.cnNumbers) ? basicInfo.cnNumbers.join(', ') : '-';

        this.basicInfo = {
            tripNumber: this.getDisplayValue(basicInfo.tripNumber || basicInfo.tripNo),
            vehicleNumber: this.getDisplayValue(basicInfo.vehicleNumber || basicInfo.vehicleNo),
            driverName: this.getDisplayValue(basicInfo.driverName || basicInfo.driver),
            totalWeight: this.getDisplayValue(basicInfo.totalWeight || basicInfo.weight),
            packageCount: this.getDisplayValue(basicInfo.packageCount || basicInfo.totalPackages),
            totalCns: this.getDisplayValue(basicInfo.totalCns || basicInfo.cnCount),
            fcaNumbers: this.getDisplayValue(fcaNumbers),
            bookingNumbers: this.getDisplayValue(bookingNumbers),
            cnNumbers: this.getDisplayValue(cnNumbers),
            routeInfo: this.getDisplayValue(basicInfo.routeInfo || basicInfo.route)
        };

        const events = payload?.milestoneEvents || payload?.['eventLog'] || payload?.['tripLifecycle'] || [];
        this.milestoneTimeline = this.buildFixedMilestones(events);
        this.eventLog = (events || [])
            .map((item: any) => ({
                status: this.getDisplayValue(item?.status || item?.title, '-'),
                timeStamp: item?.timeStamp || item?.createdAt || null
            }))
            .reverse();

        this.mapPoints = this.extractMapPoints(payload, events);
    }

    private extractMapPoints(payload: any, events: any[]): TrackingInlineMapPoint[] {
        if (Array.isArray(payload?.mapPoints)) {
            return payload.mapPoints
                .filter((point: any) => Number.isFinite(Number(point?.lat)) && Number.isFinite(Number(point?.lng)))
                .map((point: any) => ({
                    lat: Number(point.lat),
                    lng: Number(point.lng),
                    label: this.getDisplayValue(point.label, '')
                }));
        }

        const eventPoints = (events || [])
            .map((item: any) => ({
                lat: Number(item?.lat),
                lng: Number(item?.lng),
                label: this.getDisplayValue(item?.status || item?.title, '')
            }))
            .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng));

        return eventPoints;
    }

    private buildFixedMilestones(events: Array<{ status: string; timeStamp: string | null }>): TripMilestoneItem[] {
        const definitions: Array<{ key: TripMilestoneKey; label: string; aliases: string[] }> = [
            { key: 'tripPlanned', label: 'Trip Planned', aliases: ['trip planned', 'planned'] },
            { key: 'tripLoaded', label: 'Trip Loaded', aliases: ['trip loaded', 'loaded'] },
            { key: 'tripStarted', label: 'Trip Started', aliases: ['trip started', 'started', 'dispatched', 'departed'] },
            { key: 'inTransit', label: 'In Transit', aliases: ['in transit', 'transit', 'running', 'en route'] },
            { key: 'unloaded', label: 'Unloaded', aliases: ['unloaded'] },
            { key: 'tripEnded', label: 'Trip Ended', aliases: ['trip ended', 'ended', 'completed'] }
        ];

        return definitions.map((definition) => {
            const match = (events || []).find((item) => {
                const status = String(item?.status || '').toLowerCase();
                return definition.aliases.some((alias) => status.includes(alias));
            });

            return {
                key: definition.key,
                label: definition.label,
                completed: !!match,
                status: this.getDisplayValue(match?.status, 'Pending'),
                timeStamp: match?.timeStamp || null
            };
        });
    }

    private buildResponseFromApi(rows: any[]): TripVisibilityResponse {
        const sorted = [...rows].sort((a, b) => this.getDateValue(a?.timeStamp || a?.createdAt) - this.getDateValue(b?.timeStamp || b?.createdAt));
        const latest = sorted[sorted.length - 1] || {};

        const bookingNumbers = this.collectDistinctValues(sorted, ['bookingNo', 'bookingNumber', 'booking.bookingNo', 'gc.bookingNo', 'fca.bookingNo']);

        const cnNumbers = this.collectDistinctValues(sorted, ['cnNumber', 'gcNumber', 'gc.gcNumber', 'gc.cnNumber']);

        const fcaNumbers = this.collectDistinctValues(sorted, ['fcaNo', 'fcaNumber', 'fca.fcaNo', 'fca.fcaNumber']);

        const totalWeight = this.getDisplayValue(latest?.totalWeight || latest?.gc?.totalWeight || latest?.trip?.totalWeight, '-');

        const packageCount = this.getDisplayValue(latest?.noOfPackages || latest?.packageCount || latest?.gc?.noOfPackages || latest?.gc?.packageCount, '-');

        const startHub = this.getDisplayValue(sorted[0]?.source || sorted[0]?.fromBranch?.nameCode || sorted[0]?.fromBranch?.branchName, '-');
        const endHub = this.getDisplayValue(latest?.destination || latest?.toLocation?.nameCode || latest?.toLocation?.branchName, '-');

        return {
            basicInfo: {
                tripNumber: this.getDisplayValue(latest?.tripNumber || latest?.tripNo || latest?.trip?.tripNumber),
                vehicleNumber: this.getDisplayValue(latest?.vehicleNumber || latest?.trip?.vehicle?.vehicleNumber),
                driverName: this.getDisplayValue(latest?.driverName || latest?.trip?.driver?.nameCode || latest?.trip?.driver?.name),
                totalWeight,
                packageCount,
                totalCns: String(cnNumbers.length || latest?.totalCns || '-'),
                fcaNumbers,
                bookingNumbers,
                cnNumbers,
                routeInfo: `${startHub} -> ${endHub}`
            },
            milestoneEvents: sorted.map((item: any) => ({
                status: this.getDisplayValue(item?.status, ''),
                timeStamp: item?.timeStamp || item?.createdAt || null
            }))
        };
    }

    private collectDistinctValues(rows: any[], paths: string[]): string[] {
        const values = new Set<string>();

        rows.forEach((row) => {
            paths.forEach((path) => {
                const value = this.getPathValue(row, path);
                const normalized = this.getDisplayValue(value, '');
                if (normalized) {
                    values.add(normalized);
                }
            });
        });

        return Array.from(values);
    }

    private getPathValue(source: any, path: string): unknown {
        return path.split('.').reduce((acc: any, key) => acc?.[key], source);
    }

    private getDateValue(value: unknown): number {
        if (!value) {
            return 0;
        }
        const parsed = new Date(String(value)).getTime();
        return Number.isFinite(parsed) ? parsed : 0;
    }

    getRoutePercent(): number {
        const summary = this.rawPayload?.summary || {};
        const covered = Number(summary.distanceCoveredKm || 0);
        const total = Number(summary.distanceTotalKm || 0);
        if (total <= 0) return 0;
        return Math.min(100, Math.round((covered / total) * 100));
    }

    getViaStops(): string {
        const stops = this.rawPayload?.stops || [];
        if (stops.length <= 2) return '';
        const via = stops.slice(1, -1).map((s: any) => s.name);
        return via.join(', ');
    }

    getStatusClass(status: string): string {
        const s = (status || '').toLowerCase();
        if (s.includes('delivered') || s.includes('completed') || s.includes('ended')) return 'pill-delivered';
        if (s.includes('transit') || s.includes('started') || s.includes('running') || s.includes('en route')) return 'pill-transit';
        if (s.includes('out for delivery') || s.includes('current') || s.includes('departed')) return 'pill-ofd';
        if (s.includes('undelivered') || s.includes('failed')) return 'pill-failed';
        if (s.includes('planned') || s.includes('loaded') || s.includes('pending') || s.includes('awaiting')) return 'pill-pending';
        return 'pill-pending';
    }

    getTimelineDotClass(event: any): string {
        const s = (event?.status || event?.title || '').toLowerCase();
        if (s.includes('delivered') || s.includes('completed') || s.includes('ended')) return 'dot-green';
        if (s.includes('out for delivery') || s.includes('current') || s.includes('arrived')) return 'dot-orange';
        if (s.includes('failed') || s.includes('undelivered') || s.includes('attempt') || s.includes('delay') || s.includes('halt')) return 'dot-red';
        if (s.includes('transit') || s.includes('loaded') || s.includes('packed') || s.includes('picked') || s.includes('dispatched') || s.includes('started') || s.includes('departed')) return 'dot-blue';
        return 'dot-gray';
    }

    getTripNormalizedStatus(status: string): string {
        const s = (status || '').toLowerCase();
        if (s.includes('completed') || s.includes('ended') || s.includes('complete')) {
            return 'Complete';
        }
        if (s.includes('transit') || s.includes('progress') || s.includes('running')) {
            return 'In Progress';
        }
        if (s.includes('started') || s.includes('dispatch') || s.includes('depart')) {
            return 'Started';
        }
        return status || 'Pending';
    }
}
