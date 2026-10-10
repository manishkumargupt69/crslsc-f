import {
  Component,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Input,
  Output,
  EventEmitter,
  OnDestroy,
  OnInit,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { ChatMessage } from '../chat.model';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-chat-message',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TooltipModule],
  template: `
    <div
      class="chat-message-row"
      [ngClass]="{
        outgoing: isOutgoing && message.type !== 'system',
        incoming: !isOutgoing && message.type !== 'system',
        system: message.type === 'system'
      }"
    >
      <!-- System Message -->
      <ng-container *ngIf="message.type === 'system'">
        <div class="system-bubble">
          {{ message.content }}
        </div>
      </ng-container>

      <!-- Standard Incoming/Outgoing Message -->
      <ng-container *ngIf="message.type !== 'system'">
        <!-- Avatar (Incoming only) -->
        <div *ngIf="!isOutgoing && showAvatar" class="chat-avatar-wrapper">
          <img
            *ngIf="message.senderAvatar"
            [src]="message.senderAvatar"
            [alt]="message.senderName || 'Avatar'"
            class="chat-avatar"
          />
          <div *ngIf="!message.senderAvatar" class="chat-avatar-placeholder">
            {{ getInitials(message.senderName) }}
          </div>
        </div>

        <!-- Message Bubble Body -->
        <div class="chat-message-content">
          <!-- Sender Name and Role -->
          <div *ngIf="showSenderName && message.senderName" class="chat-sender-name">
            <span>{{ message.senderName }}</span>
            <span *ngIf="message.senderRole" class="chat-sender-role">{{ message.senderRole }}</span>
          </div>

          <div class="chat-bubble-container">
            <div class="chat-bubble">
              <!-- 1. Photo / Image Message -->
              <div *ngIf="message.type === 'image' && message.mediaUrl" class="photo-container" (click)="onPreviewMedia('image')">
                <img [src]="message.mediaUrl" [alt]="message.fileName || 'Photo'" class="photo-img" />
                <div class="photo-overlay">
                  <i class="pi pi-search-plus"></i>
                </div>
              </div>

              <!-- 2. Video Message -->
              <div *ngIf="message.type === 'video' && message.mediaUrl" class="video-container">
                <video
                  [src]="message.mediaUrl"
                  controls
                  preload="metadata"
                  playsinline
                ></video>
                <button
                  type="button"
                  class="video-preview-btn"
                  (click)="onPreviewMedia('video')"
                  [pTooltip]="t('tooltips.expand', 'Fullscreen Preview')"
                >
                  <i class="pi pi-arrows-alt"></i>
                </button>
              </div>

              <!-- 3. Voice Note / Audio Message -->
              <div *ngIf="message.type === 'audio' && message.mediaUrl" class="voice-note-player">
                <button
                  type="button"
                  class="voice-control-btn"
                  (click)="toggleAudioPlay()"
                  [pTooltip]="isPlaying ? t('buttons.stop', 'Stop') : t('label.voiceNote', 'Play')"
                >
                  <i [class]="isPlaying ? 'pi pi-pause' : 'pi pi-play'"></i>
                </button>

                <div class="voice-track-info">
                  <div class="voice-waveform" (click)="onWaveformClick($event)">
                    <span
                      *ngFor="let bar of waveformHeights; let i = index"
                      class="voice-bar"
                      [class.active]="i <= activeBarIndex"
                      [class.pulsing]="isPlaying && i === activeBarIndex"
                      [style.height.px]="bar"
                    ></span>
                  </div>
                  <div class="voice-meta">
                    <span class="voice-time">{{ formattedPlayTime }}</span>
                    <button
                      type="button"
                      class="voice-speed-btn"
                      (click)="cyclePlaybackRate()"
                      [pTooltip]="'Playback Speed'"
                    >
                      {{ playbackRate }}x
                    </button>
                  </div>
                </div>
              </div>

              <!-- 4. File / Document Message -->
              <div *ngIf="message.type === 'file'" class="file-card">
                <i [class]="getFileIcon(message.fileName)" class="file-icon text-primary"></i>
                <div class="file-info">
                  <div class="file-name" [title]="message.fileName || 'Attachment'">
                    {{ message.fileName || 'Attachment' }}
                  </div>
                  <div class="file-size">
                    {{ formatFileSize(message.fileSize) }}
                  </div>
                </div>
                <a
                  *ngIf="message.mediaUrl"
                  [href]="message.mediaUrl"
                  [download]="message.fileName || 'file'"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="file-download-btn"
                  [pTooltip]="t('buttons.download', 'Download')"
                >
                  <i class="pi pi-download"></i>
                </a>
              </div>

              <!-- 5. Text Message / Media Caption -->
              <div *ngIf="message.content" [class]="message.type === 'text' ? 'chat-text' : 'media-caption'">
                {{ message.content }}
              </div>

              <!-- Footer: Timestamp & Read/Sent Status -->
              <div class="chat-footer">
                <span class="chat-time">{{ formattedTimestamp }}</span>

                <!-- Status Checkmarks (Outgoing only) -->
                <span *ngIf="isOutgoing" class="status-icon" [ngClass]="message.status || 'sent'">
                  <i *ngIf="message.status === 'sending'" class="pi pi-spin pi-spinner text-xs"></i>
                  <i *ngIf="message.status === 'sent'" class="pi pi-check text-xs"></i>
                  <i *ngIf="message.status === 'delivered'" class="pi pi-check text-xs"></i>
                  <i *ngIf="message.status === 'read'" class="pi pi-check-circle text-xs read"></i>
                  <i
                    *ngIf="message.status === 'error'"
                    class="pi pi-exclamation-circle text-xs error"
                    [pTooltip]="t('tooltips.retryMessage', 'Failed to send. Click to retry.')"
                  ></i>
                </span>
              </div>
            </div>

            <!-- Hover Actions (Retry on Error) -->
            <div class="message-hover-actions" *ngIf="message.status === 'error' && allowRetry">
              <button
                type="button"
                (click)="onRetryClick()"
                [pTooltip]="t('tooltips.retryMessage', 'Retry')"
              >
                <i class="pi pi-refresh"></i>
              </button>
            </div>
          </div>

          <!-- Retry button indicator if message errored -->
          <button
            *ngIf="message.status === 'error' && allowRetry"
            type="button"
            class="retry-action-btn"
            (click)="onRetryClick()"
          >
            <i class="pi pi-refresh"></i>
            {{ t('buttons.retry', 'Retry') }}
          </button>
        </div>
      </ng-container>
    </div>
  `,
  styleUrls: ['./chat-message.component.scss']
})
export class ChatMessageComponent implements OnInit, OnDestroy {
  @Input({ required: true }) message!: ChatMessage;
  @Input() currentUserId?: string | number;
  @Input() showAvatar = true;
  @Input() showSenderName = true;
  @Input() allowDelete = true;
  @Input() allowRetry = true;

  @Output() delete = new EventEmitter<ChatMessage>();
  @Output() retry = new EventEmitter<ChatMessage>();
  @Output() mediaPreview = new EventEmitter<{ url: string; type: 'image' | 'video'; name?: string }>();

  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private cdr = inject(ChangeDetectorRef);

  // Audio Voice Note State
  private audio: HTMLAudioElement | null = null;
  isPlaying = false;
  currentTime = 0;
  totalDuration = 0;
  playbackRate = 1;
  waveformHeights: number[] = [];

  ngOnInit(): void {
    if (this.message.type === 'audio') {
      this.initWaveform();
      this.totalDuration = this.message.duration || 0;
    }
  }

  ngOnDestroy(): void {
    this.cleanupAudio();
  }

  get isOutgoing(): boolean {
    if (this.message.isOutgoing !== undefined) {
      return this.message.isOutgoing;
    }
    if (this.currentUserId !== undefined && this.message.senderId !== undefined) {
      return String(this.message.senderId) === String(this.currentUserId);
    }
    return false;
  }

  get formattedTimestamp(): string {
    if (!this.message.timestamp) return '';
    try {
      const date = new Date(this.message.timestamp);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  get activeBarIndex(): number {
    if (!this.totalDuration || this.totalDuration === 0) return -1;
    const progress = Math.min(1, Math.max(0, this.currentTime / this.totalDuration));
    return Math.floor(progress * this.waveformHeights.length);
  }

  get formattedPlayTime(): string {
    const time = this.isPlaying || this.currentTime > 0 ? this.currentTime : (this.totalDuration || 0);
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  private initWaveform(): void {
    // Generate 26 bars with pseudo-random aesthetic heights
    const basePatterns = [8, 14, 20, 12, 16, 22, 18, 10, 15, 24, 19, 11, 14, 21, 17, 9, 13, 22, 16, 11, 15, 20, 14, 10, 8, 6];
    this.waveformHeights = [...basePatterns];
  }

  toggleAudioPlay(): void {
    if (!this.message.mediaUrl) return;

    if (!this.audio) {
      this.audio = new Audio(this.message.mediaUrl);
      this.audio.playbackRate = this.playbackRate;

      this.audio.onloadedmetadata = () => {
        if (this.audio && (!this.totalDuration || this.totalDuration === 0)) {
          this.totalDuration = Math.round(this.audio.duration);
          this.cdr.markForCheck();
        }
      };

      this.audio.ontimeupdate = () => {
        if (this.audio) {
          this.currentTime = this.audio.currentTime;
          this.cdr.markForCheck();
        }
      };

      this.audio.onended = () => {
        this.isPlaying = false;
        this.currentTime = 0;
        this.cdr.markForCheck();
      };

      this.audio.onerror = () => {
        this.isPlaying = false;
        this.cdr.markForCheck();
      };
    }

    if (this.isPlaying) {
      this.audio.pause();
      this.isPlaying = false;
    } else {
      this.audio.playbackRate = this.playbackRate;
      this.audio.play().then(() => {
        this.isPlaying = true;
        this.cdr.markForCheck();
      }).catch(() => {
        this.isPlaying = false;
        this.cdr.markForCheck();
      });
    }
    this.cdr.markForCheck();
  }

  cyclePlaybackRate(): void {
    const rates = [1, 1.5, 2];
    const currentIndex = rates.indexOf(this.playbackRate);
    this.playbackRate = rates[(currentIndex + 1) % rates.length];
    if (this.audio) {
      this.audio.playbackRate = this.playbackRate;
    }
  }

  onWaveformClick(event: MouseEvent): void {
    if (!this.audio || !this.totalDuration) return;
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const fraction = Math.max(0, Math.min(1, clickX / rect.width));
    this.currentTime = fraction * this.totalDuration;
    this.audio.currentTime = this.currentTime;
    if (!this.isPlaying) {
      this.toggleAudioPlay();
    }
    this.cdr.markForCheck();
  }

  private cleanupAudio(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
    this.isPlaying = false;
  }

  onPreviewMedia(type: 'image' | 'video'): void {
    if (this.message.mediaUrl) {
      this.mediaPreview.emit({
        url: this.message.mediaUrl,
        type,
        name: this.message.fileName || this.message.content
      });
    }
  }

  onDeleteClick(): void {
    this.delete.emit(this.message);
  }

  onRetryClick(): void {
    this.retry.emit(this.message);
  }

  getInitials(name?: string): string {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  getFileIcon(fileName?: string): string {
    if (!fileName) return 'pi pi-file';
    const ext = fileName.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'pdf':
        return 'pi pi-file-pdf text-red-500';
      case 'xls':
      case 'xlsx':
      case 'csv':
        return 'pi pi-file-excel text-green-600';
      case 'doc':
      case 'docx':
        return 'pi pi-file-word text-blue-600';
      case 'zip':
      case 'rar':
      case '7z':
        return 'pi pi-folder text-amber-500';
      case 'mp3':
      case 'wav':
      case 'ogg':
        return 'pi pi-volume-up text-purple-500';
      default:
        return 'pi pi-file text-slate-500';
    }
  }

  formatFileSize(bytes?: number): string {
    if (!bytes || bytes === 0) return '';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }
}
