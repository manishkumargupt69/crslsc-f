import {Component, inject, OnInit, Signal} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProjectNameService } from '@/shared/services/project-name.service';
import { LayoutService } from '@/layout/service/layout.service';
import { ChatWidgetComponent } from './chat-widget/chat-widget.component';


@Component({
    standalone: true,
    selector: '[app-footer]',
    imports: [CommonModule, ChatWidgetComponent],
    template: ` 
      <span class="app-footer__text font-md text-md text-secondary-color">
        © {{ currentYear }} {{ projectName() }}. All Rights Reserved. &nbsp; &nbsp;&nbsp;  Contact: Mr. Manish Gupta&nbsp;
        <a href="mailto:manish.gupta@jivonex.com">
          &nbsp;✉️ manish.gupta&#64;jivonex.com
        </a>
      </span>
      <div class="app-footer__actions">
        <button type="button" class="app-footer__icon-btn" aria-label="Facebook">
          <i class="pi pi-facebook"></i>
        </button>
        <button type="button" class="app-footer__icon-btn" aria-label="Twitter">
          <i class="pi pi-twitter"></i>
        </button>
        <button type="button" class="app-footer__icon-btn" aria-label="Chat" (click)="chatWidget.toggle()">
          <i class="pi pi-comments"></i>
        </button>
      </div>

      <app-chat-widget #chatWidget></app-chat-widget>
    `
})
export class AppFooter implements OnInit {
  layoutService = inject(LayoutService);
  projectNameService = inject(ProjectNameService);
  currentYear: number = new Date().getFullYear();
  projectName: Signal<string> = this.projectNameService.projectName;

  ngOnInit() {
    this.currentYear = new Date().getFullYear();
  }
}
