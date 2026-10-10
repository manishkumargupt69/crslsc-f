import { TranslationService } from '@/core/i18n/translation.service';
import {
  Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef, signal, computed
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { TripsheetService } from '../tripsheet.service';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

interface TripSheetDetail {
  id: string;
  tripSheetNumber: string;
  creationDate: string;
  fromDate: string;
  toDate: string | null;
  operationalClosedAt: string | null;
  financialClosedAt: string | null;
  createdBy: string;
  vehicleId?: string;
  vehicle: {
    id?: string;
    vehicleNumber: string;
    ownershipType: string;
    fleetSupervisor: string;
    currentDriverName: string;
    currentDriverCode: string;
    currentDriverMobile: string;
    gpsLastLocation: string | null;
    capacityRcTon: number;
  } | null;
  driver: {
    id?: string;
    name: string;
    code: string;
    nameCode: string;
    licenseNumber: string;
    licenseValidTill: string | null;
    mobile: string;
  } | null;
  status: { codeValue: string } | null;
  branch: { nameCode: string } | null;
  trips: TripRow[];
}

interface TripRow {
  id: string;
  tripNumber: string;
  source: string;
  destination: string;
  via: string | null;
  routeName: string;
  routeKm: number;
  mode: string;
  ownershipType: string;
  driverName: string;
  driverContact: string;
  startDate: string | null;
  endDate: string | null;
  totalWeight: number;
  totalVolume: number;
  isCancelled: boolean;
  status: { codeValue: string } | null;
  branch: { nameCode: string } | null;
  advanceBudgetMatrix: {
    cashPerKm: number;
    fuelAvgKmPerLtr: number;
    loadStatus: string;
  } | null;
}

export interface SummaryTableRow {
  label: string;
  budgeted: string;
  requested?: string;
  disbursed?: string;
  actual?: string;
  approved: string;
}

export interface AdvanceSummaryGroupedRow {
  expenseType: string;
  requested: number;
  approved: number;
  disbursed: number;
  count: number;
}

type TripsView = 'table' | 'card';
type ActiveTab = 'all' | 'ongoing' | 'ended' | 'cancelled';
type DetailTab = 'expenses' | 'trips' | 'counselling';
type ExpenseFilterType = 'all' | 'tripAdvance' | 'driverExpenses';

@Component({
  selector: 'app-trip-settement',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, primeNgModules, SortableFilterTableComponent],
  templateUrl: './trip-settement.component.html',
  styleUrl: './trip-settement.component.scss'
})
export class TripSettementComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly tripsheetService = inject(TripsheetService);
  private readonly utilityService = inject(UtilityService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  // ── Reactive Form (SINGLE source of truth for form data) ─────────────────────
  settlementForm!: FormGroup;

  // ── UI View State Signals ──────────────────────────────────────────────────
  tripsheetId = signal<string>('');
  tripsheetDetail = signal<TripSheetDetail | null>(null);
  isLoading = signal(true);
  isSubmitting = signal(false);
  activeTab = signal<ActiveTab>('all');
  tripsView = signal<TripsView>('table');   // default: table view
  detailTab = signal<DetailTab>('expenses');   // default section tab: expenses first
  expenseFilterType = signal<ExpenseFilterType>('all');  // 3 options: all | tripAdvance | driverExpenses
  settledExpenseKeys = signal<Set<string>>(new Set<string>());

  // ── Expandable Trips State & Search ───────────────────────────────────────
  expandedTripIds = signal<Set<string>>(new Set<string>());
  tripSearchQuery = signal<string>('');
  tripSortColumn = signal<string>('tripNumber');
  tripSortDirection = signal<'asc' | 'desc'>('asc');

  // ── Data Signals for Budget, Expenses, and Driver Counselling ────────────
  budgetAssignments = signal<any[]>([]);
  expenseRequests = signal<any[]>([]);
  counsellingRecords = signal<any[]>([]);
  isLoadingBudget = signal<boolean>(false);
  isLoadingExpenses = signal<boolean>(false);
  isLoadingCounselling = signal<boolean>(false);
  readonly isLoadingAdvances = computed<boolean>(() => this.isLoadingExpenses());

  // ── Fuel Type & Unit Detection (HSD -> Ltr vs CNG -> Kg) ───────────────────
  readonly isCngFuel = computed<boolean>(() => {
    // 1. Check tripsheet vehicle for CNG fuel indicator
    const vehicle = this.tripsheetDetail()?.vehicle as any;
    if (vehicle) {
      const vFuel = (vehicle.fuelType?.codeValue || vehicle.fuelType || vehicle.fuel || vehicle.fuelCategory || vehicle.ownershipType || '').toLowerCase();
      if (vFuel.includes('cng')) return true;
    }

    // 2. Check all expense records for CNG indicators
    const hasCngExpense = this.expenseRequests().some(e => {
      const typeCode = (e.expenseType?.codeValue || e.expenseType || '').toLowerCase();
      const remarks = (e.remarks || '').toLowerCase();
      const fuelType = (e.fuelType?.codeValue || e.fuelType || '').toLowerCase();
      const advFuelType = (e.tripAdvanceRequest?.fuelType?.codeValue || e.tripAdvanceRequest?.fuelType || '').toLowerCase();
      return typeCode.includes('cng') || remarks.includes('cng') || fuelType.includes('cng') || advFuelType.includes('cng');
    });
    if (hasCngExpense) return true;

    // 3. Check budget assignments
    const hasCngBudget = this.budgetAssignments().some(b => {
      const bStr = JSON.stringify(b).toLowerCase();
      return bStr.includes('cng');
    });
    if (hasCngBudget) return true;

    return false;
  });

  /** Dynamic unit for fuel quantity ('Kg' for CNG, 'Ltr' for HSD/Diesel) */
  readonly fuelUnit = computed<string>(() => {
    return this.isCngFuel() ? 'Kg' : 'Ltr';
  });

  // ── Helper to check if expense or advance is Fuel ───────────────────────────
  isFuel(item: any): boolean {
    const code = (item?.expenseType?.codeValue || item?.expenseType || item?.fuelType?.codeValue || item?.fuelType || '').toLowerCase();
    const remarks = (item?.remarks || '').toLowerCase();
    const tarFuel = (item?.tripAdvanceRequest?.fuelType?.codeValue || item?.tripAdvanceRequest?.fuelType || '').toLowerCase();
    const hasFuelField = Boolean(
      item?.tripAdvanceRequest?.hsdLtr ||
      item?.tripAdvanceRequest?.hstLtr ||
      item?.tripAdvanceRequest?.cngKg ||
      item?.tripAdvanceRequest?.hsdRatePerLitere ||
      item?.tripAdvanceRequest?.hsdSourceId ||
      item?.hsdLtr ||
      item?.hstLtr ||
      item?.cngKg
    );
    return code.includes('hsd') || code.includes('fuel') || code.includes('diesel') || code.includes('cng') ||
      remarks.includes('hsd') || remarks.includes('diesel') || remarks.includes('cng') || remarks.includes('fuel') ||
      tarFuel.includes('hsd') || tarFuel.includes('diesel') || tarFuel.includes('cng') || tarFuel.includes('fuel') ||
      hasFuelField;
  }

  // ── Derived list of advance requests from expenseRequests ─────────────────
  readonly advanceRequests = computed<any[]>(() => {
    return this.expenseRequests()
      .filter(e => e.tripAdvanceRequestId || e.tripAdvanceRequest)
      .map(e => ({
        ...e,
        advanceRequestNo: e.remarks?.match(/TADV[0-9A-Za-z]+/)?.[0] || e.remarks?.match(/ORM[0-9A-Za-z]+/)?.[0] || e.tripAdvanceRequestId || '—',
        advanceAmount: e.tripAdvanceRequest?.advanceAmount ?? e.expenseAmount,
        approvedAmount: e.tripAdvanceRequest?.approvedAmount ?? e.approvedAmount,
        disburseAmount: e.tripAdvanceRequest?.disburseAmount ?? e.expenseAmount,
        tripNumber: e.trip?.tripNumber || e.tripNumber || '—'
      }));
  });

  // ── Filtered Expenses (All vs Trip Advances vs Driver Expenses) ───────────
  readonly expenseTripAdvanceCount = computed<number>(() =>
    this.expenseRequests().filter(e => Boolean(e.tripAdvanceRequestId || e.tripAdvanceRequest)).length
  );

  readonly expenseDriverCount = computed<number>(() =>
    this.expenseRequests().filter(e => !e.tripAdvanceRequestId && !e.tripAdvanceRequest).length
  );

  readonly filteredExpenseRequests = computed<any[]>(() => {
    const list = this.expenseRequests();
    switch (this.expenseFilterType()) {
      case 'tripAdvance':
        return list.filter(e => Boolean(e.tripAdvanceRequestId || e.tripAdvanceRequest));
      case 'driverExpenses':
        return list.filter(e => !e.tripAdvanceRequestId && !e.tripAdvanceRequest);
      default:
        return list;
    }
  });

  // ── Budget Totals from tripBudgetAssignment ───────────────────────────────
  /** Fuel Budgeted: Sum of budgetedHSD across all trip budget assignments */
  readonly budgetedFuel = computed<number>(() =>
    this.budgetAssignments().reduce((sum, b) => sum + (Number(b.budgetedHSD) || 0), 0)
  );

  /** Cash Budgeted: Sum of budgetAmount across all trip budget assignments */
  readonly budgetedCash = computed<number>(() =>
    this.budgetAssignments().reduce((sum, b) => sum + (Number(b.budgetAmount) || 0), 0)
  );

  /** Total Bought / Budgeted Cash across the tripsheet (fuel excluded) */
  readonly totalBought = computed<number>(() =>
    this.budgetedCash()
  );

  // ── Advance Summary Matrix (Fuel Liters/Kg vs Cash Money Breakdown) ────────
  readonly advanceMatrix = computed<{
    fuel: { budgeted: number; requested: number; approved: number; disbursed: number };
    cash: { budgeted: number; requested: number; approved: number; disbursed: number };
  }>(() => {
    const fuelBudgeted = this.budgetedFuel();
    const cashBudgeted = this.budgetedCash();

    // Deduplicate advance requests by tripAdvanceRequestId
    const seen = new Set<string>();
    const uniqueAdvances: any[] = [];
    for (const item of this.advanceRequests()) {
      const id = item.tripAdvanceRequestId || item.id;
      if (id && !seen.has(id)) {
        seen.add(id);
        uniqueAdvances.push(item);
      } else if (!id) {
        uniqueAdvances.push(item);
      }
    }

    let fuelReq = 0, fuelApp = 0, fuelDis = 0;
    let cashReq = 0, cashApp = 0, cashDis = 0;

    for (const adv of uniqueAdvances) {
      const isF = this.isFuel(adv);
      if (isF) {
        // Fuel in Liters or Kg (hsdlitr / cngKg)
        fuelReq += this.getAdvanceFuelQuantity(adv, 'advanceAmount');
        fuelApp += this.getAdvanceFuelQuantity(adv, 'approvedAmount');
        fuelDis += this.getAdvanceFuelQuantity(adv, 'disburseAmount');
      } else {
        // Cash in Rupees
        cashReq += Number(adv.tripAdvanceRequest?.advanceAmount ?? adv.expenseAmount) || 0;
        cashApp += Number(adv.tripAdvanceRequest?.approvedAmount ?? adv.approvedAmount) || 0;
        cashDis += Number(adv.tripAdvanceRequest?.disburseAmount ?? adv.expenseAmount) || 0;
      }
    }

    return {
      fuel: {
        budgeted: fuelBudgeted,
        requested: fuelReq,
        approved: fuelApp,
        disbursed: fuelDis
      },
      cash: {
        budgeted: cashBudgeted,
        requested: cashReq,
        approved: cashApp,
        disbursed: cashDis
      }
    };
  });

  // ── Computed view values ───────────────────────────────────────────────────
  readonly allTrips = computed<TripRow[]>(() => this.tripsheetDetail()?.trips ?? []);

  readonly filteredTrips = computed<TripRow[]>(() => {
    const trips = this.allTrips();
    switch (this.activeTab()) {
      case 'ongoing': return trips.filter(t => !t.isCancelled && t.startDate && !t.endDate);
      case 'ended': return trips.filter(t => !t.isCancelled && t.endDate != null);
      case 'cancelled': return trips.filter(t => t.isCancelled);
      default: return trips;
    }
  });

  readonly displayedTrips = computed<TripRow[]>(() => {
    let list = [...this.filteredTrips()];
    const query = this.tripSearchQuery().trim().toLowerCase();
    if (query) {
      list = list.filter(t =>
        (t.tripNumber && t.tripNumber.toLowerCase().includes(query)) ||
        (t.source && t.source.toLowerCase().includes(query)) ||
        (t.destination && t.destination.toLowerCase().includes(query)) ||
        (t.routeName && t.routeName.toLowerCase().includes(query)) ||
        (t.driverName && t.driverName.toLowerCase().includes(query)) ||
        (t.mode && t.mode.toLowerCase().includes(query))
      );
    }

    const col = this.tripSortColumn();
    const dir = this.tripSortDirection() === 'asc' ? 1 : -1;
    list.sort((a: any, b: any) => {
      let valA = a[col] ?? '';
      let valB = b[col] ?? '';
      if (typeof valA === 'number' && typeof valB === 'number') {
        return (valA - valB) * dir;
      }
      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      if (valA < valB) return -1 * dir;
      if (valA > valB) return 1 * dir;
      return 0;
    });

    return list;
  });

  readonly ongoingCount = computed(() => this.allTrips().filter(t => !t.isCancelled && t.startDate && !t.endDate).length);
  readonly endedCount = computed(() => this.allTrips().filter(t => !t.isCancelled && t.endDate != null).length);
  readonly cancelledCount = computed(() => this.allTrips().filter(t => t.isCancelled).length);

  /** Sum of routeKm for all trips in current filter */
  readonly totalFilteredKm = computed<number>(() =>
    this.filteredTrips().reduce((sum, t) => sum + (t.routeKm ?? 0), 0)
  );

  /** Total KM across all trips */
  readonly totalKm = computed<number>(() =>
    this.allTrips().reduce((sum, t) => sum + (t.routeKm ?? 0), 0)
  );

  /** Snake layout rows chunked by 3 items per row for card grid */
  readonly snakeTripRows = computed<Array<{
    rowIndex: number;
    isRtl: boolean;
    items: Array<{ trip: TripRow; globalIndex: number }>;
    hasTurnNext: boolean;
    turnDirection: 'right' | 'left' | null;
  }>>(() => {
    const trips = this.filteredTrips();
    const chunkSize = 3;
    const rows: Array<{
      rowIndex: number;
      isRtl: boolean;
      items: Array<{ trip: TripRow; globalIndex: number }>;
      hasTurnNext: boolean;
      turnDirection: 'right' | 'left' | null;
    }> = [];
    for (let i = 0; i < trips.length; i += chunkSize) {
      const rowIndex = Math.floor(i / chunkSize);
      const isRtl = rowIndex % 2 === 1;
      const chunk = trips.slice(i, i + chunkSize);
      const items = chunk.map((trip, idx) => ({
        trip,
        globalIndex: i + idx + 1
      }));
      const hasNext = (i + chunkSize) < trips.length;
      const turnDirection: 'right' | 'left' | null = hasNext ? (isRtl ? 'left' : 'right') : null;
      rows.push({
        rowIndex,
        isRtl,
        items,
        hasTurnNext: hasNext,
        turnDirection
      });
    }
    return rows;
  });

  // ── Financial Computed Totals (Monetary Values in Rupees - Fuel Excluded) ──
  /** Disbursed cash advance (excluding fuel) */
  readonly totalAdvanceDisbursed = computed<number>(() =>
    this.advanceMatrix().cash.disbursed
  );

  /** Requested cash advance (excluding fuel) */
  readonly totalAdvanceRequested = computed<number>(() =>
    this.advanceMatrix().cash.requested
  );

  /** Approved cash advance (excluding fuel) */
  readonly totalAdvanceApproved = computed<number>(() =>
    this.advanceMatrix().cash.approved
  );

  /** Non-fuel expense requests */
  readonly nonFuelExpenseRequests = computed<any[]>(() =>
    this.expenseRequests().filter(e => !this.isFuel(e))
  );

  /** Total expense claimed excluding fuel (for RT / Tripsheet Details and driver settlement) */
  readonly totalExpenseClaimed = computed<number>(() =>
    this.nonFuelExpenseRequests().reduce((sum, e) => sum + (Number(e.expenseAmount) || 0), 0)
  );

  /** Total expense approved excluding fuel */
  readonly totalExpenseApproved = computed<number>(() =>
    this.nonFuelExpenseRequests()
      .filter(e => e.approvalStatus === 'Approved' || e.status?.codeValue === 'Submitted' || e.status?.codeValue === 'Approved')
      .reduce((sum, e) => sum + (Number(e.approvedAmount ?? e.expenseAmount) || 0), 0)
  );

  /** Total all expenses claimed including fuel (for Settle Summary table total) */
  readonly totalAllExpenseClaimed = computed<number>(() =>
    this.expenseRequests().reduce((sum, e) => sum + (Number(e.expenseAmount) || 0), 0)
  );

  /** Total all expenses approved including fuel (for Settle Summary table total) */
  readonly totalAllExpenseApproved = computed<number>(() =>
    this.expenseRequests()
      .filter(e => e.approvalStatus === 'Approved' || e.status?.codeValue === 'Submitted' || e.status?.codeValue === 'Approved')
      .reduce((sum, e) => sum + (Number(e.approvedAmount ?? e.expenseAmount) || 0), 0)
  );

  readonly totalDriverUtilization = computed<number>(() =>
    this.totalAdvanceDisbursed() + this.totalExpenseClaimed()
  );

  readonly calculatedBoughtAmount = computed<number>(() => {
    if (this.boughtAmountValue !== null && this.boughtAmountValue !== undefined && !isNaN(Number(this.boughtAmountValue))) {
      return Number(this.boughtAmountValue);
    }
    const cashBudget = this.totalBought();
    if (cashBudget > 0) return cashBudget;
    return this.allTrips().reduce((sum, t) => sum + ((t.advanceBudgetMatrix?.cashPerKm || 0) * (t.routeKm || 0)), 0);
  });

  readonly budgetVariance = computed<number>(() =>
    this.totalDriverUtilization() - this.calculatedBoughtAmount()
  );

  readonly isOverBudget = computed<boolean>(() =>
    this.budgetVariance() > 0
  );

  readonly netDriverPayable = computed<number>(() =>
    this.totalExpenseClaimed() - this.totalAdvanceDisbursed()
  );

  // ── RT / Tripsheet Details Metrics (Executive Financial Settlement) ───────
  /** Fuel Rate fallback from any expense or advance that recorded a rate */
  readonly detectedFuelRate = computed<number>(() => {
    for (const exp of this.expenseRequests()) {
      const rate = Number(exp.tripAdvanceRequest?.hsdRatePerLitere || exp.tripAdvanceRequest?.fuelRate || exp.hsdRatePerLitere || exp.rate);
      if (rate && rate > 0) return rate;
    }
    return 0;
  });

  /** Fuel Budgeted Quantity (Ltr or Kg) */
  readonly budgetedFuelQty = computed<number>(() =>
    this.budgetAssignments().reduce((sum, b) => sum + (Number(b.budgetedHSD || b.budgetedHSDLtr) || 0), 0)
  );

  /** Fuel Budgeted Amount in Rupees */
  readonly budgetedFuelAmount = computed<number>(() => {
    const fromAssignments = this.budgetAssignments().reduce((sum, b) => {
      const amt = Number(b.budgetedHSDAmount) || 0;
      return sum + amt;
    }, 0);
    if (fromAssignments > 0) return fromAssignments;

    const qty = this.budgetedFuelQty();
    const rate = this.detectedFuelRate();
    if (qty > 0 && rate > 0) return qty * rate;

    // Fallback: check disbursed fuel advance requests
    const fuelAdvances = this.expenseRequests()
      .filter(e => this.isFuel(e))
      .reduce((sum, e) => sum + (Number(e.expenseAmount) || 0), 0);
    if (fuelAdvances > 0) return fuelAdvances;

    return 0;
  });

  /** Advance Budgeted Amount (Cash Advance Budgeted in Rupees) */
  readonly budgetedAdvanceAmount = computed<number>(() => {
    const cashBudget = this.budgetAssignments().reduce((sum, b) => sum + (Number(b.budgetAmount) || 0), 0);
    if (cashBudget > 0) return cashBudget;
    return this.allTrips().reduce((sum, t) => sum + ((t.advanceBudgetMatrix?.cashPerKm || 0) * (t.routeKm || 0)), 0);
  });

  /** Total Budgeted Amount = Fuel Budgeted Amount + Advance Budgeted Amount */
  readonly totalBudgetedAmount = computed<number>(() =>
    this.budgetedFuelAmount() + this.budgetedAdvanceAmount()
  );

  /** Total Expenses Claimed across the tripsheet */
  readonly totalExpenseAmount = computed<number>(() =>
    this.totalAllExpenseClaimed()
  );

  /** Driver Payable = Total Expenses - Total Budgeted
   * +ve: We need to pay driver (Company pays Driver)
   * -ve: Driver need to pay us (Driver to Return)
   */
  readonly driverPayable = computed<number>(() =>
    this.totalExpenseAmount() - this.totalBudgetedAmount()
  );

  // ── Advance Summary by Expense Type (Expenses linked to a Trip Advance) ────
  readonly advanceSummaryGroupedRows = computed<AdvanceSummaryGroupedRow[]>(() => {
    // Show only those expenses that have a trip advance
    const advances = this.expenseRequests().filter(e => Boolean(e.tripAdvanceRequestId || e.tripAdvanceRequest));
    if (!advances.length) return [];

    const map = new Map<string, AdvanceSummaryGroupedRow>();

    for (const item of advances) {
      const type = item.expenseType?.codeValue || item.expenseType?.name || (this.isFuel(item) ? 'Fuel' : 'Cash');
      const req = Number(item.tripAdvanceRequest?.advanceAmount ?? item.expenseAmount) || 0;
      const app = Number(item.tripAdvanceRequest?.approvedAmount ?? item.approvedAmount ?? item.expenseAmount) || 0;
      const dis = Number(item.tripAdvanceRequest?.disburseAmount ?? item.expenseAmount) || 0;

      const existing = map.get(type);
      if (existing) {
        existing.requested += req;
        existing.approved += app;
        existing.disbursed += dis;
        existing.count += 1;
      } else {
        map.set(type, {
          expenseType: type,
          requested: req,
          approved: app,
          disbursed: dis,
          count: 1
        });
      }
    }

    return Array.from(map.values());
  });

  readonly advanceSummaryTotalRequested = computed<number>(() =>
    this.advanceSummaryGroupedRows().reduce((sum, r) => sum + r.requested, 0)
  );

  readonly advanceSummaryTotalApproved = computed<number>(() =>
    this.advanceSummaryGroupedRows().reduce((sum, r) => sum + r.approved, 0)
  );

  readonly advanceSummaryTotalDisbursed = computed<number>(() =>
    this.advanceSummaryGroupedRows().reduce((sum, r) => sum + r.disbursed, 0)
  );

  readonly settleSummaryRows = computed<SummaryTableRow[]>(() => {
    const list = this.expenseRequests();
    if (list.length === 0) {
      return [
        { label: 'Diesel Expense', budgeted: '—', actual: '—', approved: '—' },
        { label: 'Toll / Fastag', budgeted: '—', actual: '—', approved: '—' },
        { label: 'Driver Cash Expenses', budgeted: '—', actual: '—', approved: '—' },
        { label: 'Loading / Unloading', budgeted: '—', actual: '—', approved: '—' },
        { label: 'Repair & Maintenance', budgeted: '—', actual: '—', approved: '—' },
        { label: 'Other Expenses', budgeted: '—', actual: '—', approved: '—' },
      ];
    }

    const categories = [
      { key: 'Diesel Expense', matcher: (item: any) => (item.expenseType?.codeValue || '').toLowerCase().includes('fuel') || (item.expenseType?.codeValue || '').toLowerCase().includes('diesel') },
      { key: 'Toll / Fastag', matcher: (item: any) => (item.expenseType?.codeValue || item.remarks || '').toLowerCase().includes('toll') || (item.remarks || '').toLowerCase().includes('fastag') },
      { key: 'Loading / Unloading', matcher: (item: any) => (item.expenseType?.codeValue || item.remarks || '').toLowerCase().includes('loading') || (item.remarks || '').toLowerCase().includes('unloading') },
      { key: 'Repair & Maintenance', matcher: (item: any) => (item.expenseType?.codeValue || item.remarks || '').toLowerCase().includes('repair') || (item.expenseType?.codeValue || '').toLowerCase().includes('puncher') || (item.expenseType?.codeValue || '').toLowerCase().includes('tyre') },
      { key: 'Driver Cash Expenses', matcher: (item: any) => (item.expenseType?.codeValue || '').toLowerCase().includes('driver') || (item.expenseType?.codeValue || '').toLowerCase().includes('food') || (item.expenseType?.codeValue || '').toLowerCase().includes('bhatta') }
    ];

    const matchedIds = new Set<string>();
    const rows: SummaryTableRow[] = [];

    categories.forEach(cat => {
      const catItems = list.filter(item => {
        if (matchedIds.has(item.id)) return false;
        if (cat.matcher(item)) {
          matchedIds.add(item.id);
          return true;
        }
        return false;
      });

      const actual = catItems.reduce((s, i) => s + (Number(i.expenseAmount) || 0), 0);
      const approved = catItems.filter(i => i.approvalStatus === 'Approved' || i.status?.codeValue === 'Submitted' || i.status?.codeValue === 'Approved')
                                .reduce((s, i) => s + (Number(i.expenseAmount) || 0), 0);

      rows.push({
        label: cat.key,
        budgeted: '—',
        actual: actual ? `₹${actual}` : '—',
        approved: approved ? `₹${approved}` : '—'
      });
    });

    const leftover = list.filter(item => !matchedIds.has(item.id));
    if (leftover.length > 0) {
      const actual = leftover.reduce((s, i) => s + (Number(i.expenseAmount) || 0), 0);
      const approved = leftover.filter(i => i.approvalStatus === 'Approved' || i.status?.codeValue === 'Submitted' || i.status?.codeValue === 'Approved')
                               .reduce((s, i) => s + (Number(i.expenseAmount) || 0), 0);
      rows.push({
        label: 'Other Expenses',
        budgeted: '—',
        actual: actual ? `₹${actual}` : '—',
        approved: approved ? `₹${approved}` : '—'
      });
    }

    return rows;
  });

  // ── Columns for SortableFilterTableComponent ──────────────────────────────
  readonly tripColumns: SortableFilterColumn[] = [
    { key: 'tripNumber', header: 'Trip No.', sortable: true, filterable: true, minWidth: '110px' },
    {
      key: 'startDate', header: 'Start Date', sortable: true, filterable: false, minWidth: '110px',
      getValue: (row: TripRow) => this.formatShortDate(row.startDate)
    },
    { key: 'source', header: 'From', sortable: true, filterable: true, minWidth: '100px' },
    { key: 'destination', header: 'To', sortable: true, filterable: true, minWidth: '100px' },
    {
      key: 'routeName', header: 'Route', sortable: true, filterable: true, minWidth: '140px',
      getValue: (row: TripRow) => row.routeName || '—'
    },
    {
      key: 'routeKm', header: 'KM', sortable: true, filterable: false, minWidth: '70px', align: 'right',
      getValue: (row: TripRow) => row.routeKm ? String(row.routeKm) : '—'
    },
    { key: 'mode', header: 'Mode', sortable: true, filterable: true, minWidth: '80px' },
    { key: 'driverName', header: 'Driver', sortable: true, filterable: true, minWidth: '120px' },
    {
      key: 'endDate', header: 'End Date', sortable: true, filterable: false, minWidth: '110px',
      getValue: (row: TripRow) => this.formatShortDate(row.endDate)
    },
    { key: 'status', header: 'Status', sortable: false, filterable: false, minWidth: '110px' }
  ];

  readonly advanceColumns: SortableFilterColumn[] = [
    { key: 'advanceRequestNo', header: 'Advance No.', sortable: true, filterable: true, minWidth: '140px' },
    {
      key: 'advanceType', header: 'Advance Type', sortable: true, filterable: true, minWidth: '130px',
      getValue: (row: any) => row.advanceType?.advanceType?.codeValue || row.advanceType?.description || '—'
    },
    {
      key: 'advancePurpose', header: 'Purpose', sortable: true, filterable: true, minWidth: '110px',
      getValue: (row: any) => row.advancePurpose?.subAdvType || '—'
    },
    {
      key: 'tripNumber', header: 'Trip No.', sortable: true, filterable: true, minWidth: '120px',
      getValue: (row: any) => row.tripNumber || row.trip?.tripNumber || '—'
    },
    {
      key: 'budgetedCash', header: 'Budgeted', sortable: true, filterable: false, minWidth: '100px', align: 'right',
      getValue: (row: any) => row.budgetedCash ? `₹${row.budgetedCash}` : (row.budgetedDiesel ? `${row.budgetedDiesel} L` : '—')
    },
    {
      key: 'advanceAmount', header: 'Requested', sortable: true, filterable: false, minWidth: '100px', align: 'right',
      getValue: (row: any) => row.advanceAmount ? `₹${row.advanceAmount}` : '—'
    },
    {
      key: 'disburseAmount', header: 'Disbursed', sortable: true, filterable: false, minWidth: '100px', align: 'right',
      getValue: (row: any) => row.disburseAmount ? `₹${row.disburseAmount}` : '—'
    },
    {
      key: 'approvedAmount', header: 'Approved', sortable: true, filterable: false, minWidth: '100px', align: 'right',
      getValue: (row: any) => row.approvedAmount ? `₹${row.approvedAmount}` : '—'
    },
    {
      key: 'status', header: 'Status', sortable: true, filterable: true, minWidth: '120px',
      getValue: (row: any) => row.status?.codeValue || row.status || '—'
    }
  ];

  readonly expenseColumns: SortableFilterColumn[] = [
    { key: 'expenseRequestNo', header: 'Expense No.', sortable: true, filterable: true, minWidth: '140px' },
    {
      key: 'expenseType', header: 'Expense Type', sortable: true, filterable: true, minWidth: '130px',
      getValue: (row: any) => row.expenseType?.codeValue || row.expenseType || '—'
    },
    {
      key: 'expenseDate', header: 'Date', sortable: true, filterable: false, minWidth: '110px',
      getValue: (row: any) => this.formatShortDate(row.expenseDate)
    },
    {
      key: 'tripNumber', header: 'Trip No.', sortable: true, filterable: true, minWidth: '120px',
      getValue: (row: any) => row.tripNumber || row.trip?.tripNumber || '—'
    },
    {
      key: 'expenseAmount', header: 'Claim Amount', sortable: true, filterable: false, minWidth: '110px', align: 'right',
      getValue: (row: any) => row.expenseAmount ? `₹${row.expenseAmount}` : '—'
    },
    {
      key: 'approvedAmount', header: 'Approved Amount', sortable: true, filterable: false, minWidth: '120px', align: 'right',
      getValue: (row: any) => (row.approvedAmount !== null && row.approvedAmount !== undefined) ? `₹${row.approvedAmount}` : '—'
    },
    {
      key: 'approvalStatus', header: 'Approval', sortable: true, filterable: true, minWidth: '110px',
      getValue: (row: any) => row.approvalStatus || '—'
    },
    {
      key: 'status', header: 'Status', sortable: true, filterable: true, minWidth: '110px',
      getValue: (row: any) => row.status?.codeValue || row.expenseStatus || '—'
    },
    { key: 'remarks', header: 'Remarks', sortable: false, filterable: true, minWidth: '160px' }
  ];

  readonly counsellingColumns: SortableFilterColumn[] = [
    {
      key: 'counceillingDate', header: 'Counselling Date', sortable: true, filterable: false, minWidth: '130px',
      getValue: (row: any) => this.formatShortDate(row.counceillingDate)
    },
    {
      key: 'incidentCategory', header: 'Incident Category', sortable: true, filterable: true, minWidth: '130px',
      getValue: (row: any) => row.incidentCategory?.codeValue || '—'
    },
    {
      key: 'incidentDate', header: 'Incident Date', sortable: true, filterable: false, minWidth: '110px',
      getValue: (row: any) => this.formatShortDate(row.incidentDate)
    },
    {
      key: 'driverLedgerBalance', header: 'Ledger Balance', sortable: true, filterable: false, minWidth: '120px', align: 'right',
      getValue: (row: any) => row.driverLedgerBalance !== null && row.driverLedgerBalance !== undefined ? `₹${row.driverLedgerBalance}` : '—'
    },
    {
      key: 'incidentReportedBy', header: 'Reported By', sortable: true, filterable: true, minWidth: '120px',
      getValue: (row: any) => row.incidentReportedBy || '—'
    },
    {
      key: 'docNumber', header: 'Document No.', sortable: true, filterable: true, minWidth: '130px',
      getValue: (row: any) => row.docNumber ? `${row.docType?.codeValue ? row.docType.codeValue + ': ' : ''}${row.docNumber}` : '—'
    },
    {
      key: 'fleetSupervisorName', header: 'Fleet Supervisor', sortable: true, filterable: true, minWidth: '140px',
      getValue: (row: any) => row.fleetSupervisorName || '—'
    },
    {
      key: 'fleetSupervisorRemarks', header: 'Supervisor Remarks', sortable: false, filterable: true, minWidth: '150px',
      getValue: (row: any) => row.fleetSupervisorRemarks || '—'
    },
    {
      key: 'remarks', header: 'Remarks', sortable: false, filterable: true, minWidth: '140px',
      getValue: (row: any) => row.remarks || '—'
    }
  ];

  formatFuel(val: number | null | undefined): string {
    if (val === null || val === undefined || isNaN(Number(val))) return '—';
    if (Number(val) === 0) return `0 ${this.fuelUnit()}`;
    return `${Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${this.fuelUnit()}`;
  }

  getAdvanceFuelQuantity(adv: any, field: 'advanceAmount' | 'approvedAmount' | 'disburseAmount'): number {
    const tar = adv?.tripAdvanceRequest;
    if (!tar) return Number(adv?.expenseAmount) || 0;

    const baseQty = Number(tar.hsdLtr ?? tar.hstLtr ?? tar.cngKg ?? tar.hsdLiter) || 0;
    const amount = Number(tar[field] ?? adv.expenseAmount) || 0;
    const reqAmount = Number(tar.advanceAmount) || 0;
    const rate = Number(tar.hsdRatePerLitere ?? tar.cngRatePerKg) || 0;

    if (baseQty > 0) {
      if (field === 'advanceAmount') return baseQty;
      if (reqAmount > 0 && amount !== reqAmount) {
        return Math.round(((amount / reqAmount) * baseQty) * 100) / 100;
      }
      return baseQty;
    }

    if (rate > 0 && amount > 0) {
      return Math.round((amount / rate) * 100) / 100;
    }

    return amount;
  }

  formatAmount(val: number | null | undefined): string {
    if (val === null || val === undefined || isNaN(val)) return '—';
    if (val === 0) return '₹0';
    return '₹' + Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  get extraKmValue(): number {
    return this.settlementForm?.get('extraKm')?.value ?? 0;
  }
  get boughtAmountValue(): number | null {
    return this.settlementForm?.get('boughtAmount')?.value ?? null;
  }
  get advanceAmountValue(): number | null {
    return this.settlementForm?.get('advanceAmount')?.value ?? null;
  }
  get expenseAmountValue(): number | null {
    return this.settlementForm?.get('expenseAmount')?.value ?? null;
  }
  get driverPayableValue(): number | null {
    return this.settlementForm?.get('driverPayable')?.value ?? null;
  }
  get fastagAmountValue(): number | null {
    const formVal = this.settlementForm?.get('fastagAmount')?.value;
    if (formVal !== null && formVal !== undefined && !isNaN(Number(formVal))) {
      return Number(formVal);
    }
    const fastagExpenses = this.expenseRequests()
      .filter(e => {
        const t = (e.expenseType?.codeValue || e.remarks || '').toLowerCase();
        return t.includes('fastag') || t.includes('toll');
      })
      .reduce((s, e) => s + (Number(e.expenseAmount) || 0), 0);
    return fastagExpenses > 0 ? fastagExpenses : null;
  }

  // ── Calculated Rate Getters (Per KM metrics) ──────────────────────────────
  get advancePerKmValue(): string {
    const km = this.totalKm() + this.extraKmValue;
    const val = this.advanceAmountValue ?? this.totalAdvanceDisbursed();
    return val > 0 && km > 0 ? (val / km).toFixed(2) : '—';
  }
  get expensePerKmValue(): string {
    const km = this.totalKm() + this.extraKmValue;
    const val = this.expenseAmountValue ?? this.totalExpenseClaimed();
    return val > 0 && km > 0 ? (val / km).toFixed(2) : '—';
  }
  get fastagPerKmValue(): string {
    const km = this.totalKm() + this.extraKmValue;
    return this.fastagAmountValue !== null && km > 0 ? (this.fastagAmountValue / km).toFixed(2) : '—';
  }
  get balancePerKmValue(): string {
    const km = this.totalKm() + this.extraKmValue;
    const val = this.driverPayableValue ?? this.netDriverPayable();
    return val !== null && km > 0 ? (val / km).toFixed(2) : '—';
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.initForm();
    this.route.paramMap.subscribe(params => {
      const id = params.get('tripsheetId') ?? '';
      this.tripsheetId.set(id);
      if (id) {
        this.settlementForm.patchValue({ tripsheetId: id }, { emitEvent: false });
        this.loadTripsheetDetail(id);
      } else {
        this.isLoading.set(false);
      }
    });
  }

  // ── Form Initialization ────────────────────────────────────────────────────
  private initForm(): void {
    this.settlementForm = this.fb.group({
      tripsheetId: [''],
      extraKm: [0],
      boughtAmount: [null],
      advanceAmount: [null],
      expenseAmount: [null],
      fastagAmount: [null],
      driverPayable: [null],
      remarks: ['']
    });
  }

  // ── Data loading ───────────────────────────────────────────────────────────
  private loadTripsheetDetail(id: string): void {
    this.isLoading.set(true);
    const payload = {
      include: {
        "customer": true,
        vehicle: true,
        driver: true,
        status: { select: { codeValue: true } },
        branch: { select: { nameCode: true } },
        trips: {
          include: {
            status: { select: { codeValue: true } },
            branch: { select: { nameCode: true } },
            route: { select: { name: true, googleKm: true, routeKm: true } },
            advanceBudgetMatrix: true
          }
        }
      }
    };
    this.tripsheetService.detailTripsheet(id, payload).subscribe({
      next: (res: any) => {
        const detail = res?.data?.data || null;
        this.tripsheetDetail.set(detail);
        this.isLoading.set(false);

        if (detail) {
          const tripIds = (detail.trips || []).map((t: any) => t.id).filter(Boolean);
          const vehicleId = detail.vehicle?.id || detail.vehicleId;
          const driverId = detail.driver?.id || detail.driverId;
          this.loadTripBudgetAssignments(tripIds);
          this.loadTripExpenses(tripIds);
          this.loadDriverCounselling(vehicleId, driverId);
        }

        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || err?.message || 'Failed to load tripsheet details.');
        this.isLoading.set(false);
        this.cdr.markForCheck();
      }
    });
  }

  private loadTripBudgetAssignments(tripIds: string[]): void {
    if (!tripIds || tripIds.length === 0) {
      this.budgetAssignments.set([]);
      return;
    }
    this.isLoadingBudget.set(true);
    this.tripsheetService.getTripBudgetAssignments(tripIds).subscribe({
      next: (res: any) => {
        const list = res?.data?.data || res?.data?.value || res?.data || [];
        this.budgetAssignments.set(Array.isArray(list) ? list : []);
        this.isLoadingBudget.set(false);
        this.syncFormTotals();
        this.cdr.markForCheck();
      },
      error: () => {
        this.budgetAssignments.set([]);
        this.isLoadingBudget.set(false);
        this.cdr.markForCheck();
      }
    });
  }

  private loadTripExpenses(tripIds: string[]): void {
    if (!tripIds || tripIds.length === 0) {
      this.expenseRequests.set([]);
      return;
    }
    this.isLoadingExpenses.set(true);
    this.tripsheetService.getTripExpenses(tripIds).subscribe({
      next: (res: any) => {
        const list = res?.data?.data || res?.data?.value || res?.data || [];
        this.expenseRequests.set(Array.isArray(list) ? list : []);
        this.isLoadingExpenses.set(false);
        this.syncFormTotals();
        this.cdr.markForCheck();
      },
      error: () => {
        this.expenseRequests.set([]);
        this.isLoadingExpenses.set(false);
        this.cdr.markForCheck();
      }
    });
  }

  private loadDriverCounselling(vehicleId?: string, driverId?: string): void {
    this.isLoadingCounselling.set(true);
    this.tripsheetService.getDriverCounselling(vehicleId, driverId).subscribe({
      next: (res: any) => {
        const list = res?.data?.data || res?.data?.value || res?.data || [];
        this.counsellingRecords.set(Array.isArray(list) ? list : []);
        this.isLoadingCounselling.set(false);
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingCounselling.set(false);
        this.cdr.markForCheck();
      }
    });
  }

  /** Keep settlement form in sync with calculated totals */
  private syncFormTotals(): void {
    const adv = this.budgetedAdvanceAmount();
    const exp = this.totalExpenseAmount();
    const payable = this.driverPayable();
    const budgeted = this.totalBudgetedAmount();

    this.settlementForm.patchValue({
      advanceAmount: adv,
      expenseAmount: exp,
      driverPayable: payable,
      boughtAmount: this.settlementForm.get('boughtAmount')?.value ?? budgeted
    }, { emitEvent: false });
  }

  // ── Actions ────────────────────────────────────────────────────────────────
  setTab(tab: ActiveTab): void { this.activeTab.set(tab); }
  setTripsView(view: TripsView): void { this.tripsView.set(view); }
  setDetailTab(tab: DetailTab | string | number | any): void {
    if (tab) {
      this.detailTab.set(tab as DetailTab);
    }
  }
  setExpenseFilter(type: ExpenseFilterType): void { this.expenseFilterType.set(type); }
  goBack(): void { this.router.navigate(['/masterData/fleet/tripsheet']); }

  onResetDraft(): void {
    this.settlementForm.reset();
    this.syncFormTotals();
    this.utilityService.showSuccess('Settlement draft reset.');
  }

  isExpenseSettled(exp: any): boolean {
    if (!exp) return false;
    const key = String(exp.id || exp.tripAdvanceRequestId || exp.expenseNumber || '');
    if (key && this.settledExpenseKeys().has(key)) return true;
    return exp.expenseStatus === 'Settled' || exp.isSettled === true;
  }

  toggleSettleExpense(exp: any, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (!exp) return;
    const key = String(exp.id || exp.tripAdvanceRequestId || exp.expenseNumber || '');
    const currentlySettled = this.isExpenseSettled(exp);
    const nextSettled = !currentlySettled;

    if (key) {
      this.settledExpenseKeys.update(set => {
        const next = new Set(set);
        if (nextSettled) {
          next.add(key);
        } else {
          next.delete(key);
        }
        return next;
      });
    }

    exp.expenseStatus = nextSettled ? 'Settled' : 'Unsettled';
    exp.isSettled = nextSettled;

    const msg = nextSettled ? 'Expense marked as Settled' : 'Expense marked as Unsettled';
    this.utilityService.showSuccess(msg);
    this.cdr.markForCheck();
  }

  /** Save draft settlement form */
  onSave(): void {
    if (this.settlementForm.invalid) {
      this.settlementForm.markAllAsTouched();
      this.utilityService.showError('Please fix validation errors before saving.');
      return;
    }
    this.utilityService.showSuccess('Settlement draft saved successfully.');
  }

  /** Finalize & submit settlement form */
  onSettleTripsheet(): void {
    if (this.settlementForm.invalid) {
      this.settlementForm.markAllAsTouched();
      this.utilityService.showError('Please fix form validation errors before settling.');
      return;
    }
    this.isSubmitting.set(true);
    setTimeout(() => {
      this.isSubmitting.set(false);
      this.utilityService.showSuccess('Tripsheet settled successfully.');
      this.cdr.markForCheck();
    }, 500);
  }

  // ── Trip Expansion & Expense Helpers ─────────────────────────────────────────
  toggleTripExpansion(trip: TripRow, event?: MouseEvent): void {
    if (event) {
      event.stopPropagation();
    }
    const key = String(trip.id || trip.tripNumber || '');
    if (!key) return;
    this.expandedTripIds.update(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  isTripExpanded(trip: TripRow): boolean {
    const key = String(trip.id || trip.tripNumber || '');
    return !!key && this.expandedTripIds().has(key);
  }

  expandAllTrips(): void {
    const ids = new Set<string>();
    this.displayedTrips().forEach(t => {
      const key = String(t.id || t.tripNumber || '');
      if (key) ids.add(key);
    });
    this.expandedTripIds.set(ids);
  }

  collapseAllTrips(): void {
    this.expandedTripIds.set(new Set<string>());
  }

  toggleTripSort(col: string): void {
    if (this.tripSortColumn() === col) {
      this.tripSortDirection.update(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.tripSortColumn.set(col);
      this.tripSortDirection.set('asc');
    }
  }

  getExpensesForTrip(trip: TripRow): any[] {
    if (!trip) return [];
    const list = this.expenseRequests();
    const tripId = (trip.id ? String(trip.id) : '').trim().toLowerCase();
    const tripNum = (trip.tripNumber ? String(trip.tripNumber) : '').trim().toLowerCase();

    return list.filter(exp => {
      const expTripId = (exp.trip?.id || exp.tripId || exp.trip_id ? String(exp.trip?.id || exp.tripId || exp.trip_id) : '').trim().toLowerCase();
      const expTripNum = (exp.trip?.tripNumber || exp.tripNumber || exp.trip_number ? String(exp.trip?.tripNumber || exp.tripNumber || exp.trip_number) : '').trim().toLowerCase();

      if (tripId && expTripId && tripId === expTripId) return true;
      if (tripNum && expTripNum && tripNum === expTripNum) return true;
      return false;
    });
  }

  getExpenseNumber(exp: any): string {
    if (!exp) return '—';
    const match = exp.remarks?.match(/TADV[0-9A-Za-z]+/) || exp.remarks?.match(/ORM[0-9A-Za-z]+/);
    if (match?.[0]) return match[0];
    if (exp.tripAdvanceRequestId) return exp.tripAdvanceRequestId;
    if (exp.id) return String(exp.id).substring(0, 8);
    return '—';
  }

  getTripExpenseClaimedTotal(trip: TripRow): number {
    return this.getExpensesForTrip(trip).reduce((sum, e) => sum + (Number(e.expenseAmount) || 0), 0);
  }

  getTripExpenseApprovedTotal(trip: TripRow): number {
    return this.getExpensesForTrip(trip)
      .filter(e => e.approvalStatus === 'Approved' || e.status?.codeValue === 'Submitted' || e.status?.codeValue === 'Approved')
      .reduce((sum, e) => sum + (Number(e.approvedAmount ?? e.expenseAmount) || 0), 0);
  }

  getExpenseTypeBadgeClass(item: any): string {
    const code = (item?.expenseType?.codeValue || item?.expenseType || '').toLowerCase();
    if (code.includes('hsd') || code.includes('diesel') || code.includes('fuel')) return 'badge-fuel';
    if (code.includes('toll') || code.includes('fastag')) return 'badge-toll';
    if (code.includes('food') || code.includes('driver')) return 'badge-food';
    if (code.includes('park')) return 'badge-park';
    if (code.includes('load') || code.includes('unload')) return 'badge-load';
    return 'badge-default';
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  getTripStatusLabel(trip: TripRow): string {
    if (trip.isCancelled) return 'Cancelled';
    if (!trip.startDate) return 'Not Started';
    if (trip.startDate && !trip.endDate) return 'Ongoing';
    return 'Ended';
  }

  getTripStatusClass(trip: TripRow): string {
    if (trip.isCancelled) return 'status-cancelled';
    if (!trip.startDate) return 'status-not-started';
    if (trip.startDate && !trip.endDate) return 'status-ongoing';
    return 'status-ended';
  }

  trackByTripId(_index: number, trip: TripRow): string { return trip.id; }

  formatDate(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch { return dateStr; }
  }

  formatShortDate(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric'
      });
    } catch { return dateStr; }
  }
}
