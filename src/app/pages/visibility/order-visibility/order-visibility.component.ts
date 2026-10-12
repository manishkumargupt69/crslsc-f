import { TranslationService } from '@/core/i18n/translation.service';
import { Component, ViewChild, ElementRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { VisibilityService } from '../cn-tracking.service';
import { environment } from 'src/environment/environment';
import { Observable, of } from 'rxjs';
import orderTrackingMockData from '../mock-data/order-tracking.mock.json';
import { TrackingInlineMapComponent, TrackingInlineMapPoint } from '@/shared/components/tracking-inline-map/tracking-inline-map.component';
import { OrderTrackingMapComponent, OvMapNode, OvMapLeg, OvVehicleGps } from './order-tracking-map.component';

type BookingMilestoneKey = 'orderReceived' | 'orderConfirmed' | 'loadingAndPacking' | 'inTransit' | 'outForDelivery' | 'deliveredOrCompleted';

type CnMilestoneKey = 'orderReceived' | 'orderConfirmed' | 'packingAndLoading' | 'tripStarted' | 'inTransit' | 'outForDelivery' | 'delivered' | 'podReceived';

interface BookingBasicInfoCard {
    bookingNumber: string;
    customerName: string;
    consignorName: string;
    consigneeName: string;
    totalWeight: string;
    totalPackages: string;
    totalCns: string;
}

interface BookingMilestoneItem {
    key: BookingMilestoneKey;
    label: string;
    completed: boolean;
    status: string;
    timeStamp: string | null;
}

interface CnMilestoneItem {
    key: CnMilestoneKey;
    label: string;
    completed: boolean;
    status: string;
    timeStamp: string | null;
    description?: string;
    location?: string;
    actor?: string;
}

interface RouteSegment {
    sequence: number;
    fromHub: string;
    toHub: string;
    departureTime: string | null;
    arrivalTime: string | null;
    status: string;
}

interface RouteTrip {
    tripNumber: string;
    driverName: string;
    vehicleNumber: string;
    startTime: string | null;
    endTime: string | null;
    startHub: string;
    endHub: string;
    segments: RouteSegment[];
    status?: string;
}

interface CnBasicInfoCard {
    cnNumber: string;
    customerName: string;
    consignorName: string;
    consigneeName: string;
    packageCount: string;
    totalWeight: string;
    freight?: string | number;
    status?: string;
}

interface CnDetailPayload {
    heading: string;
    basicInfo: {
        cnNumber?: string;
        customerName?: string;
        consignorName?: string;
        consigneeName?: string;
        packageCount?: string;
        totalWeight?: string;
    };
    milestoneEvents: Array<{ status: string; timeStamp: string | null }>;
    routeTrips: RouteTrip[];
}

interface CnDetailView {
    heading: string;
    basicInfo: CnBasicInfoCard;
    milestoneTimeline: CnMilestoneItem[];
    selectedMilestoneKey: CnMilestoneKey | null;
    routeTrips: RouteTrip[];
    mapPoints?: TrackingInlineMapPoint[];
    eventLog?: any[];
    pod?: any;
}

interface OrderVisibilityResponse {
    bookingBasicInfo: {
        bookingNumber?: string;
        customerName?: string;
        consignorName?: string;
        consigneeName?: string;
        totalWeight?: string;
        totalPackages?: string;
        totalCns?: string | number;
    };
    bookingMilestoneEvents: Array<{ status: string; timeStamp: string | null }>;
    cnCards: CnDetailPayload[];
}

interface TimelineEvent {
    status: string;
    timeStamp: string | null;
}

// ── Booking Milestone types ─────────────────────────────────────────────────
type MilestoneStatus = 'completed' | 'in-progress' | 'pending';

interface BookingAction {
    actionName: string;
    status: string;
    completedAt: string | null;
    completedBy?: string;
}

interface BookingActivity {
    activityName: string;
    status: string;
    startedAt: string | null;
    completedAt: string | null;
    actions: BookingAction[];
}

interface HubInfo {
    hubName: string;
    location: string;
    arrivalTime: string | null;
    departureTime: string | null;
    status: string;
}

interface DeliveryStage {
    label: string;
    time: string | null;
    status: string;
}

interface TripDetail {
    tripNumber: string;
    cns: string[];
    status: string;
    // Pickup
    vehicle?: string;
    driver?: string;
    pickupDateTime?: string | null;
    // Line Haul
    hubs?: HubInfo[];
    // Delivery
    deliveryStages?: DeliveryStage[];
}

interface BookingJob {
    jobName: string;
    jobType: 'transport' | 'non-transport';
    transportType?: 'pickup' | 'linehaul' | 'delivery';
    status: string;
    startedAt: string | null;
    completedAt: string | null;
    activities?: BookingActivity[];
    trips?: TripDetail[];
}

interface CnAssignment {
    cnNumber: string;
    status: string;
    assignedAt: string | null;
}

interface OrderMilestone {
    key: string;
    label: string;
    milestoneStatus: MilestoneStatus;
    timeStamp: string | null;
    type: 'order-created' | 'order-confirmed' | 'cn-assigned' | 'job';
    jobData?: BookingJob;
    cnAssignments?: CnAssignment[];
}

// ── Logistics Control Tower Interfaces ────────────────────────────────────

export interface OvAction {
    actionId: string;
    actionName: string;
    status: string;
    plannedAt: string | null;
    startedAt: string | null;
    completedAt: string | null;
    updatedAt: string | null;
    duration: string | null;
    completedBy: string | null;
    eta?: string | null;
}

export interface OvJob {
    jobId: string;
    jobName: string;
    sequenceOrder: number;
    status: string;
    plannedStartAt: string | null;
    actualStartAt: string | null;
    plannedCompletionAt: string | null;
    actualCompletionAt: string | null;
    cnCount: number;
    tripCount: number;
    sourceLocation: string;
    destinationLocation: string;
    actions: OvAction[];
}

export interface OvTrip {
    tripNumber: string;
    tripType: string;
    source: string;
    destination: string;
    vehicleNumber: string;
    driverName: string;
    driverMobile: string;
    startTime: string | null;
    endTime: string | null;
    eta: string | null;
    distance: string;
    delayMinutes: number;
    status: string;
    cns: string[];
}

export interface OvConsignment {
    cnNumber: string;
    weight: string;
    volume: string;
    packageCount: string;
    currentStatus: string;
    currentLocation: string;
    currentTrip: string;
    eta: string | null;
    progressPercent: number;
    freight?: number;
}

interface OvProgress {
    totalJobs: number;
    completedJobs: number;
    activeJob: string;
    pendingJobs: number;
    totalActions: number;
    completedActions: number;
    totalTrips: number;
    completedTrips: number;
    overallPercent: number;
}

interface NetworkFlowNode {
    key: string;
    label: string;
    status: 'completed' | 'active' | 'pending' | 'failed';
    isHub: boolean;
    nodeType?: string;
}

export interface OvTimelineAction {
    name: string;
    status: string;
    timestamp: string | null;
    completedBy?: string;
}

export interface OvTimelineEvent {
    eventId: string;
    label: string;
    status: 'completed' | 'in-progress' | 'pending';
    isCurrent: boolean;
    timestamp: string | null;
    plannedTimestamp?: string | null;
    actor?: string;
    lat?: number;
    lng?: number;
    locationName?: string;
    actions?: OvTimelineAction[];
    tripDetails?: {
        tripNumber: string;
        from: string;
        to: string;
        vehicleNumber: string;
        driverName: string;
        driverPhone?: string;
        consignments: string[];
    };
}

@Component({
    selector: 'app-order-visibility',
    standalone: true,
    imports: [CommonModule, FormsModule, InputTextModule, ButtonModule, DrawerModule, OrderTrackingMapComponent],
    templateUrl: './order-visibility.component.html',
    styleUrl: './order-visibility.component.scss'
})
export class OrderVisibilityComponent {
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    private readonly useDummyTrackingData = environment.useDummyTrackingData;
    bookingNumber = '';
    loading = false;
    searched = false;
    showInfo = false;

    bookingInfo: BookingBasicInfoCard = this.getEmptyBookingInfo();
    bookingMilestoneTimeline: BookingMilestoneItem[] = [];
    selectedBookingMilestoneKey: BookingMilestoneKey | null = null;
    bookingMapPoints: TrackingInlineMapPoint[] = [];

    cnCards: CnDetailView[] = [];
    activeCnIndex = 0;

    rawPayload: any = null;
    activityTimelineRaw: any[] = [];

    // Booking milestone timeline (new)
    orderMilestones: OrderMilestone[] = [];
    expandedMilestoneKey: string | null = null;

    // ── Logistics Control Tower State ──────────────────────────────────────
    ovJobs: OvJob[] = [];
    ovTrips: OvTrip[] = [];
    ovConsignments: OvConsignment[] = [];
    ovMapNodes: OvMapNode[] = [];
    ovMapLegs: OvMapLeg[] = [];
    ovVehicleGps: OvVehicleGps | null = null;
    expandedJobIds = new Set<string>();
    selectedTrip: OvTrip | null = null;
    tripDrawerVisible = false;
    selectedCnNumber: string | null = null;

    // ── New Timeline + Layout State ────────────────────────────────────────
    @ViewChild('cnCarouselRef') cnCarouselRef?: ElementRef<HTMLDivElement>;

    timelineEvents: OvTimelineEvent[] = [];
    expandedTimelineEventId: string | null = null;
    selectedTimelineEventId: string | null = null;
    estimatedDelivery: { datetime: string | null; isOnTime: boolean } | null = null;

    get overallProgressPercent(): number {
        const total = this.timelineEvents.length;
        if (!total) return 0;
        const done = this.timelineEvents.filter((e) => e.status === 'completed').length;
        const active = this.timelineEvents.filter((e) => e.status === 'in-progress').length;
        return Math.round(((done + active * 0.5) / total) * 100);
    }

    get selectedCnTrips(): OvTrip[] {
        if (!this.selectedCnNumber) return this.ovTrips;
        return this.ovTrips.filter((t) => t.cns.includes(this.selectedCnNumber!));
    }

    get totalCnWeight(): string {
        return this.rawPayload?.bookingBasicInfo?.totalWeight || '-';
    }

    get totalCnVolume(): string {
        return this.rawPayload?.bookingBasicInfo?.totalVolume || '-';
    }

    get bookingRoute(): string {
        return this.rawPayload?.orderDetails?.route || `${this.bookingInfo.consignorName} → ${this.bookingInfo.consigneeName}`;
    }

    get bookingOrderType(): string {
        return this.rawPayload?.orderDetails?.orderType || '-';
    }

    get bookingEta(): string | null {
        return this.rawPayload?.orderDetails?.eta || null;
    }

    get bookingIsOnTime(): boolean {
        return this.rawPayload?.orderDetails?.isOnTime ?? this.rawPayload?.estimatedDelivery?.isOnTime ?? true;
    }

    get ovProgress(): OvProgress {
        const totalJobs = this.ovJobs.length;
        const completedJobs = this.ovJobs.filter((j) => j.status.toLowerCase() === 'completed').length;
        const activeJobObj = this.ovJobs.find((j) => j.status.toLowerCase().includes('progress'));
        const activeJob = activeJobObj?.jobName || '-';
        const pendingJobs = this.ovJobs.filter((j) => j.status.toLowerCase() === 'pending').length;
        const allActions = this.ovJobs.flatMap((j) => j.actions || []);
        const totalActions = allActions.length;
        const completedActions = allActions.filter((a) => a.status.toLowerCase() === 'completed').length;
        const totalTrips = this.ovTrips.length;
        const completedTrips = this.ovTrips.filter((t) => t.status.toLowerCase() === 'completed').length;
        const overallPercent = totalActions > 0 ? Math.round((completedActions / totalActions) * 100) : 0;
        return { totalJobs, completedJobs, activeJob, pendingJobs, totalActions, completedActions, totalTrips, completedTrips, overallPercent };
    }

    get networkFlowNodes(): NetworkFlowNode[] {
        if (!this.ovMapNodes.length) {
            const nodes: NetworkFlowNode[] = [{ key: 'booking', label: 'Booking Created', status: 'completed', isHub: false }];
            this.ovJobs.forEach((job) => {
                const s = job.status.toLowerCase();
                let st: NetworkFlowNode['status'] = 'pending';
                if (s === 'completed') st = 'completed';
                else if (s.includes('progress')) st = 'active';
                else if (s === 'failed') st = 'failed';
                nodes.push({ key: job.jobId, label: job.jobName, status: st, isHub: false });
            });
            return nodes;
        }
        const nodeMap = new Map<string, OvMapNode>(this.ovMapNodes.map((n) => [n.nodeId, n]));
        const nodes: NetworkFlowNode[] = [];
        const addedIds = new Set<string>();
        const orderedLegs = [...this.ovMapLegs];
        if (orderedLegs.length) {
            const firstFromId = orderedLegs[0].fromNodeId;
            const firstNode = nodeMap.get(firstFromId);
            if (firstNode) {
                nodes.push({ key: firstNode.nodeId, label: firstNode.label, status: 'completed', isHub: this.isHubNodeType(firstNode.nodeType), nodeType: firstNode.nodeType });
                addedIds.add(firstNode.nodeId);
            }
        }
        orderedLegs.forEach((leg) => {
            const toNode = nodeMap.get(leg.toNodeId);
            if (!toNode || addedIds.has(toNode.nodeId)) return;
            const s = leg.status.toLowerCase();
            let st: NetworkFlowNode['status'] = 'pending';
            if (s === 'completed') st = 'completed';
            else if (s.includes('progress')) st = 'active';
            else if (s === 'failed') st = 'failed';
            nodes.push({ key: toNode.nodeId, label: toNode.label, status: st, isHub: this.isHubNodeType(toNode.nodeType), nodeType: toNode.nodeType });
            addedIds.add(toNode.nodeId);
        });
        return nodes;
    }

    private isHubNodeType(nodeType?: string): boolean {
        return ['origin-hub', 'transit-hub', 'destination-hub'].includes(nodeType || '');
    }

    get expandedMilestone(): OrderMilestone | null {
        return this.orderMilestones.find((m) => m.key === this.expandedMilestoneKey) ?? null;
    }

    get activeCnCard(): CnDetailView | null {
        return this.cnCards[this.activeCnIndex] || null;
    }

    get activeCnEventLog(): any[] {
        return this.activeCnCard?.eventLog || [];
    }

    get bookingProgressPercent(): number {
        if (!this.bookingMilestoneTimeline.length) {
            return 0;
        }
        const completed = this.bookingMilestoneTimeline.filter((item) => item.completed).length;
        return Math.round((completed / this.bookingMilestoneTimeline.length) * 100);
    }

    get latestBookingMilestoneIndex(): number {
        const timeline = this.bookingMilestoneTimeline;
        let lastCompletedIndex = -1;
        for (let i = timeline.length - 1; i >= 0; i--) {
            if (timeline[i].completed) {
                lastCompletedIndex = i;
                break;
            }
        }
        return lastCompletedIndex;
    }

    get bookingProgressLinePercent(): number {
        const N = this.bookingMilestoneTimeline.length;
        if (N <= 1) {
            return 0;
        }
        const C = this.latestBookingMilestoneIndex;
        if (C < 0) {
            return 0;
        }
        return Math.round((C / (N - 1)) * 100);
    }

    get activeCnProgressLinePercent(): number {
        const timeline = this.activeCnCard?.milestoneTimeline || [];
        const N = timeline.length;
        if (N <= 1) {
            return 0;
        }
        const C = this.currentCnMilestoneIndex;
        if (C < 0) {
            return 0;
        }
        return Math.round((C / (N - 1)) * 100);
    }

    get bookingLatestStatus(): string {
        return this.getLatestCompletedLabel(this.bookingMilestoneTimeline);
    }

    get bookingActivityEvents(): TimelineEvent[] {
        return this.bookingMilestoneTimeline
            .filter((item) => item.completed || !!item.timeStamp)
            .map((item) => ({ status: item.status || item.label, timeStamp: item.timeStamp }))
            .reverse();
    }

    get activeMapPoints(): TrackingInlineMapPoint[] {
        return this.bookingMapPoints;
    }

    constructor(private trackingService: VisibilityService) {}

    onBookingInput(): void {
        this.resetTrackingView();
    }

    onBookingSearch(): void {
        if (!this.bookingNumber) {
            return;
        }

        this.loading = true;
        this.resetTrackingView();

        const payload = {
            bookingNumber: this.bookingNumber
        };

        this.getOrderTrackingResponse(payload).subscribe({
            next: (res: any) => {
                const responseData = this.extractResponseData(res);

                if (responseData?.bookingBasicInfo || responseData?.bookingMilestoneEvents || responseData?.cnCards) {
                    this.applyOrderTrackingResponse(responseData);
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
                this.applyOrderTrackingResponse(response);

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

    private getOrderTrackingResponse(payload: { bookingNumber: string }): Observable<any> {
        if (this.useDummyTrackingData) {
            const requestedBooking = String(payload.bookingNumber || '')
                .trim()
                .toLowerCase();
            const mockBooking = String((orderTrackingMockData as any)?.bookingNumber || '')
                .trim()
                .toLowerCase();
            const data = requestedBooking && requestedBooking === mockBooking ? orderTrackingMockData : null;
            return of({ data: { data } });
        }

        return this.trackingService.getOrderTrackingInfo(payload);
    }

    private extractResponseData(res: any): any {
        return res?.data?.data ?? res?.data ?? res;
    }

    onSelectCnTab(index: number): void {
        this.activeCnIndex = index;
    }

    onBookingMilestoneClick(milestone: BookingMilestoneItem): void {
        this.selectedBookingMilestoneKey = milestone.key;
    }

    onCnMilestoneClick(milestone: CnMilestoneItem): void {
        const active = this.activeCnCard;
        if (!active) {
            return;
        }
        active.selectedMilestoneKey = milestone.key;
    }

    getCnProgressPercent(card: CnDetailView | null): number {
        if (!card || !card.milestoneTimeline.length) {
            return 0;
        }
        const completed = card.milestoneTimeline.filter((item) => item.completed).length;
        return Math.round((completed / card.milestoneTimeline.length) * 100);
    }

    getCnLatestStatus(card: CnDetailView | null): string {
        if (!card) {
            return '-';
        }
        return this.getLatestCompletedLabel(card.milestoneTimeline);
    }

    getRouteSummary(card: CnDetailView | null): string {
        if (!card?.routeTrips?.length) {
            return `${this.bookingInfo.consignorName} -> ${this.bookingInfo.consigneeName}`;
        }
        const firstTrip = card.routeTrips[0];
        return `${firstTrip.startHub} -> ${firstTrip.endHub}`;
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
        this.bookingInfo = this.getEmptyBookingInfo();
        this.bookingMilestoneTimeline = [];
        this.selectedBookingMilestoneKey = null;
        this.bookingMapPoints = [];
        this.cnCards = [];
        this.activeCnIndex = 0;
        this.rawPayload = null;
        this.activityTimelineRaw = [];
        this.orderMilestones = [];
        this.expandedMilestoneKey = null;
        this.ovJobs = [];
        this.ovTrips = [];
        this.ovConsignments = [];
        this.ovMapNodes = [];
        this.ovMapLegs = [];
        this.ovVehicleGps = null;
        this.expandedJobIds = new Set<string>();
        this.selectedTrip = null;
        this.tripDrawerVisible = false;
        this.selectedCnNumber = null;
        this.timelineEvents = [];
        this.expandedTimelineEventId = null;
        this.selectedTimelineEventId = null;
        this.estimatedDelivery = null;
    }

    private getEmptyBookingInfo(): BookingBasicInfoCard {
        return {
            bookingNumber: '-',
            customerName: '-',
            consignorName: '-',
            consigneeName: '-',
            totalWeight: '-',
            totalPackages: '-',
            totalCns: '-'
        };
    }

    private getEmptyCnInfo(): CnBasicInfoCard {
        return {
            cnNumber: '-',
            customerName: '-',
            consignorName: '-',
            consigneeName: '-',
            packageCount: '-',
            totalWeight: '-'
        };
    }

    private applyOrderTrackingResponse(payload: any): void {
        this.rawPayload = payload;
        this.activityTimelineRaw = (payload?.activityTimeline || []).slice().sort((a: any, b: any) => this.getDateValue(b?.timeStamp) - this.getDateValue(a?.timeStamp));

        const bookingBasicInfo = payload?.bookingBasicInfo || payload?.['orderDetails'] || payload?.['basicInfo'] || {};
        this.bookingInfo = {
            bookingNumber: this.getDisplayValue(bookingBasicInfo.bookingNumber || bookingBasicInfo.bookingNo),
            customerName: this.getDisplayValue(bookingBasicInfo.customerName || bookingBasicInfo.customer),
            consignorName: this.getDisplayValue(bookingBasicInfo.consignorName || bookingBasicInfo.fromName),
            consigneeName: this.getDisplayValue(bookingBasicInfo.consigneeName || bookingBasicInfo.toName),
            totalWeight: this.getDisplayValue(bookingBasicInfo.totalWeight || bookingBasicInfo.weight),
            totalPackages: this.getDisplayValue(bookingBasicInfo.totalPackages || bookingBasicInfo.packageCount),
            totalCns: this.getDisplayValue(bookingBasicInfo.totalCns || bookingBasicInfo.cnCount)
        };

        const bookingEvents = payload?.bookingMilestoneEvents || payload?.['activityTimeline'] || payload?.['timeline'] || [];
        this.bookingMilestoneTimeline = this.buildBookingMilestones(bookingEvents);
        this.bookingMapPoints = this.extractMapPointsFromPayload(payload);

        const cards = this.normalizeCnCards(payload);
        this.cnCards = cards.map((card) => ({
            heading: this.getDisplayValue(card?.heading),
            basicInfo: {
                ...this.getEmptyCnInfo(),
                cnNumber: this.getDisplayValue(card?.basicInfo?.cnNumber || card?.basicInfo?.cnNo),
                customerName: this.getDisplayValue(card?.basicInfo?.customerName, this.bookingInfo.customerName),
                consignorName: this.getDisplayValue(card?.basicInfo?.consignorName || card?.basicInfo?.fromName, this.bookingInfo.consignorName),
                consigneeName: this.getDisplayValue(card?.basicInfo?.consigneeName || card?.basicInfo?.toName, this.bookingInfo.consigneeName),
                packageCount: this.getDisplayValue(card?.basicInfo?.packageCount || card?.basicInfo?.totalPackages),
                totalWeight: this.getDisplayValue(card?.basicInfo?.totalWeight || card?.basicInfo?.weight),
                freight: card?.basicInfo?.freight || card?.freight,
                status: card?.basicInfo?.status || card?.status
            },
            milestoneTimeline: this.buildCnMilestones(card?.milestoneEvents || card?.['eventLog'] || [], card?.pod),
            selectedMilestoneKey: null,
            routeTrips: this.normalizeRouteTrips(card),
            mapPoints: this.extractMapPointsFromPayload(card),
            eventLog: (() => {
                const events = (card?.milestoneEvents || card?.['eventLog'] || []).slice().sort((a: any, b: any) => this.getDateValue(a?.timeStamp || a?.createdAt) - this.getDateValue(b?.timeStamp || b?.createdAt));
                if (card?.pod) {
                    events.push({
                        status: 'POD Received',
                        title: 'POD Received',
                        timeStamp: card.pod.deliveredAt || card.pod.delivered,
                        description: `${this.t('label.receivedBy', 'Received by')}: ${card.pod.receivedBy || '-'}`
                    });
                }
                return events;
            })(),
            pod: card?.pod || null
        }));

        this.activeCnIndex = 0;

        // Build new booking milestone timeline
        this.orderMilestones = this.buildOrderMilestones(payload);
        this.expandedMilestoneKey = null;

        // ── Logistics Control Tower: parse new fields ──────────────────────
        this.ovJobs = this.buildOvJobs(payload);
        this.ovTrips = this.buildOvTrips(payload);
        this.ovConsignments = this.buildOvConsignments(payload);
        this.ovMapNodes = Array.isArray(payload.mapNodes) ? payload.mapNodes : [];
        this.ovMapLegs = Array.isArray(payload.mapLegs) ? payload.mapLegs : [];
        this.ovVehicleGps = payload.vehicleGps || null;
        this.expandedJobIds = new Set<string>();
        this.selectedTrip = null;
        this.tripDrawerVisible = false;
        this.selectedCnNumber = this.ovConsignments.length ? this.ovConsignments[0].cnNumber : null;

        // ── Timeline events ────────────────────────────────────────────────
        this.timelineEvents = this.buildTimelineEvents(payload);
        const currentEvent = this.timelineEvents.find((e) => e.isCurrent);
        this.expandedTimelineEventId = currentEvent?.eventId ?? null;
        this.selectedTimelineEventId = currentEvent?.eventId ?? (this.timelineEvents[0]?.eventId || null);
        this.estimatedDelivery = payload.estimatedDelivery
            ? { datetime: payload.estimatedDelivery.datetime || null, isOnTime: payload.estimatedDelivery.isOnTime ?? true }
            : null;
    }

    private buildBookingMilestones(events: Array<{ status: string; timeStamp: string | null }>): BookingMilestoneItem[] {
        const definitions: Array<{ key: BookingMilestoneKey; label: string; aliases: string[] }> = [
            { key: 'orderReceived', label: 'Order Received', aliases: ['order received', 'received'] },
            { key: 'orderConfirmed', label: 'Order Confirmed', aliases: ['order confirmed', 'confirmed'] },
            { key: 'loadingAndPacking', label: 'Loading and Packing', aliases: ['loading and packing', 'loading', 'packing'] },
            { key: 'inTransit', label: 'In Transit', aliases: ['in transit', 'transit'] },
            { key: 'outForDelivery', label: 'Out For Delivery', aliases: ['out for delivery'] },
            { key: 'deliveredOrCompleted', label: 'Delivered / Order Completed', aliases: ['delivered', 'order completed', 'completed'] }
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

    get currentCnMilestoneIndex(): number {
        const timeline = this.activeCnCard?.milestoneTimeline || [];
        let lastCompletedIndex = -1;
        for (let i = timeline.length - 1; i >= 0; i--) {
            if (timeline[i].completed) {
                lastCompletedIndex = i;
                break;
            }
        }
        return lastCompletedIndex;
    }

    getMilestoneState(index: number): 'completed' | 'current' | 'pending' {
        const currentIndex = this.currentCnMilestoneIndex;
        if (index < currentIndex) {
            return 'completed';
        } else if (index === currentIndex) {
            return 'current';
        } else {
            return 'pending';
        }
    }

    private buildCnMilestones(events: Array<any>, pod: any = null): CnMilestoneItem[] {
        const definitions: Array<{ key: CnMilestoneKey; label: string; aliases: string[] }> = [
            { key: 'orderReceived', label: 'Order Received', aliases: ['draft', 'order received', 'received', 'created'] },
            { key: 'orderConfirmed', label: 'Order Confirmed', aliases: ['order confirmed', 'confirmed'] },
            { key: 'packingAndLoading', label: 'Packing and Loading', aliases: ['packing', 'loading', 'packed', 'loaded'] },
            { key: 'tripStarted', label: 'Trip Started', aliases: ['trip started', 'started', 'dispatched', 'departed'] },
            { key: 'inTransit', label: 'In Transit', aliases: ['in transit', 'transit', 'running', 'en route'] },
            { key: 'outForDelivery', label: 'Out For Delivery', aliases: ['out for delivery'] },
            { key: 'delivered', label: 'Delivered', aliases: ['delivered', 'completed'] }
        ];

        const list: CnMilestoneItem[] = definitions.map((definition) => {
            const matches = (events || []).filter((item) => {
                const status = String(item?.status || '').toLowerCase();
                return definition.aliases.some((alias) => status.includes(alias));
            });
            const match = matches.length ? matches[matches.length - 1] : null;

            return {
                key: definition.key,
                label: definition.label,
                completed: !!match,
                status: this.getDisplayValue(match?.status, 'Pending'),
                timeStamp: match?.timeStamp || match?.createdAt || null,
                description: match?.description || match?.remark || '',
                location: match?.location || '',
                actor: match?.actor || ''
            };
        });

        const podMatch: CnMilestoneItem = pod ? {
            key: 'podReceived',
            label: 'POD Received',
            completed: true,
            status: 'POD Received',
            timeStamp: pod.deliveredAt || pod.delivered || null,
            description: `${this.t('label.receivedBy', 'Received by')}: ${pod.receivedBy || '-'}`
        } : {
            key: 'podReceived',
            label: 'POD Received',
            completed: false,
            status: 'Pending',
            timeStamp: null,
            description: ''
        };
        list.push(podMatch);

        return list;
    }

    private buildResponseFromApi(rows: any[]): OrderVisibilityResponse {
        const sorted = [...rows].sort((a, b) => this.getDateValue(a?.timeStamp || a?.createdAt) - this.getDateValue(b?.timeStamp || b?.createdAt));
        const latest = sorted[sorted.length - 1] || {};

        const bookingNo = this.getDisplayValue(latest?.bookingNo || latest?.booking?.bookingNo);
        const customerName = this.getDisplayValue(latest?.booking?.customer?.nameCode || latest?.customerName || latest?.gc?.customerName);
        const consignorName = this.getDisplayValue(latest?.booking?.consignorName || latest?.consignorName || latest?.gc?.consignorName);
        const consigneeName = this.getDisplayValue(latest?.booking?.consigneeName || latest?.consigneeName || latest?.gc?.consigneeName);

        const cnGroups = this.groupRowsByCn(sorted);

        let totalWeight = 0;
        let totalPackages = 0;

        cnGroups.forEach((groupRows) => {
            const groupLatest = groupRows[groupRows.length - 1] || {};
            totalWeight += Number(groupLatest?.totalWeight || groupLatest?.gc?.totalWeight || 0) || 0;
            totalPackages += Number(groupLatest?.noOfPackages || groupLatest?.packageCount || groupLatest?.gc?.noOfPackages || 0) || 0;
        });

        const cnCards: CnDetailPayload[] = Array.from(cnGroups.entries()).map(([cnKey, groupRows]) => {
            const groupSorted = [...groupRows].sort((a, b) => this.getDateValue(a?.timeStamp || a?.createdAt) - this.getDateValue(b?.timeStamp || b?.createdAt));
            const groupLatest = groupSorted[groupSorted.length - 1] || {};

            return {
                heading: cnKey,
                basicInfo: {
                    cnNumber: cnKey,
                    customerName,
                    consignorName,
                    consigneeName,
                    packageCount: this.getDisplayValue(groupLatest?.noOfPackages || groupLatest?.packageCount || groupLatest?.gc?.noOfPackages),
                    totalWeight: this.getDisplayValue(groupLatest?.totalWeight || groupLatest?.gc?.totalWeight)
                },
                milestoneEvents: groupSorted.map((item: any) => ({
                    status: this.getDisplayValue(item?.status, ''),
                    timeStamp: item?.timeStamp || item?.createdAt || null
                })),
                routeTrips: this.buildRouteTripsFromTimeline(groupSorted)
            };
        });

        return {
            bookingBasicInfo: {
                bookingNumber: bookingNo,
                customerName,
                consignorName,
                consigneeName,
                totalWeight: totalWeight > 0 ? `${totalWeight} KG` : '-',
                totalPackages: totalPackages > 0 ? String(totalPackages) : '-',
                totalCns: String(cnCards.length)
            },
            bookingMilestoneEvents: sorted.map((item: any) => ({
                status: this.getDisplayValue(item?.status, ''),
                timeStamp: item?.timeStamp || item?.createdAt || null
            })),
            cnCards
        };
    }

    private groupRowsByCn(rows: any[]): Map<string, any[]> {
        const map = new Map<string, any[]>();

        rows.forEach((item, index) => {
            const cnKey = this.getDisplayValue(item?.cnNumber || item?.gcNumber || item?.gc?.gcNumber, `CN-${index + 1}`);
            const existing = map.get(cnKey) || [];
            existing.push(item);
            map.set(cnKey, existing);
        });

        return map;
    }

    private buildRouteTripsFromTimeline(rows: any[]): RouteTrip[] {
        const map = new Map<string, RouteTrip>();

        rows.forEach((item: any) => {
            const tripNumber = this.getDisplayValue(item?.tripNumber || item?.tripNo || item?.trip?.tripNumber, '');
            if (!tripNumber) {
                return;
            }

            const current: RouteTrip = map.get(tripNumber) || {
                tripNumber,
                driverName: this.getDisplayValue(item?.driverName || item?.trip?.driver?.nameCode || item?.trip?.driver?.name),
                vehicleNumber: this.getDisplayValue(item?.vehicleNumber || item?.trip?.vehicle?.vehicleNumber),
                startTime: item?.departureTime || item?.timeStamp || item?.createdAt || null,
                endTime: item?.arrivalTime || item?.timeStamp || item?.createdAt || null,
                startHub: this.getDisplayValue(item?.source || item?.fromBranch?.nameCode || item?.fromBranch?.branchName),
                endHub: this.getDisplayValue(item?.destination || item?.toLocation?.nameCode || item?.toLocation?.branchName),
                segments: [] as RouteSegment[]
            };

            current.segments.push({
                sequence: current.segments.length + 1,
                fromHub: this.getDisplayValue(item?.source || item?.fromBranch?.nameCode || item?.fromBranch?.branchName),
                toHub: this.getDisplayValue(item?.destination || item?.toLocation?.nameCode || item?.toLocation?.branchName),
                departureTime: item?.departureTime || item?.timeStamp || item?.createdAt || null,
                arrivalTime: item?.arrivalTime || item?.timeStamp || item?.createdAt || null,
                status: this.getDisplayValue(item?.status, `Segment ${current.segments.length + 1}`)
            });

            current.startTime = current.segments[0]?.departureTime || current.startTime;
            current.endTime = current.segments[current.segments.length - 1]?.arrivalTime || current.endTime;
            current.startHub = current.segments[0]?.fromHub || current.startHub;
            current.endHub = current.segments[current.segments.length - 1]?.toHub || current.endHub;

            map.set(tripNumber, current);
        });

        return Array.from(map.values());
    }

    private getDateValue(value: unknown): number {
        if (!value) {
            return 0;
        }
        const parsed = new Date(String(value)).getTime();
        return Number.isFinite(parsed) ? parsed : 0;
    }

    private getLatestCompletedLabel(items: Array<{ completed: boolean; label: string; status: string }>): string {
        const completed = items.filter((item) => item.completed);
        if (!completed.length) {
            return this.t('label.pending', 'Pending');
        }
        const latest = completed[completed.length - 1];
        return this.getDisplayValue(latest.status || latest.label, this.t('label.pending', 'Pending'));
    }

    private normalizeCnCards(payload: any): any[] {
        if (Array.isArray(payload?.cnCards)) {
            return payload.cnCards;
        }

        if (Array.isArray(payload?.consignments)) {
            return payload.consignments.map((item: any) => ({
                heading: this.getDisplayValue(item?.cnNumber || item?.cnNo, this.t('label.consignment', 'Consignment')),
                basicInfo: {
                    cnNumber: item?.cnNumber || item?.cnNo,
                    customerName: item?.customerName,
                    consignorName: item?.consignorName || item?.fromName,
                    consigneeName: item?.consigneeName || item?.toName,
                    packageCount: item?.packageCount || item?.totalPackages,
                    totalWeight: item?.totalWeight || item?.weight
                },
                milestoneEvents: item?.milestoneEvents || item?.eventLog || [],
                routeTrips: Array.isArray(item?.routeTrips) ? item.routeTrips : item?.assignedTrip ? [item.assignedTrip] : []
            }));
        }

        return [];
    }

    private normalizeRouteTrips(card: any): RouteTrip[] {
        if (Array.isArray(card?.routeTrips)) {
            return card.routeTrips;
        }
        if (card?.assignedTrip) {
            return [card.assignedTrip];
        }
        return [];
    }

    private extractMapPointsFromPayload(payload: any): TrackingInlineMapPoint[] {
        if (Array.isArray(payload?.mapPoints)) {
            return payload.mapPoints
                .filter((point: any) => Number.isFinite(Number(point?.lat)) && Number.isFinite(Number(point?.lng)))
                .map((point: any) => ({
                    lat: Number(point.lat),
                    lng: Number(point.lng),
                    label: this.getDisplayValue(point.label, '')
                }));
        }

        const routeTrips = Array.isArray(payload?.routeTrips) ? payload.routeTrips : [];
        if (routeTrips.length) {
            return this.extractMapPointsFromRouteTrips(routeTrips);
        }

        return [];
    }

    private extractMapPointsFromRouteTrips(routeTrips: RouteTrip[]): TrackingInlineMapPoint[] {
        const points: TrackingInlineMapPoint[] = [];

        (routeTrips || []).forEach((trip) => {
            const segments = Array.isArray(trip?.segments) ? trip.segments : [];
            segments.forEach((segment: any, index: number) => {
                const fromLat = Number(segment?.fromLat);
                const fromLng = Number(segment?.fromLng);
                const toLat = Number(segment?.toLat);
                const toLng = Number(segment?.toLng);

                if (Number.isFinite(fromLat) && Number.isFinite(fromLng)) {
                    points.push({
                        lat: fromLat,
                        lng: fromLng,
                        label: this.getDisplayValue(segment?.fromHub || segment?.fromName, `Stop ${index + 1}`)
                    });
                }
                if (Number.isFinite(toLat) && Number.isFinite(toLng)) {
                    points.push({
                        lat: toLat,
                        lng: toLng,
                        label: this.getDisplayValue(segment?.toHub || segment?.toName, `Stop ${index + 2}`)
                    });
                }
            });
        });

        return points;
    }

    getStatusClass(status: string): string {
        const s = (status || '').toLowerCase();
        if (s.includes('delivered') || s.includes('completed')) return 'pill-delivered';
        if (s.includes('transit')) return 'pill-transit';
        if (s.includes('out for delivery')) return 'pill-ofd';
        if (s.includes('undelivered') || s.includes('failed')) return 'pill-failed';
        if (s.includes('pending')) return 'pill-pending';
        return 'pill-pending';
    }

    getTimelineDotClass(event: any): string {
        const s = (event?.status || event?.title || '').toLowerCase();
        if (s.includes('delivered') || s.includes('completed')) return 'dot-green';
        if (s.includes('out for delivery')) return 'dot-orange';
        if (s.includes('failed') || s.includes('undelivered') || s.includes('attempt')) return 'dot-red';
        if (s.includes('transit') || s.includes('loaded') || s.includes('packed') || s.includes('picked') || s.includes('dispatched')) return 'dot-blue';
        return 'dot-gray';
    }

    formatAmount(value: any): string {
        if (value === null || value === undefined) return '-';
        const num = Number(value);
        return isNaN(num) ? String(value) : '₹' + num.toLocaleString('en-IN');
    }

    getTripNormalizedStatus(trip: RouteTrip): string {
        const s = (trip.status || '').toLowerCase();
        if (s.includes('completed') || s.includes('ended') || s.includes('complete')) {
            return 'Complete';
        }
        if (s.includes('transit') || s.includes('progress') || s.includes('running')) {
            return 'In Progress';
        }
        if (s.includes('started') || s.includes('dispatch') || s.includes('depart')) {
            return 'Started';
        }
        return trip.status || 'Pending';
    }

    // ── New Booking Milestone Methods ────────────────────────────────────────

    onMilestoneNodeClick(m: OrderMilestone): void {
        if (m.type === 'order-created' || m.type === 'order-confirmed') return;
        this.expandedMilestoneKey = this.expandedMilestoneKey === m.key ? null : m.key;
    }

    getMilestoneIconClass(m: OrderMilestone): string {
        if (m.milestoneStatus === 'completed') return 'mtl-icon-completed';
        if (m.milestoneStatus === 'in-progress') return 'mtl-icon-inprogress';
        return 'mtl-icon-pending';
    }

    private buildOrderMilestones(payload: any): OrderMilestone[] {
        const milestones: OrderMilestone[] = [];

        // 1. Order Created — always completed when booking exists
        milestones.push({
            key: 'order-created',
            label: 'Order Created',
            milestoneStatus: 'completed',
            timeStamp: payload.bookingCreatedAt || payload.orderDetails?.bookedOn || null,
            type: 'order-created'
        });

        // 2. Order Confirmed
        const confirmedAt = payload.confirmedAt || null;
        const statusLower = String(payload.bookingStatus || '').toLowerCase();
        const isConfirmed = !!confirmedAt || ['confirmed', 'in transit', 'delivered', 'completed'].some((s) => statusLower.includes(s));
        milestones.push({
            key: 'order-confirmed',
            label: 'Order Confirmed',
            milestoneStatus: isConfirmed ? 'completed' : 'pending',
            timeStamp: confirmedAt,
            type: 'order-confirmed'
        });

        // 3. CN Assigned — expandable, shows all assigned CNs
        const cnAssignments: CnAssignment[] = (payload.cnAssignments || []).map((cn: any) => ({
            cnNumber: this.getDisplayValue(cn.cnNumber || cn.cnNo),
            status: this.getDisplayValue(cn.status),
            assignedAt: cn.assignedAt || cn.createdAt || null
        }));
        const firstCnTime = cnAssignments.length ? cnAssignments[0].assignedAt : null;
        milestones.push({
            key: 'cn-assigned',
            label: 'CN Assigned',
            milestoneStatus: cnAssignments.length > 0 ? 'completed' : 'pending',
            timeStamp: firstCnTime,
            type: 'cn-assigned',
            cnAssignments
        });

        // 4. Dynamic job milestones from bookingJobs array
        const jobs: BookingJob[] = payload.bookingJobs || [];
        jobs.forEach((job, idx) => {
            const ms = this.calcJobMilestoneStatus(job);
            const ts = ms === 'completed' ? (job.completedAt || job.startedAt) : ms === 'in-progress' ? job.startedAt : null;
            milestones.push({
                key: `job-${idx}-${job.jobName.replace(/\s+/g, '-')}`,
                label: job.jobName,
                milestoneStatus: ms,
                timeStamp: ts,
                type: 'job',
                jobData: job
            });
        });

        return milestones;
    }

    private calcJobMilestoneStatus(job: BookingJob): MilestoneStatus {
        const s = String(job.status || '').toLowerCase();
        if (s === 'completed') return 'completed';
        if (s === 'in progress' || s === 'inprogress' || s === 'started') return 'in-progress';
        // Derive from activities if available
        const acts = job.activities || [];
        if (acts.length) {
            const allDone = acts.every((a) => String(a.status).toLowerCase() === 'completed');
            if (allDone) return 'completed';
            const anyStarted = acts.some((a) => !!a.startedAt || String(a.status).toLowerCase() !== 'pending');
            if (anyStarted) return 'in-progress';
        }
        return 'pending';
    }

    isConnectorDone(index: number): boolean {
        if (index <= 0) return false;
        const prev = this.orderMilestones[index - 1];
        return prev?.milestoneStatus === 'completed';
    }

    // ── Logistics Control Tower: Data builders ─────────────────────────────

    private buildOvJobs(payload: any): OvJob[] {
        if (!Array.isArray(payload.jobs)) return [];
        return payload.jobs.map((job: any) => ({
            jobId: job.jobId || `job-${job.jobName}-${job.sequenceOrder}`,
            jobName: this.getDisplayValue(job.jobName, 'Job'),
            sequenceOrder: job.sequenceOrder ?? 0,
            status: this.getDisplayValue(job.status, 'Pending'),
            plannedStartAt: job.plannedStartAt || null,
            actualStartAt: job.actualStartAt || null,
            plannedCompletionAt: job.plannedCompletionAt || null,
            actualCompletionAt: job.actualCompletionAt || null,
            cnCount: job.cnCount ?? 0,
            tripCount: job.tripCount ?? 0,
            sourceLocation: this.getDisplayValue(job.sourceLocation, '-'),
            destinationLocation: this.getDisplayValue(job.destinationLocation, '-'),
            actions: Array.isArray(job.actions) ? job.actions.map((a: any): OvAction => ({
                actionId: a.actionId || '',
                actionName: this.getDisplayValue(a.actionName, 'Action'),
                status: this.getDisplayValue(a.status, 'Pending'),
                plannedAt: a.plannedAt || null,
                startedAt: a.startedAt || null,
                completedAt: a.completedAt || null,
                updatedAt: a.updatedAt || null,
                duration: a.duration || null,
                completedBy: a.completedBy || null,
                eta: a.eta || null
            })) : []
        }));
    }

    private buildOvTrips(payload: any): OvTrip[] {
        if (!Array.isArray(payload.trips)) return [];
        return payload.trips.map((t: any): OvTrip => ({
            tripNumber: this.getDisplayValue(t.tripNumber, '-'),
            tripType: this.getDisplayValue(t.tripType, '-'),
            source: this.getDisplayValue(t.source, '-'),
            destination: this.getDisplayValue(t.destination, '-'),
            vehicleNumber: this.getDisplayValue(t.vehicleNumber, '-'),
            driverName: this.getDisplayValue(t.driverName, '-'),
            driverMobile: t.driverMobile || '',
            startTime: t.startTime || null,
            endTime: t.endTime || null,
            eta: t.eta || null,
            distance: t.distance || '',
            delayMinutes: t.delayMinutes ?? 0,
            status: this.getDisplayValue(t.status, 'Pending'),
            cns: Array.isArray(t.cns) ? t.cns : []
        }));
    }

    private buildOvConsignments(payload: any): OvConsignment[] {
        const list = Array.isArray(payload.consignments) ? payload.consignments : [];
        return list.map((c: any): OvConsignment => ({
            cnNumber: this.getDisplayValue(c.cnNumber || c.cnNo, '-'),
            weight: this.getDisplayValue(c.totalWeight || c.weight, '-'),
            volume: c.totalVolume || '',
            packageCount: this.getDisplayValue(c.packageCount || c.totalPackages, '-'),
            currentStatus: this.getDisplayValue(c.currentStatus || c.status, '-'),
            currentLocation: c.currentLocation || '',
            currentTrip: c.currentTrip || '',
            eta: c.eta || null,
            progressPercent: c.progressPercent ?? 0,
            freight: c.freight
        }));
    }

    // ── Logistics Control Tower: UI interaction ────────────────────────────

    toggleJobExpand(jobId: string): void {
        if (this.expandedJobIds.has(jobId)) {
            this.expandedJobIds.delete(jobId);
        } else {
            this.expandedJobIds.add(jobId);
        }
    }

    isJobExpanded(jobId: string): boolean {
        return this.expandedJobIds.has(jobId);
    }

    getJobProgress(job: OvJob): number {
        if (!job.actions.length) return 0;
        const done = job.actions.filter((a) => a.status.toLowerCase() === 'completed').length;
        return Math.round((done / job.actions.length) * 100);
    }

    getOvStatusClass(status: string, isSelected: boolean = false): string {
        const s = (status || '').toLowerCase();
        if (s === 'picked up' || s === 'pickedup') return 'ov-s-upcoming';
        if (s.includes('completed') || s === 'delivered') return 'ov-s-completed';
        if (s.includes('transit') || s.includes('progress')) {
            return isSelected ? 'ov-s-inprogress' : 'ov-s-completed';
        }
        if (s === 'upcoming') return 'ov-s-upcoming';
        if (s === 'pending') return 'ov-s-pending';
        if (s === 'delayed') return 'ov-s-delayed';
        if (s === 'failed') return 'ov-s-failed';
        if (s === 'cancelled') return 'ov-s-cancelled';
        return 'ov-s-pending';
    }

    getTripStatusClass(status: string): string {
        const s = (status || '').toLowerCase();
        if (s === 'completed') return 'ov-s-completed';
        if (s.includes('progress') || s.includes('started')) return 'ov-s-inprogress';
        if (s === 'upcoming' || s === 'pending') return 'ov-s-upcoming';
        return 'ov-s-pending';
    }

    getActionStatusClass(status: string): string {
        const s = (status || '').toLowerCase();
        if (s === 'completed') return 'act-completed';
        if (s.includes('progress')) return 'act-inprogress';
        if (s === 'pending') return 'act-pending';
        if (s === 'delayed') return 'act-delayed';
        if (s === 'failed') return 'act-failed';
        return 'act-pending';
    }

    getActionStatusIcon(status: string): string {
        const s = (status || '').toLowerCase();
        if (s === 'completed') return 'pi pi-check-circle';
        if (s.includes('progress')) return 'pi pi-sync';
        if (s === 'failed') return 'pi pi-times-circle';
        if (s === 'delayed') return 'pi pi-clock';
        if (s === 'cancelled') return 'pi pi-ban';
        return 'pi pi-circle';
    }

    getNetworkFlowNodeClass(node: NetworkFlowNode): string {
        if (node.status === 'completed') return 'nf-node-completed';
        if (node.status === 'active') return 'nf-node-active';
        if (node.status === 'failed') return 'nf-node-failed';
        return 'nf-node-pending';
    }

    openTripDrawer(trip: OvTrip): void {
        this.selectedTrip = trip;
        this.tripDrawerVisible = true;
    }

    closeTripDrawer(): void {
        this.tripDrawerVisible = false;
        this.selectedTrip = null;
    }

    getRelativeTime(dateStr: string | null | undefined): string {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return '';
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.round(Math.abs(diffMs) / 60000);
        const isFuture = diffMs < 0;
        if (diffMins < 1) return 'just now';
        if (diffMins < 60) return isFuture ? `in ${diffMins}m` : `${diffMins}m ago`;
        const diffHours = Math.round(diffMins / 60);
        if (diffHours < 24) return isFuture ? `in ${diffHours}h` : `${diffHours}h ago`;
        const diffDays = Math.round(diffHours / 24);
        if (diffDays === 1) return isFuture ? 'tomorrow' : 'yesterday';
        if (diffDays < 7) return isFuture ? `in ${diffDays}d` : `${diffDays}d ago`;
        return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    }

    getFilteredTripsForCn(cnNumber: string): OvTrip[] {
        if (!cnNumber) return this.ovTrips;
        return this.ovTrips.filter((t) => t.cns.includes(cnNumber));
    }

    getJobActionsLabel(job: OvJob): string {
        const completed = job.actions.filter((a) => a.status.toLowerCase() === 'completed').length;
        return `${completed} / ${job.actions.length} actions`;
    }

    getOvNodeTypeIcon(nodeType?: string): string {
        const icons: Record<string, string> = {
            'customer-origin': '🏠',
            'packing-location': '📦',
            'pickup-point': '🚛',
            'origin-hub': '🏭',
            'transit-hub': '🔄',
            'destination-hub': '🏭',
            'delivery-address': '🚩'
        };
        return icons[nodeType || ''] || '📍';
    }

    // ── Timeline interaction ───────────────────────────────────────────────

    toggleTimelineEvent(eventId: string): void {
        this.expandedTimelineEventId = this.expandedTimelineEventId === eventId ? null : eventId;
    }

    collapseAllTimeline(): void {
        this.expandedTimelineEventId = null;
    }

    isTimelineEventExpanded(eventId: string): boolean {
        return this.expandedTimelineEventId === eventId;
    }

    selectTimelineEvent(eventId: string): void {
        this.selectedTimelineEventId = eventId;
    }

    getSelectedTimelineEvent(): OvTimelineEvent | null {
        if (!this.selectedTimelineEventId && this.timelineEvents.length) {
            const current = this.timelineEvents.find((e) => e.isCurrent);
            this.selectedTimelineEventId = current ? current.eventId : this.timelineEvents[0].eventId;
        }
        return this.timelineEvents.find((e) => e.eventId === this.selectedTimelineEventId) || null;
    }

    selectCn(cnNumber: string): void {
        this.selectedCnNumber = cnNumber;
    }

    getTimelineEventIcon(event: OvTimelineEvent): string {
        if (event.status === 'completed') return 'completed';
        if (event.status === 'in-progress') return 'active';
        return 'pending';
    }

    get mapLegendItems(): { color: string; label: string; isVehicle?: boolean }[] {
        const items: { color: string; label: string; isVehicle?: boolean }[] = [];
        const seen = new Set<string>();
        (this.ovTrips || []).forEach((trip) => {
            const key = `${trip.tripType}-${trip.status}`;
            if (!seen.has(key)) {
                seen.add(key);
                items.push({ color: this.getLegColorForLegend(trip.tripType, trip.status), label: `${trip.tripType} (${trip.status})` });
            }
        });
        if (this.ovVehicleGps) {
            items.push({ color: '#1d4ed8', label: 'Vehicle Live Location', isVehicle: true });
        }
        return items;
    }

    private getLegColorForLegend(tripType: string, status: string): string {
        const s = status.toLowerCase();
        const t = (tripType || '').toLowerCase();
        if (t === 'pickup') return '#22c55e';
        if (t === 'delivery') return '#ef4444';
        if (s === 'completed') return '#3b82f6';
        if (s.includes('progress')) return '#2563eb';
        return '#f59e0b';
    }

    cnScrollPrev(): void {
        const el = this.cnCarouselRef?.nativeElement;
        if (el) el.scrollBy({ left: -280, behavior: 'smooth' });
    }

    cnScrollNext(): void {
        const el = this.cnCarouselRef?.nativeElement;
        if (el) el.scrollBy({ left: 280, behavior: 'smooth' });
    }

    getTrip(tripNumber: string): OvTrip {
        return this.ovTrips.find((t) => t.tripNumber === tripNumber) || ({} as OvTrip);
    }

    getLegStatusKey(status: string): string {
        const s = (status || '').toLowerCase();
        if (s === 'completed') return 'completed';
        if (s.includes('progress')) return 'inprogress';
        if (s === 'pending' || s === 'upcoming') return 'pending';
        return 'pending';
    }

    getOtherCns(trip: OvTrip, selectedCn: string | null): string[] {
        if (!selectedCn) return trip.cns;
        return trip.cns.filter((cn) => cn !== selectedCn);
    }

    private buildTimelineEvents(payload: any): OvTimelineEvent[] {
        if (Array.isArray(payload.timelineEvents) && payload.timelineEvents.length) {
            return payload.timelineEvents.map((e: any): OvTimelineEvent => ({
                eventId: e.eventId || `evt-${Math.random()}`,
                label: this.getDisplayValue(e.label, 'Event'),
                status: e.status || 'pending',
                isCurrent: !!e.isCurrent,
                timestamp: e.timestamp || null,
                plannedTimestamp: e.plannedTimestamp || null,
                actor: e.actor || '',
                lat: e.lat !== undefined ? Number(e.lat) : undefined,
                lng: e.lng !== undefined ? Number(e.lng) : undefined,
                locationName: e.locationName || undefined,
                actions: Array.isArray(e.actions) ? e.actions.map((act: any): OvTimelineAction => ({
                    name: act.name || '',
                    status: act.status || 'pending',
                    timestamp: act.timestamp || null,
                    completedBy: act.completedBy || undefined
                })) : undefined,
                tripDetails: e.tripDetails || undefined
            }));
        }
        // Fallback: build from jobs
        return this.ovJobs.map((job, i): OvTimelineEvent => {
            const s = job.status.toLowerCase();
            const status: OvTimelineEvent['status'] = s === 'completed' ? 'completed' : s.includes('progress') ? 'in-progress' : 'pending';
            return {
                eventId: job.jobId,
                label: job.jobName,
                status,
                isCurrent: status === 'in-progress',
                timestamp: job.actualCompletionAt || job.actualStartAt || null,
                plannedTimestamp: job.plannedStartAt || null,
                actor: ''
            };
        });
    }
}
