import { CommonModule } from '@angular/common';
import { Component, Input, signal, computed, WritableSignal, Signal, inject, Output, EventEmitter, effect, ViewChild, ElementRef, OnDestroy } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TooltipModule } from 'primeng/tooltip';
import { TicketCardComponent } from './ticket-card/ticket-card.component';
import { TicketDetailsComponent } from './ticket-details/ticket-details.component';
import { TicketChatComponent } from './ticket-chat/ticket-chat.component';
import { TicketService } from '@/pages/operations/ticket/ticket.service';
export interface TicketAttachment {
  id: string;
  attachmentUrl: string;
  createdByRole: string;
}

export interface TicketHistory {
  id: string;
  changedByName?: string;
  changedByUser?: { nameCode: string };
  changedAt: string;
  status?: string;
  assignedTo?: string;
  remarks?: string | null;
  changes: any;
}

export interface Ticket {
  id: string;
  ticketNumber: string;
  typeSummary: string;
  type: string;
  status: { codeValue: string; id?: string; description?: string };
  priority: { codeValue: string };
  severity: { codeValue: string };
  application?: {
    applicationName: string;
    technologyFrontEnd?: string;
    technologyBackEnd?: string;
    technologyDatabase?: string;
  };
  typeDetails: string;
  RCA?: string;
  dueDate?: string;
  solutionProvide?: string;
  appEnvironment?: { codeValue: string };
  appUrl?: string;
  createdBy: string;
  createdByRole?: string;
  assignedTo?: any;
  reportedBy?: any;
  resolvedBy?: any;
  resolvedAt?: string;
  department?: { nameCode?: string; name?: string; code?: string };
  process?: { nameCode?: string; name?: string; code?: string };
  subProcess?: { nameCode?: string; name?: string; code?: string };
  company?: { nameCode?: string; name?: string; code?: string; phone?: string; email?: string };
  problemType?: { name?: string; detail?: string; summary?: string };
  referenceNumber?: string;
  attachments?: TicketAttachment[];
  history?: TicketHistory[] | any[];
  clientId?: string | number | null;
  createdAt?: string;
  updatedAt?: string;
  updateAt?: string;
  assignedToId?: string;
  statusId?: string;
  remarks?: string;
  [key: string]: any;
}

export interface ChatMessage {
  sender: string;
  changedAt: string;
  message: string;
}

export class TicketManagerService {
  tickets: WritableSignal<Ticket[]> = signal<Ticket[]>([]);

  selectedTicketId: WritableSignal<string | null> = signal<string | null>(null);

  selectedTicketDetail: WritableSignal<any | null> = signal<any | null>(null);

  isDetailLoading: WritableSignal<boolean> = signal<boolean>(false);

  selectedTicket: Signal<Ticket | null> = computed(() => {
    const id = this.selectedTicketId();
    if (!id) return null;
    const detail = this.selectedTicketDetail();
    if (detail && detail.id === id) {
      return detail as Ticket;
    }
    const list = this.tickets();
    if (list.length === 0) return null;
    return list.find(t => t.id === id) || null;
  });

  chatMessagesMap: WritableSignal<Record<string, ChatMessage[]>> = signal<Record<string, ChatMessage[]>>({});

  ticketAttachmentsMap: WritableSignal<Record<string, TicketAttachment[]>> = signal<Record<string, TicketAttachment[]>>({});

  getAssignedCode(ticket: Ticket | any): string {
    if (!ticket) return 'Unassigned';
    const at = ticket.assignedTo;
    if (!at) return 'Unassigned';
    if (typeof at === 'string') return at;
    return at.nameCode || at.name || 'Unassigned';
  }

  assignAgent(agentName: string, agentShort: string): void {
    const selectedId = this.selectedTicketId();
    if (!selectedId) return;
    this.tickets.update((list: Ticket[]) => list.map((t: Ticket) => {
      if (t.id === selectedId) {
        const newAgent = agentName ? { nameCode: agentName } : null;
        const newHistory: TicketHistory[] = [
          {
            id: 'h-' + Date.now(),
            changedByName: 'Operator',
            changedAt: new Date().toLocaleString(),
            changes: { assignedToId: { from: this.getAssignedCode(t), to: agentName || 'Unassigned' } }
          },
          ...(t.history || [])
        ];
        return { ...t, assignedTo: newAgent, history: newHistory };
      }
      return t;
    }));
  }

  updateStatus(statusValue: string): void {
    const selectedId = this.selectedTicketId();
    if (!selectedId) return;
    this.tickets.update((list: Ticket[]) => list.map((t: Ticket) => {
      if (t.id === selectedId) {
        const prevStatus = t.status.codeValue;
        const newHistory: TicketHistory[] = [
          {
            id: 'h-' + Date.now(),
            changedByName: 'Operator',
            changedAt: new Date().toLocaleString(),
            changes: { statusId: { from: prevStatus, to: statusValue } }
          },
          ...(t.history || [])
        ];
        return { ...t, status: { ...t.status, codeValue: statusValue }, history: newHistory };
      }
      return t;
    }));
  }

  getStatusStyle(status: string): { dot: string } {
    const map: Record<string, { dot: string }> = {
      Draft: { dot: 'bg-slate-400' },
      Assigned: { dot: 'bg-blue-400' },
      InProgress: { dot: 'bg-amber-500' },
      Testing: { dot: 'bg-purple-500' },
      Resolved: { dot: 'bg-emerald-500' },
      Closed: { dot: 'bg-slate-600' }
    };
    return map[status] || { dot: 'bg-slate-450' };
  }

  getTypeStyle(type: string): { bg: string; text: string; border: string } {
    const map: Record<string, { bg: string; text: string; border: string }> = {
      BUG: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
      ENHANCEMENT: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
      DATA_REQUEST: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
      Critical: { bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-300' },
      High: { bg: 'bg-orange-100', text: 'text-orange-800', border: 'border-orange-300' },
      Medium: { bg: 'bg-amber-100', text: 'text-amber-800', border: 'border-amber-300' },
      Low: { bg: 'bg-slate-100', text: 'text-slate-800', border: 'border-slate-350' }
    };
    return map[type] || { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' };
  }
}

@Component({
  // changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ticket-grid, app-support-ticket-grid',
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TooltipModule,
    TicketCardComponent,
    TicketDetailsComponent,
    TicketChatComponent
  ],
  templateUrl: './ticket-grid.component.html',
  styleUrl: './ticket-grid.component.scss'
})
export class TicketGridComponent implements OnDestroy {
  private router = inject(Router);
  private ticketService = inject(TicketService);

  // Ticket Manager Service instance (state holder)
  ticketManager = new TicketManagerService();

  @ViewChild('gridContainer', { static: false }) gridContainer?: ElementRef<HTMLDivElement>;

  @Input() showAdd: boolean = false;
  @Input() showEdit: boolean = false;
  @Input() showAssign: boolean = false;
  @Input() showUpdateStatus: boolean = false;
  @Input() showHistory: boolean = false;
  @Input() showView: boolean = true;
  @Input() statusFilterOptions: any[] = [];
  @Input() activeStatusFilter: any = null;
  private _pageType: 'support' | 'assigned' | 'my' = 'support';
  @Input()
  get pageType(): 'support' | 'assigned' | 'my' {
    return this._pageType;
  }
  set pageType(val: 'support' | 'assigned' | 'my') {
    this._pageType = val || 'support';
    this.restoreSelectionIfPossible();
  }

  @Output() refresh = new EventEmitter<void>();
  @Output() payloadChange = new EventEmitter<any>();
  @Output() statusFilterChange = new EventEmitter<any>();
  @Output() statusUpdateClick = new EventEmitter<Ticket>();
  @Output() viewClick = new EventEmitter<Ticket>();
  @Output() editClick = new EventEmitter<Ticket>();
  @Output() assignClick = new EventEmitter<Ticket>();
  @Output() historyClick = new EventEmitter<Ticket>();

  // Panel sizing & collapse state
  leftWidth = signal<number>(22);     // percent
  rightWidth = signal<number>(26);    // percent
  isLeftCollapsed = signal<boolean>(false);
  isCenterCollapsed = signal<boolean>(false);
  isRightCollapsed = signal<boolean>(false);
  activeMobileView = signal<'queue' | 'details' | 'chat'>('queue');

  private activeDrag: 'left' | 'right' | null = null;
  private onMouseMoveBound = this.onMouseMove.bind(this);
  private onMouseUpBound = this.onMouseUp.bind(this);

  toggleLeftCollapse(): void {
    this.isLeftCollapsed.update(v => !v);
  }

  toggleCenterCollapse(): void {
    this.isCenterCollapsed.update(v => !v);
  }

  toggleRightCollapse(): void {
    this.isRightCollapsed.update(v => !v);
  }

  onDividerDragStart(event: MouseEvent, divider: 'left' | 'right'): void {
    event.preventDefault();
    this.activeDrag = divider;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
  }

  private onMouseMove(event: MouseEvent): void {
    if (!this.activeDrag || !this.gridContainer?.nativeElement) return;
    const rect = this.gridContainer.nativeElement.getBoundingClientRect();
    const containerWidth = rect.width;
    if (containerWidth <= 0) return;

    if (this.activeDrag === 'left') {
      const px = event.clientX - rect.left;
      const minLeftPct = Math.max((220 / containerWidth) * 100, 18);
      const maxLeftPct = Math.min((600 / containerWidth) * 100, 50);
      const pct = Math.min(Math.max((px / containerWidth) * 100, minLeftPct), maxLeftPct);
      this.leftWidth.set(pct);
      if (this.isLeftCollapsed()) this.isLeftCollapsed.set(false);
    } else if (this.activeDrag === 'right') {
      const px = rect.right - event.clientX;
      const minRightPct = Math.max((220 / containerWidth) * 100, 18);
      const maxRightPct = Math.min((600 / containerWidth) * 100, 48);
      const pct = Math.min(Math.max((px / containerWidth) * 100, minRightPct), maxRightPct);
      this.rightWidth.set(pct);
      if (this.isRightCollapsed()) this.isRightCollapsed.set(false);
    }
  }

  private onMouseUp(): void {
    this.activeDrag = null;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
  }

  ngOnDestroy(): void {
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
  }

  constructor() {
    effect(() => {
      const id = this.ticketManager.selectedTicketId();
      if (id) {
        this.fetchTicketDetail(id);
        this.refreshChat(id);
      } else {
        this.ticketManager.selectedTicketDetail.set(null);
        this.ticketManager.isDetailLoading.set(false);
      }
    });
  }

  fetchTicketDetail(id: string): void {
    if (!id) return;
    this.ticketManager.isDetailLoading.set(true);
    const payload = {
      include: {
        attachments: true,
        application: true,
        process: true,
        subProcess: true,
        department: true,
        priority: true,
        severity: true,
        status: true,
        assignedTo: true,
        reportedBy: true,
        resolvedBy: true,
        problemType: true,
        company: true,
        history: {
          orderBy: { changedAt: 'desc' },
          include: {
            changedByUser: { select: { nameCode: true } }
          }
        }
      }
    };

    this.ticketService.detailSupportTicket(id, payload).subscribe({
      next: (res: any) => {
        this.ticketManager.isDetailLoading.set(false);
        const detail = res?.data;
        if (detail && detail.id === this.ticketManager.selectedTicketId()) {
          this.ticketManager.selectedTicketDetail.set(detail);
        }
      },
      error: (err: unknown) => {
        this.ticketManager.isDetailLoading.set(false);
        console.error('Error fetching ticket detail', err);
      }
    });
  }

  onTicketUpdated(): void {
    const id = this.ticketManager.selectedTicketId();
    if (id) {
      this.fetchTicketDetail(id);
    }
    this.refresh.emit();
  }

  private getStorageKey(): string {
    return `ticket_grid_selected_id_${this._pageType || 'default'}`;
  }

  private persistSelectedTicketId(id: string | null): void {
    try {
      const key = this.getStorageKey();
      if (id) {
        sessionStorage.setItem(key, id);
        sessionStorage.setItem('ticket_grid_selected_id_last', id);
      } else {
        sessionStorage.removeItem(key);
      }
    } catch {
      // ignore storage access errors
    }
  }

  private getPersistedSelectedTicketId(): string | null {
    try {
      const key = this.getStorageKey();
      return sessionStorage.getItem(key) || sessionStorage.getItem('ticket_grid_selected_id_last');
    } catch {
      return null;
    }
  }

  private restoreSelectionIfPossible(): void {
    const ticketList = this.ticketManager.tickets();
    if (!ticketList || ticketList.length === 0) return;

    const persistedId = this.getPersistedSelectedTicketId();
    if (persistedId && ticketList.some(t => t.id === persistedId)) {
      if (this.ticketManager.selectedTicketId() !== persistedId) {
        this.ticketManager.selectedTicketId.set(persistedId);
        this.scrollSelectedCardIntoView();
      }
    }
  }

  private scrollSelectedCardIntoView(): void {
    setTimeout(() => {
      const id = this.ticketManager.selectedTicketId();
      if (!id) return;
      const cardEl = document.getElementById('ticket-card-' + id);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 150);
  }

  /** Receives real ticket data from the parent SupportTicketComponent */
  @Input() set tickets(data: Ticket[]) {
    const ticketList = data ?? [];
    this.ticketManager.tickets.set(ticketList);

    // Maintain selection if current selection exists in dataset.
    // Otherwise restore persisted selection from sessionStorage.
    // If no persisted selection exists, default to the first ticket.
    const currentId = this.ticketManager.selectedTicketId();
    const persistedId = this.getPersistedSelectedTicketId();

    if (currentId && ticketList.some(t => t.id === currentId)) {
      this.persistSelectedTicketId(currentId);
      this.scrollSelectedCardIntoView();
    } else if (persistedId && ticketList.some(t => t.id === persistedId)) {
      this.ticketManager.selectedTicketId.set(persistedId);
      this.scrollSelectedCardIntoView();
    } else if (ticketList.length > 0) {
      this.ticketManager.selectedTicketId.set(ticketList[0].id);
      this.persistSelectedTicketId(ticketList[0].id);
    } else {
      this.ticketManager.selectedTicketId.set(null);
    }
  }

  // Filters State
  isFilterDropdownOpen = signal<boolean>(false);
  filterType = signal<string>('all');
  filterStatus = signal<string>('all');
  filterPriority = signal<string>('all');
  searchQuery = signal<string>('');

  aria = {
    appTitle: 'Support Ticket',
    createTicketBtn: 'New Ticket',
    openFiltersBtn: 'Open Filter Panel',
    searchPlaceholder: 'Search Support Tickets...',
    chatInputPlaceholder: 'Type a message...'
  };
  // Computed signal for filtered tickets to support full local search and filtering!

  filteredTickets = computed<Ticket[]>(() => {
    const list = this.ticketManager.tickets();
    const query = this.searchQuery().toLowerCase().trim();
    if (!query) return list;
    return list.filter(t =>
      t.ticketNumber?.toLowerCase().includes(query) ||
      t.typeSummary?.toLowerCase().includes(query) ||
      t.type?.toLowerCase().includes(query) ||
      t.status?.codeValue?.toLowerCase().includes(query) ||
      (typeof t.reportedBy === 'string' ? t.reportedBy : t.reportedBy?.nameCode || t.reportedBy?.name)?.toLowerCase().includes(query) ||
      (typeof t.assignedTo === 'string' ? t.assignedTo : t.assignedTo?.nameCode || t.assignedTo?.name)?.toLowerCase().includes(query)
    );
  });

  // Action methods
  selectTicket(id: string): void {
    if (this.ticketManager.selectedTicketId() !== id) {
      this.ticketManager.selectedTicketDetail.set(null);
      this.ticketManager.selectedTicketId.set(id);
      this.persistSelectedTicketId(id);
    } else {
      // Re-fetch detail in case it wasn't loaded or to refresh
      this.fetchTicketDetail(id);
    }
    this.activeMobileView.set('details');
  }

  refreshChat(id: string): void {
    if (!id) return;
    this.ticketService.getTicketChat(id).subscribe({
      next: (res: any) => {
        const msgs = res?.data || [];
        this.ticketManager.chatMessagesMap.update(map => ({
          ...map,
          [id]: msgs
        }));
      },
      error: (err: unknown) => {
        console.error('Error fetching chat messages', err);
      }
    });
  }

  private searchTimeout: any;

  onSearchInput(value: string): void {
    this.searchQuery.set(value);

    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }

    this.searchTimeout = setTimeout(() => {
      this.emitPayload();
    }, 400);
  }

  onFilterTypeChange(value: string): void {
    this.filterType.set(value);
    this.emitPayload();
  }

  onFilterStatusChange(value: string): void {
    this.filterStatus.set(value);
    this.emitPayload();
  }

  onFilterPriorityChange(value: string): void {
    this.filterPriority.set(value);
    this.emitPayload();
  }

  emitPayload(): void {
    const filters: Record<string, any> = {};

    const type = this.filterType();
    if (type !== 'all') {
      filters['type'] = { equals: type };
    }

    const status = this.filterStatus();
    if (status !== 'all') {
      filters['status'] = { codeValue: { equals: status } };
    }

    const priority = this.filterPriority();
    if (priority !== 'all') {
      filters['priority'] = { codeValue: { equals: priority } };
    }

    const search = this.searchQuery() ? this.searchQuery().trim() : '';

    this.payloadChange.emit({
      filters,
      search
    });
  }

  clearFilters(): void {
    this.filterType.set('all');
    this.filterStatus.set('all');
    this.filterPriority.set('all');
    this.searchQuery.set('');
    this.emitPayload();
  }

  onStatusPillClick(statusId: any): void {
    this.statusFilterChange.emit(statusId);
  }

  onAdd(): void {
    this.router.navigate(['/operations/ticket/support-ticket/support-ticket-form'], {
      queryParams: { mode: 'add', returnUrl: this.router.url }
    });
  }
}

export { TicketGridComponent as SupportTicketGridComponent };
