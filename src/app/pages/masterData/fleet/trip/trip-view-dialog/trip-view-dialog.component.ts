import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TabsModule } from 'primeng/tabs';
import { TableModule } from 'primeng/table';
import { TranslationService } from '@/core/i18n/translation.service';
import { TripService } from '../trip.service';
import { UtilityService } from '../../../../../layout/service/utility.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UomService } from '@/shared/services/uom.service';
import { VENDOR_PORTAL_ENDPOINTS } from '@/apiEndPoint';
import { environment } from 'src/environment/environment';

@Component({
  selector: 'app-trip-view-dialog',
  standalone: true,
  imports: [CommonModule, DialogModule, ButtonModule, TabsModule, TableModule],
  templateUrl: './trip-view-dialog.component.html',
  styleUrl: './trip-view-dialog.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class TripViewDialogComponent implements OnChanges {
  @Input() tripId = '';
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() closed = new EventEmitter<void>();

  private tripService = inject(TripService);
  private uomService = inject(UomService);
  private utilityService = inject(UtilityService);
  private commonFunctionService = inject(CommonFunctionService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  tripData: any = null;
  loading = false;

  bidData: any = null;
  bidLoading = false;
  bidError: string | null = null;

  // ─── Unit Conversion Helpers (Delegated to UomService) ─────────────────────
  convertWeightToTon(val: any, uom?: string): string {
    return this.uomService.convertWeightToTon(val, uom);
  }

  convertVolumeToCft(val: any, uom?: string): string {
    return this.uomService.convertVolumeToCft(val, uom);
  }

  convertDistanceToKm(val: any, uom?: string): string {
    return this.uomService.convertDistanceToKm(val, uom);
  }

  // Info detail popup
  showInfoDetailPopup = false;
  infoDetailType: 'handler' | 'equipment' = 'handler';
  infoDetailItems: any[] = [];
  infoDetailVendorName = '';

  private static readonly DETAIL_PAYLOAD = {
    include: {
      ownershipType: { select: { id: true, codeValue: true } },
      vehicleType: { select: { id: true, vehicleType: true } },
      vehicle: { select: { id: true, vehicleNumber: true } },
      driver: { select: { id: true, nameCode: true } },
      bookingJobs: true,
      routeSegment: true,
    },
  };

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true && this.tripId) {
      this.loadTripDetails();
    }
    if (changes['visible']?.currentValue === false) {
      this.resetState();
    }
  }

  private resetState(): void {
    this.tripData = null;
    this.loading = false;
    this.bidData = null;
    this.bidLoading = false;
    this.bidError = null;
    this.showInfoDetailPopup = false;
    this.infoDetailItems = [];
  }

  private loadTripDetails(): void {
    if (!this.tripId) return;
    this.loading = true;
    this.bidLoading = true;
    this.tripData = null;
    this.bidData = null;
    this.bidError = null;

    const endpoint = `${environment.baseUrls.api}${VENDOR_PORTAL_ENDPOINTS.GET_BID_SUMMARY}/${this.tripId}`;
    this.commonFunctionService.putApi(endpoint, {}).subscribe({
      next: (res: any) => {
        this.loading = false;
        this.bidLoading = false;
        this.bidData = res?.data || null;
        this.tripData = res?.data?.trip || null;
      },
      error: (err: any) => {
        this.loading = false;
        this.bidLoading = false;
        this.bidData = null;
        this.tripData = null;
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.loadTripDetailsFailed', 'Failed to load trip details.')
        );
      },
    });
  }

  get defaultBidTab(): string {
    if (!this.bidData) return '0';
    if (this.bidData.vehicle) return '0';
    if (this.bidData.handler) return '1';
    if (this.bidData.equipment) return '2';
    return '0';
  }

  get bookingJobs(): any[] {
    return this.tripData?.bookingJobs || [];
  }

  get routeSegments(): any[] {
    const segments = this.tripData?.routeSegment || [];
    return [...segments].sort(
      (a: any, b: any) => (a.sequence ?? 0) - (b.sequence ?? 0)
    );
  }

  formatCns(cns: any): string {
    if (!cns) return '—';
    if (Array.isArray(cns)) return cns.join(', ') || '—';
    return String(cns);
  }

  // ── Bid helpers ─────────────────────────────────────────────────────────────

  getViewRespondedCount(vendors: any[]): number {
    return (vendors || []).filter(
      (v) => v.interested === true && v.response !== null
    ).length;
  }

  getViewDeclinedCount(vendors: any[]): number {
    return (vendors || []).filter(
      (v) => !v.interested || v.response === null
    ).length;
  }

  getViewRespondingVendors(details: any[]): any[] {
    const vendorMap = new Map<string, any>();
    (details || []).forEach((detail) => {
      (detail.suppliers || []).forEach((v: any) => {
        if (v.interested === true && v.response !== null && !vendorMap.has(v.vendorId)) {
          vendorMap.set(v.vendorId, v);
        }
      });
    });
    return Array.from(vendorMap.values());
  }

  getDeclinedVendorsForDetails(details: any[]): any[] {
    const invitedVendors = new Map<string, any>();
    const activeVendorIds = new Set<string>();
    (details || []).forEach((detail) => {
      (detail.suppliers || []).forEach((v: any) => {
        if (!invitedVendors.has(v.vendorId)) {
          invitedVendors.set(v.vendorId, v);
        }
        if (v.response !== null && v.interested !== false) {
          activeVendorIds.add(v.vendorId);
        }
      });
    });
    return Array.from(invitedVendors.values()).filter((v) => !activeVendorIds.has(v.vendorId));
  }

  getViewVendorForDetail(detail: any, vendorId: string): any {
    return (detail.suppliers || []).find((v: any) => v.vendorId === vendorId) || null;
  }

  getRankClass(ranking: string): string {
    if (!ranking) return '';
    if (ranking === 'L1') return 'brd-rank--gold';
    if (ranking === 'L2') return 'brd-rank--silver';
    return 'brd-rank--bronze';
  }

  // ── Info detail popup ───────────────────────────────────────────────────────

  openInfoDetail(type: 'handler' | 'equipment', items: any[], vendorName: string): void {
    this.infoDetailType = type;
    this.infoDetailItems = items || [];
    this.infoDetailVendorName = vendorName;
    this.showInfoDetailPopup = true;
  }

  closeInfoDetail(): void {
    this.showInfoDetailPopup = false;
    this.infoDetailItems = [];
    this.infoDetailVendorName = '';
  }

  close(): void {
    this.visibleChange.emit(false);
    this.closed.emit();
    this.resetState();
  }
}

