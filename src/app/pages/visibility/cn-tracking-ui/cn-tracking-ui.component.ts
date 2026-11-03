import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { Observable } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import { VisibilityService } from '../cn-tracking.service';
import { CreditControlService } from '@/pages/masterData/creditControl/credit-control.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { environment } from 'src/environment/environment';
import { BOOKING_ENDPOINTS, CUSTOMER_ENDPOINTS } from '@/apiEndPoint';

export type TrackingTab = 'overview' | 'journey' | 'articles' | 'documents' | 'support';

export interface CnTrackingModel {
  cn: {
    cnNumber: string;
    cnType: string;
    status: string;
    customer: string;
    customerCode: string;
    bookingDate: string;
    service: string;
  };
  route: {
    bookingBranch: {
      name: string;
      type: string;
    };
    currentLocation: {
      name: string;
      type: string;
    };
    destinationBranch: {
      name: string;
      type: string;
    };
    totalDistance: string;
    journeyProgress: number;
    progressLabel: string;
  };
  shipment: {
    totalPackages: number | string;
    totalWeight: number | string;
    weightUom: string;
    totalVolume: number | string;
    articleCount: number;
  };
  delivery: {
    rdd: string;
    edd: string;
    podStatus: string | null;
  };
  currentMovement: {
    tripNumber: string;
    status: string;
    vehicle: {
      number: string;
      type: string;
    };
    deliveryExecutive: {
      name: string;
      contact: string;
    };
    currentLocation: string;
    nextDestination: string;
    eta: string;
    lastUpdated: string;
  };
  journey: Array<{
    id: number | string;
    title: string;
    location: string;
    dateTime: string | null;
    status: 'completed' | 'current' | 'upcoming';
    description: string;
  }>;
  articles: Array<{
    articleNumber: string;
    description: string;
    articleCategory: string;
    quantity: number;
    unitPrice: number | string;
    totalPrice: string | number;
  }>;
  documents: Array<{
    id: number | string;
    name: string;
    type: string;
    documentNumber: string;
    status: string;
    date: string;
  }>;
  support: {
    contactName: string;
    phone: string;
    email: string;
    options?: Array<{
      type: string;
      available: boolean;
    }>;
  };
  lastUpdated: string;
}

@Component({
  selector: 'app-cn-tracking-ui',
  standalone: true,
  imports: [CommonModule, FormsModule, DropdownModule, InputTextModule, ButtonModule, TooltipModule],
  providers: [VisibilityService],
  templateUrl: './cn-tracking-ui.component.html',
  styleUrl: './cn-tracking-ui.component.scss'
})
export class CnTrackingUiComponent implements OnInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly trackingService = inject(VisibilityService);
  private readonly creditControlService = inject(CreditControlService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly route = inject(ActivatedRoute);

  @Input() set inputData(value: any) {
    if (value) {
      this.trackingData = this.mapApiResponseToTrackingData(value, this.gcNumber);
      this.searched = true;
    }
  }

  trackingData: CnTrackingModel | null = null;

  customerOptions: Array<{ label: string; value: string }> = [];
  bookingOptions: Array<{ label: string; value: string; gcNumber?: string }> = [];
  selectedCustomerId: string | null = null;
  selectedBookingId: string | null = null;
  gcNumber = '';

  loading = false;
  bookingLoading = false;
  searched = false;

  trackingTabs: { key: TrackingTab; label: string; icon: string }[] = [
    { key: 'overview', label: 'Overview', icon: 'pi pi-home' },
    { key: 'journey', label: 'Journey', icon: 'pi pi-map' },
    { key: 'articles', label: 'Articles', icon: 'pi pi-box' },
    { key: 'documents', label: 'Documents', icon: 'pi pi-file' },
    { key: 'support', label: 'Support', icon: 'pi pi-headphones' }
  ];

  activeTab: TrackingTab = 'overview';
  articleSearch = '';

  ngOnInit(): void {
    this.loadCustomers();

    const queryCn = this.route.snapshot.queryParamMap.get('cnNumber') || this.route.snapshot.queryParamMap.get('gcNumber');
    if (queryCn) {
      this.gcNumber = queryCn;
      this.onGcSearch();
    }
  }

  loadCustomers(): void {
    this.creditControlService
      .getCustomer({
        sortBy: 'nameCode',
        sortOrder: 'asc'
      })
      .subscribe({
        next: (res: any) => {
          const rows = res?.data?.data || [];
          this.customerOptions = rows.map((item: any) => ({
            label: item.nameCode || `${item.name} (${item.code})`,
            value: item.id
          }));
        },
        error: () => {
          this.customerOptions = [];
        }
      });
  }

  onCustomerSelect(customerId: string): void {
    this.selectedCustomerId = customerId;
    this.selectedBookingId = null;
    this.bookingOptions = [];
    this.gcNumber = '';
    this.trackingData = null;
    this.searched = false;

    if (!customerId) {
      return;
    }

    this.bookingLoading = true;
    this.trackingService
      .searchBooking({
        filters: { customerId: { equals: customerId } },
        sortBy: 'brDateTime',
        sortOrder: 'desc'
      })
      .subscribe({
        next: (res: any) => {
          const rows = res?.data?.data || [];
          this.bookingOptions = rows.map((item: any) => ({
            label: `${item.bookingNo}${item.gcNumber ? ' - ' + item.gcNumber : ''}`,
            value: item.id,
            gcNumber: item.gcNumber
          }));
          this.bookingLoading = false;
        },
        error: () => {
          this.bookingLoading = false;
          this.bookingOptions = [];
        }
      });
  }

  onBookingSelect(bookingId: string): void {
    this.selectedBookingId = bookingId;
    const selected = this.bookingOptions.find((b) => b.value === bookingId);
    this.gcNumber = selected?.gcNumber || '';
    if (this.gcNumber) {
      this.onGcSearch();
    }
  }

  onGcInput(): void {
    this.selectedCustomerId = null;
    this.selectedBookingId = null;
    this.bookingOptions = [];
    if (!this.gcNumber.trim()) {
      this.trackingData = null;
      this.searched = false;
    }
  }

  onCustomerDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${CUSTOMER_ENDPOINTS.GET_ALL}`;

    this.commonFunctionService
      .typeaheadDropdown(endpoint, searchTerm, 'nameCode', {
        sortBy: 'nameCode',
        sortOrder: 'asc'
      })
      .subscribe((res: any) => {
        const rows = res?.data?.data || [];
        this.customerOptions = rows.map((item: any) => ({
          value: item.id,
          label: item.nameCode || `${item.name} (${item.code})`
        }));
      });
  }

  onCNDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${BOOKING_ENDPOINTS.GET_ALL}`;
    const payload: any = { sortBy: 'brDateTime', sortOrder: 'desc' };

    if (this.selectedCustomerId) {
      payload.filters = { customerId: { equals: this.selectedCustomerId } };
    }

    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm, 'bookingNo', payload).subscribe((res: any) => {
      const rows = res?.data?.data || [];
      this.bookingOptions = rows.map((item: any) => ({
        value: item.id,
        label: `${item.bookingNo}${item.gcNumber ? ' - ' + item.gcNumber : ''}`,
        gcNumber: item.gcNumber
      }));
    });
  }

  onGcSearch(): void {
    const cnToSearch = (this.gcNumber || '').trim();
    if (!cnToSearch) {
      return;
    }

    this.loading = true;
    const gcPayload = { cnNumber: cnToSearch };

    this.getCnTrackingResponse(gcPayload).subscribe({
      next: (res: any) => {
        const responseData = this.extractResponseData(res);
        if (responseData && (responseData.cn || responseData.consignment || responseData.basicInfo || Array.isArray(responseData))) {
          this.trackingData = this.mapApiResponseToTrackingData(responseData, cnToSearch);
        } else {
          this.trackingData = null;
        }
        this.searched = true;
        this.loading = false;
      },
      error: () => {
        this.trackingData = null;
        this.loading = false;
        this.searched = true;
      }
    });
  }

  private getCnTrackingResponse(payload: { cnNumber: string }): Observable<any> {
    return this.trackingService.getCnTrackingInfo(payload);
  }

  private extractResponseData(res: any): any {
    return res?.data?.data ?? res?.data ?? res;
  }

  setActiveTab(tab: TrackingTab): void {
    this.activeTab = tab;
  }

  get filteredArticles(): CnTrackingModel['articles'] {
    if (!this.trackingData) {
      return [];
    }
    if (!this.articleSearch?.trim()) {
      return this.trackingData.articles || [];
    }
    const q = this.articleSearch.trim().toLowerCase();
    return (this.trackingData.articles || []).filter((art) =>
      art.articleNumber.toLowerCase().includes(q) ||
      art.description.toLowerCase().includes(q) ||
      art.articleCategory.toLowerCase().includes(q)
    );
  }

  mapApiResponseToTrackingData(data: any, fallbackCn: string): CnTrackingModel {
    let payload: any = data;
    let rows: any[] = [];

    if (Array.isArray(data)) {
      rows = data;
      payload = this.buildPayloadFromRows(rows);
    } else if (data?.activityTimeline || data?.trackingTimeline || data?.milestoneEvents) {
      payload = data;
      rows = data.activityTimeline || data.trackingTimeline || data.milestoneEvents || [];
    }

    // Direct object shape checks (priority for full UI payloads from backend)
    const cnObj = payload?.cn || {};
    const routeObj = payload?.route || {};
    const shipmentObj = payload?.shipment || {};
    const deliveryObj = payload?.delivery || {};
    const movementObj = payload?.currentMovement || {};
    const consignment = payload?.consignment || payload?.basicInfo || payload?.cnDetails || payload?.gc || {};
    const pod = payload?.pod;
    const loadedTrip = payload?.loadedTrip || payload?.routeTrips?.[0] || {};
    const consignorInfo = payload?.consignorInfo || {};
    const consigneeInfo = payload?.consigneeInfo || {};

    // 1. CN Details
    const cnNumber = cnObj.cnNumber || consignment?.cnNumber || consignment?.cnNo || consignment?.gcNumber || payload?.cnNumber || fallbackCn || '-';
    const customer = cnObj.customer || consignment?.customerName || consignment?.customer || '-';
    const customerCode = cnObj.customerCode || consignment?.customerCode || '-';
    const cnType = cnObj.cnType || consignment?.cnType || consignment?.loadType || consignment?.serviceType || '-';
    const rawBookingDate = cnObj.bookingDate || consignment?.bookedOn || consignment?.brDateTime || consignment?.bookingDate || payload?.bookingDate;
    const bookingDate = this.formatDateTime(rawBookingDate);
    const service = cnObj.service || consignment?.service || consignment?.serviceType || '-';

    // 2. Status determination
    let status = cnObj.status || consignment?.status || 'In Transit';
    if (pod) {
      status = 'Delivered';
    } else if (rows.length > 0 && !cnObj.status && !consignment?.status) {
      const sorted = [...rows].sort((a, b) => this.getDateValue(a?.timeStamp || a?.createdAt) - this.getDateValue(b?.timeStamp || b?.createdAt));
      const last = sorted[sorted.length - 1];
      if (last?.status) {
        status = last.status;
      }
    }

    // 3. Route
    const bookingBranchName = routeObj?.bookingBranch?.name || consignment?.fromName || consignorInfo?.address || loadedTrip?.startHub || '-';
    const bookingBranchType = routeObj?.bookingBranch?.type || 'Booking Branch';
    const destinationBranchName = routeObj?.destinationBranch?.name || consignment?.toName || consigneeInfo?.address || loadedTrip?.endHub || '-';
    const destinationBranchType = routeObj?.destinationBranch?.type || 'Delivery Branch';
    const currentLocationName = routeObj?.currentLocation?.name || movementObj?.currentLocation || loadedTrip?.currentLocation || (rows.length ? rows[rows.length - 1]?.location : null) || '-';
    const currentLocationType = routeObj?.currentLocation?.type || 'Transit Hub';
    const totalDistance = routeObj?.totalDistance || payload?.totalDistance || (consignment?.distance ? `${consignment.distance} KM` : '-');

    // 4. Shipment
    const totalPackages = shipmentObj?.totalPackages ?? consignment?.totalPackages ?? consignment?.packageCount ?? consignment?.noOfPackages ?? 0;
    const rawWeight = shipmentObj?.totalWeight ?? consignment?.totalWeight ?? consignment?.weight ?? 0;
    const weightNum = typeof rawWeight === 'string' ? parseFloat(rawWeight) || rawWeight : rawWeight;
    const weightUom = shipmentObj?.weightUom ?? consignment?.weightUom ?? consignment?.loadWeightUom ?? 'KG';
    const totalVolume = shipmentObj?.totalVolume ?? consignment?.totalVolume ?? payload?.goodsDetails?.totalVolume ?? 0;
    const articleCount = shipmentObj?.articleCount ?? payload?.goodsDetails?.totalItems ?? payload?.goodsDetails?.items?.length ?? totalPackages ?? 0;

    // 5. Delivery
    const rdd = this.formatDateTime(deliveryObj?.rdd || consignment?.rdd || consignment?.eta);
    const edd = this.formatDateTime(deliveryObj?.edd || consignment?.eta || consignment?.edd);
    const podStatus = deliveryObj?.podStatus || (pod ? 'Delivered' : (consignment?.podStatus || (status.toLowerCase().includes('delivered') ? 'Delivered' : 'Pending')));

    // 6. Current Movement
    const currentMovement = {
      tripNumber: movementObj?.tripNumber || loadedTrip?.tripNumber || loadedTrip?.tripNo || '-',
      status: movementObj?.status || loadedTrip?.status || status || 'In Transit',
      vehicle: {
        number: movementObj?.vehicle?.number || loadedTrip?.vehicleNumber || loadedTrip?.vehicle?.vehicleNumber || '-',
        type: movementObj?.vehicle?.type || loadedTrip?.vehicleType || loadedTrip?.vehicle?.vehicleType || '-'
      },
      deliveryExecutive: {
        name: movementObj?.deliveryExecutive?.name || loadedTrip?.driverName || loadedTrip?.driver?.name || '-',
        contact: movementObj?.deliveryExecutive?.contact || loadedTrip?.driverPhone || loadedTrip?.driverMobile || consigneeInfo?.phone || '-'
      },
      currentLocation: movementObj?.currentLocation || currentLocationName,
      nextDestination: movementObj?.nextDestination || loadedTrip?.nextDestination || destinationBranchName,
      eta: this.formatDateTime(movementObj?.eta || loadedTrip?.eta || consignment?.eta),
      lastUpdated: this.formatDateTime(movementObj?.lastUpdated || loadedTrip?.lastUpdated || (rows.length ? rows[rows.length - 1]?.timeStamp : null) || payload?.lastUpdated || new Date().toISOString())
    };

    // 7. Journey
    const journey = this.buildJourneyList(payload, rows, status, destinationBranchName);
    let journeyProgress = routeObj?.journeyProgress;
    let progressLabel = routeObj?.progressLabel;
    if (journeyProgress === undefined || journeyProgress === null) {
      const completedCount = journey.filter((j) => j.status === 'completed').length;
      journeyProgress = journey.length ? Math.min(100, Math.round((completedCount / journey.length) * 100)) : 0;
      progressLabel = `${journeyProgress}% of route completed`;
    } else {
      progressLabel = progressLabel || `${journeyProgress}% of route completed`;
    }

    // 8. Articles
    const articles = this.buildArticlesList(payload, consignment, status, totalPackages, rawWeight, weightUom);

    // 9. Documents
    const documents = this.buildDocumentsList(payload, cnNumber, consignment, loadedTrip, pod, bookingDate);

    // 10. Support
    const support = {
      contactName: payload?.support?.contactName || '',
      phone: payload?.support?.phone || '',
      email: payload?.support?.email || '',
      options: Array.isArray(payload?.support?.options) ? payload.support.options : []
    };

    const lastUpdated = this.formatDateTime(payload?.lastUpdated || movementObj?.lastUpdated || (rows.length ? rows[rows.length - 1]?.timeStamp : null) || new Date().toISOString());

    return {
      cn: {
        cnNumber,
        cnType,
        status,
        customer,
        customerCode,
        bookingDate,
        service
      },
      route: {
        bookingBranch: {
          name: bookingBranchName,
          type: bookingBranchType
        },
        currentLocation: {
          name: currentLocationName,
          type: currentLocationType
        },
        destinationBranch: {
          name: destinationBranchName,
          type: destinationBranchType
        },
        totalDistance,
        journeyProgress,
        progressLabel
      },
      shipment: {
        totalPackages,
        totalWeight: weightNum,
        weightUom,
        totalVolume,
        articleCount
      },
      delivery: {
        rdd,
        edd,
        podStatus
      },
      currentMovement,
      journey,
      articles,
      documents,
      support,
      lastUpdated
    };
  }

  private buildPayloadFromRows(rows: any[]): any {
    const sorted = [...rows].sort((a, b) => this.getDateValue(a?.timeStamp || a?.createdAt) - this.getDateValue(b?.timeStamp || b?.createdAt));
    const latest = sorted[sorted.length - 1] || {};
    const gc = latest?.gc || sorted[0]?.gc || {};

    const packageCount = gc?.noOfPackages ?? gc?.packageCount ?? gc?.totalPackages ?? latest?.noOfPackages;
    const totalWeightRaw = gc?.totalWeight ?? latest?.totalWeight;
    const weightUom = gc?.loadWeightUom ?? gc?.weightUom ?? latest?.loadWeightUom ?? latest?.weightUom ?? 'KG';

    const basicInfo = {
      customerName: gc?.customerName,
      customerCode: gc?.customerCode,
      consignorName: gc?.consignorName,
      consigneeName: gc?.consigneeName,
      customerAddress: gc?.customerAddress,
      customerContact: gc?.customerMobile,
      cnNumber: latest?.cnNumber || latest?.gcNumber || gc?.gcNumber,
      bookingNumber: gc?.bookingNo || latest?.bookingNo,
      packageCount,
      totalWeight: totalWeightRaw,
      weightUom,
      bookingId: gc?.id || latest?.bookingId || '',
      gcId: latest?.gcId || latest?.id || ''
    };

    return {
      basicInfo,
      consignment: basicInfo,
      activityTimeline: sorted,
      milestoneEvents: sorted
    };
  }

  private buildJourneyList(
    payload: any,
    rows: any[],
    overallStatus: string,
    destinationBranch: string
  ): CnTrackingModel['journey'] {
    if (Array.isArray(payload?.journey) && payload.journey.length > 0) {
      return payload.journey;
    }

    const eventSource = payload?.activityTimeline || payload?.milestoneEvents || payload?.trackingTimeline || rows || [];
    const sorted = [...eventSource].sort((a: any, b: any) => this.getDateValue(a?.timeStamp || a?.createdAt) - this.getDateValue(b?.timeStamp || b?.createdAt));

    const isDelivered = overallStatus.toLowerCase().includes('delivered') || !!payload?.pod;

    if (!sorted.length) {
      return [];
    }

    return sorted.map((ev: any, index: number) => {
      const isLast = index === sorted.length - 1;
      let eventStatus: 'completed' | 'current' | 'upcoming' = 'completed';
      if (isLast && !isDelivered) {
        eventStatus = 'current';
      }
      return {
        id: ev?.id || index + 1,
        title: ev?.title || ev?.status || `Milestone ${index + 1}`,
        location: ev?.location || ev?.fromBranch?.branchName || ev?.toLocation?.branchName || '-',
        dateTime: this.formatDateTime(ev?.timeStamp || ev?.createdAt),
        status: ev?.journeyStatus || eventStatus,
        description: ev?.description || ev?.remark || ''
      };
    });
  }

  private buildArticlesList(
    payload: any,
    consignment: any,
    overallStatus: string,
    totalPackages: any,
    rawWeight: any,
    weightUom: string
  ): CnTrackingModel['articles'] {
    if (Array.isArray(payload?.articles) && payload.articles.length > 0) {
      return payload.articles;
    }

    if (Array.isArray(payload?.goodsDetails?.items) && payload.goodsDetails.items.length > 0) {
      return payload.goodsDetails.items.map((item: any, i: number) => ({
        articleNumber: item?.articleNumber || item?.articleNo || `ART-${String(i + 1).padStart(3, '0')}`,
        description: item?.description || payload?.goodsDetails?.description || '-',
        articleCategory: item?.articleCategory || item?.packingType || '-',
        quantity: item?.qty || item?.quantity || 1,
        unitPrice: item?.unitPrice || '-',
        totalPrice: item?.totalPrice || '-'
      }));
    }

    return [];
  }

  private buildDocumentsList(
    payload: any,
    cnNumber: string,
    consignment: any,
    loadedTrip: any,
    pod: any,
    bookingDate: string
  ): CnTrackingModel['documents'] {
    if (Array.isArray(payload?.documents) && payload.documents.length > 0) {
      return payload.documents;
    }

    const docs: CnTrackingModel['documents'] = [];

    if (consignment?.ewayBill || consignment?.invoiceNumber) {
      docs.push({
        id: docs.length + 1,
        name: 'E-Way Bill / Invoice',
        type: 'Invoice',
        documentNumber: consignment?.ewayBill || consignment?.invoiceNumber,
        status: 'Available',
        date: bookingDate
      });
    }

    if (pod) {
      docs.push({
        id: docs.length + 1,
        name: 'Proof of Delivery (POD)',
        type: 'POD',
        documentNumber: pod?.podNumber || `POD-${cnNumber}`,
        status: 'Available',
        date: this.formatDateTime(pod?.deliveredAt || pod?.delivered)
      });
    }

    return docs;
  }

  private formatDateTime(val: any): string {
    if (!val) {
      return '-';
    }
    const str = String(val).trim();
    if (!str || str === '-' || str.toLowerCase() === 'null' || str.toLowerCase() === 'undefined') {
      return '-';
    }
    if (/^\d{1,2}\s+[A-Za-z]{3}\s+\d{4}/.test(str)) {
      return str;
    }
    try {
      const d = new Date(val);
      if (isNaN(d.getTime())) {
        return str;
      }
      const day = String(d.getDate()).padStart(2, '0');
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = months[d.getMonth()];
      const year = d.getFullYear();
      let hours = d.getHours();
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      const formattedHours = String(hours).padStart(2, '0');
      return `${day} ${month} ${year}, ${formattedHours}:${minutes} ${ampm}`;
    } catch {
      return str;
    }
  }

  private getDateValue(value: unknown): number {
    if (!value) {
      return 0;
    }
    const parsed = new Date(String(value)).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  }
}