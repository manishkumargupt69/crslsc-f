import { Component, computed, ElementRef, inject, OnDestroy, ViewChild, Signal } from '@angular/core';
import { AppMenu } from './app.menu';
import { AppMenuProfile } from '@/layout/components/app.menuprofile';
import { CommonModule } from '@angular/common';
import { LayoutService } from '@/layout/service/layout.service';
import { ProjectNameService } from '../../shared/services/project-name.service';

@Component({
    selector: '[app-sidebar]',
    standalone: true,
    imports: [AppMenuProfile, AppMenu, CommonModule],
    template: `<div class="layout-sidebar" (mouseenter)="onMouseEnter()" (mouseleave)="onMouseLeave()">
        <div class="layout-sidebar-top">
            <a href="/" style="cursor:pointer;">
                <span class="layout-sidebar-logo" style="display:flex; align-items:center; gap:8px;">
                    <span style="width:34px; height:34px; border-radius:50%; overflow:hidden; background:#fff; flex-shrink:0;">
                        <img src="images/csrlsc-image/csrlsc-logo.jpeg" alt="CSRLSC Design Logo" style="width:100%; height:100%; object-fit:cover; display:block;" />
                    </span>
                    <span *ngIf="isExpanded" style="color:var(--topbar-item-text-color); font-weight:600; white-space:nowrap;">{{projectName()}}</span>
                </span>
            </a>
            <button class="layout-sidebar-anchor" type="button" (click)="anchor()"></button>
        </div>
        <div app-menu-profile #menuProfileStart *ngIf="menuProfilePosition() === 'start'"></div>
        <div #menuContainer class="layout-menu-container">
            <div app-menu></div>
        </div>
        <div app-menu-profile #menuProfileEnd *ngIf="menuProfilePosition() === 'end'"></div>
    </div>`
})
export class AppSidebar implements OnDestroy {
    el = inject(ElementRef);

    layoutService = inject(LayoutService);

    @ViewChild(AppMenu) appMenu!: AppMenu;

    @ViewChild('menuProfileStart') menuProfileStart!: AppMenuProfile;

    @ViewChild('menuProfileEnd') menuProfileEnd!: AppMenuProfile;

    @ViewChild('menuContainer') menuContainer!: ElementRef;

    overlayMenuActive = computed(() => this.layoutService.layoutState().overlayMenuActive);

    menuProfilePosition = computed(() => this.layoutService.layoutConfig().menuProfilePosition);

    anchored = computed(() => this.layoutService.layoutState().anchored);

    isExpanded: boolean = false;

    timeout: any;
    private projectNameService = inject(ProjectNameService);
    projectName: Signal<string> = this.projectNameService.projectName;

    resetOverlay() {
        if (this.overlayMenuActive()) {
            this.layoutService.layoutState.update((val) => ({ ...val, overlayMenuActive: false }));
        }
    }

    ngOnInit() {
    }

    onMouseEnter() {
        if (!this.anchored()) {
            this.isExpanded = true;
            if (this.timeout) {
                clearTimeout(this.timeout);
                this.timeout = null;
            }
            this.layoutService.layoutState.update((val) => ({ ...val, sidebarActive: true }));
        }
    }

    onMouseLeave() {
        if (!this.anchored()) {
            this.isExpanded = false;
            if (!this.timeout) {
                this.timeout = setTimeout(() => this.layoutService.layoutState.update((val) => ({ ...val, sidebarActive: false })), 300);
            }
        }
    }

    anchor() {
        this.layoutService.layoutState.update((val) => ({ ...val, anchored: !val.anchored }));
    }

    ngOnDestroy() {
        this.resetOverlay();
    }
}