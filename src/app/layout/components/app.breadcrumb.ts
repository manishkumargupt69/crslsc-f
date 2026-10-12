import { LayoutService } from '@/layout/service/layout.service';
import { Component, Input, AfterViewInit, ViewChild, effect, inject } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterModule } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { filter } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { RippleModule } from 'primeng/ripple';
import { ButtonModule } from 'primeng/button';
import { AppMenu } from './app.menu';
import { TranslationService } from '@/core/i18n/translation.service';
import { RoleManagementService } from '@/shared/services/role-management.service';


import { AuthService } from '@/pages/auth/auth.service';
import { TooltipModule } from 'primeng/tooltip';

export interface Breadcrumb {
    label: string;
    url?: string;
}

@Component({
    selector: '[app-breadcrumb]',
    standalone: true,
    imports: [CommonModule, RouterModule, ButtonModule, RippleModule, TooltipModule],
    template: `
        <nav class="layout-breadcrumb">
            <ol>
                <span class="pi pi-arrow-left" [pTooltip]="t('buttons.back', 'Back')" onclick="window.history.back()" style="font-size: 0.9rem; cursor: pointer; margin-right: 0.8rem;"></span>
                <li><a [routerLink]="[dashboardUrl]" style="color: inherit; cursor: pointer;"><i class="pi pi-home"></i></a></li>
                <ng-template ngFor let-item let-i="index" let-last="last" [ngForOf]="breadcrumbs$ | async">
                    <li><i class="pi pi-angle-right"></i></li>
                    <li>
                        <a *ngIf="item.url; else notClickable" [routerLink]="item.url" (click)="onBreadcrumbClick(item, $event)">{{ item.label }}</a>
                        <ng-template #notClickable>
                            <span class="breadcrumb-non-link" (click)="onBreadcrumbClick(item, $event)" style="cursor:pointer;">{{ item.label }}</span>
                        </ng-template>
                    </li>
                </ng-template>
            </ol>
        </nav>
        <!-- <div class="layout-breadcrumb-buttons">
            <button pButton pRipple type="button" icon="pi pi-cloud-upload" class="p-button-rounded p-button-text p-button-plain"></button>
            <button pButton pRipple type="button" icon="pi pi-bookmark" class="p-button-rounded p-button-text p-button-plain"></button>
            <button pButton pRipple type="button" icon="pi pi-power-off" class="p-button-rounded p-button-text p-button-plain"></button>
        </div> -->
    `,
    host: {
        class: 'layout-breadcrumb-container'
    }
})
export class AppBreadcrumb implements AfterViewInit {
    layoutService = inject(LayoutService);
    private readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    private readonly roleManagementService = inject(RoleManagementService);
    private readonly auth = inject(AuthService);
    private readonly _breadcrumbs$ = new BehaviorSubject<Breadcrumb[]>([]);

    get dashboardUrl(): string {
        return this.auth.isVendor() ? '/dashboards/vendor-dashboard' : '/dashboards/analytics';
    }

    readonly breadcrumbs$ = this._breadcrumbs$.asObservable();

    @Input() appMenu!: AppMenu;
    sidebarMenuTree: any[] = [];

    constructor(private router: Router) {
        // Keep breadcrumb labels synced when language or role/menu permissions are rehydrated.
        effect(() => {
            this.translationService.languageCode();
            this.translationService.languageAppliedVersion();
            this.roleManagementService.permissionAppliedVersion();

            if (!this.appMenu) {
                return;
            }

            queueMicrotask(() => this.updateBreadcrumbs());
        });
    }

    ngAfterViewInit() {
        // Get sidebar menu structure from AppMenu
        setTimeout(() => {
            if (!this.appMenu) return;
            this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
                this.updateBreadcrumbs();
            });
            this.updateBreadcrumbs();
        });
    }

    private updateBreadcrumbs() {
        if (!this.appMenu) {
            return;
        }

        // Always use latest translated sidebar model.
        this.sidebarMenuTree = this.appMenu.model?.[0]?.items || [];

        const url = this.router.url.split('?')[0].split('#')[0];

        const normalizeRoute = (r: string): string =>
            ('/' + r).replace(/\/+/g, '/').replace(/\/$/, '') || '/';

        const getItemRoute = (item: any): string | null => {
            if (item.routeLink && typeof item.routeLink === 'string') {
                return item.routeLink;
            }
            if (item.routerLink) {
                return Array.isArray(item.routerLink)
                    ? ('/' + item.routerLink.join('/')).replace(/\/+/g, '/')
                    : String(item.routerLink);
            }
            return null;
        };

        const normUrl = normalizeRoute(url);

        // Find the deepest menu path whose routeLink/routerLink exactly matches or is a prefix of
        // the current URL. Exact match is preferred over prefix; deeper paths over shallower ones.
        const findBestMenuPath = (
            menu: any[],
            path: any[] = []
        ): { path: any[]; isExact: boolean } | null => {
            let best: { path: any[]; isExact: boolean } | null = null;

            for (const item of menu) {
                const current = [...path, item];
                const route = getItemRoute(item);

                if (route) {
                    const normRoute = normalizeRoute(route);
                    const isExact = normRoute === normUrl;
                    const isPrefix = !isExact && normUrl.startsWith(normRoute + '/');

                    if (isExact || isPrefix) {
                        if (
                            !best ||
                            (isExact && !best.isExact) ||
                            (isExact === best.isExact && current.length > best.path.length)
                        ) {
                            best = { path: current, isExact };
                        }
                    }
                }

                const children: any[] | undefined = item.children || item.items;
                if (children?.length) {
                    const childResult = findBestMenuPath(children, current);
                    if (
                        childResult &&
                        (
                            !best ||
                            (childResult.isExact && !best.isExact) ||
                            (childResult.isExact === best.isExact && childResult.path.length > best.path.length)
                        )
                    ) {
                        best = childResult;
                    }
                }
            }

            return best;
        };

        const menuResult = findBestMenuPath(this.sidebarMenuTree);

        let breadcrumbs: Breadcrumb[] = [];

        if (menuResult) {
            breadcrumbs = menuResult.path.map(item => ({
                label: item.componentName || item.label || '',
                url: getItemRoute(item) ?? undefined
            }));

            // For prefix matches (sub-routes not in the menu), append route-data breadcrumb if present.
            if (!menuResult.isExact) {
                const routeLabel = this.getLeafRouteBreadcrumb(this.router.routerState.snapshot.root);
                if (routeLabel) {
                    breadcrumbs.push({ label: routeLabel });
                }
            }
        } else {
            // No menu match — fall back entirely to route-data breadcrumbs.
            breadcrumbs = this.buildRouteBreadcrumbs(this.router.routerState.snapshot.root);
        }

        // Remove duplicates (by label)
        const seen = new Set<string>();
        breadcrumbs = breadcrumbs.filter(b => {
            if (seen.has(b.label)) return false;
            seen.add(b.label);
            return true;
        });
        this._breadcrumbs$.next(breadcrumbs);
    }

    /** Returns the deepest route-data `breadcrumb` label found in the activated route tree. */
    private getLeafRouteBreadcrumb(root: ActivatedRouteSnapshot): string | null {
        let label: string | null = null;
        let current: ActivatedRouteSnapshot | null = root;
        while (current) {
            if (current.data?.['breadcrumb']) {
                label = String(current.data['breadcrumb']);
            }
            current = current.firstChild;
        }
        return label;
    }

    private buildRouteBreadcrumbs(root: ActivatedRouteSnapshot): Breadcrumb[] {
        const breadcrumbs: Breadcrumb[] = [];
        const segments: string[] = [];
        let current: ActivatedRouteSnapshot | null = root;

        while (current) {
            const currentSegments = current.url?.map((segment) => segment.path).filter(Boolean) ?? [];
            if (currentSegments.length > 0) {
                segments.push(...currentSegments);
            }

            const label = current.data?.['breadcrumb'];
            if (label) {
                breadcrumbs.push({
                    label: String(label),
                    url: segments.length > 0 ? '/' + segments.join('/') : undefined
                });
            }

            current = current.firstChild;
        }

        return breadcrumbs;
    }

    // Walks the activated route tree from root to leaf, collecting nodes and their url segments
    private collectBreadcrumbNodesAndSegments(root: ActivatedRouteSnapshot) {
        const breadcrumbNodes: { node: ActivatedRouteSnapshot, segments: string[] }[] = [];
        const urlSegments: string[] = [];
        let current: ActivatedRouteSnapshot | null = root;
        while (current) {
            const segments = current.url ? current.url.map(s => s.path) : [];
            breadcrumbNodes.push({ node: current, segments });
            urlSegments.push(...segments);
            current = current.firstChild;
        }
        return { breadcrumbNodes, urlSegments };
    }

    // No longer need addBreadcrumb or buildFullPath

    // Handle breadcrumb click
    onBreadcrumbClick(item: Breadcrumb, event: MouseEvent) {
        // Expand sidebar menu for the path up to the last menu item (not the form itself)
        if (this.appMenu) {
            const breadcrumbs = this._breadcrumbs$.value || [];
            // If the last breadcrumb is a form (not in the menu), use the path up to the previous breadcrumb
            let labels = breadcrumbs.map(b => b.label);
            if (breadcrumbs.length > 1 && labels[labels.length - 1].toLowerCase().includes('form')) {
                labels = labels.slice(0, -1);
            }
            this.appMenu.expandMenuByLabelPath(labels);
            // Ensure sidebar is open
            if (this.layoutService) {
                const isDesktop = this.layoutService.isDesktop();
                this.layoutService.layoutState.update((val) => ({
                    ...val,
                    sidebarActive: true,
                    staticMenuDesktopInactive: isDesktop ? false : val.staticMenuDesktopInactive,
                    staticMenuMobileActive: !isDesktop ? true : val.staticMenuMobileActive
                }));
            }
        }
        // Only prevent default if there is no URL (non-clickable container)
        if (!item.url) {
            event.preventDefault();
        }
    }
}
