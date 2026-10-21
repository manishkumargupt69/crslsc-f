import { Component, ElementRef, inject, OnInit, ViewChild, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MenuItem } from 'primeng/api';
import { AppMenuitem } from './app.menuitem';
import { RoleManagementService, Component as RoleComponent } from '@/shared/services/role-management.service';
import { ContextService } from '@/shared/services/context.service';
import { LayoutService } from '@/layout/service/layout.service';
import { SidebarNavigationRetryService } from '@/layout/service/sidebar-navigation-retry.service';
import { getSidebarMenuTree } from './print-sidebar-menu';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
    selector: 'app-menu, [app-menu]',
    standalone: true,
    imports: [CommonModule, AppMenuitem, RouterModule, FormsModule],
    template: `
    <div class="search-container">
        <input type="text"
               [placeholder]="t('placeholder.searchMenu', 'Search menu... (Ctrl+K)')"
               [(ngModel)]="searchTerm"
               appendTo="body"
               (input)="onSearchChange()"
               (keydown)="onKeyDown($event)"
               class="search-input" />

        <ul *ngIf="searchResults && searchResults.length"
            class="search-results">
            <li *ngFor="let res of searchResults; let i = index"
                (click)="navigateToResult(res)"
                [class.active]="i === focusedIndex"
                class="search-item">
                {{ res.componentName }}
            </li>
        </ul>
    </div>

    <ul class="layout-menu" #menuContainer>
        <ng-container *ngFor="let item of model; let i = index">
            <li app-menuitem *ngIf="!item.separator"
                [item]="item"
                [index]="i"
                [root]="true">
            </li>       
            <li *ngIf="item.separator" class="menu-separator"></li>
        </ng-container>
    </ul>
    `,
    styles: [`
        .search-container {
            padding: 0.4rem 0.6rem;
            width: 100%;
            max-width: 320px; /* responsive limit */
            position: sticky;
            top: 0;
            z-index: 30;
            background: var(--menu-bg, #1e293b); /* matches sidebar color to prevent transparency issue */
        }

        /* INPUT FIELD */
        .search-input {
            width: 100%;
            padding: 0.35rem 0.75rem; /* reduced vertical padding to match table search box */
            font-size: 14px;
            background: var(--menuitem-hover-bg, rgba(255, 255, 255, 0.05));
            color: var(--menuitem-text-color, rgba(255, 255, 255, 0.87));
            border: 1px solid var(--inline-menu-border-color, rgba(255, 255, 255, 0.2));
            border-radius: 6px;
            outline: none;
            transition: all .2s ease;
        }

        .search-input::placeholder {
            color: var(--root-menuitem-text-color, rgba(255, 255, 255, 0.6));
        }

        .search-input:focus {
            background: var(--active-menuitem-bg, rgba(255, 255, 255, 0.1));
            border-color: var(--active-menuitem-text-color, rgba(255, 255, 255, 0.4));
            box-shadow: 0 0 0 1px var(--active-menuitem-text-color, rgba(255, 255, 255, 0.1));
        }

        /* SEARCH DROPDOWN LIST */
        .search-results {
            list-style: none;
            margin: 0.35rem 0 0 0;
            padding: 0.35rem;
            max-height: 250px;
            overflow-y: auto;
            background: var(--menu-bg, #1e293b); /* dynamic theme matching sidebar */
            border: 1px solid var(--inline-menu-border-color, rgba(255, 255, 255, 0.15)); /* to separate from menu */
            border-radius: 6px;
            box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -2px rgba(0, 0, 0, 0.3); /* strong shadow for depth */
            z-index: 40;
            position: absolute;
            width: calc(100% - 1.2rem); /* match padding */
            left: 0.6rem;
        }

        /* EACH ITEM */
        .search-item {
            padding: 0.5rem 0.75rem;
            cursor: pointer;
            border-bottom: 1px solid var(--inline-menu-border-color, rgba(255, 255, 255, 0.05));
            color: var(--menuitem-text-color, rgba(255, 255, 255, 0.87));
            white-space: normal;  /* MULTILINE text allowed */
            overflow: visible;    /* No hiding */
            text-overflow: unset; /* No ... */
            word-wrap: break-word; /* Long words bhi wrap ho jayenge */
            border-radius: 4px;
            transition: background-color 0.2s, color 0.2s;
        }
        .search-item:hover, .search-item.active {
            background: var(--menuitem-hover-bg, rgba(255, 255, 255, 0.1));
            color: var(--active-menuitem-text-color, rgba(255, 255, 255, 0.87));
        }

        .search-item:last-child {
            border-bottom: none;
        }

        /* RESPONSIVENESS */
        @media (max-width: 480px) {
            .search-container {
                max-width: 100%;
            }
        }
    `]
})

export class AppMenu implements OnInit {
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);

    searchTerm: string = '';
    searchResults: any[] = [];
    focusedIndex: number = -1;
    private flatMenuItems: any[] = [];

    @HostListener('document:keydown', ['$event'])
    handleKeyboardEvent(event: KeyboardEvent) {
        if (event.ctrlKey && (event.key === 'k' || event.key === 'K')) {
            event.preventDefault();
            setTimeout(() => {
                const searchInput = this.el.nativeElement.querySelector('.search-input') as HTMLInputElement;
                if (searchInput) {
                    searchInput.focus();
                }
            });
        }
    }

    public onSearchChange() {
        this.focusedIndex = -1;
        const term = this.searchTerm?.trim()?.toLowerCase() || '';
        if (!term) {
            this.searchResults = [];
            return;
        }
        // Only consider items that have a defined componentName and a truthy routerLink
        this.searchResults = this.flatMenuItems
            .filter(item => item?.componentName && item?.routerLink && String(item?.componentName)?.toLowerCase()?.includes(term))
            .slice(0, 10);
    }

    public onKeyDown(event: KeyboardEvent) {
        if (!this.searchResults || !this.searchResults.length) return;

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            this.focusedIndex = (this.focusedIndex + 1) % this.searchResults.length;
            this.scrollToFocusedItem();
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            this.focusedIndex = this.focusedIndex <= 0 ? this.searchResults.length - 1 : this.focusedIndex - 1;
            this.scrollToFocusedItem();
        } else if (event.key === 'Enter') {
            event.preventDefault();
            if (this.focusedIndex >= 0 && this.focusedIndex < this.searchResults.length) {
                this.navigateToResult(this.searchResults[this.focusedIndex]);
            }
        }
    }

    private scrollToFocusedItem() {
        setTimeout(() => {
            const items = this.el.nativeElement.querySelectorAll('.search-item');
            if (items && items.length > this.focusedIndex && this.focusedIndex >= 0) {
                items[this.focusedIndex].scrollIntoView({ block: 'nearest' });
            }
        });
    }

    public async navigateToResult(result: any) {
        if (!result) return;
        this.contextService?.setContext?.(
            result.moduleName || '',
            result.componentName || ''
        );
        if (result.routerLink) {
            const recoveryUrl = this.router.serializeUrl(
                this.router.createUrlTree(result.routerLink, {
                    queryParams: result.queryParams || {}
                })
            );

            await this.sidebarNavigationRetryService.navigate(result.routerLink, {
                queryParams: result.queryParams || {}
            }, {
                label: result.componentName || result.labelPath,
                recoveryUrl
            });
        }
        this.searchTerm = '';
        this.searchResults = [];
        this.focusedIndex = -1;
        if (this.layoutService.isMobile()) {
            this.layoutService.layoutState.update(state => ({
                ...state,
                staticMenuMobileActive: false
            }));
        }
    }

    // Programmatically expand a menu item and all its parents by label path
    public expandMenuByLabelPath(labels: string[]): void {
        // Find the index path to the menu item by breadcrumb label path
        const indexPath: number[] = [];
        let lastMatchedItem: MenuItem | null = null;
        function findIndexPath(items: MenuItem[] | undefined, labels: string[], parentIndexes: number[]): boolean {
            if (!items || labels.length === 0) return false;
            for (let idx = 0; idx < items.length; idx++) {
                const item = items[idx];
                if (item.label === labels[0]) {
                    const currentIndexes = [...parentIndexes, idx];
                    lastMatchedItem = item;
                    if (labels.length === 1) {
                        indexPath.push(...currentIndexes);
                        return true;
                    }
                    if (item.items && findIndexPath(item.items, labels.slice(1), currentIndexes)) {
                        return true;
                    }
                }
            }
            return false;
        }
        // Reset all actives first
        const resetActive = (items: MenuItem[] | undefined) => {
            if (!items) return;
            for (const item of items) {
                (item as any).active = false;
                if (item.items) resetActive(item.items);
            }
        };
        const menuRoot = this.model[0]?.items || [];
        resetActive(menuRoot);
        findIndexPath(menuRoot, labels, []);
        // Reset menu state before expanding new path
        if (this.layoutService && this.layoutService.reset) {
            this.layoutService.reset();
        }
        // Emit menu state change events for each parent and the active item in the path
        // Prepend 0 to match the root key structure
        const fullIndexPath = [0, ...indexPath];
        for (let i = 0; i < fullIndexPath.length; i++) {
            const key = fullIndexPath.slice(0, i + 1).join('-');
            if (this.layoutService && this.layoutService.onMenuStateChange) {
                this.layoutService.onMenuStateChange({ key, routeEvent: true });
            }
        }
        if (!lastMatchedItem) {
        }
    }
    el: ElementRef = inject(ElementRef);
    @ViewChild('menuContainer') menuContainer!: ElementRef;

    model: MenuItem[] = [];

    constructor(
        private roleManagementService: RoleManagementService,
        private contextService: ContextService,
        public layoutService: LayoutService,
        private router: Router,
        private readonly sidebarNavigationRetryService: SidebarNavigationRetryService
    ) { }

    ngOnInit() {
        this.buildMenu();
        this.buildFlatMenuList();
        // Rebuild menu when access control changes
        this.roleManagementService.accessControl$.subscribe(() => {
            this.buildMenu();
        });

        // Rebuild menu when current role changes
        this.roleManagementService.currentRole$.subscribe(() => {
            this.buildMenu();
        });

        // Print sidebar menu structure for debugging
        const sidebarTree = getSidebarMenuTree(this.roleManagementService, this.contextService);
    }

    // Public method to manually rebuild menu (for testing)
    public rebuildMenu() {
        this.buildMenu();
    }

    private buildMenu() {
        const menuItems = this.generateAllMenus();
        this.model = [
            {
                label: '',
                icon: '',
                items: menuItems
            }
        ];
        this.logMenuStructure(this.model, 0);
        this.buildFlatMenuList();
    }

    // Build a flattened list of menu items (leaf nodes) with their label path and routing info
    private buildFlatMenuList() {
        this.flatMenuItems = [];
        const rootItems: any[] = this.model?.[0]?.items || [];
        const traverse = (items: any[], parentLabels: string[]) => {
            if (!items) return;
            items.forEach((it) => {
                const labels = [...parentLabels];
                if (it.label) labels.push(it.label);
                if (it.items && it.items.length) {
                    traverse(it.items, labels);
                } else {
                    // Only add leaf nodes that have a valid routerLink (skip routerLink === null)
                    if (it.routerLink) {
                        this.flatMenuItems.push({
                            labelPath: labels.join(' > '),
                            routerLink: it.routerLink,
                            queryParams: it.queryParams,
                            moduleName: it.moduleName,
                            componentName: it.componentName
                        });
                    }
                }
            }
            );
        };

        traverse(rootItems, []);
    }

    private logMenuStructure(items: MenuItem[], level: number) {
        const indent = '  '.repeat(level);
        items.forEach((item, index) => {
            if (item.items && item.items.length > 0) {
                this.logMenuStructure(item.items, level + 1);
            }
        });
    }

    private generateAllMenus(): MenuItem[] {
        const roleObject = this.roleManagementService.getCurrentRoleObject();
        if (!roleObject || !roleObject.roleComponent || !Array.isArray(roleObject.roleComponent)) {
            return [];
        }


        const allMenuItems: MenuItem[] = [];

        // Process modules for the current active role only
        roleObject.roleComponent.forEach((module: RoleComponent) => {
            if (module?.children && Array.isArray(module?.children)) {
                const menuItem = this.createModuleMenuItem(module);
                if (menuItem) {
                    allMenuItems?.push(menuItem);
                }
            }
        });

        return allMenuItems;
    }

    private createModuleMenuItem(module: RoleComponent): MenuItem | null {
        if (!module?.componentName) {
            return null;
        }

        const hasChildren = Array.isArray(module.children) && module.children.length > 0;
        if (hasChildren) {
            const moduleMenuItems: MenuItem[] = [];
            module.children?.forEach(subModule => {
                const menuItem = this.createSubModuleMenuItem(subModule, module.componentName);
                if (menuItem) {
                    moduleMenuItems?.push(menuItem);
                }
            });
            return {
                label: module.componentName,
                icon: (module?.icon && module.icon !== null) ? module?.icon : 'pi pi-fw pi-user',
                visible: module?.hasAccess || this.roleManagementService.hasModuleAccess(module?.componentName),
                items: moduleMenuItems,
                moduleName: module?.moduleName,
                componentName: module?.componentName,
                queryParams: {
                    moduleName: module?.moduleName,
                    componentName: module?.componentName
                },
                command: () => {
                    this.contextService.setContext(module?.moduleName || '', module?.componentName || '');
                }
            };
        } else {
            // No children: set routerLink only
            return {
                label: module.componentName,
                icon: (module?.icon && module.icon !== null) ? module?.icon : 'pi pi-fw pi-user',
                visible: module?.hasAccess || this.roleManagementService.hasModuleAccess(module?.componentName),
                routerLink: [module.routeLink],
                menuClick: true,
                moduleName: module?.moduleName,
                componentName: module?.componentName,
                queryParams: {
                    moduleName: module?.moduleName,
                    componentName: module?.componentName
                },
                command: () => {
                    this.contextService.setContext(module?.moduleName || '', module?.componentName || '');
                }
            };
        }
    }

    private createSubModuleMenuItem(subModule: RoleComponent, parentModuleName: string): MenuItem | null {
        if (!subModule?.componentName) {
            return null;
        }

        // Check if this sub-module has children
        const hasChildren = subModule?.children && Array.isArray(subModule?.children) && subModule.children.length > 0;
        // Check if this sub-module has a route
        const hasRoute = subModule?.routeLink && subModule.routeLink !== null;

        if (hasChildren) {
            // Sub-module has children - make it a container
            const menuItem: MenuItem = {
                label: subModule?.componentName,
                icon: (subModule?.icon && subModule.icon !== null) ? subModule.icon : 'pi pi-fw pi-user',
                visible: subModule?.hasAccess || this.roleManagementService.hasComponentAccess(subModule.moduleName || parentModuleName, subModule.componentName),
                items: [],
                moduleName: subModule?.moduleName,
                componentName: subModule?.componentName,
                queryParams: {
                    moduleName: subModule?.moduleName,
                    componentName: subModule?.componentName
                },
                command: () => {
                    // Set context when sub-module is accessed
                    this.contextService.setContext(subModule?.moduleName || '', subModule?.componentName || '');
                }
            };

            // Add child components as menu items
            subModule.children?.forEach(child => {
                const childMenuItem = this.createComponentMenuItem(child, subModule.moduleName || parentModuleName);
                if (childMenuItem) {
                    menuItem?.items!.push(childMenuItem);
                }
            });

            return menuItem;
        } else if (hasRoute) {
            // Sub-module has no children but has a route - make it clickable
            return {
                label: subModule.componentName,
                icon: (subModule?.icon && subModule.icon !== null) ? subModule.icon : 'pi pi-fw pi-user',
                routerLink: [subModule?.routeLink],
                visible: subModule?.hasAccess || this.roleManagementService.hasComponentAccess(subModule.moduleName || parentModuleName, subModule.componentName),
                menuClick: true,
                moduleName: subModule?.moduleName,
                componentName: subModule?.componentName,
                queryParams: {
                    moduleName: subModule?.moduleName,
                    componentName: subModule?.componentName
                },
                command: () => {
                    // Set context when sub-module is accessed
                    this.contextService.setContext(subModule?.moduleName || '', subModule?.componentName || '');
                }
            };
        } else {
            // Sub-module has no children and no route - show it as a non-clickable container
            // This provides organizational structure even when empty
            return {
                label: subModule.componentName,
                icon: (subModule?.icon && subModule.icon !== null) ? subModule.icon : 'pi pi-fw pi-user',
                visible: subModule?.hasAccess || this.roleManagementService.hasComponentAccess(subModule.moduleName || parentModuleName, subModule.componentName),
                items: [], // Empty items array
                moduleName: subModule?.moduleName,
                componentName: subModule?.componentName,
                queryParams: {
                    moduleName: subModule?.moduleName,
                    componentName: subModule?.componentName
                },
                command: () => {
                    // Set context when sub-module is accessed
                    this.contextService.setContext(subModule?.moduleName || '', subModule?.componentName || '');
                }
            };
        }
    }

    private createComponentMenuItem(component: RoleComponent, parentModuleName: string): MenuItem | null {
        if (!component?.componentName) {
            return null;
        }

        // Check if this component has children (Sub-Components)
        const hasChildren = component?.children && Array.isArray(component?.children) && component.children.length > 0;
        // Check if this component has a route
        const hasRoute = component?.routeLink && component.routeLink !== null;

        if (hasChildren) {
            // Component has children (Sub-Components) - make it a container
            const menuItem: MenuItem = {
                label: component.componentName,
                icon: (component?.icon && component.icon !== null) ? component.icon : 'pi pi-fw pi-user',
                visible: component?.hasAccess || this.roleManagementService.hasComponentAccess(component.moduleName || parentModuleName, component.componentName),
                items: [],
                moduleName: component?.moduleName,
                componentName: component?.componentName,
                queryParams: {
                    moduleName: component?.moduleName,
                    componentName: component?.componentName
                },
                command: () => {
                    // Set context when component is accessed
                    this.contextService.setContext(component?.moduleName || '', component?.componentName || '');
                }
            };

            // Add sub-components as menu items
            component.children?.forEach(subComponent => {
                const subComponentMenuItem = this.createSubComponentMenuItem(subComponent, component.moduleName || parentModuleName);
                if (subComponentMenuItem) {
                    menuItem?.items!.push(subComponentMenuItem);
                }
            });

            return menuItem;
        } else if (hasRoute) {
            // Component has no children but has a route - make it clickable
            const resolvedModule = component?.moduleName || parentModuleName;
            return {
                label: component.componentName,
                icon: (component?.icon && component.icon !== null) ? component.icon : 'pi pi-fw pi-user',
                routerLink: [component?.routeLink],
                visible: component?.hasAccess || this.roleManagementService.hasComponentAccess(resolvedModule, component.componentName),
                menuClick: true,
                moduleName: resolvedModule,
                componentName: component?.componentName,
                queryParams: {
                    moduleName: resolvedModule,
                    componentName: component?.componentName
                },
                command: () => {
                    // Set context when component is accessed
                    this.contextService.setContext(resolvedModule || '', component?.componentName || '');
                }
            };
        } else {
            // Component has no children and no route - show it as a non-clickable container
            // This provides organizational structure even when empty
            const resolvedModule = component?.moduleName || parentModuleName;
            return {
                label: component.componentName,
                icon: (component?.icon && component.icon !== null) ? component.icon : 'pi pi-fw pi-user',
                visible: component?.hasAccess || this.roleManagementService.hasComponentAccess(resolvedModule, component.componentName),
                items: [], // Empty items array
                moduleName: resolvedModule,
                componentName: component?.componentName,
                queryParams: {
                    moduleName: resolvedModule,
                    componentName: component?.componentName
                },
                command: () => {
                    // Set context when component is accessed
                    this.contextService.setContext(resolvedModule || '', component?.componentName || '');
                }
            };
        }
    }

    private createSubComponentMenuItem(subComponent: RoleComponent, parentModuleName: string): MenuItem | null {
        if (!subComponent?.componentName) {
            return null;
        }

        // Sub-components are the leaf nodes - make them clickable if they have a route
        const routePath = (subComponent?.routeLink && subComponent.routeLink !== null)
            ? subComponent.routeLink
            : '/dashboards/analytics';

        const resolvedModule = subComponent?.moduleName || parentModuleName;

        return {
            label: subComponent.componentName,
            icon: (subComponent?.icon && subComponent.icon !== null) ? subComponent.icon : 'pi pi-fw pi-user',
            routerLink: [routePath],
            visible: subComponent?.hasAccess || this.roleManagementService.hasComponentAccess(resolvedModule, subComponent.componentName),
            menuClick: true,
            moduleName: resolvedModule,
            componentName: subComponent?.componentName,
            queryParams: {
                moduleName: resolvedModule,
                componentName: subComponent?.componentName
            },
            command: () => {
                // Set context when sub-component is accessed
                this.contextService.setContext(resolvedModule || '', subComponent?.componentName || '');
            }
        };
    }
}
