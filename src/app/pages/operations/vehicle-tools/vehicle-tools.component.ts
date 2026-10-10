import { Component, ChangeDetectionStrategy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VEHICLE_ENDPOINTS } from '@/apiEndPoint';
import { OperationsService } from '../operations.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TableModule } from 'primeng/table';
import { CardModule } from 'primeng/card';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { SkeletonModule } from 'primeng/skeleton';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';

export interface VehicleToolVehicle {
  id: string;
  vehicleNumber: string;
  ownershipType: string;
  vehicleType: string;
  vehicleTypeDesc: string;
  make: string;
  model: string;
}

export interface VerificationHistory {
  id: string;
  jobSheetId: string;
  verificationStatus: string;
  isVerified: boolean;
  verifiedBy: string;
  verifiedById: string;
  verifiedAt: string;
  remarks?: string | null;
}

export interface ToolItem {
  id: string;
  itemCode: string;
  itemName: string;
  nameCode: string;
  uom: string;
  partModel?: string | null;
}

export interface ToolItemGroup {
  id: string;
  itemGroupCode: string;
  itemGroupName: string;
  nameCode: string;
}

export interface ToolItemSubGroup {
  id: string;
  itemSubGroupCode: string;
  itemSubGroupName: string;
  nameCode: string;
}

export interface VehicleToolItem {
  id: string;
  vehicleId: string;
  itemId: string;
  itemGroupId: string;
  itemSubGroupId: string;
  serialNo?: string | null;
  quantity: number;
  uom: string;
  materialRequestId?: string | null;
  mrDetailId?: string | null;
  issuedDate: string;
  status: string;
  remarks?: string | null;
  clientId: number;
  companyId: string;
  createdBy: string;
  createdById: string;
  createdByRole: string;
  createdAt: string;
  updateBy?: string | null;
  updateAt?: string | null;
  item: ToolItem;
  itemGroup: ToolItemGroup;
  itemSubGroup: ToolItemSubGroup;
  vehicle?: { id: string; vehicleNumber: string };
  materialRequest?: { id: string; mrNumber: string } | null;
  verificationHistories: VerificationHistory[];
}

@Component({
  selector: 'app-vehicle-tools',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LazyDropdownComponent,
    TableModule,
    CardModule,
    TagModule,
    TooltipModule,
    SkeletonModule,
    DialogModule,
    ButtonModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vehicle-tools.component.html',
  styleUrl: './vehicle-tools.component.scss'
})
export class VehicleToolsComponent {
  private readonly operationsService = inject(OperationsService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly vehicleEndpoint = VEHICLE_ENDPOINTS.GET_ALL;
  readonly vehiclePayload = {
    sortBy: 'vehicleNumber',
    sortOrder: 'asc',
    select: { id: true, vehicleNumber: true, vehicleType: true, make: true, model: true }
  };

  selectedVehicleNumber = signal<string | null>(null);
  selectedVehicleObj = signal<any | null>(null);
  isLoading = signal<boolean>(false);
  hasFetched = signal<boolean>(false);

  vehicleData = signal<VehicleToolVehicle | null>(null);
  toolsList = signal<VehicleToolItem[]>([]);
  totalCount = signal<number>(0);

  // Verification history dialog state
  showHistoryDialog = signal<boolean>(false);
  selectedToolForHistory = signal<VehicleToolItem | null>(null);

  // Computed metrics
  readonly activeCount = computed(() => {
    return this.toolsList().filter(tool => (tool.status || '').toLowerCase() === 'active').length;
  });

  readonly missingCount = computed(() => {
    return this.toolsList().filter(tool => (tool.status || '').toLowerCase() === 'missing').length;
  });

  onVehicleSelected(vehicleNumber: string | null): void {
    this.selectedVehicleNumber.set(vehicleNumber);
    if (!vehicleNumber) {
      this.resetData();
      return;
    }
    this.fetchToolsByVehicleNumber(vehicleNumber);
  }

  onVehicleOptionSelect(option: any): void {
    this.selectedVehicleObj.set(option);
    if (option && option.vehicleNumber) {
      this.selectedVehicleNumber.set(option.vehicleNumber);
      this.fetchToolsByVehicleNumber(option.vehicleNumber);
    }
  }

  fetchToolsByVehicleNumber(vehicleNumber: string): void {
    this.isLoading.set(true);
    this.hasFetched.set(true);

    this.operationsService.getToolsByVehicleNumber({ vehicleNumber }).subscribe({
      next: (res: any) => {
        this.isLoading.set(false);
        if (res && res.status === 'success' && res.data) {
          this.vehicleData.set(res.data.vehicle || null);
          this.toolsList.set(res.data.tools || []);
          this.totalCount.set(res.data.totalCount || (res.data.tools ? res.data.tools.length : 0));
        } else {
          this.vehicleData.set(null);
          this.toolsList.set([]);
          this.totalCount.set(0);
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.vehicleData.set(null);
        this.toolsList.set([]);
        this.totalCount.set(0);
      }
    });
  }

  resetData(): void {
    this.selectedVehicleNumber.set(null);
    this.selectedVehicleObj.set(null);
    this.hasFetched.set(false);
    this.vehicleData.set(null);
    this.toolsList.set([]);
    this.totalCount.set(0);
  }

  openHistoryDialog(tool: VehicleToolItem): void {
    this.selectedToolForHistory.set(tool);
    this.showHistoryDialog.set(true);
  }

  closeHistoryDialog(): void {
    this.showHistoryDialog.set(false);
    this.selectedToolForHistory.set(null);
  }

  getStatusSeverity(status: string): 'success' | 'warn' | 'danger' | 'info' | 'secondary' {
    switch ((status || '').toLowerCase()) {
      case 'active':
      case 'present':
        return 'success';
      case 'missing':
        return 'danger';
      case 'damaged':
        return 'warn';
      default:
        return 'info';
    }
  }
}
