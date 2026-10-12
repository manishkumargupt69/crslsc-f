import { Component, computed, ElementRef, inject, OnDestroy, ViewChild, Signal } from '@angular/core';
import { AppMenu } from './app.menu';
import { AppMenuProfile } from '@/layout/components/app.menuprofile';
import { CommonModule } from '@angular/common';
import { LayoutService } from '@/layout/service/layout.service';
import { ProjectNameService } from '../../shared/services/project-name.service';
import { BrandService } from '@/core/services/brand.service';

@Component({
    selector: '[app-sidebar]',
    standalone: true,
    imports: [AppMenuProfile, AppMenu, CommonModule],
    template: `<div class="layout-sidebar" (mouseenter)="onMouseEnter()" (mouseleave)="onMouseLeave()">
        <div class="layout-sidebar-top">
            <a href="/" style="cursor:pointer;">
                <span class="layout-sidebar-logo" style="display:flex; align-items:center; gap:8px;">
                    <span *ngIf="brand.hasLogo()" style="height:34px; max-width:140px; display:flex; align-items:center; flex-shrink:0;">
                        <img [src]="brand.logoUrl()" [alt]="brand.appName() || 'Logo'" style="height:100%; width:auto; max-width:140px; object-fit:contain; display:block;" />
                    </span>
                    <span *ngIf="!brand.hasLogo()" style="width:34px; height:34px; border-radius:10px; overflow:hidden; background:rgba(255,106,0,0.15); border:1px solid rgba(255,106,0,0.5); flex-shrink:0; display:flex; align-items:center; justify-content:center;">
                        <span *ngIf="brand.appName()" style="color:#ff6a00; font-weight:800; font-size:0.75rem;">{{brand.appName().slice(0, 2)}}</span>
                        <span *ngIf="!brand.appName()" style="width:14px; height:14px; border-radius:4px; border:1.5px solid rgba(255,150,50,0.85); background:radial-gradient(circle, rgba(255,120,30,0.4) 0%, transparent 80%);"></span>
                    </span>
                    <span *ngIf="isExpanded && brand.appName()" style="color:var(--topbar-item-text-color); font-weight:600; white-space:nowrap;">{{brand.appName()}}</span>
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
    readonly brand = inject(BrandService);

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