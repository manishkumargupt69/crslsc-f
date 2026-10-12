import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  Input,
  Output,
  EventEmitter,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  ViewChild,
  ElementRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { SkeletonModule } from 'primeng/skeleton';
import { AvatarModule } from 'primeng/avatar';
import { BadgeModule } from 'primeng/badge';
import { TranslateDirective } from '@/core/i18n/translate.directive';
import { TranslationService } from '@/core/i18n/translation.service';
import { SessionFacade } from '@/core/session/session.facade';
import { AiService } from '../ai.service';
import { ChatIdbService, ConversationRecord } from '../chat-idb.service';
import { Subject, takeUntil } from 'rxjs';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
  isStreaming?: boolean;
  isStarred?: boolean;
  hasError?: boolean;
  /** Status text shown inside the loading bubble (e.g. "Understanding your request…") */
  statusText?: string;
}

export interface Conversation {
  id: string;
  /** Backend-assigned chat session ID sent with every request. Null for new unsent conversations. */
  chatId?: string | null;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  /** True when this conversation was fetched from the server (not created locally). */
  isFromServer?: boolean;
  /** True once the full message list has been loaded from the detail API. */
  isMessagesLoaded?: boolean;
  /** True while the detail API call is in flight. */
  isLoadingMessages?: boolean;
}

@Component({
  selector: 'app-chat-bot',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TooltipModule,
    SkeletonModule,
    AvatarModule,
    BadgeModule,
    TranslateDirective
  ],
  templateUrl: './chat-bot.component.html',
  styleUrl: './chat-bot.component.scss'
})
export class ChatBotComponent implements OnInit, OnDestroy {
  /** When true the insights panel is hidden and the chat sidebar fills full width.
   *  Used when embedding this component inside the floating footer widget. */
  @Input() chatOnly = false;
  /** Emitted when the user clicks ✕ in chat-only/popup mode. */
  @Output() closeRequest = new EventEmitter<void>();
  private readonly aiService = inject(AiService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly sessionFacade = inject(SessionFacade);
  private readonly chatIdb = inject(ChatIdbService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  @ViewChild('messagesContainer') messagesContainer!: ElementRef<HTMLDivElement>;
  @ViewChild('messageTextarea') messageTextarea!: ElementRef<HTMLTextAreaElement>;

  conversations: Conversation[] = [];
  activeConversation: Conversation | null = null;
  showHistory = false;
  userInput = '';
  isLoading = false;
  /** When non-null, the user is editing a previously sent message. */
  editingMsgId: string | null = null;

  // ── Sidebar state ──────────────────────────────────────────────────────────
  activeTab: 'chat' | 'history' | 'quick' = 'chat';
  sidebarCollapsed = false;
  sidebarWidth = 350;
  historySearch = '';
  isResizing = false;
  showQuickActions = false;
  /** Controls which panel is visible on narrow screens (< 768 px). */
  mobileView: 'chat' | 'insights' = 'chat';

  /** Tracks which insight sections are collapsed (key = section id). */
  collapsedSections: Record<string, boolean> = {
    critical:  false,
    contracts: false,
    pending:   false,
    anomaly:   false
  };
  private readonly MIN_SIDEBAR = 350;
  private readonly MAX_SIDEBAR = 700;
  private resizeStartX = 0;
  private resizeStartWidth = 0;
  private readonly onMouseMove = (e: MouseEvent) => this.handleResizeMove(e);
  private readonly onMouseUp = () => this.handleResizeEnd();

  toggleSection(key: string): void {
    this.collapsedSections[key] = !this.collapsedSections[key];
    this.cdr.markForCheck();
  }

  isSectionCollapsed(key: string): boolean {
    return !!this.collapsedSections[key];
  }

  // ── App-wide health & alert monitor dummy data (will come from API later) ──────
  readonly criticalIssues = [
    { icon: 'pi pi-times-circle',  severity: 'critical', title: 'Payment Gateway Timeout',     desc: '3 failed payment transactions in the last hour. Invoices #INV-2891, #INV-2893, #INV-2897 affected.',        time: '12 min ago', module: 'Billing' },
    { icon: 'pi pi-wifi',          severity: 'critical', title: 'GPS Offline – 2 Vehicles',       desc: 'KA-01-AB-1234 and MH-04-CD-5678 have not reported location for 45+ minutes. Driver unreachable.',           time: '43 min ago', module: 'GPS Tracking' },
    { icon: 'pi pi-file-excel',    severity: 'warning',  title: 'Invoice Auto-generation Error', desc: 'Auto-invoicing failed for 7 completed trips. Manual intervention required before EOD.',                       time: '1h ago',     module: 'Finance' },
    { icon: 'pi pi-database',      severity: 'warning',  title: 'Nightly Backup Incomplete',     desc: 'Database backup did not finish. Last successful backup: 2026-07-07 02:15 AM.',                               time: '6h ago',     module: 'System' }
  ];

  readonly contractAlerts = [
    { icon: 'pi pi-file-edit', severity: 'critical', title: 'FastFleet Ltd – Vendor Contract',   desc: 'Contract expires in 3 days. Renewal process not yet initiated.',                          expiry: '2026-07-11', daysLeft: 3  },
    { icon: 'pi pi-tag',       severity: 'critical', title: 'Rate Card Expired – CH→MH Route',  desc: 'Chennai to Mumbai route rate card expired 2 days ago. Bookings using last known rates.',  expiry: '2026-07-06', daysLeft: -2 },
    { icon: 'pi pi-car',       severity: 'warning',  title: 'Vehicle Insurance – 8 Vehicles',    desc: 'Policy covers KA-01 series fleet. Expires in 15 days. Broker not yet notified.',          expiry: '2026-07-23', daysLeft: 15 },
    { icon: 'pi pi-id-card',   severity: 'warning',  title: 'Driver Agreements – 5 Drivers',    desc: 'Employment agreements for Raju Singh and 4 others expire this month.',                    expiry: '2026-07-31', daysLeft: 23 }
  ];

  readonly pendingActions = [
    { icon: 'pi pi-receipt',       count: 12, title: 'Expense Claims Pending',          desc: 'Awaiting manager approval for more than 48h. Oldest claim is 3 days old.',    urgency: 'high',   module: 'Finance' },
    { icon: 'pi pi-calendar',      count: 3,  title: 'Booking Requests Unconfirmed',    desc: 'Client confirmation pending. Risk of auto-cancellation after 24h SLA breach.', urgency: 'high',   module: 'Bookings' },
    { icon: 'pi pi-lock',          count: 5,  title: 'Trip Closures Awaiting Sign-off', desc: 'POD received but supervisor sign-off pending for final settlement.',            urgency: 'medium', module: 'Operations' },
    { icon: 'pi pi-check-square',  count: 2,  title: 'Driver Onboarding Applications', desc: 'Documents submitted. Background verification not yet started.',               urgency: 'medium', module: 'HR' }
  ];

  readonly anomalies = [
    { icon: 'pi pi-shield',        severity: 'critical', title: 'Multiple Failed Login Attempts',    desc: 'IP 192.168.1.101 made 14 failed login attempts in 10 minutes. Account temporarily locked.', module: 'Security' },
    { icon: 'pi pi-chart-line',    severity: 'warning',  title: 'Abnormal Fuel Consumption',         desc: 'KA-01-AB-1234 consumed 45% more fuel than average on last 3 trips. Possible leak or misuse.',module: 'Fleet' },
    { icon: 'pi pi-money-bill',    severity: 'warning',  title: 'Unusually High Booking Amount',     desc: 'Booking #BK-4521 amount ₹2.5L is 3× higher than the standard rate for this route. Verify.',   module: 'Bookings' },
    { icon: 'pi pi-user',          severity: 'info',     title: 'Driver Overload Detected',           desc: 'Driver Raju Singh has 8 trips this week vs team average of 5. Review compliance policy.',  module: 'Operations' }
  ];

  get alertSummary(): { critical: number; warning: number; info: number } {
    const all = [...this.criticalIssues, ...this.contractAlerts, ...this.anomalies];
    return {
      critical: all.filter((i) => i.severity === 'critical').length,
      warning:  all.filter((i) => i.severity === 'warning').length,
      info:     all.filter((i) => i.severity === 'info').length
    };
  }

  /** Legacy key — only used for one-time migration to IndexedDB. */
  private readonly legacyStorageKey = 'tms_chat_conversations';

  get activeMessages(): ChatMessage[] {
    return this.activeConversation?.messages ?? [];
  }

  get hasMessages(): boolean {
    return (this.activeConversation?.messages ?? []).length > 0;
  }

  ngOnInit(): void {
    // Set initial sidebar to ~40% of the available viewport width
    this.sidebarWidth = Math.max(this.MIN_SIDEBAR, Math.min(this.MAX_SIDEBAR, Math.round(document.documentElement.clientWidth * 0.40)));
    void this.loadConversations();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mouseup', this.onMouseUp);
  }

  // ── Sidebar open helper (used by Ask AI button) ────────────────────────────
  openChat(): void {
    this.activeTab = 'chat';
    this.sidebarCollapsed = false;
    this.cdr.markForCheck();
  }

  // ── Sidebar resize ─────────────────────────────────────────────────────────
  startResize(e: MouseEvent): void {
    this.isResizing = true;
    this.resizeStartX = e.clientX;
    this.resizeStartWidth = this.sidebarWidth;
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mouseup', this.onMouseUp);
    e.preventDefault();
  }

  private handleResizeMove(e: MouseEvent): void {
    if (!this.isResizing) return;
    const delta = this.resizeStartX - e.clientX;
    this.sidebarWidth = Math.max(this.MIN_SIDEBAR, Math.min(this.MAX_SIDEBAR, this.resizeStartWidth + delta));
    this.cdr.markForCheck();
  }

  private handleResizeEnd(): void {
    this.isResizing = false;
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mouseup', this.onMouseUp);
    this.cdr.markForCheck();
  }

  // ── Filtered conversation groups (for history search) ──────────────────────
  get filteredGroups(): Array<{ label: string; items: Conversation[] }> {
    const q = this.historySearch.trim().toLowerCase();
    const source = q ? this.conversations.filter((c) => c.title.toLowerCase().includes(q)) : this.conversations;
    return this.groupConversations(source);
  }

  async loadConversations(): Promise<void> {
    try {
      let records = await this.chatIdb.getAll();

      // One-time migration: move existing localStorage data into IndexedDB
      if (records.length === 0) {
        const raw = localStorage.getItem(this.legacyStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as any[];
          for (const c of parsed) {
            await this.chatIdb.save(this.toRecord({
              ...c,
              createdAt: new Date(c.createdAt),
              updatedAt: new Date(c.updatedAt),
              messages: (c.messages as any[]).map((m: any) => ({
                ...m,
                timestamp: new Date(m.timestamp)
              }))
            }));
          }
          localStorage.removeItem(this.legacyStorageKey);
          records = await this.chatIdb.getAll();
        }
      }

      this.conversations = records.map((r) => this.fromRecord(r));
    } catch {
      this.conversations = [];
    }

    if (this.conversations.length === 0) {
      this.newConversation();
    } else {
      this.activeConversation = this.conversations[0];
      this.cdr.markForCheck();
    }

    // Load server-side history in the background
    this.loadServerHistory();
  }

  private loadServerHistory(): void {
    this.aiService.searchChatSession()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          // API returns: { data: { data: [...], totalRecords, ... } }
          const sessions: any[] = response?.data?.data ?? response?.data?.items ?? response?.data ?? [];
          if (!Array.isArray(sessions)) return;

          // Preserve any unsent new local conversation (no chatId, no messages yet)
          const localNewConv = (this.activeConversation && !this.activeConversation.chatId && this.activeConversation.messages.length === 0)
            ? this.activeConversation
            : null;

          const serverConversations: Conversation[] = sessions
            .filter((session) => !!(session.id ?? session.sessionId ?? session._id))
            .map((session): Conversation => {
              const id: string = session.id ?? session.sessionId ?? session._id;
              // chatId is separate from id — it's the value sent with every chat request
              const chatId: string = session.chatId ?? session.chat_id ?? id;
              return {
                id,
                chatId,
                title: session.title ?? session.sessionTitle ?? (session.query as string | undefined)?.substring(0, 45) ?? 'Chat Session',
                messages: [],
                createdAt: new Date(session.createdAt ?? session.created_at ?? Date.now()),
                updatedAt: new Date(session.updatedAt ?? session.updated_at ?? Date.now()),
                isFromServer: true,
                isMessagesLoaded: false
              };
            });

          // Persist fresh backend history to IDB (clear old entries, save new ones)
          void this.chatIdb.clearAll();
          for (const conv of serverConversations) {
            void this.chatIdb.save(this.toRecord(conv));
          }

          const sorted = [...serverConversations].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

          if (sorted.length === 0) {
            if (!localNewConv) this.newConversation();
            this.cdr.markForCheck();
            return;
          }

          this.conversations = sorted;

          // Restore active conversation: prefer in-progress local new conv, else match by id, else first
          if (localNewConv) {
            this.activeConversation = localNewConv;
          } else {
            const prevId = this.activeConversation?.id;
            this.activeConversation = sorted.find((c) => c.id === prevId) ?? sorted[0];
          }

          this.cdr.markForCheck();
        },
        error: () => { /* silently keep current local state on history load failure */ }
      });
  }

  private loadSessionDetails(conv: Conversation): void {
    conv.isLoadingMessages = true;
    this.cdr.markForCheck();

    this.aiService.getChatSessionDetails(conv.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          // API returns: { data: { data: { id, chatId, title, messages: [{query, answer, createdAt}] } } }
          const data = response?.data?.data ?? response?.data ?? response;
          const rawMessages: any[] = data?.messages ?? data?.chats ?? data?.chatMessages ?? [];

          // Each record contains a query (user) + answer (assistant) pair — expand into two ChatMessages
          const chatMessages: ChatMessage[] = [];
          for (const m of rawMessages) {
            const ts = new Date(m.createdAt ?? m.created_at ?? m.timestamp ?? Date.now());
            if (m.query) {
              chatMessages.push({
                id: `${m.id ?? this.generateId()}-user`,
                role: 'user',
                content: m.query,
                timestamp: ts
              });
            }
            if (m.answer) {
              chatMessages.push({
                id: `${m.id ?? this.generateId()}-assistant`,
                role: 'assistant',
                content: m.answer,
                timestamp: ts
              });
            }
          }
          conv.messages = chatMessages;

          // Sync chatId from detail response in case it differs from what was stored
          if (data?.chatId ?? data?.chat_id) {
            conv.chatId = data.chatId ?? data.chat_id;
          }

          if (data?.title ?? data?.sessionTitle) {
            conv.title = data.title ?? data.sessionTitle;
          }
          conv.isMessagesLoaded = true;
          conv.isLoadingMessages = false;
          // Cache in IDB for offline access
          this.saveConversation(conv);
          this.cdr.markForCheck();
          setTimeout(() => this.scrollToBottom(), 80);
        },
        error: () => {
          conv.isLoadingMessages = false;
          conv.isMessagesLoaded = true; // prevent retry loop
          this.cdr.markForCheck();
        }
      });
  }

  private saveConversation(conv: Conversation): void {
    void this.chatIdb.save(this.toRecord(conv));
  }

  private toRecord(conv: Conversation): ConversationRecord {
    return {
      id: conv.id,
      chatId: conv.chatId ?? null,
      title: conv.title,
      messages: conv.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp.toISOString(),
        isStarred: m.isStarred,
        hasError: m.hasError
      })),
      createdAt: conv.createdAt.toISOString(),
      updatedAt: conv.updatedAt.toISOString()
    };
  }

  private fromRecord(r: ConversationRecord): Conversation {
    // isFromServer: true when chatId is set (assigned by backend)
    // isMessagesLoaded: false when messages are empty — clicking will trigger loadSessionDetails()
    const isFromServer = !!r.chatId;
    return {
      id: r.id,
      chatId: r.chatId ?? null,
      title: r.title,
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
      isFromServer,
      isMessagesLoaded: r.messages.length > 0,
      messages: r.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: new Date(m.timestamp),
        isStarred: m.isStarred,
        hasError: m.hasError
      }))
    };
  }

  newConversation(): void {
    const conv: Conversation = {
      id: this.generateId(),
      chatId: null,
      title: this.translationService.translate('label.newConversation', 'New Conversation'),
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      isMessagesLoaded: true
    };
    this.conversations.unshift(conv);
    this.activeConversation = conv;
    this.activeTab = 'chat';
    this.saveConversation(conv);
    this.cdr.markForCheck();
    setTimeout(() => this.messageTextarea?.nativeElement?.focus(), 50);
  }

  selectConversation(conv: Conversation): void {
    this.activeConversation = conv;
    this.cdr.markForCheck();

    if (conv.isFromServer && !conv.isMessagesLoaded) {
      this.loadSessionDetails(conv);
    } else {
      setTimeout(() => this.scrollToBottom(), 100);
    }
  }

  deleteConversation(conv: Conversation, event: Event): void {
    event.stopPropagation();
    const idx = this.conversations.findIndex((c) => c.id === conv.id);
    if (idx !== -1) {
      this.conversations.splice(idx, 1);
    }
    void this.chatIdb.delete(conv.id);
    if (this.activeConversation?.id === conv.id) {
      if (this.conversations.length > 0) {
        this.activeConversation = this.conversations[0];
      } else {
        this.newConversation();
        return;
      }
    }
    if (this.activeConversation) this.saveConversation(this.activeConversation);
    this.cdr.markForCheck();
  }

  toggleHistory(): void {
    this.showHistory = !this.showHistory;
    this.cdr.markForCheck();
  }

  onEnterKey(event: Event): void {
    const ke = event as KeyboardEvent;
    if (!ke.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  sendMessage(): void {
    const content = this.userInput.trim();
    if (!content || this.isLoading) {
      return;
    }

    if (!this.activeConversation) {
      this.newConversation();
    }

    const userMsg: ChatMessage = {
      id: this.generateId(),
      role: 'user',
      content,
      timestamp: new Date()
    };

    this.activeConversation!.messages.push(userMsg);

    if (this.activeConversation!.messages.filter((m) => m.role === 'user').length === 1) {
      this.activeConversation!.title = content.substring(0, 45) + (content.length > 45 ? '…' : '');
    }

    const loadingId = this.generateId();
    const loadingMsg: ChatMessage = {
      id: loadingId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true
    };
    this.activeConversation!.messages.push(loadingMsg);

    this.userInput = '';
    this.isLoading = true;
    this.editingMsgId = null;
    this.cdr.markForCheck();
    setTimeout(() => this.scrollToBottom(), 50);
    this.resetTextareaHeight();
    setTimeout(() => this.messageTextarea?.nativeElement?.focus(), 0);

    const apiMessages = this.activeConversation!.messages
      .filter((m) => !m.isLoading && !m.isStreaming)
      .map((m) => ({ role: m.role, content: m.content }));

    const chatId = this.activeConversation!.chatId ?? null;
    let accumulatedContent = '';
    let streamingStarted = false;

    this.aiService.chatWithAIStream(apiMessages, chatId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (event) => {
          if (event.chatId && this.activeConversation && !this.activeConversation.chatId) {
            this.activeConversation.chatId = event.chatId;
          }

          const idx = this.activeConversation!.messages.findIndex((m) => m.id === loadingId);
          if (idx === -1) return;

          if (event.type === 'thinking' && event.message) {
            // Update the thinking status message inside the loading indicator
            this.activeConversation!.messages[idx] = {
              ...this.activeConversation!.messages[idx],
              statusText: event.message
            };
            this.cdr.markForCheck();
          } else if (event.type === 'chunk' && event.chunk != null) {
            if (!streamingStarted) {
              streamingStarted = true;
              this.activeConversation!.messages[idx] = {
                ...this.activeConversation!.messages[idx],
                isLoading: false,
                isStreaming: true,
                content: '',
                statusText: undefined
              };
            }
            accumulatedContent += event.chunk;
            this.activeConversation!.messages[idx] = {
              ...this.activeConversation!.messages[idx],
              content: accumulatedContent
            };
            this.cdr.markForCheck();
            this.scrollToBottomIfNearEnd();
          } else if (event.type === 'final_result' && event.finalResult) {
            // If final_result provides full content, use it if content not yet accumulated or override
            if (!accumulatedContent) {
              accumulatedContent = event.finalResult;
            }
            this.activeConversation!.messages[idx] = {
              ...this.activeConversation!.messages[idx],
              content: accumulatedContent,
              isLoading: false,
              isStreaming: false
            };
            this.cdr.markForCheck();
          } else if (event.type === 'done') {
            if (event.answer && !accumulatedContent) {
              accumulatedContent = event.answer;
            }
            this.activeConversation!.messages[idx] = {
              ...this.activeConversation!.messages[idx],
              content: accumulatedContent || event.answer || '',
              isLoading: false,
              isStreaming: false
            };
            this.cdr.markForCheck();
          }
        },
        complete: () => {
          const idx = this.activeConversation!.messages.findIndex((m) => m.id === loadingId);
          if (idx !== -1) {
            this.activeConversation!.messages[idx] = {
              ...this.activeConversation!.messages[idx],
              content: accumulatedContent || this.translationService.translate('common.aiErrorResponse', 'Sorry, I could not process that request.'),
              isLoading: false,
              isStreaming: false
            };
          }
          this.activeConversation!.updatedAt = new Date();
          this.isLoading = false;
          if (this.activeConversation) this.saveConversation(this.activeConversation);
          this.cdr.markForCheck();
          setTimeout(() => this.scrollToBottom(), 50);
          setTimeout(() => this.messageTextarea?.nativeElement?.focus(), 60);
        },
        error: () => {
          const idx = this.activeConversation!.messages.findIndex((m) => m.id === loadingId);
          if (idx !== -1) {
            this.activeConversation!.messages[idx] = {
              ...this.activeConversation!.messages[idx],
              content: this.translationService.translate('common.aiErrorResponse', 'Failed to get a response. You can retry or rephrase your message.'),
              isLoading: false,
              isStreaming: false,
              hasError: true
            };
          }
          this.isLoading = false;
          this.cdr.markForCheck();
          setTimeout(() => this.messageTextarea?.nativeElement?.focus(), 60);
        }
      });
  }

  parseMarkdown(text: string): SafeHtml {
    if (!text) {
      return this.sanitizer.bypassSecurityTrustHtml('');
    }

    let html = text;

    // Markdown tables
    html = this.parseMarkdownTables(html);

    // Bar chart blocks (before generic code blocks)
    html = html.replace(/```chart\n([\s\S]*?)```/g, (_match, content) => {
      return this.renderBarChart(content.trim());
    });

    // Fenced code blocks
    html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, (_match, lang, code) => {
      const language = lang ? lang.toLowerCase() : 'text';
      return `<div class="cb-code-wrapper"><div class="cb-code-header"><span class="cb-code-lang">${this.escapeHtml(language)}</span><button class="cb-copy-btn" onclick="navigator.clipboard.writeText(this.closest('.cb-code-wrapper').querySelector('code').innerText)">Copy</button></div><pre class="cb-code-pre"><code class="cb-code">${this.escapeHtml(code.trim())}</code></pre></div>`;
    });

    // Inline code
    html = html.replace(/`([^`\n]+)`/g, '<code class="cb-inline-code">$1</code>');

    // Bold + italic
    html = html.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');

    // Bold
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    // Italic
    html = html.replace(/(?<!\*)\*(?!\*)([^*\n]+)\*(?!\*)/g, '<em>$1</em>');

    // Blockquote
    html = html.replace(/^&gt; (.+)$/gm, '<blockquote class="cb-blockquote">$1</blockquote>');
    html = html.replace(/^> (.+)$/gm, '<blockquote class="cb-blockquote">$1</blockquote>');

    // Headers
    html = html.replace(/^### (.+)$/gm, '<h3 class="cb-h3">$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2 class="cb-h2">$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1 class="cb-h1">$1</h1>');

    // Horizontal rule
    html = html.replace(/^---$/gm, '<hr class="cb-hr">');

    // Unordered list items
    html = html.replace(/^[\*\-\+] (.+)$/gm, '<li class="cb-li">$1</li>');
    html = html.replace(/(<li class="cb-li">[\s\S]*?<\/li>)(?!\s*<li)/g, '<ul class="cb-ul">$1</ul>');

    // Ordered list items
    html = html.replace(/^\d+\. (.+)$/gm, '<li class="cb-ol-li">$1</li>');
    html = html.replace(/(<li class="cb-ol-li">[\s\S]*?<\/li>)(?!\s*<li)/g, '<ol class="cb-ol">$1</ol>');

    // Links
    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="cb-link">$1</a>');

    // Images
    html = html.replace(/!\[([^\]]*)\]\((https?:\/\/[^\)]+)\)/g, '<div class="cb-img-wrapper"><img src="$2" alt="$1" class="cb-img" loading="lazy"><span class="cb-img-caption">$1</span></div>');

    // Double newlines to paragraphs
    const parts = html.split(/\n{2,}/);
    html = parts.map((part) => {
      const trimmed = part.trim();
      if (!trimmed) return '';
      if (trimmed.match(/^<(h[1-6]|ul|ol|pre|div|blockquote|hr|table)/)) return trimmed;
      return `<p class="cb-p">${trimmed.replace(/\n/g, '<br>')}</p>`;
    }).filter(Boolean).join('\n');

    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  private renderBarChart(content: string): string {
    const lines = content.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 1) return '';

    const items: Array<{ label: string; value: number; unit: string }> = [];
    let title = '';

    for (const line of lines) {
      if (line.startsWith('#')) {
        title = line.replace(/^#+\s*/, '');
        continue;
      }
      const parts = line.split('|').map((p) => p.trim());
      if (parts.length >= 2) {
        const rawVal = parts[1];
        const value = parseFloat(rawVal.replace(/[^0-9.]/g, ''));
        const unit = rawVal.replace(/[0-9.\s]/g, '').trim();
        if (!isNaN(value)) {
          items.push({ label: parts[0], value, unit });
        }
      }
    }

    if (items.length === 0) {
      return `<pre class="cb-code">${this.escapeHtml(content)}</pre>`;
    }

    const maxVal = Math.max(...items.map((i) => i.value));
    const colors = ['#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16'];

    let html = `<div class="cb-chart-wrapper">`;
    if (title) html += `<div class="cb-chart-title">${this.escapeHtml(title)}</div>`;
    html += `<div class="cb-chart-bars">`;

    items.forEach((item, idx) => {
      const pct = maxVal > 0 ? Math.round((item.value / maxVal) * 100) : 0;
      const color = colors[idx % colors.length];
      html += `<div class="cb-chart-row">
        <span class="cb-chart-label" title="${this.escapeHtml(item.label)}">${this.escapeHtml(item.label)}</span>
        <div class="cb-chart-bar-track"><div class="cb-chart-bar" style="width:${pct}%;background:${color}"></div></div>
        <span class="cb-chart-value">${item.value}${this.escapeHtml(item.unit)}</span>
      </div>`;
    });

    html += `</div></div>`;
    return html;
  }

  private parseMarkdownTables(text: string): string {
    const tableRegex = /(\|.+\|\r?\n\|[-: |]+\|\r?\n(?:\|.+\|\r?\n?)+)/g;
    return text.replace(tableRegex, (match) => {
      const rows = match.trim().split(/\r?\n/);
      const headers = rows[0].split('|').map((c) => c.trim()).filter(Boolean);
      const bodyRows = rows.slice(2);

      let tableHtml = '<div class="cb-table-wrapper"><table class="cb-table"><thead><tr>';
      headers.forEach((h) => {
        tableHtml += `<th>${this.escapeHtml(h)}</th>`;
      });
      tableHtml += '</tr></thead><tbody>';

      bodyRows.forEach((row) => {
        const cells = row.split('|').map((c) => c.trim()).filter(Boolean);
        if (cells.length > 0) {
          tableHtml += '<tr>';
          cells.forEach((cell) => {
            tableHtml += `<td>${this.escapeHtml(cell)}</td>`;
          });
          tableHtml += '</tr>';
        }
      });

      tableHtml += '</tbody></table></div>';
      return tableHtml;
    });
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  scrollToBottom(): void {
    const el = this.messagesContainer?.nativeElement;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }

  scrollToBottomIfNearEnd(): void {
    const el = this.messagesContainer?.nativeElement;
    if (el) {
      const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (distFromBottom < 200) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }

  /** Retry the AI response for a failed message. */
  retryMessage(errorMsg: ChatMessage): void {
    if (!this.activeConversation || this.isLoading) return;
    const msgs = this.activeConversation.messages;
    const errorIdx = msgs.findIndex((m) => m.id === errorMsg.id);
    const userMsg = errorIdx > 0 ? msgs[errorIdx - 1] : null;
    if (!userMsg || userMsg.role !== 'user') return;
    msgs.splice(errorIdx, 1);
    msgs.splice(msgs.findIndex((m) => m.id === userMsg.id), 1);
    this.userInput = userMsg.content;
    this.sendMessage();
  }

  /**
   * Re-send a user message immediately (removes the AI reply after it
   * and re-submits the same prompt).
   */
  retryUserMessage(msg: ChatMessage): void {
    if (!this.activeConversation || this.isLoading) return;
    const msgs = this.activeConversation.messages;
    const idx = msgs.findIndex((m) => m.id === msg.id);
    if (idx === -1) return;
    // Remove the user message + everything after it, then re-send
    msgs.splice(idx);
    this.userInput = msg.content;
    this.editingMsgId = null;
    this.sendMessage();
  }

  /**
   * Load a sent user message into the input box for editing.
   * Removes the message and all replies after it so the user
   * can modify and re-send.
   */
  editMessage(msg: ChatMessage): void {
    if (!this.activeConversation || this.isLoading) return;
    const msgs = this.activeConversation.messages;
    const idx = msgs.findIndex((m) => m.id === msg.id);
    if (idx === -1) return;
    // Pull the text into the input box and remove this message + subsequent ones
    this.userInput = msg.content;
    this.editingMsgId = msg.id;
    msgs.splice(idx);
    this.cdr.markForCheck();
    // Focus the textarea
    setTimeout(() => {
      const el = this.messageTextarea?.nativeElement;
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    }, 50);
  }

  cancelEditMode(): void {
    this.userInput = '';
    this.editingMsgId = null;
    this.resetTextareaHeight();
    this.cdr.markForCheck();
  }

  toggleStar(msg: ChatMessage): void {
    msg.isStarred = !msg.isStarred;
    if (this.activeConversation) this.saveConversation(this.activeConversation);
    this.cdr.markForCheck();
  }

  copyMessage(msg: ChatMessage): void {
    const text = msg.content || '';
    navigator.clipboard.writeText(text).catch(() => {
      // Fallback for browsers without clipboard API
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    });
  }

  triggerSupportTicketReport(): void {
    this.sendShortcut(
      'Generate a comprehensive support ticket summary report including: total ticket counts by status (Open, In Progress, Resolved, Closed) as a table, priority distribution (Critical, High, Medium, Low) as a bar chart, average resolution time by category, top 5 issue types by volume, and a monthly trend overview with actionable insights.'
    );
  }

  sendShortcut(prompt: string): void {
    this.activeTab = 'chat';
    this.sidebarCollapsed = false;
    this.showQuickActions = false;
    this.userInput = prompt;
    this.sendMessage();
    this.cdr.markForCheck();
  }

  readonly quickPrompts: Array<{ icon: string; label: string; desc: string; featured?: boolean; prompt: string }> = [
    {
      icon: 'pi pi-ticket',
      label: 'Support Ticket Report',
      desc: 'Status, priority & trend analysis',
      featured: true,
      prompt: 'Generate a comprehensive support ticket summary report including: total ticket counts by status (Open, In Progress, Resolved, Closed) as a table, priority distribution (Critical, High, Medium, Low) as a bar chart, average resolution time by category, top 5 issue types by volume, and a monthly trend overview with actionable insights.'
    },
    {
      icon: 'pi pi-file-check',
      label: 'Jivonex Features',
      desc: 'System overview',
      prompt: 'Summarize the key features of this Jivonex transport management system.'
    },
    {
      icon: 'pi pi-map-marker',
      label: 'Create Booking',
      desc: 'Step-by-step guide',
      prompt: 'How do I create a new booking in the system? Walk me through the steps.'
    },
    {
      icon: 'pi pi-directions',
      label: 'Trip Planning',
      desc: 'Workflow explanation',
      prompt: 'Explain the trip planning workflow in detail.'
    },
    {
      icon: 'pi pi-chart-bar',
      label: 'Available Reports',
      desc: 'Reports & dashboards',
      prompt: 'What are the key reports available in the TMS system? List them with descriptions as a table.'
    },
    {
      icon: 'pi pi-car',
      label: 'Fleet Maintenance',
      desc: 'Vehicle status & schedule',
      prompt: 'Give me a fleet maintenance overview with vehicle status table, upcoming maintenance schedule, and service alerts.'
    },
    {
      icon: 'pi pi-box',
      label: 'Inventory Summary',
      desc: 'Stock levels & alerts',
      prompt: 'Provide an inventory status summary with current stock levels, low stock alerts, and top items by quantity as a table.'
    },
    {
      icon: 'pi pi-map',
      label: 'GPS Tracking',
      desc: 'Real-time monitoring',
      prompt: 'Explain the GPS tracking features and how to monitor vehicles in real-time.'
    }
  ];

  get messageCount(): number {
    return (this.activeConversation?.messages ?? []).filter((m) => !m.isLoading && !m.isStreaming).length;
  }

  get starredCount(): number {
    return (this.activeConversation?.messages ?? []).filter((m) => m.isStarred).length;
  }

  get userName(): string {
    const info = this.sessionFacade.getLoginInfo<{ userData?: { name?: string } }>();
    return info?.userData?.name ?? '';
  }

  get greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    if (h < 21) return 'Good evening';
    return 'Good night';
  }

  onTextareaInput(event: Event): void {
    const el = event.target as HTMLTextAreaElement;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }

  private resetTextareaHeight(): void {
    const el = this.messageTextarea?.nativeElement;
    if (el) {
      el.style.height = 'auto';
    }
  }

  formatRelativeDate(date: Date): string {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 86400000);
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    if (d.getTime() === today.getTime()) {
      return this.translationService.translate('common.today', 'Today');
    }
    if (d.getTime() === yesterday.getTime()) {
      return this.translationService.translate('common.yesterday', 'Yesterday');
    }
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  formatTime(date: Date): string {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  getConversationGroups(): Array<{ label: string; items: Conversation[] }> {
    return this.groupConversations(this.conversations);
  }

  /**
   * Groups conversations using AI-app style labels:
   * Today → Yesterday → Previous 7 Days → Previous 30 Days → [Month Year] → …
   */
  private groupConversations(source: Conversation[]): Array<{ label: string; items: Conversation[] }> {
    if (source.length === 0) return [];

    const now      = new Date();
    const today    = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yest     = new Date(today.getTime() - 86400000);
    const prev7    = new Date(today.getTime() - 7  * 86400000);
    const prev30   = new Date(today.getTime() - 30 * 86400000);

    // Ordered fixed buckets + dynamic month buckets
    const fixed: Record<string, Conversation[]> = {
      'Today': [], 'Yesterday': [], 'Previous 7 Days': [], 'Previous 30 Days': []
    };
    const byMonth = new Map<string, Conversation[]>();

    source.forEach((c) => {
      const d = new Date(c.updatedAt.getFullYear(), c.updatedAt.getMonth(), c.updatedAt.getDate());
      if      (d >= today)  fixed['Today'].push(c);
      else if (d >= yest)   fixed['Yesterday'].push(c);
      else if (d >= prev7)  fixed['Previous 7 Days'].push(c);
      else if (d >= prev30) fixed['Previous 30 Days'].push(c);
      else {
        const key = c.updatedAt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
        if (!byMonth.has(key)) byMonth.set(key, []);
        byMonth.get(key)!.push(c);
      }
    });

    const result: Array<{ label: string; items: Conversation[] }> = [];
    for (const [label, items] of Object.entries(fixed)) {
      if (items.length) result.push({ label, items });
    }
    // Month buckets: most-recent month first
    const sorted = [...byMonth.entries()].sort(([, a], [, b]) =>
      b[0].updatedAt.getTime() - a[0].updatedAt.getTime()
    );
    for (const [label, items] of sorted) {
      result.push({ label, items });
    }
    return result;
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
  }

  trackByConv(_idx: number, conv: Conversation): string {
    return conv.id;
  }

  trackByMsg(_idx: number, msg: ChatMessage): string {
    return msg.id;
  }

  trackByGroup(_idx: number, group: { label: string }): string {
    return group.label;
  }
}
