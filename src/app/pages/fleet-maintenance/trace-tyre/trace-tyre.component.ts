import { Component, inject, OnInit, OnChanges, SimpleChanges, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { TYRE_MASTER_ENDPOINTS } from '@/apiEndPoint';
import { FleetMaintenanceService } from '../fleet-maintenance.service';
import { TabViewModule } from 'primeng/tabview';

@Component({
  selector: 'app-trace-tyre',
  standalone: true,
  imports: [CommonModule, FormsModule, LazyDropdownComponent, TabViewModule],
  templateUrl: './trace-tyre.component.html',
  styleUrl: './trace-tyre.component.scss'
})
export class TraceTyreComponent implements OnInit, OnChanges {
  private readonly fleetService = inject(FleetMaintenanceService);
  private readonly translationService = inject(TranslationService);
  private readonly route = inject(ActivatedRoute);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() tyreId: string | null = null;
  @Input() showDropdown = true;

  readonly tyreEndpoint = TYRE_MASTER_ENDPOINTS.GET_ALL;
  readonly tyrePayload = {
    sortBy: 'tyreNumber',
    sortOrder: 'asc',
    select: { id: true, tyreNumber: true }
  };

  selectedTyreId: string | null = null;
  selectedTyreOption: any = null;
  selectedTyreDetail: any = null;
  isLoading = false;

  ngOnInit(): void {
    if (this.tyreId) {
      this.selectedTyreId = this.tyreId;
      this.loadTyreDetail(this.tyreId);
      return;
    }

    this.route.queryParams.subscribe((params) => {
      const id = params['id'];
      const tyreNumber = params['tyreNumber'];
      if (id) {
        this.selectedTyreId = id;
        if (tyreNumber) {
          this.selectedTyreOption = { id, tyreNumber };
        }
        this.loadTyreDetail(id);
      }
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['tyreId'] && this.tyreId && this.tyreId !== this.selectedTyreId) {
      this.selectedTyreId = this.tyreId;
      this.loadTyreDetail(this.tyreId);
    }
  }

  onTyreSelect(tyreId: string | null): void {
    this.selectedTyreId = tyreId;
    this.selectedTyreDetail = null;

    if (!tyreId) {
      this.selectedTyreOption = null;
      return;
    }

    this.loadTyreDetail(tyreId);
  }

  private loadTyreDetail(tyreId: string): void {
    this.isLoading = true;

    const refInclude = {
      location: { select: { nameCode: true } },
      store: { select: { storeName: true } },
      vendor: { select: { nameCode: true } }
    };

    const payload = {
      include: {
        tyreType: { select: { codeValue: true } },
        stockStatus: { select: { nameCode: true } },
        inventoryStatus: { select: { nameCode: true } },
        vendor: { select: { nameCode: true } },
        currentLocation: { select: { nameCode: true } },
        currentStore: { select: { storeName: true } },
        wheelPosition: { select: { codeValue: true } },
        scrap: { include: refInclude },
        remoulds: { include: refInclude },
        claims: { include: refInclude },
        stockTransfers: {
          include: {
            fromLocation: { select: { nameCode: true } },
            toLocation: { select: { nameCode: true } },
            fromStore: { select: { storeName: true } },
            toStore: { select: { storeName: true } }
          }
        },
        histories: {
          include: {
            movementType: { select: { codeValue: true } },
            vehicle: { select: { vehicleNumber: true } },
            issueLocation: { select: { nameCode: true } },
            receiptLocation: { select: { nameCode: true } },
            tyrePosition: { select: { codeValue: true } },
            stockStatus: { select: { nameCode: true } },
            inventoryStatus: { select: { nameCode: true } }
          }
        },
        statusHistories: {
          include: {
            fromStatus: { select: { nameCode: true } },
            toStatus: { select: { nameCode: true } }
          }
        }
      }
    };

    this.fleetService.detailTyre(tyreId, payload).subscribe({
      next: (response: any) => {
        let tyre = response?.data?.data || response?.data || response;
        if (Array.isArray(tyre)) tyre = tyre[0] || null;
        this.selectedTyreDetail = tyre;
        if (this.selectedTyreDetail?.tyreNumber) {
          this.selectedTyreOption = {
            id: tyreId,
            tyreNumber: this.selectedTyreDetail.tyreNumber
          };
        }
        this.isLoading = false;
      },
      error: () => {
        this.selectedTyreDetail = null;
        this.isLoading = false;
      }
    });
  }

  formatBool(value: boolean | null | undefined): string {
    return value ? this.t('label.yes', 'Yes') : this.t('label.no', 'No');
  }

  formatDate(value: string | null | undefined): string {
    if (!value) {
      return this.t('-');
    }

    const normalized = value.includes(' ') ? value.replace(' ', 'T') : value;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit'
    });
  }

  formatValue(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') {
      return this.t('-');
    }
    return String(value);
  }

  formatReference(value: any): string {
    if (!value) {
      return this.t('-');
    }

    return String(
      value.nameCode ??
      value.codeValue ??
      value.vehicleNumber ??
      value.vendorName ??
      value.name ??
      value.storeName ??
      value.id ??
      this.t('-')
    );
  }
}