import {
  Component,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Input,
  Output,
  EventEmitter,
  ElementRef,
  ViewChild,
  OnInit,
  OnDestroy,
  AfterViewInit,
  OnChanges,
  SimpleChanges,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { PopoverModule } from 'primeng/popover';
import { ChatMessage, ChatSendEvent, ChatUser } from './chat.model';
import { ChatMessageComponent } from './chat-message/chat-message.component';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-chat',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TooltipModule,
    PopoverModule,
    ChatMessageComponent
  ],
  template: `
    <!-- Floating Action Button (FAB) -->
    <button
      *ngIf="floating"
      type="button"
      class="chat-fab-button"
      [class.is-open]="isOpen"
      [ngClass]="position"
      [style.bottom]="bottomOffset"
      (click)="toggleOpen()"
      [pTooltip]="isOpen ? t('tooltips.closeChat', 'Close Chat') : (title || t('label.chat', 'Chat'))"
      tooltipPosition="left"
    >
      <i [class]="isOpen ? 'pi pi-times' : 'pi pi-comments'"></i>
      <!-- Unread Notification Badge -->
      <span *ngIf="!isOpen && unreadCount > 0" class="chat-fab-badge">
        {{ unreadCount > 99 ? '99+' : unreadCount }}
      </span>
    </button>

    <!-- Mobile Backdrop for floating mode -->
    <div
      *ngIf="floating && isOpen"
      class="chat-window-backdrop sm:hidden"
      (click)="toggleOpen(false)"
    ></div>

    <!-- Main Chat Window -->
    <div
      *ngIf="!floating || isOpen"
      class="chat-window"
      [ngClass]="{
        floating: floating,
        embedded: !floating,
        maximized: isMaximized
      }"
      [class.bottom-left]="position === 'bottom-left'"
      [style.bottom]="floating ? (isMaximized ? (bottomOffset || '76px') : ('calc(' + bottomOffset + ' + 54px)')) : null"
      (dragover)="onDragOver($event)"
      (dragleave)="onDragLeave($event)"
      (drop)="onDrop($event)"
    >
      <!-- Chat Header -->
      <div class="chat-header">
        <div class="chat-header-user">
          <div class="header-avatar-wrap">
            <img
              *ngIf="recipientUser?.avatar"
              [src]="recipientUser?.avatar"
              [alt]="recipientUser?.name || 'User'"
              class="header-avatar"
            />
            <div *ngIf="!recipientUser?.avatar" class="header-avatar-placeholder">
              {{ getInitials(recipientUser?.name || title || 'Chat') }}
            </div>
            <span
              class="status-dot"
              [ngClass]="recipientUser?.status || 'online'"
            ></span>
          </div>

          <div class="header-details">
            <h3 class="chat-title">{{ title || recipientUser?.name || t('label.chat', 'Chat') }}</h3>
            <p class="chat-subtitle">
              <span>{{ subtitleLabel }}</span>
            </p>
          </div>
        </div>

        <div class="chat-header-actions">
          <!-- Maximize / Restore Toggle (floating only) -->
          <button
            *ngIf="floating"
            type="button"
            class="header-btn hidden sm:flex"
            (click)="toggleMaximize()"
            [pTooltip]="isMaximized ? 'Restore' : t('tooltips.expandChat', 'Expand')"
          >
            <i [class]="isMaximized ? 'pi pi-window-minimize' : 'pi pi-window-maximize'"></i>
          </button>

          <!-- Close / Minimize Button -->
          <button
            *ngIf="floating"
            type="button"
            class="header-btn"
            (click)="toggleOpen(false)"
            [pTooltip]="t('tooltips.closeChat', 'Close')"
          >
            <i class="pi pi-times"></i>
          </button>
        </div>
      </div>

      <!-- Messages Stream -->
      <div
        #messagesContainer
        class="chat-messages-container"
        [class.drag-active]="isDraggingOver"
        (scroll)="onScroll()"
      >
        <!-- Empty State -->
        <div *ngIf="!messages || messages.length === 0" class="chat-empty-state">
          <div class="empty-icon-wrap">
            <i class="pi pi-comments"></i>
          </div>
          <h4>{{ emptyStateTitle || t('label.noMessagesYet', 'No messages yet') }}</h4>
          <p>{{ emptyStateSubtitle || t('label.startConversation', 'Start the conversation by sending a message or voice note.') }}</p>
        </div>

        <!-- Message List -->
        <ng-container *ngFor="let msg of messages; let idx = index; trackBy: trackByMessageId">
          <!-- Optional Date Divider -->
          <div *ngIf="shouldShowDateDivider(idx)" class="chat-date-divider">
            <span>{{ getDateDividerLabel(msg.timestamp) }}</span>
          </div>

          <app-chat-message
            [message]="msg"
            [currentUserId]="currentUser?.id"
            [allowDelete]="allowDelete"
            (delete)="onDeleteMessage($event)"
            (retry)="onRetryMessage($event)"
            (mediaPreview)="onMediaPreview($event)"
          ></app-chat-message>
        </ng-container>

        <!-- Typing Indicator -->
        <div *ngIf="isTyping" class="chat-typing-indicator">
          <div class="typing-bubble">
            <span></span>
            <span></span>
            <span></span>
          </div>
          <span class="typing-text">{{ typingUser ? (typingUser + ' is typing...') : 'Typing...' }}</span>
        </div>

        <!-- Quick Scroll to Bottom Button -->
        <button
          *ngIf="showScrollBottomBtn"
          type="button"
          class="chat-scroll-bottom-btn"
          (click)="scrollToBottom()"
          [pTooltip]="t('tooltips.scrollToBottom', 'Scroll to bottom')"
        >
          <i class="pi pi-arrow-down"></i>
        </button>
      </div>

      <!-- Footer / Input Dock -->
      <div class="chat-input-dock">
        <!-- Hidden File Inputs -->
        <input
          #photoInput
          type="file"
          accept="image/*"
          class="hidden"
          (change)="onFileSelected($event, 'image')"
        />
        <input
          #videoInput
          type="file"
          accept="video/*"
          class="hidden"
          (change)="onFileSelected($event, 'video')"
        />
        <input
          #fileInput
          type="file"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.zip,.rar,.txt"
          class="hidden"
          (change)="onFileSelected($event, 'file')"
        />

        <!-- Active Voice Recording Bar -->
        <div *ngIf="isRecording" class="chat-recording-bar">
          <div class="recording-indicator">
            <span class="rec-dot"></span>
            <span>{{ formattedRecordingDuration }}</span>
          </div>

          <div class="recording-waves">
            <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
          </div>

          <div class="recording-actions">
            <button
              type="button"
              class="cancel-rec-btn"
              (click)="cancelVoiceRecording()"
              [pTooltip]="t('label.cancelRecording', 'Cancel recording')"
            >
              <i class="pi pi-trash"></i>
            </button>
            <button
              type="button"
              class="send-rec-btn"
              (click)="stopAndSendVoiceRecording()"
              [pTooltip]="t('label.sendVoiceNote', 'Send voice note')"
            >
              <i class="pi pi-send"></i>
            </button>
          </div>
        </div>

        <!-- Normal Input Controls Row -->
        <div *ngIf="!isRecording" class="chat-input-row">
          <!-- Attachment Menu Trigger -->
          <button
            *ngIf="allowPhotos || allowVideos || allowFiles"
            type="button"
            class="chat-action-btn"
            (click)="attachmentPopover.toggle($event)"
            [pTooltip]="t('tooltips.attachMedia', 'Attach photo, video or document')"
          >
            <i class="pi pi-paperclip"></i>
          </button>

          <!-- Textarea Input with Auto-growth & Enter handling -->
          <div class="chat-textarea-wrapper">
            <textarea
              #chatInput
              rows="1"
              [(ngModel)]="inputText"
              [placeholder]="placeholder || t('placeholder.typeMessage', 'Type a message... (Shift+Enter for newline)')"
              (keydown)="onKeyDown($event)"
              (input)="autoResizeTextarea($event)"
            ></textarea>
          </div>

          <!-- Voice Note Button -->
          <button
            *ngIf="allowVoiceNotes && !inputText.trim()"
            type="button"
            class="chat-action-btn"
            (click)="startVoiceRecording()"
            [pTooltip]="t('tooltips.recordVoice', 'Record voice note')"
          >
            <i class="pi pi-microphone"></i>
          </button>

          <!-- Send Text Message Button -->
          <button
            *ngIf="inputText.trim() || !allowVoiceNotes"
            type="button"
            class="chat-send-btn"
            [disabled]="!inputText.trim()"
            (click)="sendTextMessage()"
            [pTooltip]="t('buttons.send', 'Send')"
          >
            <i class="pi pi-send"></i>
          </button>
        </div>
      </div>

      <!-- Attachment Menu Popover -->
      <p-popover #attachmentPopover>
        <div class="attachment-menu-popover">
          <button
            *ngIf="allowPhotos"
            type="button"
            class="attachment-option"
            (click)="attachmentPopover.hide(); photoInput.click()"
          >
            <i class="pi pi-image photo-icon"></i>
            <span>{{ t('label.photo', 'Photo') }}</span>
          </button>
          <button
            *ngIf="allowVideos"
            type="button"
            class="attachment-option"
            (click)="attachmentPopover.hide(); videoInput.click()"
          >
            <i class="pi pi-video video-icon"></i>
            <span>{{ t('label.video', 'Video') }}</span>
          </button>
          <button
            *ngIf="allowFiles"
            type="button"
            class="attachment-option"
            (click)="attachmentPopover.hide(); fileInput.click()"
          >
            <i class="pi pi-file doc-icon"></i>
            <span>{{ t('label.document', 'Document') }}</span>
          </button>
        </div>
      </p-popover>

      <!-- Fullscreen Lightbox Media Modal -->
      <div *ngIf="previewMedia" class="media-lightbox-overlay" (click)="previewMedia = null">
        <button
          type="button"
          class="lightbox-close-btn"
          (click)="previewMedia = null"
          [pTooltip]="t('buttons.cancel', 'Close')"
        >
          <i class="pi pi-times"></i>
        </button>

        <div class="lightbox-content" (click)="$event.stopPropagation()">
          <img
            *ngIf="previewMedia.type === 'image'"
            [src]="previewMedia.url"
            [alt]="previewMedia.name || 'Preview'"
          />
          <video
            *ngIf="previewMedia.type === 'video'"
            [src]="previewMedia.url"
            controls
            autoplay
            playsinline
          ></video>
          <div *ngIf="previewMedia.name" class="lightbox-title">{{ previewMedia.name }}</div>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./chat.component.scss']
})
export class ChatComponent implements OnInit, OnDestroy, AfterViewInit, OnChanges {
  @Input() messages: ChatMessage[] = [];
  @Input() currentUser?: ChatUser;
  @Input() recipientUser?: ChatUser;
  @Input() title?: string;
  @Input() subtitle?: string;
  @Input() isOpen = false;
  @Input() floating = true;
  @Input() position: 'bottom-right' | 'bottom-left' = 'bottom-right';
  @Input() unreadCount = 0;
  @Input() isTyping = false;
  @Input() typingUser?: string;
  @Input() placeholder?: string;
  @Input() allowPhotos = true;
  @Input() allowVideos = true;
  @Input() allowVoiceNotes = true;
  @Input() allowFiles = true;
  @Input() allowDelete = true;
  @Input() bottomOffset = '76px';
  @Input() emptyStateTitle?: string;
  @Input() emptyStateSubtitle?: string;

  @Output() sendMessage = new EventEmitter<ChatSendEvent>();
  @Output() deleteMessage = new EventEmitter<ChatMessage>();
  @Output() retryMessage = new EventEmitter<ChatMessage>();
  @Output() isOpenChange = new EventEmitter<boolean>();
  @Output() voiceRecordStart = new EventEmitter<void>();
  @Output() voiceRecordStop = new EventEmitter<Blob>();
  @Output() fileSelected = new EventEmitter<File>();

  @ViewChild('messagesContainer') messagesContainer?: ElementRef<HTMLDivElement>;
  @ViewChild('chatInput') chatInput?: ElementRef<HTMLTextAreaElement>;

  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private cdr = inject(ChangeDetectorRef);

  inputText = '';
  isMaximized = false;
  showScrollBottomBtn = false;
  isDraggingOver = false;

  // Media Lightbox
  previewMedia: { url: string; type: 'image' | 'video'; name?: string } | null = null;

  // Voice Recording
  isRecording = false;
  recordingDuration = 0;
  private recordingTimer: any = null;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private recordingStream: MediaStream | null = null;

  ngOnInit(): void {}

  ngAfterViewInit(): void {
    if (this.isOpen) {
      this.scrollToBottom();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['messages']) {
      // Auto-scroll on new messages
      setTimeout(() => this.scrollToBottom(), 50);
    }
    if (changes['isOpen'] && changes['isOpen'].currentValue) {
      setTimeout(() => {
        this.scrollToBottom();
        this.focusInput();
      }, 100);
    }
  }

  ngOnDestroy(): void {
    this.cancelVoiceRecording();
  }

  toggleOpen(open?: boolean): void {
    this.isOpen = open !== undefined ? open : !this.isOpen;
    this.isOpenChange.emit(this.isOpen);
    if (this.isOpen) {
      setTimeout(() => {
        this.scrollToBottom();
        this.focusInput();
      }, 100);
    }
    this.cdr.markForCheck();
  }

  toggleMaximize(): void {
    this.isMaximized = !this.isMaximized;
    this.cdr.markForCheck();
  }

  focusInput(): void {
    if (this.chatInput?.nativeElement) {
      this.chatInput.nativeElement.focus();
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendTextMessage();
    }
  }

  autoResizeTextarea(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    target.style.height = 'auto';
    const newHeight = Math.min(target.scrollHeight, 120);
    target.style.height = newHeight + 'px';
    target.style.overflowY = target.scrollHeight > 120 ? 'auto' : 'hidden';
  }

  sendTextMessage(): void {
    const text = this.inputText.trim();
    if (!text) return;

    this.sendMessage.emit({
      type: 'text',
      content: text
    });

    this.inputText = '';
    if (this.chatInput?.nativeElement) {
      this.chatInput.nativeElement.style.height = 'auto';
      this.chatInput.nativeElement.style.overflowY = 'hidden';
    }
    setTimeout(() => this.scrollToBottom(), 50);
    this.cdr.markForCheck();
  }

  // ═══════════════════════════════════════════════════════════════
  // Voice Recording (MediaRecorder API)
  // ═══════════════════════════════════════════════════════════════
  async startVoiceRecording(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      alert('Audio recording is not supported in this browser.');
      return;
    }

    try {
      this.recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaRecorder = new MediaRecorder(this.recordingStream);
      this.audioChunks = [];

      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.audioChunks.push(e.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        if (this.audioChunks.length > 0 && this.recordingDuration > 0) {
          const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
          const audioUrl = URL.createObjectURL(audioBlob);

          this.sendMessage.emit({
            type: 'audio',
            blob: audioBlob,
            mediaUrl: audioUrl,
            duration: this.recordingDuration,
            fileName: `Voice_Note_${Date.now()}.webm`
          });

          this.voiceRecordStop.emit(audioBlob);
        }
        this.resetRecordingState();
        setTimeout(() => this.scrollToBottom(), 50);
        this.cdr.markForCheck();
      };

      this.mediaRecorder.start(100);
      this.isRecording = true;
      this.recordingDuration = 0;
      this.voiceRecordStart.emit();

      this.recordingTimer = setInterval(() => {
        this.recordingDuration++;
        this.cdr.markForCheck();
      }, 1000);

      this.cdr.markForCheck();
    } catch (err) {
      console.error('Error starting audio recording:', err);
      alert('Microphone access denied or unavailable.');
      this.resetRecordingState();
    }
  }

  stopAndSendVoiceRecording(): void {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
    }
  }

  cancelVoiceRecording(): void {
    this.audioChunks = [];
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.onstop = null; // Don't fire send handler
      try {
        this.mediaRecorder.stop();
      } catch {}
    }
    this.resetRecordingState();
    this.cdr.markForCheck();
  }

  private resetRecordingState(): void {
    this.isRecording = false;
    this.recordingDuration = 0;
    if (this.recordingTimer) {
      clearInterval(this.recordingTimer);
      this.recordingTimer = null;
    }
    if (this.recordingStream) {
      this.recordingStream.getTracks().forEach((track) => track.stop());
      this.recordingStream = null;
    }
    this.mediaRecorder = null;
    this.audioChunks = [];
  }

  get formattedRecordingDuration(): string {
    const mins = Math.floor(this.recordingDuration / 60);
    const secs = this.recordingDuration % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  // ═══════════════════════════════════════════════════════════════
  // File & Media Uploads
  // ═══════════════════════════════════════════════════════════════
  onFileSelected(event: Event, type: 'image' | 'video' | 'file'): void {
    const target = event.target as HTMLInputElement;
    if (!target.files || target.files.length === 0) return;

    const file = target.files[0];
    this.handleSelectedFile(file, type);
    target.value = ''; // Reset file input
  }

  private handleSelectedFile(file: File, type: 'image' | 'video' | 'file'): void {
    const mediaUrl = URL.createObjectURL(file);
    const caption = this.inputText.trim();

    this.sendMessage.emit({
      type,
      file,
      mediaUrl,
      fileName: file.name,
      fileSize: file.size,
      content: caption
    });

    if (caption) {
      this.inputText = '';
      if (this.chatInput?.nativeElement) {
        this.chatInput.nativeElement.style.height = 'auto';
        this.chatInput.nativeElement.style.overflowY = 'hidden';
      }
    }

    this.fileSelected.emit(file);
    setTimeout(() => this.scrollToBottom(), 50);
    this.cdr.markForCheck();
  }

  // Drag & Drop
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver = false;

    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      const file = event.dataTransfer.files[0];
      let type: 'image' | 'video' | 'file' = 'file';
      if (file.type.startsWith('image/')) type = 'image';
      else if (file.type.startsWith('video/')) type = 'video';

      this.handleSelectedFile(file, type);
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Messages Scroll & Actions
  // ═══════════════════════════════════════════════════════════════
  onScroll(): void {
    if (!this.messagesContainer) return;
    const el = this.messagesContainer.nativeElement;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    this.showScrollBottomBtn = distanceToBottom > 150;
  }

  scrollToBottom(): void {
    if (!this.messagesContainer) return;
    const el = this.messagesContainer.nativeElement;
    el.scrollTop = el.scrollHeight;
    this.showScrollBottomBtn = false;
  }

  onDeleteMessage(msg: ChatMessage): void {
    this.deleteMessage.emit(msg);
  }

  onRetryMessage(msg: ChatMessage): void {
    this.retryMessage.emit(msg);
  }

  onMediaPreview(event: { url: string; type: 'image' | 'video'; name?: string }): void {
    this.previewMedia = event;
    this.cdr.markForCheck();
  }

  shouldShowDateDivider(index: number): boolean {
    if (index === 0) return true;
    const currentMsg = this.messages[index];
    const prevMsg = this.messages[index - 1];
    if (!currentMsg?.timestamp || !prevMsg?.timestamp) return false;

    const currDate = new Date(currentMsg.timestamp).toDateString();
    const prevDate = new Date(prevMsg.timestamp).toDateString();
    return currDate !== prevDate;
  }

  getDateDividerLabel(timestamp: Date | string | number): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return this.t('label.today', 'Today');
    }
    if (date.toDateString() === yesterday.toDateString()) {
      return this.t('label.yesterday', 'Yesterday');
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  }

  getInitials(text?: string): string {
    if (!text) return 'C';
    const parts = text.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return text.slice(0, 2).toUpperCase();
  }

  trackByMessageId(_index: number, item: ChatMessage): string {
    return item.id;
  }

  get subtitleLabel(): string {
    if (this.subtitle) return this.subtitle;
    if (this.recipientUser?.role) return this.recipientUser.role;
    if (this.recipientUser?.status) {
      return this.recipientUser.status.charAt(0).toUpperCase() + this.recipientUser.status.slice(1);
    }
    return this.t('label.online', 'Online');
  }
}
