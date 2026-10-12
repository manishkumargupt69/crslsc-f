import {
  Component,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  ElementRef,
  ViewChild,
  inject,
  OnDestroy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChatBotComponent } from '@/pages/ai/chat-bot/chat-bot.component';

@Component({
  selector: 'app-chat-widget',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ChatBotComponent],
  template: `
    <!-- Backdrop: click outside to close -->
    <div *ngIf="show" class="cw-backdrop" (click)="close()"></div>

    <!-- Floating panel -->
    <div
      #panel
      class="cw-panel"
      [class.cw-panel--open]="show"
      [style.transform]="dragTransform"
      role="dialog"
      aria-label="AI Chat">

      <!-- Drag handle bar -->
      <div class="cw-drag-handle" (mousedown)="onDragStart($event)" (touchstart)="onTouchStart($event)">
        <div class="cw-drag-grip"></div>
      </div>

      <app-chat-bot
        *ngIf="hasOpened"
        [chatOnly]="true"
        (closeRequest)="close()">
      </app-chat-bot>
    </div>
  `,
  styles: [`
    :host { display: contents; }

    .cw-backdrop {
      position: fixed; inset: 0;
      z-index: 1099;
      background: rgba(0, 0, 0, .18);
      animation: cw-fadein .18s ease;
    }

    .cw-panel {
      position: fixed;
      right: 16px;
      bottom: 64px;
      width: 440px;
      height: 680px;
      max-width: calc(100vw - 24px);
      max-height: calc(100vh - 88px);
      z-index: 1100;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 12px 48px rgba(0, 0, 0, .24), 0 2px 8px rgba(0, 0, 0, .12);
      border: 1px solid rgba(0,0,0,.08);
      display: flex;
      flex-direction: column;
      opacity: 0;
      pointer-events: none;
      transition: opacity .22s ease;
      will-change: transform;
    }

    .cw-panel--open {
      opacity: 1;
      pointer-events: all;
    }

    .cw-drag-handle {
      flex-shrink: 0;
      height: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
      background: var(--surface-card, #fff);
      border-bottom: 1px solid var(--surface-border, #e5e7eb);
      user-select: none;
    }
    .cw-drag-handle:active { cursor: grabbing; }

    .cw-drag-grip {
      width: 36px; height: 4px;
      border-radius: 4px;
      background: var(--surface-border, #d1d5db);
    }

    app-chat-bot { flex: 1 1 0; min-height: 0; display: flex; }

    @media (max-width: 600px) {
      .cw-panel {
        right: 0; left: 0;
        bottom: 56px;
        width: 100%;
        max-width: 100%;
        height: calc(100vh - 56px);
        max-height: calc(100vh - 56px);
        border-radius: 16px 16px 0 0;
      }
    }

    @keyframes cw-fadein {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
  `]
})
export class ChatWidgetComponent implements OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild('panel') panelRef!: ElementRef<HTMLDivElement>;

  show = false;
  /** Set to true on first open; keeps app-chat-bot mounted so sessions are not re-fetched on close/reopen. */
  hasOpened = false;

  private dragStartX = 0;
  private dragStartY = 0;
  currentOffsetX = 0;
  currentOffsetY = 0;

  get dragTransform(): string {
    if (!this.show) return 'translateY(16px) scale(.97)';
    const x = this.currentOffsetX;
    const y = this.currentOffsetY;
    return x === 0 && y === 0 ? 'none' : `translate(${x}px, ${y}px)`;
  }

  toggle(): void { this.show = !this.show; if (this.show) this.hasOpened = true; this.cdr.markForCheck(); }
  open(): void   { this.show = true; this.hasOpened = true; this.cdr.markForCheck(); }
  close(): void  { this.show = false; this.cdr.markForCheck(); }

  onDragStart(e: MouseEvent): void {
    e.preventDefault();
    this.dragStartX = e.clientX - this.currentOffsetX;
    this.dragStartY = e.clientY - this.currentOffsetY;

    const onMove = (ev: MouseEvent) => {
      this.currentOffsetX = ev.clientX - this.dragStartX;
      this.currentOffsetY = ev.clientY - this.dragStartY;
      this.clampOffset();
      this.cdr.markForCheck();
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  onTouchStart(e: TouchEvent): void {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    this.dragStartX = t.clientX - this.currentOffsetX;
    this.dragStartY = t.clientY - this.currentOffsetY;

    const onMove = (ev: TouchEvent) => {
      const touch = ev.touches[0];
      this.currentOffsetX = touch.clientX - this.dragStartX;
      this.currentOffsetY = touch.clientY - this.dragStartY;
      this.clampOffset();
      this.cdr.markForCheck();
    };
    const onEnd = () => {
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
    };
    document.addEventListener('touchmove', onMove, { passive: true } as EventListenerOptions);
    document.addEventListener('touchend', onEnd);
  }

  private clampOffset(): void {
    const el = this.panelRef?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect.left   < 0)  this.currentOffsetX -= rect.left;
    if (rect.top    < 0)  this.currentOffsetY -= rect.top;
    if (rect.right  > vw) this.currentOffsetX -= (rect.right  - vw);
    if (rect.bottom > vh) this.currentOffsetY -= (rect.bottom - vh);
  }

  ngOnDestroy(): void {}
}
