import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

// ── Interfaces ─────────────────────────────────────────────

export interface ShipmentItem {
  id: string;
  origin: string;
  destination: string;
  weight: number;
  cartons: number;
  status: ConsolidationStatus;
}

export type ConsolidationStatus =
  | 'Ready'
  | 'Loading'
  | 'In transit'
  | 'Delivered'
  | 'Delayed'
  | 'Pending'
  | 'Draft';

export interface ConsolidationGroup {
  id: string;
  client: string;
  origin: string;
  destination: string;
  type: 'FCL' | 'LCL';
  shipments: ShipmentItem[];
  fillRate: number;
  etd: string;
  eta: string;
  status: ConsolidationStatus;
  carrier: string;
  mbl: string;
  containerType: string;
  createdBy: string;
  createdAt: string;
  accentColor: string;
}

export interface MetricCard {
  label: string;
  value: string | number;
  sub: string;
  colorClass: 'green' | 'amber' | 'blue' | 'normal';
}

export interface Tab {
  key: string;
  label: string;
  count: number;
}

@Component({
  selector: 'app-consolidation',
  imports: [CommonModule, FormsModule],
  templateUrl: './consolidation.component.html',
  styleUrl: './consolidation.component.scss'
})


export class ConsolidationComponent implements OnInit {

  // ── Context ──────────────────────────────────────────────
  currentCompany = 'Shreeji Logistics Pvt Ltd';
  currentRole = 'Planner';

  // ── Metrics ──────────────────────────────────────────────
  metrics: MetricCard[] = [
    { label: 'Total groups', value: 18, sub: 'this month', colorClass: 'normal' },
    { label: 'Pending dispatch', value: 5, sub: 'awaiting approval', colorClass: 'amber' },
    { label: 'In transit', value: 7, sub: '3 FCL, 4 LCL', colorClass: 'blue' },
    { label: 'Delivered', value: 6, sub: 'on time: 5', colorClass: 'green' },
    { label: 'Avg fill rate', value: '76%', sub: 'target: 85%', colorClass: 'normal' },
    { label: 'Cost saved', value: '₹2.4L', sub: 'vs individual', colorClass: 'green' },
  ];

  // ── Tabs ─────────────────────────────────────────────────
  tabs: Tab[] = [
    { key: 'all', label: 'All groups', count: 0 },
    { key: 'pending', label: 'Pending', count: 0 },
    { key: 'transit', label: 'In transit', count: 0 },
    { key: 'delivered', label: 'Delivered', count: 0 },
  ];

  activeTab = 'all';

  // ── Filter State ─────────────────────────────────────────
  searchQuery = '';
  filterStatus = '';
  filterType = '';
  filterClient = '';

  statusOptions: ConsolidationStatus[] = [
    'Ready', 'Loading', 'In transit', 'Delivered', 'Delayed', 'Pending', 'Draft'
  ];

  clientOptions = ['Flipkart', 'Amazon', 'Reliance', 'D-Mart'];

  // ── Sort State ───────────────────────────────────────────
  sortCol: keyof ConsolidationGroup | '' = '';
  sortDir: 'asc' | 'desc' = 'asc';

  // ── Pagination ───────────────────────────────────────────
  currentPage = 1;
  pageSize = 10;
  totalPages = 1;

  // ── Data ─────────────────────────────────────────────────
  allGroups: ConsolidationGroup[] = [];
  filteredGroups: ConsolidationGroup[] = [];
  selectedGroup: ConsolidationGroup | null = null;

  // ── Hardcoded Data ────────────────────────────────────────
  private readonly MOCK_GROUPS: ConsolidationGroup[] = [
    {
      id: 'CON-1041', client: 'Flipkart', origin: 'Mumbai', destination: 'Chennai',
      type: 'FCL', fillRate: 82, etd: '22 Apr 2025', eta: '25 Apr 2025',
      status: 'Ready', carrier: 'Maersk', mbl: 'MSKU00419411',
      containerType: "20' Dry", createdBy: 'Ravi Kumar', createdAt: '18 Apr 2025',
      accentColor: '#1D9E75',
      shipments: [
        { id: 'SHP-8801', origin: 'Mumbai', destination: 'Chennai', weight: 1240, cartons: 18, status: 'Ready' },
        { id: 'SHP-8802', origin: 'Mumbai', destination: 'Chennai', weight: 980, cartons: 12, status: 'Ready' },
        { id: 'SHP-8803', origin: 'Pune', destination: 'Chennai', weight: 760, cartons: 10, status: 'Ready' },
        { id: 'SHP-8804', origin: 'Mumbai', destination: 'Chennai', weight: 620, cartons: 8, status: 'Ready' },
      ],
    },
    {
      id: 'CON-1040', client: 'Amazon', origin: 'Delhi', destination: 'Kolkata',
      type: 'LCL', fillRate: 55, etd: '23 Apr 2025', eta: '27 Apr 2025',
      status: 'Loading', carrier: 'CMA CGM', mbl: 'CMAU7843921',
      containerType: 'LCL Shared', createdBy: 'Priya Shah', createdAt: '17 Apr 2025',
      accentColor: '#BA7517',
      shipments: [
        { id: 'SHP-8791', origin: 'Delhi', destination: 'Kolkata', weight: 870, cartons: 14, status: 'Loading' },
        { id: 'SHP-8792', origin: 'Noida', destination: 'Kolkata', weight: 540, cartons: 8, status: 'Loading' },
      ],
    },
    {
      id: 'CON-1039', client: 'Reliance', origin: 'Pune', destination: 'Hyderabad',
      type: 'FCL', fillRate: 91, etd: '20 Apr 2025', eta: '22 Apr 2025',
      status: 'In transit', carrier: 'MSC', mbl: 'MSCU3391827',
      containerType: "40' HC", createdBy: 'Ravi Kumar', createdAt: '15 Apr 2025',
      accentColor: '#185FA5',
      shipments: [
        { id: 'SHP-8780', origin: 'Pune', destination: 'Hyderabad', weight: 1800, cartons: 22, status: 'In transit' },
        { id: 'SHP-8781', origin: 'Pune', destination: 'Hyderabad', weight: 1200, cartons: 16, status: 'In transit' },
        { id: 'SHP-8782', origin: 'Kolhapur', destination: 'Hyderabad', weight: 960, cartons: 12, status: 'In transit' },
      ],
    },
    {
      id: 'CON-1038', client: 'D-Mart', origin: 'Surat', destination: 'Bangalore',
      type: 'LCL', fillRate: 38, etd: '24 Apr 2025', eta: '28 Apr 2025',
      status: 'Draft', carrier: 'Hapag-Lloyd', mbl: '',
      containerType: 'LCL Shared', createdBy: 'Meena Joshi', createdAt: '18 Apr 2025',
      accentColor: '#5F5E5A',
      shipments: [
        { id: 'SHP-8771', origin: 'Surat', destination: 'Bangalore', weight: 620, cartons: 9, status: 'Draft' },
      ],
    },
    {
      id: 'CON-1037', client: 'Flipkart', origin: 'Ahmedabad', destination: 'Mumbai',
      type: 'FCL', fillRate: 96, etd: '19 Apr 2025', eta: '21 Apr 2025',
      status: 'In transit', carrier: 'Evergreen', mbl: 'EISU9004412',
      containerType: "40' Dry", createdBy: 'Ravi Kumar', createdAt: '14 Apr 2025',
      accentColor: '#185FA5',
      shipments: [
        { id: 'SHP-8760', origin: 'Ahmedabad', destination: 'Mumbai', weight: 1400, cartons: 20, status: 'In transit' },
        { id: 'SHP-8761', origin: 'Ahmedabad', destination: 'Mumbai', weight: 1100, cartons: 15, status: 'In transit' },
        { id: 'SHP-8762', origin: 'Vadodara', destination: 'Mumbai', weight: 980, cartons: 13, status: 'In transit' },
        { id: 'SHP-8763', origin: 'Anand', destination: 'Mumbai', weight: 760, cartons: 10, status: 'In transit' },
        { id: 'SHP-8764', origin: 'Surat', destination: 'Mumbai', weight: 540, cartons: 7, status: 'In transit' },
      ],
    },
    {
      id: 'CON-1036', client: 'Amazon', origin: 'Chennai', destination: 'Delhi',
      type: 'LCL', fillRate: 68, etd: '21 Apr 2025', eta: '26 Apr 2025',
      status: 'Pending', carrier: 'PIL', mbl: 'PILU0028811',
      containerType: 'LCL Shared', createdBy: 'Priya Shah', createdAt: '16 Apr 2025',
      accentColor: '#854F0B',
      shipments: [
        { id: 'SHP-8750', origin: 'Chennai', destination: 'Delhi', weight: 920, cartons: 14, status: 'Pending' },
        { id: 'SHP-8751', origin: 'Chennai', destination: 'Delhi', weight: 680, cartons: 10, status: 'Pending' },
        { id: 'SHP-8752', origin: 'Chennai', destination: 'Delhi', weight: 430, cartons: 6, status: 'Pending' },
      ],
    },
    {
      id: 'CON-1035', client: 'Reliance', origin: 'Kolkata', destination: 'Mumbai',
      type: 'FCL', fillRate: 74, etd: '17 Apr 2025', eta: '20 Apr 2025',
      status: 'Delayed', carrier: 'Maersk', mbl: 'MSKU00391827',
      containerType: "20' Dry", createdBy: 'Meena Joshi', createdAt: '13 Apr 2025',
      accentColor: '#A32D2D',
      shipments: [
        { id: 'SHP-8740', origin: 'Kolkata', destination: 'Mumbai', weight: 1540, cartons: 21, status: 'Delayed' },
        { id: 'SHP-8741', origin: 'Kolkata', destination: 'Mumbai', weight: 1080, cartons: 15, status: 'Delayed' },
      ],
    },
    {
      id: 'CON-1034', client: 'D-Mart', origin: 'Hyderabad', destination: 'Pune',
      type: 'FCL', fillRate: 88, etd: '15 Apr 2025', eta: '17 Apr 2025',
      status: 'Delivered', carrier: 'CMA CGM', mbl: 'CMAU7721039',
      containerType: "40' Dry", createdBy: 'Ravi Kumar', createdAt: '11 Apr 2025',
      accentColor: '#1D9E75',
      shipments: [
        { id: 'SHP-8720', origin: 'Hyderabad', destination: 'Pune', weight: 1620, cartons: 22, status: 'Delivered' },
        { id: 'SHP-8721', origin: 'Hyderabad', destination: 'Pune', weight: 1100, cartons: 16, status: 'Delivered' },
        { id: 'SHP-8722', origin: 'Secunderabad', destination: 'Pune', weight: 740, cartons: 10, status: 'Delivered' },
      ],
    },
  ];

  // ── Lifecycle ────────────────────────────────────────────
  ngOnInit(): void {
    this.allGroups = this.MOCK_GROUPS;
    this.updateTabCounts();
    this.applyFilters();
  }

  // ── Tab Logic ─────────────────────────────────────────────
  setTab(key: string): void {
    this.activeTab = key;
    this.currentPage = 1;
    this.selectedGroup = null;
    this.applyFilters();
  }

  private updateTabCounts(): void {
    this.tabs[0].count = this.allGroups.length;
    this.tabs[1].count = this.allGroups.filter(g => g.status === 'Pending' || g.status === 'Draft').length;
    this.tabs[2].count = this.allGroups.filter(g => g.status === 'In transit' || g.status === 'Loading').length;
    this.tabs[3].count = this.allGroups.filter(g => g.status === 'Delivered').length;
  }

  // ── Filter Logic ──────────────────────────────────────────
  applyFilters(): void {
    const q = this.searchQuery.toLowerCase().trim();

    let result = this.allGroups.filter(g => {
      // Tab filter
      if (this.activeTab === 'pending' && g.status !== 'Pending' && g.status !== 'Draft') return false;
      if (this.activeTab === 'transit' && g.status !== 'In transit' && g.status !== 'Loading') return false;
      if (this.activeTab === 'delivered' && g.status !== 'Delivered') return false;

      // Dropdown filters
      if (this.filterStatus && g.status !== this.filterStatus) return false;
      if (this.filterType && g.type !== this.filterType) return false;
      if (this.filterClient && g.client !== this.filterClient) return false;

      // Search query
      if (q) {
        const searchable = `${g.id} ${g.origin} ${g.destination} ${g.carrier} ${g.client} ${g.mbl}`.toLowerCase();
        if (!searchable.includes(q)) return false;
      }

      return true;
    });

    // Sort
    if (this.sortCol) {
      result = this.sortGroups(result, this.sortCol);
    }

    this.totalPages = Math.max(1, Math.ceil(result.length / this.pageSize));
    this.currentPage = Math.min(this.currentPage, this.totalPages);
    this.filteredGroups = result.slice(
      (this.currentPage - 1) * this.pageSize,
      this.currentPage * this.pageSize
    );
  }

  hasActiveFilters(): boolean {
    return !!(this.searchQuery || this.filterStatus || this.filterType || this.filterClient);
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.filterStatus = '';
    this.filterType = '';
    this.filterClient = '';
    this.applyFilters();
  }

  // ── Sort Logic ────────────────────────────────────────────
  sortBy(col: keyof ConsolidationGroup): void {
    if (this.sortCol === col) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortCol = col;
      this.sortDir = 'asc';
    }
    this.applyFilters();
  }

  private sortGroups(groups: ConsolidationGroup[], col: keyof ConsolidationGroup): ConsolidationGroup[] {
    return [...groups].sort((a, b) => {
      const valA = a[col];
      const valB = b[col];
      let cmp = 0;
      if (typeof valA === 'number' && typeof valB === 'number') {
        cmp = valA - valB;
      } else {
        cmp = String(valA).localeCompare(String(valB));
      }
      return this.sortDir === 'asc' ? cmp : -cmp;
    });
  }

  // ── Pagination ────────────────────────────────────────────
  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.applyFilters();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.applyFilters();
    }
  }

  // ── Selection ─────────────────────────────────────────────
  selectGroup(group: ConsolidationGroup): void {
    this.selectedGroup = this.selectedGroup?.id === group.id ? null : group;
  }

  closeDetail(): void {
    this.selectedGroup = null;
  }

  // ── CSS Helper Methods ────────────────────────────────────
  getStatusClass(status: ConsolidationStatus): string {
    const map: Record<ConsolidationStatus, string> = {
      'Ready': 'badge-teal',
      'Loading': 'badge-amber',
      'In transit': 'badge-blue',
      'Delivered': 'badge-teal',
      'Delayed': 'badge-red',
      'Pending': 'badge-amber',
      'Draft': 'badge-gray',
    };
    return map[status] ?? 'badge-gray';
  }

  getFillClass(fill: number): string {
    if (fill >= 80) return 'fill-high';
    if (fill >= 60) return 'fill-medium';
    return 'fill-low';
  }

  getFillHint(fill: number): string {
    if (fill >= 85) return 'Excellent fill rate — container is well utilized';
    if (fill >= 65) return 'Good fill rate — consider adding more shipments';
    return 'Low fill rate — add more shipments to reduce cost per unit';
  }

  getFillHintClass(fill: number): string {
    if (fill >= 85) return 'hint-good';
    if (fill >= 65) return 'hint-ok';
    return 'hint-low';
  }

  // ── Actions ───────────────────────────────────────────────
  openCreateModal(): void {

    // TODO: Open modal / navigate to create form
  }

  editGroup(group: ConsolidationGroup): void {

    // TODO: Open edit modal or navigate to edit route
  }

  deleteGroup(group: ConsolidationGroup): void {
    if (confirm(`Cancel group ${group.id}? This cannot be undone.`)) {
      this.allGroups = this.allGroups.filter(g => g.id !== group.id);
      this.selectedGroup = null;
      this.updateTabCounts();
      this.applyFilters();
    }
  }

  cancelGroup(group: ConsolidationGroup): void {
    this.deleteGroup(group);
  }

  generateMBL(group: ConsolidationGroup): void {

    // TODO: Call document generation service
  }

  addShipment(group: ConsolidationGroup): void {

    // TODO: Open shipment picker modal
  }

  downloadDocuments(group: ConsolidationGroup): void {

    // TODO: Call document download API
  }

  exportData(): void {

    // TODO: Export to CSV/Excel
  }

}
