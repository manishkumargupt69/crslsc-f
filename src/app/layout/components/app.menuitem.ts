import { Component, computed, ElementRef, EventEmitter, HostBinding, Input, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { IsActiveMatchOptions, NavigationEnd, NavigationExtras, Router } from '@angular/router';
import { animate, AnimationEvent, state, style, transition, trigger } from '@angular/animations';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { TooltipModule } from 'primeng/tooltip';
import { CommonModule } from '@angular/common';
import { RippleModule } from 'primeng/ripple';
import { LayoutService } from '@/layout/service/layout.service';
import { SidebarNavigationRetryService } from '@/layout/service/sidebar-navigation-retry.service';
import { DomHandler } from "primeng/dom";

@Component({
    // eslint-disable-next-line @angular-eslint/component-selector
    selector: '[app-menuitem]',
    imports: [CommonModule, RippleModule, TooltipModule],
    template: `
        <ng-container>
            <a
                *ngIf="(!item.routerLink || item.items) && item.visible !== false"
                [attr.href]="item.url"
                (click)="itemClick($event)"
                (mouseenter)="onMouseEnter()"
                [ngClass]="item.class + ' layout-menuitem-link'"
                [attr.target]="item.target"
                tabindex="0"
                pRipple
                [pTooltip]="item.label"
                [tooltipDisabled]="!(isSlim() && root && !active)"
            >
                <span style="display: flex; align-items: center; width: 100%;">
                    <i [ngClass]="item.icon" class="layout-menuitem-icon"></i>
                    <span class="layout-menuitem-text">{{ item.label }}</span>
                    <i class="pi pi-fw pi-angle-down layout-submenu-toggler" *ngIf="item.items && item.items.length"></i>
                </span>
            </a>
            <a
                *ngIf="item.routerLink && !item.items && item.visible !== false"
                (click)="itemClick($event)"
                (mouseenter)="onMouseEnter()"
                [ngClass]="getRouterLinkClasses()"
                [attr.href]="getRouterLinkHref()"
                [attr.target]="item.target"
                tabindex="0"
                pRipple
                [pTooltip]="item.label"
                [tooltipDisabled]="!(isSlim() && root)"
            >
                <span style="display: flex; align-items: center; width: 100%;">
                    <i [ngClass]="item.icon" class="layout-menuitem-icon"></i>
                    <span class="layout-menuitem-text">{{ item.label }}</span>
                    <i class="pi pi-fw pi-angle-down layout-submenu-toggler" *ngIf="item.items"></i>
                </span>
            </a>
            <ul #submenu *ngIf="item.items && item.items.length && item.visible !== false" [@children]="submenuAnimation" (@children.done)="onSubmenuAnimated($event)">
                <ng-template ngFor let-child let-i="index" [ngForOf]="item.items">
                    <li app-menuitem [item]="child" [index]="i" [parentKey]="key" [class]="child['badgeClass']"></li>
                </ng-template>
            </ul>
        </ng-container>
    `,
    animations: [
        trigger('children', [
            state(
                'collapsed',
                style({
                    height: '0'
                })
            ),
            state(
                'expanded',
                style({
                    height: '*'
                })
            ),
            state(
                'hidden',
                style({
                    display: 'none'
                })
            ),
            state(
                'visible',
                style({
                    display: 'block'
                })
            ),
            transition('collapsed <=> expanded', animate('400ms cubic-bezier(0.86, 0, 0.07, 1)'))
        ])
    ]
})
export class AppMenuitem implements OnInit, OnDestroy {
    private readonly defaultMatchOptions: IsActiveMatchOptions = {
        paths: 'exact',
        queryParams: 'ignored',
        matrixParams: 'ignored',
        fragment: 'ignored'
    };

    @Input() item: any;

    @Input() index!: number;

    @Input() @HostBinding('class.layout-root-menuitem') root!: boolean;

    @Input() parentKey!: string;

    @ViewChild('submenu') submenu!: ElementRef;

    @HostBinding('class.active-menuitem')
    get activeClass() {
        return this.active;
    }

    active = false;

    menuSourceSubscription: Subscription;

    menuResetSubscription: Subscription;
    private routerEventsSubscription?: Subscription;
    private isActiveRoute: boolean = false;
    private cachedRouterLinkHref: string | null = null;

    key: string = '';

    @Output() menuClicked = new EventEmitter<void>();

    get submenuAnimation() {
        if (this.layoutService.isDesktop() && (this.layoutService.isHorizontal() || this.layoutService.isSlim() || this.layoutService.isSlimPlus())) {
            return this.active ? 'visible' : 'hidden';
        } else return this.root ? 'expanded' : this.active ? 'expanded' : 'collapsed';
    }

    isSlim = computed(() => this.layoutService.isSlim());

    isSlimPlus = computed(() => this.layoutService.isSlimPlus());

    isHorizontal = computed(() => this.layoutService.isHorizontal());

    get isDesktop() {
        return this.layoutService.isDesktop();
    }

    get isMobile() {
        return this.layoutService.isMobile();
    }

    constructor(
        public layoutService: LayoutService,
        public router: Router,
        private readonly sidebarNavigationRetryService: SidebarNavigationRetryService
    ) {
        this.menuSourceSubscription = this.layoutService.menuSource$.subscribe((value) => {
            Promise.resolve(null).then(() => {
                if (value.routeEvent) {
                    const shouldBeActive = value.key === this.key || value.key.startsWith(this.key + '-');
                    if (shouldBeActive !== this.active) {
                    }
                    this.active = shouldBeActive;
                } else {
                    const shouldBeInactive = value.key !== this.key && !value.key.startsWith(this.key + '-');
                    if (shouldBeInactive && this.active) {
                    }
                    if (shouldBeInactive) {
                        this.active = false;
                    }
                }
            });
        });

        this.menuResetSubscription = this.layoutService.resetSource$.subscribe(() => {
            this.active = false;
        });

        this.routerEventsSubscription = this.router.events
            .pipe(filter((event) => event instanceof NavigationEnd))
            .subscribe(() => {
                this.isActiveRoute = this.isRouteActive();
                if (this.isSlimPlus() || this.isSlim() || this.isHorizontal()) {
                    this.active = false;
                } else {
                    if (this.item.routerLink) {
                        this.updateActiveStateFromRoute();
                    }
                }
            });
    }

    ngOnInit() {
        this.key = this.parentKey ? this.parentKey + '-' + this.index : String(this.index);
        this.isActiveRoute = this.isRouteActive();
        this.cachedRouterLinkHref = this.buildRouterLinkHref();

        if (!(this.isSlimPlus() || this.isSlim() || this.isHorizontal()) && this.item.routerLink) {
            this.updateActiveStateFromRoute();
        }
    }

    ngAfterViewChecked() {
        if (this.root && this.active && this.isDesktop && (this.isHorizontal() || this.isSlim() || this.isSlimPlus())) {
            this.calculatePosition(this.submenu?.nativeElement, this.submenu?.nativeElement.parentElement);
        }
    }

    updateActiveStateFromRoute() {
        this.isActiveRoute = this.isRouteActive();

        if (this.isActiveRoute) {
            this.layoutService.onMenuStateChange({
                key: this.key,
                routeEvent: true
            });
        }
    }
    onSubmenuAnimated(event: AnimationEvent) {
        if (event.toState === 'visible' && this.isDesktop && (this.isHorizontal() || this.isSlim() || this.isSlimPlus())) {
            const el = <HTMLUListElement>event.element;
            const elParent = <HTMLUListElement>el.parentElement;
            this.calculatePosition(el, elParent);
        }
    }

    calculatePosition(overlay: HTMLElement, target: HTMLElement) {
        if (overlay) {
            const { left, top } = target.getBoundingClientRect();
            const [vWidth, vHeight] = [window.innerWidth, window.innerHeight];
            const [oWidth, oHeight] = [overlay.offsetWidth, overlay.offsetHeight];
            const scrollbarWidth = DomHandler.calculateScrollbarWidth();
            const topbarEl = document.querySelector('.layout-topbar') as HTMLElement;
            const topbarHeight = topbarEl?.offsetHeight || 0;
            // reset
            overlay.style.top = '';
            overlay.style.left = '';

            if (this.layoutService.isHorizontal()) {
                const width = left + oWidth + scrollbarWidth;
                overlay.style.left = vWidth < width ? `${left - (width - vWidth)}px` : `${left}px`;
            } else if (this.layoutService.isSlim() || this.layoutService.isSlimPlus()) {
                const topOffset = top - topbarHeight;
                const height = topOffset + oHeight + topbarHeight;
                overlay.style.top = vHeight < height ? `${topOffset - (height - vHeight)}px` : `${topOffset}px`;
            }
        }
    }

    async itemClick(event: MouseEvent) {
        const shouldHandleRouterNavigation = !!this.item.routerLink && !this.item.items;

        if (shouldHandleRouterNavigation) {
            event.preventDefault();
        }

        // avoid processing disabled items
        if (this.item.disabled) {
            event.preventDefault();
            return;
        }

        // navigate with hover
        if ((this.root && this.isSlim()) || this.isHorizontal() || this.isSlimPlus()) {
            this.layoutService.layoutState.update((val) => ({
                ...val,
                menuHoverActive: !val.menuHoverActive
            }));
        }

        // execute command
        if (this.item.command) {
            this.item.command({ originalEvent: event, item: this.item });
        }

        // toggle active state
        if (this.item.items) {
            this.active = !this.active;

            if (this.root && this.active && (this.isSlim() || this.isHorizontal() || this.isSlimPlus())) {
                this.layoutService.onOverlaySubmenuOpen();
            }
        } else if (!this.item.routerLink && !this.item.url) {
            // No navigation, no submenu: log to console
            console.warn('Menu item clicked but not redirecting:', this.item.label, this.item);
        } else {
            if (this.layoutService.isMobile()) {
                this.layoutService.layoutState.update((val) => ({
                    ...val,
                    staticMenuMobileActive: false
                }));
            }

            if (this.isSlim() || this.isHorizontal() || this.isSlimPlus()) {
                this.layoutService.reset();
                this.layoutService.layoutState.update((val) => ({
                    ...val,
                    menuHoverActive: false
                }));
            }
        }

        this.layoutService.onMenuStateChange({ key: this.key });

        if (this.item.menuClick) {
            this.layoutService.onMenuToggle();
        }

        if (shouldHandleRouterNavigation) {
            await this.sidebarNavigationRetryService.navigate(
                this.getRouterCommands(),
                this.getNavigationExtras(),
                {
                    label: this.item.label,
                    recoveryUrl: this.getRouterLinkHref()
                }
            );
        }
    }

    onMouseEnter() {
        // activate item on hover
        if (this.root && (this.isSlim() || this.isHorizontal() || this.isSlimPlus()) && this.layoutService.isDesktop()) {
            if (this.layoutService.layoutState().menuHoverActive) {
                this.active = true;
                this.layoutService.onMenuStateChange({ key: this.key });
            }
        }
    }

    ngOnDestroy() {
        if (this.menuSourceSubscription) {
            this.menuSourceSubscription.unsubscribe();
        }

        if (this.menuResetSubscription) {
            this.menuResetSubscription.unsubscribe();
        }

        if (this.routerEventsSubscription) {
            this.routerEventsSubscription.unsubscribe();
        }
    }

    getRouterLinkHref(): string | null {
        if (!this.cachedRouterLinkHref && this.item?.routerLink) {
            this.cachedRouterLinkHref = this.buildRouterLinkHref();
        }
        return this.cachedRouterLinkHref;
    }

    private buildRouterLinkHref(): string | null {
        if (!this.item?.routerLink) {
            return null;
        }

        return this.router.serializeUrl(
            this.router.createUrlTree(this.getRouterCommands(), this.getUrlCreationOptions())
        );
    }

    getRouterLinkClasses(): string {
        return `${this.item.class || ''} layout-menuitem-link${this.isActiveRoute ? ' active-route' : ''}`;
    }

    isRouteActive(): boolean {
        if (!this.item?.routerLink) {
            return false;
        }

        const urlTree = this.router.createUrlTree(this.getRouterCommands(), this.getUrlCreationOptions());
        return this.router.isActive(urlTree, this.item.routerLinkActiveOptions || this.defaultMatchOptions);
    }

    private getRouterCommands(): unknown[] {
        return Array.isArray(this.item?.routerLink) ? this.item.routerLink : [this.item.routerLink];
    }

    private getNavigationExtras(): NavigationExtras {
        return {
            fragment: this.item.fragment,
            queryParams: this.item.queryParams,
            queryParamsHandling: this.item.queryParamsHandling,
            preserveFragment: this.item.preserveFragment,
            skipLocationChange: this.item.skipLocationChange,
            replaceUrl: this.item.replaceUrl,
            state: this.item.state
        };
    }

    private getUrlCreationOptions(): NavigationExtras {
        return {
            fragment: this.item.fragment,
            queryParams: this.item.queryParams,
            queryParamsHandling: this.item.queryParamsHandling,
            preserveFragment: this.item.preserveFragment
        };
    }
}
