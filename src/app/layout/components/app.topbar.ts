import { Component, ElementRef, effect, inject, viewChild, ViewChild, OnInit, OnDestroy, Signal, ChangeDetectorRef, HostListener, NgZone } from '@angular/core';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { StyleClassModule } from 'primeng/styleclass';
import { LayoutService } from '@/layout/service/layout.service';
import { Ripple } from 'primeng/ripple';
import { ButtonModule } from 'primeng/button';
import { MegaMenuModule } from 'primeng/megamenu';
import { AuthService } from '@/pages/auth/auth.service';
import { HttpClient } from '@angular/common/http';
import { OverlayPanelModule } from 'primeng/overlaypanel';
import { DropdownModule } from 'primeng/dropdown';
import { FormsModule } from '@angular/forms';
import { MegaMenuItem } from 'primeng/api';
import { firstValueFrom, Subscription, filter } from 'rxjs';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { TruncatePipe } from '@/shared/pipe/truncate.pipe';
import { TooltipModule } from 'primeng/tooltip';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { MasterDataService } from '@/pages/booking-request/services/master-data.service';
import { ProjectNameService } from '../../shared/services/project-name.service';
import { ActiveSessionsComponent } from './active-sessions/active-sessions.component';
import { environment } from 'src/environment/environment';
import { TranslationService } from '@/core/i18n/translation.service';
import { DEFAULT_LANGUAGE_CODE } from '@/core/i18n/default-language';
import { GlobalService } from '@/pages/masterData/global/global.service';
import { SessionContextService } from '@/core/session/session-context.service';

@Component({
    selector: '[app-topbar]',
    standalone: true,
    imports: [RouterModule, CommonModule, StyleClassModule, Ripple, ButtonModule, ButtonModule, MegaMenuModule, OverlayPanelModule, DropdownModule, FormsModule, BreadcrumbModule, TruncatePipe, TooltipModule, ActiveSessionsComponent],
    template: ` <div class="layout-topbar-start topbar-start-shell">
            <div class="topbar-start-left">
                <a class="flex justify-center align-center" [routerLink]="[dashboardUrl]">
                    <span class="flex justify-center align-center w-[34px] h-[34px] rounded-[50%] overflow-hidden bg-white">
                        <img src="images/csrlsc-image/favicon.png" alt="CSRLSC Design Logo" class="w-full h-full object-contain scale-75" />
                    </span>
 
                </a>
                <a #menuButton class="layout-menu-button" (click)="onMenuButtonClick()" [attr.aria-label]="'Toggle Navigation Menu'">
                    <i class="pi pi-chevron-right desktop-menu-icon"></i>
                    <i class="pi mobile-menu-icon" [ngClass]="isMobileSidebarActive() ? 'pi-times' : 'pi-bars'"></i>
                </a>
            </div>

            <div class="topbar-start-right">
                <button class="app-config-button app-config-mobile-button" (click)="toggleConfigSidebar()" aria-label="Settings">
                    <i class="pi pi-cog"></i>
                </button>

                <a #mobileUserButton class="layout-topbar-mobile-button topbar-mobile-user-button" (click)="toggleUserMenu($event)" aria-label="User Profile">
                    <i class="pi pi-user"></i>
                </a>
            </div>
        </div>

        <div class="layout-topbar-center topbar-center-shell">
            <div class="topbar-datetime" aria-label="Current date and time">
                <span class="topbar-datetime__date" dir="ltr">{{ currentDate }}</span>
                <span class="topbar-datetime__time" dir="ltr">{{ currentTime }}</span>
            </div>
        </div>

        <div class="layout-topbar-end">
            <div class="layout-topbar-actions-start">
                <ul class="layout-topbar-items">
                </ul>
            </div>

            <div class="layout-topbar-actions-end">
                <ul class="layout-topbar-items">
                    <li ngi>
                        <marquee *ngIf="selectedCompany?.length" class="selected-company" [pTooltip]="tr('label.company', 'Company')" style="font-weight: 500; display: flex; align-items: center; font-size: 1rem">
                            <i class="pi pi-building" style="font-size: 0.7rem;">&nbsp;&nbsp;</i>{{ selectedCompany }}
                        </marquee>
                        <span class="selected-company" [pTooltip]="tr('label.userName', 'User Name')" style="font-size: 0.8rem">
                            <i class="pi pi-users" style="font-size: 0.7rem;">&nbsp;&nbsp;</i>{{ userName }}
                        </span>
                    </li>
                    <li>
                        <button class="app-config-button" (click)="toggleConfigSidebar()">
                            <i class="pi pi-cog"></i>
                        </button>
                    </li>
                
                    <li>
                        <!-- Client Logo Trigger -->
                        <a #desktopUserTrigger *ngIf="hasClientLogo" (click)="toggleUserMenu($event)" style="width: auto; border-radius: var(--app-radius-md); background-color: var(--topbar-bg); display: flex; align-items: center; justify-content: center;" class="cursor-pointer">
                            <img [src]="clientLogoUrl" crossorigin="anonymous" loading="lazy" (load)="onLogoImageLoad()" (error)="onLogoImageError()" alt="client-logo" class="w-fill max-w-[100px] h-full object-contain rounded-md cursor-pointer" />
                        </a>

                        <!-- Generic User Icon Trigger (Fallback when no client logo) -->
                        <a #desktopUserTrigger *ngIf="!hasClientLogo" (click)="toggleUserMenu($event)" class="cursor-pointer">
                            <i class="pi pi-user" style="font-size: 1.5rem;"></i>
                        </a>
                    </li>
                </ul>
            </div>
        </div>

        <!-- Backdrop for mobile user menu -->
        <div *ngIf="isUserMenuOpen" class="topbar-user-menu-backdrop" (click)="closeUserMenu()"></div>

        <!-- Unified User Menu Dropdown (Desktop & Mobile) -->
        <div #userMenuDropdown class="topbar-user-menu-dropdown animate-scalein" [class.hidden]="!isUserMenuOpen">
            <!-- Mobile User Info Header -->
            <div *ngIf="isMobileView()" class="user-menu-mobile-header px-4 py-3 border-b flex items-center gap-3">
                <div class="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold flex-shrink-0">
                    <i class="pi pi-user text-base"></i>
                </div>
                <div class="min-w-0 flex-1">
                    <div class="font-semibold text-sm truncate text-gray-800">{{ userName || tr('common.user', 'User') }}</div>
                    <div *ngIf="clientName?.length" class="text-xs text-gray-500 truncate flex items-center gap-1 mt-0.5">
                        <i class="pi pi-building text-xs"></i>
                        <span>{{ clientName }}</span>
                    </div>
                </div>
            </div>

            <ul class="list-none p-0 m-0">

                                <!-- Language Dropdown -->
                                <li>
                                    <button type="button" class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2 dropdown-menu-item">
                                        <span class="menu-icon-badge icon-lang mr-2">
                                            <i class="pi pi-globe"></i>
                                        </span>
                                        <span>{{ tr('languageTheme.language', 'Language') }}</span>
                                        <span #langTarget class="ml-auto flex items-center" (click)="langOverlay.toggle($event)">
                                            <span class="fi fi-{{ selectedLanguage?.flag }} mr-2"></span>
                                            {{ selectedLanguage?.name }}
                                        </span>
                                    </button>

                                    <p-overlayPanel #langOverlay [showCloseIcon]="false" appendTo="body" [style]="{ minWidth: '200px', maxWidth: '250px' }" styleClass="custom-language-panel">
                                        <div class="w-48 max-h-60 overflow-y-auto py-2">
                                            <div
                                                *ngFor="let lang of quickCode"
                                                class="flex items-center gap-2 px-3 py-2 transition-all duration-150"
                                                [ngClass]="{
                                                    'bg-gray-100 text-primary font-semibold': selectedLanguage?.code === lang.code,
                                                    'hover:bg-gray-50 cursor-pointer': selectedLanguage?.code !== lang.code
                                                }"
                                                (click)="selectLanguage(lang); langOverlay.hide()"
                                            >
                                                <span class="fi fi-{{ lang.flag }}"></span>
                                                <span>{{ lang.name }}</span>
                                                <i *ngIf="selectedLanguage?.code === lang.code" class="pi pi-check-circle text-green-500 ml-auto text-lg"></i>
                                            </div>
                                        </div>
                                    </p-overlayPanel>
                                </li>

                                <!-- Financial Year Dropdown -->
                                <li>
                                    <button type="button" class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2 dropdown-menu-item" (click)="fyOverlay.toggle($event)">
                                        <span class="menu-icon-badge icon-fy mr-2">
                                            <i class="pi pi-calendar"></i>
                                        </span>
                                        <span>{{ tr('navbar.financialYear', 'Financial Year') }}</span>
                                        <span class="ml-auto">{{ selectedYear }}</span>
                                    </button>

                                    <p-overlayPanel #fyOverlay appendTo="body" [style]="{ minWidth: '200px', maxWidth: '250px' }">
                                        <div class="w-48 max-h-60 overflow-y-auto py-2">
                                            <div
                                                *ngFor="let y of year"
                                                class="flex items-center gap-2 px-3 py-2 transition-all duration-150"
                                                [ngClass]="{
                                                    'bg-gray-100 text-primary font-semibold': selectedYear === y.code,
                                                    'hover:bg-gray-50 cursor-pointer': selectedYear !== y.code
                                                }"
                                                (click)="selectYear(y); fyOverlay.hide()"
                                            >
                                                <span>{{ y.label }}</span>
                                                <i *ngIf="selectedYear === y.code" class="pi pi-check-circle text-green-500 ml-auto text-lg"></i>
                                            </div>
                                        </div>
                                    </p-overlayPanel>
                                </li>

                                <!-- Company Dropdown -->
                                <li *ngIf="company.length">
                                    <button type="button" class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2 dropdown-menu-item" (click)="companyOverlay.toggle($event)">
                                        <span class="menu-icon-badge icon-company mr-2">
                                            <i class="pi pi-briefcase"></i>
                                        </span>
                                        <span>{{ tr('navbar.company', 'Company') }}</span>
                                        <span class="ml-auto" [pTooltip]="selectedCompany" tooltipPosition="top" tooltipStyleClass="company-tooltip">
                                            {{ selectedCompany | truncate: 15 : '...' }}
                                        </span>
                                    </button>

                                    <p-overlayPanel *ngIf="company.length" #companyOverlay appendTo="body" [style]="{ minWidth: '260px', maxWidth: '300px' }">
                                        <div class="w-full py-2">

                                            <!-- Header row -->
                                            <div class="px-2 font-semibold text-base mb-2 flex border-b pb-2">
                                                <div class="flex-1">{{ tr('navbar.company', 'Company') }}</div>
                                                <div class="w-[90px] text-center text-sm">
                                                    {{ tr('common.setDefault', 'Set default') }}
                                                </div>
                                            </div>

                                            <div
                                                *ngFor="let c of company"
                                                class="flex items-stretch gap-2 px-3 py-2 transition-all duration-150"
                                                [ngClass]="{
                                                    'opacity-50 cursor-not-allowed': isDefaultCompanyUpdating,
                                                    'hover:bg-gray-50': !isDefaultCompanyUpdating
                                                }">

                                                <!-- Company name — click to select/switch -->
                                                <div
                                                    class="flex-1 flex items-center rounded px-2 py-1"
                                                    [ngClass]="{
                                                        'bg-gray-100 text-primary font-semibold': selectedCompany === c.company?.name,
                                                        'cursor-pointer': !isDefaultCompanyUpdating,
                                                        'cursor-not-allowed': isDefaultCompanyUpdating
                                                    }"
                                                    (click)="!isDefaultCompanyUpdating && onCompanySelect(c); companyOverlay.hide()">
                                                    <span>{{ c.company?.name }}</span>
                                                    <i *ngIf="selectedCompany === c.company?.name && !isDefaultCompanyUpdating"
                                                       class="pi pi-check-circle text-green-500 ml-2 text-lg"></i>
                                                    <i *ngIf="selectedCompany === c.company?.name && isDefaultCompanyUpdating"
                                                       class="pi pi-spinner pi-spin ml-2 text-lg"></i>
                                                </div>

                                                <!-- Default checkbox -->
                                                <div class="w-[90px] flex justify-center items-center">
                                                    <input
                                                        type="checkbox"
                                                        class="round-checkbox"
                                                        [checked]="defaultCompanyId === c.companyId"
                                                        [disabled]="isDefaultCompanyUpdating"
                                                        (click)="$event.stopPropagation()"
                                                        (change)="onDefaultCompanyChange(c)" />
                                                    <i *ngIf="isDefaultCompanyUpdating && defaultCompanyId === c.companyId"
                                                       class="pi pi-spinner pi-spin ml-1 text-sm"></i>
                                                </div>
                                            </div>

                                        </div>
                                    </p-overlayPanel>
                                </li>

                                <!-- Branch Dropdown -->
                                <li *ngIf="branch.length">
                                    <button type="button" class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2 dropdown-menu-item" (click)="branchOverlay.toggle($event)">
                                        <span class="menu-icon-badge icon-branch mr-2">
                                            <i class="pi pi-map-marker"></i>
                                        </span>
                                        <span>{{ tr('navbar.branch', 'Branch') }}</span>
                                        <span class="ml-auto" [pTooltip]="selectedBranch" tooltipPosition="top" tooltipStyleClass="branch-tooltip">
                                            {{ selectedBranch | truncate: 15 : '...' }}
                                        </span>
                                    </button>

                                    <p-overlayPanel *ngIf="branch.length" #branchOverlay appendTo="body"
                                        [style]="{ minWidth: '300px', maxWidth: '340px' }"
                                        (onShow)="branchSearchQuery = ''">

                                        <div class="w-full py-2">

                                            <!-- Header row -->
                                            <div class="px-2 font-semibold text-base mb-2 flex border-b pb-2">
                                                <div class="flex-1">{{ tr('navbar.branch', 'Branch') }}</div>
                                                <div class="w-[90px] text-center text-sm">
                                                    {{ tr('common.setDefault', 'Set default') }}
                                                </div>
                                            </div>

                                            <!-- Local search input -->
                                            <div class="px-3 mb-2">
                                                <div class="flex items-center border border-gray-300 rounded-md px-2 py-1 gap-2 bg-white focus-within:border-blue-400 transition-colors">
                                                    <i class="pi pi-search text-gray-400 text-sm flex-shrink-0"></i>
                                                    <input
                                                        type="text"
                                                        [(ngModel)]="branchSearchQuery"
                                                        [placeholder]="tr('placeholder.searchBranch', 'Search branch...')"
                                                        class="w-full border-none outline-none text-sm bg-transparent"
                                                        autocomplete="off" />
                                                    <i *ngIf="branchSearchQuery"
                                                       class="pi pi-times text-gray-400 text-xs cursor-pointer flex-shrink-0"
                                                       (click)="branchSearchQuery = ''"></i>
                                                </div>
                                            </div>

                                            <!-- Filtered branch list with default checkbox -->
                                            <div class="max-h-48 overflow-y-auto">
                                                <ng-container *ngFor="let b of filteredBranches">
                                                    <div
                                                        class="flex items-stretch gap-2 px-3 py-2 transition-all duration-150"
                                                        [ngClass]="{
                                                            'opacity-50 cursor-not-allowed': isDefaultBranchUpdating,
                                                            'hover:bg-gray-50': !isDefaultBranchUpdating
                                                        }">

                                                        <!-- Branch code — click to select -->
                                                        <div
                                                            class="flex-1 flex items-center rounded px-2 py-1"
                                                            [ngClass]="{
                                                                'bg-gray-100 text-primary font-semibold': selectedBranch === b.branch?.branchCode,
                                                                'cursor-pointer': !isDefaultBranchUpdating,
                                                                'cursor-not-allowed': isDefaultBranchUpdating
                                                            }"
                                                            (click)="!isDefaultBranchUpdating && onBranchSelect(b.branch?.branchCode, b.branchId); branchOverlay.hide()">
                                                            <span>{{ b.branch?.branchCode }}</span>
                                                            <i *ngIf="selectedBranch === b.branch?.branchCode && !isDefaultBranchUpdating"
                                                               class="pi pi-check-circle text-green-500 ml-2 text-lg"></i>
                                                            <i *ngIf="selectedBranch === b.branch?.branchCode && isDefaultBranchUpdating"
                                                               class="pi pi-spinner pi-spin ml-2 text-lg"></i>
                                                        </div>

                                                        <!-- Default checkbox -->
                                                        <div class="w-[90px] flex justify-center items-center">
                                                            <input
                                                                type="checkbox"
                                                                class="round-checkbox"
                                                                [checked]="defaultBranchId === b.branchId"
                                                                [disabled]="isDefaultBranchUpdating"
                                                                (click)="$event.stopPropagation()"
                                                                (change)="onDefaultBranchChange(b)" />
                                                            <i *ngIf="isDefaultBranchUpdating && defaultBranchId === b.branchId"
                                                               class="pi pi-spinner pi-spin ml-1 text-sm"></i>
                                                        </div>
                                                    </div>
                                                </ng-container>

                                                <!-- No results message -->
                                                <div *ngIf="filteredBranches.length === 0"
                                                     class="px-4 py-3 text-sm text-gray-400 text-center">
                                                    {{ tr('common.noResults', 'No branches found') }}
                                                </div>
                                            </div>

                                        </div>
                                    </p-overlayPanel>
                                </li>

                                <!-- Custom Role Dropdown -->
                                <li>
                                    <button type="button" class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2 dropdown-menu-item" (click)="roleDropdown.toggle($event)">
                                        <span class="menu-icon-badge icon-role mr-2">
                                            <i class="pi pi-user"></i>
                                        </span>
                                        <span>{{ tr('label.role', 'Role') }}</span>
                                        <span class="ml-auto">{{ currentRole || tr('common.selectRole', 'Select Role') }}</span>
                                        <i *ngIf="isRoleSwitching" class="pi pi-spinner pi-spin ml-2"></i>
                                    </button>

                                    <p-overlayPanel #roleDropdown appendTo="body" [style]="{ minWidth: '250px', maxWidth: '300px' }">
                                        <div class="w-56 max-h-60 overflow-y-auto py-2">
                                            <div class="px-2 font-semibold text-base mb-2 flex">
                                                <div class="flex-1">{{ tr('common.switchRole', 'Switch role') }}</div>
                                                <div class="w-[90px] text-center">{{ tr('common.setDefault', 'Set default') }}</div>
                                            </div>

                                            <div
                                                *ngFor="let role of availableRoles"
                                                class="flex items-stretch gap-2 px-3 py-2 transition-all duration-150"
                                                [ngClass]="{
                                                    'hover:bg-gray-50': currentRole !== role.roleName,
                                                    'opacity-50 cursor-not-allowed': isRoleSwitching || isDefaultRoleUpdating,
                                                    'cursor-pointer': !(isRoleSwitching || isDefaultRoleUpdating)
                                                }"
                                                (click)="!isRoleSwitching && selectRole(role.roleName); roleDropdown.hide()"
                                                [title]="currentRole === role.roleName ? tr('common.currentlyActiveRole', 'Currently active role') : tr('common.clickToSwitchRole', 'Click to switch role')"
                                            >
                                                <div
                                                    class="flex-1 flex items-center rounded px-2 py-1"
                                                    [ngClass]="{
                                                        'bg-gray-100 text-primary font-semibold': currentRole === role.roleName
                                                    }"
                                                >
                                                    <span>{{ role.roleName }}</span>
                                                    <i *ngIf="currentRole === role.roleName && !isRoleSwitching" class="pi pi-check-circle text-green-500 ml-2 text-lg"></i>
                                                    <i *ngIf="currentRole === role.roleName && isRoleSwitching" class="pi pi-spinner pi-spin ml-2 text-lg"></i>
                                                    <i *ngIf="currentRole !== role.roleName" class="pi pi-exchange text-gray-400 ml-2 text-sm" [title]="tr('common.clickToSwitchThisRole', 'Click to switch to this role')"></i>
                                                </div>

                                                <div class="w-[90px] flex justify-center items-center">
                                                    <input type="checkbox" class="round-checkbox" [checked]="isRoleDefault(role.roleName)" [disabled]="isDefaultRoleUpdating" (click)="$event.stopPropagation()" (change)="onDefaultRoleChange(role)" />
                                                    <i *ngIf="isDefaultRoleUpdating && isRoleDefault(role.roleName)" class="pi pi-spinner pi-spin ml-1"></i>
                                                </div>
                                            </div>
                                        </div>
                                    </p-overlayPanel>
                                </li>

                                <!-- Active Sessions -->
                                <li>
                                    <button type="button" class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2 dropdown-menu-item" (click)="sessionsOverlay.toggle($event)">
                                        <span class="menu-icon-badge icon-session mr-2">
                                            <i class="pi pi-desktop"></i>
                                        </span>
                                        <span>{{ tr('navbar.activeSessions', 'Active Sessions') }}</span>
                                        <span class="ml-auto">{{ tr('common.manage', 'Manage') }}</span>
                                    </button>

                                    <p-overlayPanel #sessionsOverlay appendTo="body" [style]="{ minWidth: '360px', maxWidth: '420px' }" (onShow)="activeSessionsComponent.loadSessions(true)">
                                        <app-active-sessions #activeSessionsComponent (closePanel)="sessionsOverlay.hide()"></app-active-sessions>
                                    </p-overlayPanel>
                                </li>

                                <!-- Switch User -->
                                <li *ngIf="isCurrentUserInSwitchList">
                                    <button type="button" class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2 dropdown-menu-item" (click)="switchUserOverlay.toggle($event)">
                                        <span class="menu-icon-badge icon-switch mr-2">
                                            <i class="pi pi-sync"></i>
                                        </span>
                                        <span>{{ tr('navbar.switchUser', 'Switch Client') }}</span>
                                        <span class="ml-auto text-xs opacity-60">{{ loggedInUserId | truncate: 18 : '...' }}</span>
                                        <i *ngIf="isSwitchingUser" class="pi pi-spinner pi-spin ml-2"></i>
                                    </button>

                                    <p-overlayPanel #switchUserOverlay appendTo="body" [style]="{ minWidth: '300px', maxWidth: '360px' }">
                                        <div class="w-full py-2">
                                            <div class="px-3 font-semibold text-base mb-2 border-b pb-2">
                                                {{ tr('common.switchUser', 'Switch Client') }}
                                            </div>

                                            <div
                                                *ngFor="let u of switchUserList"
                                                class="flex items-center gap-2 px-3 py-2 transition-all duration-150"
                                                [ngClass]="{
                                                    'bg-gray-100 text-primary font-semibold': loggedInUserId === u.id,
                                                    'hover:bg-gray-50 cursor-pointer': loggedInUserId !== u.id,
                                                    'opacity-50 cursor-not-allowed': isSwitchingUser
                                                }"
                                                (click)="!isSwitchingUser && loggedInUserId !== u.id && switchUser(u); switchUserOverlay.hide()"
                                                [title]="loggedInUserId === u.id
                                                    ? tr('common.currentlyLoggedIn', 'Currently logged in')
                                                    : tr('common.clickToSwitchUser', 'Click to switch to this user')"
                                            >
                                                <i class="pi pi-user text-gray-500 text-sm flex-shrink-0"></i>
                                                <span class="flex-1 text-sm truncate">{{ u.id }}</span>
                                                <i *ngIf="loggedInUserId === u.id && !isSwitchingUser" class="pi pi-check-circle text-green-500 flex-shrink-0 text-lg"></i>
                                                <i *ngIf="loggedInUserId === u.id && isSwitchingUser" class="pi pi-spinner pi-spin flex-shrink-0 text-lg"></i>
                                                <i *ngIf="loggedInUserId !== u.id" class="pi pi-exchange text-gray-400 flex-shrink-0 text-sm"></i>
                                            </div>
                                        </div>
                                    </p-overlayPanel>
                                </li>

                                <!-- Divider before destructive actions -->
                                <li class="dropdown-divider"></li>

                                <!-- Reset Password Button -->
                                <li>
                                    <button class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2 dropdown-menu-item" pRipple (click)="router.navigate(['/auth/reset-password']); closeUserMenu()">
                                        <span class="menu-icon-badge icon-reset mr-2">
                                            <i class="pi pi-key"></i>
                                        </span>
                                        <span>{{ tr('newPassword.resetPassword', 'Reset Password') }}</span>
                                    </button>
                                </li>

                                <!-- Reset MPIN Button -->
                                <li>
                                    <button
                                        class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2 dropdown-menu-item"
                                        pRipple
                                        (click)="navigateToResetMpin()">
                                        <span class="menu-icon-badge icon-mpin mr-2">
                                            <i class="pi pi-shield"></i>
                                        </span>
                                        <span>{{ tr('newPassword.resetMpin', 'Reset MPIN') }}</span>
                                    </button>
                                </li>

                                <!-- Divider before logout -->
                                <li class="dropdown-divider" style="margin: 2px 5px;"></li>

                                <!-- Logout Button - LAST item -->
                                <li>
                                    <button class="w-full text-left p-link cursor-pointer flex items-center px-4 py-2 logout-btn" (click)="logout()" pRipple>
                                        <span class="menu-icon-badge icon-logout mr-2">
                                            <i class="pi pi-power-off"></i>
                                        </span>
                                        <span>{{ tr('dialogs.logout', 'Logout') }}</span>
                                    </button>
                                </li>

                            </ul>
        </div>`,
    host: {
        class: 'layout-topbar'
    },
    styles: `
        :host ::ng-deep .p-overlaybadge .p-badge {
            outline-width: 0px;
        }

        /* ── Icon badges for dropdown items ── */
        .menu-icon-badge {
            width: 28px;
            height: 28px;
            border-radius: 7px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            font-size: 13px;
            transition: transform 0.15s ease;
        }
        .dropdown-menu-item:hover .menu-icon-badge {
            transform: scale(1.1);
        }

        .icon-lang    { background: #E6F1FB; color: #185FA5; }
        .icon-fy      { background: #EAF3DE; color: #3B6D11; }
        .icon-company { background: #FAEEDA; color: #854F0B; }
        .icon-branch  { background: #EEEDFE; color: #534AB7; }
        .icon-role    { background: #E1F5EE; color: #0F6E56; }
        .icon-session { background: #FBEAF0; color: #993556; }
        .icon-switch  { background: #FAECE7; color: #993C1D; }
        .icon-reset   { background: #FAEEDA; color: #854F0B; }
        .icon-mpin    { background: #EAF3DE; color: #3B6D11; }
        .icon-logout  { background: #8B1A1A; color: #ffffff; }

        /* Divider */
        .dropdown-divider {
            height: 1px;
            background: #e5e7eb;
            margin: 2px 5px;
        }

        /* Logout button row - light maroon bg + text, no hover change */
        .logout-btn {
            color: #aa2727 !important;
            font-weight: 500;
            background: #FFF0F0 !important;
            border-radius: 8px !important;
            margin: 3px 5px !important;
            width: calc(100% - 10px) !important;
            padding: 5px 8px !important;
            justify-content: center !important;
        }
        .logout-btn:hover {
            background: #FFF0F0 !important;
        }

        /* ── rest of original styles below ── */
        .topbar-start-shell {
            padding-left: 0.5rem;
        }
        .topbar-logo-link {
            cursor: pointer;
            min-width: 0;
            gap: 0.5rem;
        }
        .topbar-logo-badge {
            display: inline-block;
            width: 34px;
            height: 34px;
            border-radius: 50%;
            overflow: hidden;
            vertical-align: middle;
            background: #fff;
            flex-shrink: 0;
        }
        .topbar-logo-image {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
        }
        .topbar-project-name {
            display: inline;
            vertical-align: middle;
            margin: 0;
            white-space: nowrap;
        }
        .topbar-center-shell {
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 0;
            padding: 0 0.75rem 0 2rem;
        }
        .topbar-datetime {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            justify-content: center;
            gap: 0.05rem;
            min-width: 0;
            color: var(--topbar-item-text-color);
            line-height: 1.1;
        }
        .topbar-datetime__date,
        .topbar-datetime__time {
            display: block;
            white-space: nowrap;
            font-weight: 700;
            letter-spacing: 0.02em;
        }
        .topbar-datetime__date {
            font-size: 0.85rem;
        }
        .topbar-datetime__time {
            font-size: 0.78rem;
        }
        .layout-topbar-actions-end .selected-company {
            display: block;
            min-width: 0;
            white-space: nowrap;
        }
        .logo-hover img:hover {
            transform: scale(1.1);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        }
        .role-switcher {
            margin-right: 1rem;
        }
        .role-dropdown {
            background: var(--surface-card);
            border: 1px solid var(--surface-border);
            border-radius: 6px;
        }
        .admin-button,
        .manager-button,
        .master-button {
            margin-right: 0.5rem;
            padding: 0.5rem 1rem;
            border-radius: 6px;
            border: 1px solid var(--surface-border);
            background: var(--surface-card);
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 0.5rem;
            font-size: 0.875rem;
        }
        .admin-button {
            background: var(--red-50);
            border-color: var(--red-200);
            color: var(--red-700);
        }
        .manager-button {
            background: var(--blue-50);
            border-color: var(--blue-200);
            color: var(--blue-700);
        }
        .master-button {
            background: var(--green-50);
            border-color: var(--green-200);
            color: var(--green-700);
        }
        .round-checkbox {
            appearance: none;
            width: 18px;
            height: 18px;
            border-radius: 50%;
            border: 2px solid #888;
            background: #fff;
            outline: none;
            cursor: pointer;
            position: relative;
            transition: border-color 0.2s;
        }
        .round-checkbox:checked {
            background: #1976d2;
            border-color: #1976d2;
        }
        .round-checkbox:checked:after {
            content: '';
            display: block;
            width: 10px;
            height: 10px;
            border-radius: 50%;
            background: #fff;
            position: absolute;
            top: 3px;
            left: 3px;
        }
        /* ── Topbar Mobile Responsive Layout ── */
        .topbar-start-left {
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }

        .topbar-start-right {
            display: flex;
            align-items: center;
            gap: 0.35rem;
            margin-left: auto;
        }

        .desktop-menu-icon {
            display: inline-block;
        }

        .mobile-menu-icon {
            display: none !important;
        }

        .topbar-mobile-user-button {
            display: none !important;
        }

        .topbar-user-menu-backdrop {
            display: none;
        }

        .topbar-user-menu-dropdown {
            position: absolute;
            top: 3.4rem;
            right: 1.5rem;
            min-width: 20rem;
            padding: 0.5rem 0;
            transform-origin: top right;
            background: var(--surface-overlay);
            color: var(--text-color);
            border-radius: var(--border-radius);
            box-shadow:
                0 5px 5px -3px rgba(0, 0, 0, 0.2),
                0 8px 10px 1px rgba(0, 0, 0, 0.14),
                0 3px 14px 2px rgba(0, 0, 0, 0.12);
            border: 1px solid var(--surface-border);
            z-index: 1100;
        }

        @media (max-width: 991px) {
            .topbar-project-name {
                display: none !important;
            }

            .topbar-start-shell {
                width: 100% !important;
                display: flex !important;
                flex-direction: row !important;
                align-items: center !important;
                justify-content: space-between !important;
                padding: 0 0.75rem !important;
                height: 3.2rem !important;
            }

            .topbar-start-left {
                display: flex !important;
                align-items: center !important;
                gap: 0.5rem !important;
            }

            .topbar-start-right {
                display: flex !important;
                align-items: center !important;
                gap: 0.35rem !important;
                margin-left: auto !important;
            }

            .layout-topbar-logo {
                min-width: 0 !important;
                max-width: none !important;
            }

            .topbar-start-left .layout-menu-button {
                position: relative !important;
                top: auto !important;
                right: auto !important;
                margin-top: 0 !important;
                margin-left: 0.25rem !important;
                box-shadow: none !important;
                background-color: transparent !important;
                color: var(--topbar-item-text-color) !important;
                width: 2.25rem !important;
                height: 2.25rem !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                border-radius: 50% !important;
                cursor: pointer;

                &:hover {
                    background-color: var(--topbar-item-hover-bg) !important;
                }

                i {
                    transform: none !important;
                }
            }

            .desktop-menu-icon {
                display: none !important;
            }

            .mobile-menu-icon {
                display: inline-block !important;
                font-size: 1.25rem !important;
            }

            .topbar-mobile-user-button {
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                width: 2.25rem !important;
                height: 2.25rem !important;
                border-radius: 50% !important;
                cursor: pointer;
                color: var(--topbar-item-text-color) !important;
                background-color: transparent !important;
                margin-left: 0.25rem !important;

                &:hover {
                    background-color: var(--topbar-item-hover-bg) !important;
                }

                i {
                    font-size: 1.25rem !important;
                }
            }

            .topbar-user-menu-backdrop {
                display: block;
                position: fixed;
                top: 3.2rem;
                left: 0;
                right: 0;
                bottom: 0;
                background-color: rgba(0, 0, 0, 0.25);
                z-index: 1099;
            }

            .topbar-user-menu-dropdown {
                position: fixed !important;
                top: 3.4rem !important;
                right: 0.5rem !important;
                left: 0.5rem !important;
                min-width: 0 !important;
                width: auto !important;
                max-width: calc(100vw - 1rem) !important;
                max-height: calc(100vh - 4.5rem) !important;
                overflow-y: auto !important;
                border-radius: 12px !important;
                box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.2) !important;
                z-index: 1100 !important;
            }

            .topbar-center-shell {
                display: none !important;
            }

            .layout-topbar-end {
                display: none !important;
            }
        }

        @media (max-width: 768px) {
            .topbar-start-shell {
                padding-left: 0.75rem;
            }
            .layout-topbar-actions-end {
                width: 100%;
            }
        }
    `
})
export class AppTopbar implements OnInit, OnDestroy {
    readonly defaultProfileImage = '/images/default-image.png';
    layoutService = inject(LayoutService);
    auth = inject(AuthService);

    get dashboardUrl(): string {
        return this.auth.isVendor() ? '/dashboards/vendor-dashboard' : '/dashboards/analytics';
    }
    translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);
    masterDataService = inject(MasterDataService);
    globalService = inject(GlobalService);
    private sessionCtx = inject(SessionContextService);
    private cdr = inject(ChangeDetectorRef);
    private ngZone = inject(NgZone);
    private profileImageSub?: Subscription;
    clientLogoUrl: string = '';
    hasClientLogo: boolean = false;
    quickCode: any[] = [];
    errorMessage: string = '';
    selectedLanguage: any = null;
    year: any[] = [];
    company: any[] = [];
    clientName: any[] = [];
    selectedYear: string = '';
    selectedCompany: string = '';
    selectCompany: string = '';
    userName: string = '';
    loginInfo = this.auth.getLoginInfo();
    branch: any[] = [];
    selectedBranch: string = '';
    selectBranchId: string = '';
    availableRoles: { roleId: string; roleName: string }[] = [];
    currentRole: string = '';
    isRoleSwitching: boolean = false;
    isDefaultRoleUpdating: boolean = false;
    defaultRoleName: string = '';
    model: MegaMenuItem[] = [];
    profileImageUrl: string = this.defaultProfileImage;
    private projectNameService = inject(ProjectNameService);
    projectName: Signal<string> = this.projectNameService.projectName;
    currentTime: string = '';
    currentDate: string = '';
    private timerId!: number;
    private hasTriedProfileImageRefresh = false;
    private hasRetriedClientLogo = false;

    // ─── Default Company / Branch State ───────────────────────────────────────
    defaultCompanyId: string = '';
    defaultCompanyName: string = '';
    defaultBranchId: string = '';
    defaultBranchName: string = '';
    isDefaultCompanyUpdating: boolean = false;
    isDefaultBranchUpdating: boolean = false;

    branchSearchQuery: string = '';

    // ─── Switch User Feature ───────────────────────────────────────────────────
    readonly switchUserList: { id: string; password: string }[] = [
        { id: 'uat@jivonex.com', password: 'admin@123' },
        { id: 'manish@jivonex.com', password: 'admin@123' },
        { id: 'manish@loginetra.com', password: 'admin@123' },
        { id: 'manish.gupta@dgfc.in', password: 'admin@123' },
        { id: 'manish.gupta@agarwalpackers.com', password: 'admin@123' },
        { id: 'manishgupta@suntek.com', password: 'admin@123' }
    ];

    loggedInUserId: string = '';
    isCurrentUserInSwitchList: boolean = false;
    isSwitchingUser: boolean = false;
    // ──────────────────────────────────────────────────────────────────────────

    tr(key: string, fallback?: string): string {
        return this.t(key, fallback ?? key);
    }

    @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;
    userImage: string = '/images/tmsLogin.png';
    @ViewChild('searchInput') searchInput!: ElementRef<HTMLInputElement>;
    @ViewChild('menuButton') menuButton!: ElementRef<HTMLButtonElement>;
    @ViewChild('mobileMenuButton') mobileMenuButton?: ElementRef<HTMLButtonElement>;
    @ViewChild('mobileUserButton') mobileUserButton?: ElementRef<HTMLAnchorElement>;
    @ViewChild('desktopUserTrigger') desktopUserTrigger?: ElementRef<HTMLAnchorElement>;
    @ViewChild('userMenuDropdown') userMenuDropdown?: ElementRef<HTMLElement>;
    @ViewChild('companyOverlay') companyOverlay!: any;
    @ViewChild('branchOverlay') branchOverlay!: any;
    @ViewChild('roleDropdown') roleDropdown!: any;

    isUserMenuOpen: boolean = false;
    private routerSub?: Subscription;

    ngOnInit() {
        this.updateTime();
        this.ngZone.runOutsideAngular(() => {
            this.timerId = window.setInterval(() => {
                this.updateTime();
                this.cdr.markForCheck();
            }, 1000);
        });
        this.fetchLanguage();
        this.financialYear();
        this.FetchCompany();
        this.fetchBranch();
        this.setProfileImage();
        this.setRolesForSelectedCompany();
        this.initializeRoleManagement();
        void this.hydrateLanguageOnLoad();
        this.initializeSwitchUser();
        this.subscribeToLanguageSyncChannel();
        this.loadClientLogo();
    }

    private resolveLogoUrl(path: string): string {
        const cleanPath = String(path).trim().replace(/\\/g, '/');
        if (/^https?:\/\//i.test(cleanPath)) {
            return cleanPath;
        }

        const apiBase = environment.baseUrls.api.endsWith('/') ? environment.baseUrls.api : `${environment.baseUrls.api}/`;
        return new URL(cleanPath.replace(/^\/+/, ''), apiBase).toString();
    }

    loadClientLogo(forceRefresh = false): void {
        this.hasClientLogo = false;
        try {
            const userDataStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');

            let userData: any = null;
            if (userDataStr) {
                try {
                    userData = JSON.parse(userDataStr);
                } catch {}
            }

            const clientId = userData?.clientId || this.loginInfo?.userData?.clientId;

            const fetchLogoForPath = (logoPath: string) => {
                if (!logoPath) {
                    return;
                }

                // Check cache first to avoid API call on page refresh
                const cachedUrl = sessionStorage.getItem('cachedClientLogoUrl');
                const cachedExpiry = sessionStorage.getItem('cachedClientLogoUrlExpiry');
                const cachedPath = sessionStorage.getItem('cachedClientLogoPath');

                if (!forceRefresh && cachedUrl && cachedPath === logoPath && (!cachedExpiry || Date.now() < Number(cachedExpiry))) {
                    this.clientLogoUrl = cachedUrl;
                    this.hasClientLogo = true;
                    this.cdr.detectChanges();
                    return;
                }

                const logoUrl = this.resolveLogoUrl(logoPath);
                this.clientLogoUrl = logoUrl;
                this.hasClientLogo = true;
                sessionStorage.setItem('cachedClientLogoUrl', logoUrl);
                sessionStorage.setItem('cachedClientLogoUrlExpiry', String(Date.now() + 900000));
                sessionStorage.setItem('cachedClientLogoPath', logoPath);
                this.cdr.detectChanges();
            };

            // If we already have the logo path in storage, load it immediately
            const logoPath =
                userData?.client?.logoPath ||
                userData?.client?.logo ||
                userData?.logoPath ||
                userData?.logo ||
                this.loginInfo?.userData?.client?.logoPath ||
                this.loginInfo?.userData?.client?.logo ||
                this.loginInfo?.userData?.logoPath ||
                this.loginInfo?.userData?.logo;

            if (logoPath) {
                fetchLogoForPath(logoPath);
            } else if (clientId && Number(clientId) !== 1000) {
                this.globalService.getClientByClientId(clientId).subscribe({
                    next: (clientRes: any) => {
                        const clientList = clientRes?.data?.data || clientRes?.data || [];
                        const clientDetail = Array.isArray(clientList) ? clientList[0] : clientList;
                        const fetchedPath = clientDetail?.logoPath || clientDetail?.logo;
                        if (fetchedPath) {
                            if (userData) {
                                if (!userData.client) userData.client = clientDetail;
                                userData.client.logoPath = fetchedPath;
                                userData.client.logo = fetchedPath;
                                userData.logoPath = fetchedPath;
                                userData.logo = fetchedPath;
                                try {
                                    sessionStorage.setItem('userData', JSON.stringify(userData));
                                    localStorage.setItem('userData', JSON.stringify(userData));
                                } catch {}
                            }
                            fetchLogoForPath(fetchedPath);
                        }
                    },
                    error: (err: any) => {
                        console.error('[ClientLogo] Error fetching client details for logo:', err);
                    }
                });
            }
        } catch (e) {
            this.hasClientLogo = false;
        }
    }

    private crossTabLangSub: Subscription | null = null;

    ngOnDestroy(): void {
        clearInterval(this.timerId);
        this.crossTabLangSub?.unsubscribe();
        this.routerSub?.unsubscribe();
        this.profileImageSub?.unsubscribe();
    }

    private updateTime(): void {
        const now = new Date();
        const day = String(now.getDate()).padStart(2, '0');
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const month = monthNames[now.getMonth()];
        const year = now.getFullYear();
        const isRtl = document.documentElement.dir === 'rtl';
        if (isRtl) {
            this.currentDate = `${year}-${month}-${day}`;
        } else {
            this.currentDate = `${day}-${month}-${year}`;
        }
        this.currentTime = now.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        });
    }

    constructor(
        public router: Router,
        private http: HttpClient,
        private commonService: CommonFunctionService,
        public roleManagementService: RoleManagementService
    ) {
        this.profileImageSub = this.commonService.profileImage$.subscribe((url) => {
            this.profileImageUrl = url;
            this.hasTriedProfileImageRefresh = false;
            this.cdr.markForCheck();
        });

        effect(() => {
            const activeLanguageCode = this.translationService.languageCode();
            this.syncSelectedLanguage(activeLanguageCode);
        });

        this.routerSub = this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
            this.closeUserMenu();
        });
    }

    private normalizeLanguageCode(code: string | null | undefined): string {
        return (code || '').toString().trim().toLowerCase();
    }

    private findLanguageByCode(code: string | null | undefined): any | null {
        const normalizedCode = this.normalizeLanguageCode(code);
        if (!normalizedCode || !Array.isArray(this.quickCode) || this.quickCode.length === 0) {
            return null;
        }

        return (
            this.quickCode.find((lang: any) => this.normalizeLanguageCode(lang?.code) === normalizedCode) ||
            null
        );
    }

    private syncSelectedLanguage(preferredCode?: string): void {
        if (!Array.isArray(this.quickCode) || this.quickCode.length === 0) {
            return;
        }

        const loginDefaultLanguage = this.loginInfo?.userData?.defaultLanguage;

        this.selectedLanguage =
            this.findLanguageByCode(preferredCode) ||
            this.findLanguageByCode(loginDefaultLanguage) ||
            this.findLanguageByCode(DEFAULT_LANGUAGE_CODE) ||
            this.quickCode[0] ||
            null;
    }

    // ─── Switch User Methods ───────────────────────────────────────────────────
    private initializeSwitchUser(): void {
        const loginInfo = this.auth.getLoginInfo();
        this.loggedInUserId =
            loginInfo?.userData?.email ||
            loginInfo?.userData?.userId ||
            loginInfo?.userData?.username ||
            loginInfo?.userData?.id ||
            '';

        this.isCurrentUserInSwitchList = this.switchUserList.some(
            (u) => u.id === this.loggedInUserId
        );
    }

    switchUser(user: { id: string; password: string }): void {
        if (this.isSwitchingUser || this.loggedInUserId === user.id) {
            return;
        }

        this.isSwitchingUser = true;

        const ciphertext = this.commonService.getSecretKey(environment?.secretKey, user.password);

        const loginPayload = {
            userId: user.id,
            password: ciphertext.password,
            iv: ciphertext.ivBase64,
            detail: true
        };

        this.auth.loginWithCredentials(loginPayload).subscribe({
            next: async (response: any) => {
                this.isSwitchingUser = false;

                if (response?.status === 'success' || response?.data) {
                    const loginData = response.data || response;

                    // saveLoginInfo() now calls sessionFacade.clear() internally,
                    // so stale context keys are already removed before fresh data is saved.
                    await this.translationService.clearTableSettingsCache();

                    await this.auth.saveLoginInfo(loginData);

                    this.router.navigate([this.dashboardUrl]).then(() => {
                        window.location.reload();
                    });
                } else {
                    console.error('Switch user login failed:', response);
                }
            },
            error: (error: any) => {
                this.isSwitchingUser = false;
                console.error('Switch user login error:', error);
            }
        });
    }
    // ──────────────────────────────────────────────────────────────────────────

    private persistFinancialYear(yearCode: string, broadcast = false) {
        this.sessionCtx.setYear(yearCode || '', broadcast);
    }

    private persistCompanySelection(companyId: string, companyName: string, broadcast = false) {
        this.sessionCtx.setCompany(companyId || '', companyName || '', broadcast);
    }

    private persistBranchSelection(branchId: string, branchCode: string, broadcast = false) {
        this.sessionCtx.setBranch(branchId || '', branchCode || '', broadcast);
    }

    private persistRoleSelection(roleId: string, roleName: string, broadcast = false) {
        this.sessionCtx.setRole(roleId || '', roleName || '', broadcast);
    }

    setRolesForSelectedCompany() {
        this.availableRoles = [];
        const selectedCompanyId = this.selectCompany;
        const companyObj = this.company.find((c: any) => c.companyId === selectedCompanyId);
        if (companyObj && Array.isArray(companyObj.userRole) && companyObj.userRole.length) {
            this.availableRoles = companyObj.userRole
                .filter((ur: any) => ur.roleId && ur.role && ur.role.roleName)
                .map((ur: any) => ({ roleId: ur.roleId, roleName: ur.role.roleName }));
        }
    }

    isCurrentRoleDefaultForCompany(): boolean {
        const defaultRoleId = this.loginInfo?.userData?.defaultRole?.roleId;
        return this.availableRoles.some((r) => r.roleId === defaultRoleId && r.roleName === this.currentRole);
    }

    getFinancialYearCode(date: Date): string {
        const year = date.getFullYear();
        const month = date.getMonth() + 1;
        const fyStartYear = month >= 4 ? year : year - 1;
        const fyEndYear = (fyStartYear + 1).toString().slice(-2);
        return `${fyStartYear}-${fyEndYear}`;
    }

    onCompanySelect(c: any) {
        this.selectedCompany = c.company?.name;
        this.selectCompany = c.companyId;
        this.persistCompanySelection(this.selectCompany || '', this.selectedCompany || '', true); // broadcast
        this.resolveCompanyDefaults(c);
        this.setRolesForSelectedCompany();

        const defaultRoleId = c.defaultRoleId || (c.userRole && c.userRole[0]?.roleId);
        const defaultRoleName = c.defaultRoleName || (c.userRole && c.userRole[0]?.role?.roleName);

        if (defaultRoleId && defaultRoleName) {
            this.performRoleSwitch(defaultRoleId, defaultRoleName);
        } else {
            setTimeout(() => {
                void this.translationService.clearTableSettingsCache();
                this.router.navigate([this.dashboardUrl]).then(() => {
                    window.location.reload();
                });
            }, 100);
        }
    }

    initializeRoleManagement() {
        const loginInfo = this.auth.getLoginInfo();
        if (!loginInfo?.userData) return;
        this.setRolesForSelectedCompany();
        const roleName = localStorage.getItem('selectedRole')
            ? JSON.parse(localStorage.getItem('selectedRole') || '{}').role
            : loginInfo.userData.defaultRoleName;
        this.roleManagementService.setUserRoles(this.availableRoles, roleName, loginInfo.userData.defaultRole);
        this.roleManagementService.userRoles$.subscribe((roles) => {
            this.availableRoles = roles;
        });
        this.roleManagementService.currentRole$.subscribe((roleName) => {
            this.currentRole = roleName;
        });
    }

    selectRole(roleName: string) {
        if (this.isRoleSwitching) {
            return;
        }
        const matchedRole = this.availableRoles.find((r: any) => r.roleName === roleName);
        const roleId = matchedRole?.roleId || '';

        if (!roleId) {
            console.error('RoleId not found for role:', roleName);
            return;
        }

        this.performRoleSwitch(roleId, roleName);
    }

    performRoleSwitch(roleId: string, roleName: string) {
        this.persistRoleSelection(roleId, roleName);
        this.isRoleSwitching = true;

        this.auth.switchRole(roleId).subscribe({
            next: async (response: any) => {
                this.isRoleSwitching = false;
                if (response?.status === 'success' && response?.data) {
                    const newRoleData = response.data;

                    if (!newRoleData.roleId || !newRoleData.roleName || !newRoleData.roleComponent) {
                        console.error('Invalid role data structure:', newRoleData);
                        return;
                    }

                    this.currentRole = roleName;
                    this.roleManagementService.switchRole(roleName, newRoleData);

                    localStorage.setItem('selectedRole', JSON.stringify({
                        role: roleName,
                        roleId: newRoleData.roleId
                    }));
                    // Broadcast the confirmed role (with backend-resolved roleId) to all other tabs.
                    this.sessionCtx.setRole(newRoleData.roleId, roleName, true);

                    this.auth.getSelectedRole({ role: roleName, roleId: newRoleData.roleId });

                    const loginInfo = this.auth.getLoginInfo();
                    if (loginInfo?.userData) {
                        loginInfo.userData.defaultRole = newRoleData;
                        // Sync the new roleComponent into the userRole array entry so that
                        // hydrateFromStoredSession() resolves fresh data on next page load.
                        if (Array.isArray(loginInfo.userData.userRole)) {
                            const urIdx = loginInfo.userData.userRole.findIndex(
                                (ur: any) => ur?.roleId === newRoleData.roleId || ur?.role?.roleId === newRoleData.roleId
                            );
                            if (urIdx >= 0) {
                                loginInfo.userData.userRole[urIdx] = {
                                    ...loginInfo.userData.userRole[urIdx],
                                    role: {
                                        ...(loginInfo.userData.userRole[urIdx].role || {}),
                                        roleId: newRoleData.roleId,
                                        roleName: newRoleData.roleName,
                                        roleComponent: newRoleData.roleComponent
                                    }
                                };
                            }
                        }
                        localStorage.setItem('loginInfo', JSON.stringify(loginInfo));
                    }
                    // Clear all cached language menus so the new role starts with a clean
                    // menu cache. Stale translations from the old role won't bleed through.
                    await this.translationService.clearMenuCache();
                    // Await IDB write before navigating so the new page load reads correct state.
                    await this.roleManagementService.flushPermissionContext();
                    // Seed the role-scoped language cache with the new role's component structure
                    // so that syncRoleComponentFromMenuCache and hydrateLanguageOnLoad find fresh data
                    // and never fall back to another role's plain-key cache.
                    if (Array.isArray(newRoleData.roleComponent) && newRoleData.roleComponent.length > 0) {
                        const langCode = (this.translationService.languageCode() || DEFAULT_LANGUAGE_CODE).trim().toLowerCase();
                        await this.translationService.saveMenuRoleScoped(langCode, newRoleData.roleId, newRoleData.roleComponent);
                    }
                    if (this.roleDropdown) this.roleDropdown.hide();
                    void this.translationService.clearTableSettingsCache();
                    this.router.navigate([this.dashboardUrl]).then(() => {
                        window.location.reload();
                    });
                } else {
                    console.error('Failed to switch role:', response);
                }
            },
            error: (error) => {
                this.isRoleSwitching = false;
                console.error('Error switching role:', error);
            }
        });
    }

    onRoleChange(event: any) {
        const selectedRole = event.value;
        this.roleManagementService.switchRole(selectedRole);
    }

    isRoleDefault(roleName: string): boolean {
        return this.defaultRoleName === roleName;
    }

    onDefaultRoleChange(role: { roleId: string; roleName: string }) {
        if (this.isDefaultRoleUpdating) return;
        this.isDefaultRoleUpdating = true;
        const loginInfo = this.auth.getLoginInfo();
        const userId = loginInfo?.userData?.id;
        if (!userId) {
            this.isDefaultRoleUpdating = false;
            return;
        }
        this.auth.updateDefaultRole(userId, role.roleId, role.roleName).subscribe({
            next: (res: any) => {
                this.isDefaultRoleUpdating = false;
                if (res?.status === 'success') {
                    this.defaultRoleName = role.roleName;
                    const loginInfo = this.auth.getLoginInfo();
                    if (loginInfo?.userData) {
                        loginInfo.userData.defaultRoleName = role.roleName;
                        localStorage.setItem('loginInfo', JSON.stringify(loginInfo));
                    }
                    if (this.roleDropdown) this.roleDropdown.hide();
                }
            },
            error: () => {
                this.isDefaultRoleUpdating = false;
            }
        });
    }

    onDefaultCompanyChange(c: any): void {
        if (this.isDefaultCompanyUpdating) return;

        const isAlreadyDefault = this.defaultCompanyId === c.companyId;
        const newDefaultCompanyId = isAlreadyDefault ? null : (c.companyId || null);
        const newDefaultCompanyName = isAlreadyDefault ? null : (c.company?.name || null);

        this.isDefaultCompanyUpdating = true;

        const loginInfo = this.auth.getLoginInfo();
        const userId = loginInfo?.userData?.id;
        if (!userId) { this.isDefaultCompanyUpdating = false; return; }

        this.auth.updateDefaultCompany(userId, newDefaultCompanyId, newDefaultCompanyName).subscribe({
            next: (res: any) => {
                this.isDefaultCompanyUpdating = false;
                if (res?.status === 'success') {
                    this.defaultCompanyId = newDefaultCompanyId || '';
                    this.defaultCompanyName = newDefaultCompanyName || '';

                    const updatedCompanyObj = this.company.find((c: any) => c.companyId === this.selectCompany);
                    this.resolveCompanyDefaults(updatedCompanyObj);

                    const info = this.auth.getLoginInfo();
                    if (info?.userData) {
                        info.userData.defaultCompanyId = newDefaultCompanyId;
                        info.userData.defaultCompanyName = newDefaultCompanyName;
                        localStorage.setItem('loginInfo', JSON.stringify(info));
                    }
                }
            },
            error: () => { this.isDefaultCompanyUpdating = false; }
        });
    }

    onDefaultBranchChange(b: any): void {
        if (this.isDefaultBranchUpdating) return;

        const branchId = b?.branchId || '';
        const branchName = b?.branch?.branchCode || b?.nameCode || '';

        const isAlreadyDefault = this.defaultBranchId === branchId;
        const newDefaultBranchId = isAlreadyDefault ? null : (branchId || null);
        const newDefaultBranchName = isAlreadyDefault ? null : (branchName || null);

        this.isDefaultBranchUpdating = true;

        const loginInfo = this.auth.getLoginInfo();
        const userId = loginInfo?.userData?.id;
        if (!userId) { this.isDefaultBranchUpdating = false; return; }

        const payload = {
            defaultBranchId: newDefaultBranchId,
            defaultBranchName: newDefaultBranchName
        };

        this.auth.updateDefaultBranch(userId, newDefaultBranchId, newDefaultBranchName).subscribe({
            next: (res: any) => {
                this.isDefaultBranchUpdating = false;
                if (res?.status === 'success') {
                    this.defaultBranchId = newDefaultBranchId || '';
                    this.defaultBranchName = newDefaultBranchName || '';

                    const info = this.auth.getLoginInfo();
                    if (info?.userData) {
                        info.userData.defaultBranchId = newDefaultBranchId;
                        info.userData.defaultBranchName = newDefaultBranchName;
                        localStorage.setItem('loginInfo', JSON.stringify(info));
                    }
                }
            },
            error: () => { this.isDefaultBranchUpdating = false; }
        });
    }

    get filteredBranches(): any[] {
        const query = (this.branchSearchQuery || '').trim().toLowerCase();

        if (!query) {
            return this.branch;
        }

        return this.branch.filter((b: any) => {
            const branchCode = b.branch?.branchCode?.toLowerCase() || '';
            const branchName = b.branch?.branchName?.toLowerCase() || '';

            return (
                branchCode.includes(query) ||
                branchName.includes(query)
            );
        });
    }


    onMenuButtonClick() {
        this.closeUserMenu();
        this.layoutService.onMenuToggle();
    }

    toggleUserMenu(event?: Event) {
        if (event) {
            event.stopPropagation();
        }
        if (this.isMobileView() && this.layoutService.layoutState().staticMenuMobileActive) {
            this.layoutService.layoutState.update((prev) => ({ ...prev, staticMenuMobileActive: false }));
        }
        this.isUserMenuOpen = !this.isUserMenuOpen;
    }

    closeUserMenu() {
        this.isUserMenuOpen = false;
    }

    isMobileSidebarActive(): boolean {
        return !!this.layoutService.layoutState().staticMenuMobileActive;
    }

    isMobileView(): boolean {
        return typeof window !== 'undefined' && window.innerWidth <= 991;
    }

    @HostListener('document:click', ['$event'])
    onDocumentClick(event: MouseEvent) {
        if (!this.isUserMenuOpen) return;
        const target = event.target as HTMLElement;
        if (!target) return;

        const clickedInsideMenu = this.userMenuDropdown?.nativeElement?.contains(target);
        const clickedMobileTrigger = this.mobileUserButton?.nativeElement?.contains(target);
        const clickedDesktopTrigger = this.desktopUserTrigger?.nativeElement?.contains(target);
        const clickedInsideOverlay = !!target.closest('.p-overlaypanel') || !!target.closest('.p-component-overlay');

        if (!clickedInsideMenu && !clickedMobileTrigger && !clickedDesktopTrigger && !clickedInsideOverlay) {
            this.isUserMenuOpen = false;
            this.cdr.markForCheck();
        }
    }

    openImageOptions() {
        this.fileInput.nativeElement.click();
    }

    getProfileImage(): string {
        return this.commonService.getProfileImage();
    }

    onProfileImageError() {
        if (this.hasTriedProfileImageRefresh) {
            this.profileImageUrl = this.defaultProfileImage;
            return;
        }
        this.hasTriedProfileImageRefresh = true;
        this.auth.refreshProfileImageSignedUrl().subscribe((signedUrl) => {
            if (!signedUrl) {
                this.profileImageUrl = this.defaultProfileImage;
            }
        });
    }

    onLogoImageLoad(): void {
        this.hasRetriedClientLogo = false;
    }

    onLogoImageError(): void {
        sessionStorage.removeItem('cachedClientLogoUrl');
        sessionStorage.removeItem('cachedClientLogoUrlExpiry');
        sessionStorage.removeItem('cachedClientLogoPath');
        sessionStorage.removeItem('cachedClientLogoData');
        if (!this.hasRetriedClientLogo) {
            this.hasRetriedClientLogo = true;
            this.loadClientLogo(true);
            return;
        }
        this.hasClientLogo = false;
        this.cdr.detectChanges();
    }

    toggleConfigSidebar() {
        this.closeUserMenu();
        let layoutState = this.layoutService.layoutState();
        if (this.layoutService.isSidebarActive()) {
            layoutState.overlayMenuActive = false;
            layoutState.overlaySubmenuActive = false;
            layoutState.staticMenuMobileActive = false;
            layoutState.menuHoverActive = false;
            layoutState.configSidebarVisible = false;
        }
        layoutState.configSidebarVisible = !layoutState.configSidebarVisible;
        this.layoutService.layoutState.set({ ...layoutState });
    }

    onTopbarMenuToggle() {
        this.layoutService.layoutState.update((val) => ({ ...val, topbarMenuActive: !val.topbarMenuActive }));
    }

    logout() {
        this.closeUserMenu();
        this.auth.logoutFunction();
    }

    fetchLanguage() {
        this.quickCode = this.loginInfo?.languageData?.map((lang: any) => ({
            ...lang,
            flag: this.mapLanguageToFlag(lang.code)
        }));

        const activeCode = this.translationService.languageCode();
        this.syncSelectedLanguage(activeCode);
    }

    mapLanguageToFlag(code: string): string {
        const normalizedCode = this.normalizeLanguageCode(code);
        const map: Record<string, string> = {
            en: 'us',
            ja: 'jp',
            hi: 'in',
            ta: 'in',
            'zh-cn': 'cn'
        };
        return map[normalizedCode] || normalizedCode;
    }

    async selectLanguage(lang: any) {
        this.selectedLanguage = lang;
        const activeRoleId = this.getActiveRoleId();
        const selectedLanguageCode = this.normalizeLanguageCode(this.selectedLanguage?.code) || DEFAULT_LANGUAGE_CODE;

        try {
            if (this.loginInfo?.userData) {
                this.loginInfo.userData.defaultLanguage = selectedLanguageCode;
                localStorage.setItem('loginInfo', JSON.stringify(this.loginInfo));
            }

            // Persist the new language code to localStorage + signals IMMEDIATELY so that
            // every API request fired by reactive effects (e.g. master-list loadTableSettings)
            // carries the correct Language header from this point forward.
            this.sessionCtx.setLanguage(selectedLanguageCode, false); // local-only, no broadcast yet

            // Reset the in-memory sidebar to base permissions RIGHT NOW so old translated
            // labels from the previous language do not show during the async fetch.
            this.roleManagementService.clearMenuForLanguageSwitch();

            // Reset language-related IndexedDB cache (menus + dictionaries + table settings).
            await this.translationService.clearLanguageRelatedCache();

            // Skip the language API call only when this role genuinely has no sidebar
            // permissions. Check both the pure-permission source AND the live display
            // roleComponent so that the API is still called when _permissionRoleComponent
            // was cleared by setUserRoles (loginInfo.userData.defaultRole was null) but
            // the role already has items in currentRoleObject.roleComponent.
            const permissionComponent = this.roleManagementService.getPermissionRoleComponent();
            const currentRoleComponent = this.roleManagementService.getCurrentRoleObject()?.roleComponent;
            const hasMenuPermissions =
                (Array.isArray(permissionComponent) && permissionComponent.length > 0) ||
                (Array.isArray(currentRoleComponent) && currentRoleComponent.length > 0);
            if (!activeRoleId || !hasMenuPermissions) {
                this.syncSelectedLanguage(selectedLanguageCode);
                this.sessionCtx.setLanguage(selectedLanguageCode, true);
                if (this.roleDropdown) { this.roleDropdown.hide(); }
                return;
            }

            const { uiLabels, translatedMenu } = await this.fetchLanguageBundleFromApi(selectedLanguageCode);

            await this.translationService.applyBackendLanguage(selectedLanguageCode, uiLabels);

            if (Array.isArray(translatedMenu) && translatedMenu.length > 0) {
                // API returned a translated menu — apply it and save to cache.
                this.applyLanguageMenu(translatedMenu);
                await this.translationService.saveLanguageMenu(selectedLanguageCode, translatedMenu, activeRoleId);
            } else {
                // API returned no translated menu. The sidebar was already reset to base
                // permissions by clearMenuForLanguageSwitch() above — no stale data shown.
                // Save base permissions to the role-scoped cache for future page loads.
                const baseMenu = this.getFallbackLoginMenuForCurrentRole();
                if (Array.isArray(baseMenu) && baseMenu.length > 0) {
                    await this.translationService.saveLanguageMenu(selectedLanguageCode, baseMenu, activeRoleId);
                }
            }

            this.syncSelectedLanguage(selectedLanguageCode);
            // Broadcast the language change to other tabs.
            this.sessionCtx.setLanguage(selectedLanguageCode, true);

            if (this.roleDropdown) {
                this.roleDropdown.hide();
            }
        } catch (err) {
            console.error('Language change failed:', err);
            // API threw during language switch — re-apply base permissions so the sidebar
            // is not left blank. IDB was already cleared by clearLanguageRelatedCache above.
            try {
                const baseMenu = this.getFallbackLoginMenuForCurrentRole();
                if (Array.isArray(baseMenu) && baseMenu.length > 0) {
                    this.applyLanguageMenu(baseMenu);
                }
            } catch {
                // Non-critical — best-effort recovery only.
            }
        }
    }

    private async hydrateLanguageOnLoad(): Promise<void> {
        const activeLanguageCode =
            this.normalizeLanguageCode(this.loginInfo?.userData?.defaultLanguage) ||
            this.normalizeLanguageCode(this.translationService.languageCode()) ||
            DEFAULT_LANGUAGE_CODE;
        const activeRoleId = this.getActiveRoleId();

        this.syncSelectedLanguage(activeLanguageCode);

        // Skip language API and cache lookup only when this role genuinely has no sidebar
        // permissions. Check both the pure-permission source AND the live display
        // roleComponent so that on-load hydration still runs when _permissionRoleComponent
        // was cleared by setUserRoles (loginInfo.userData.defaultRole was null) but the
        // role already has items in currentRoleObject.roleComponent.
        const permissionComponent = this.roleManagementService.getPermissionRoleComponent();
        const currentRoleComponent = this.roleManagementService.getCurrentRoleObject()?.roleComponent;
        const hasMenuPermissions =
            (Array.isArray(permissionComponent) && permissionComponent.length > 0) ||
            (Array.isArray(currentRoleComponent) && currentRoleComponent.length > 0);
        if (!activeRoleId || !hasMenuPermissions) {
            return;
        }

        // Use role-scoped-only fetch to prevent getting a different role's menu via plain-key fallback.
        let cachedMenu = await this.translationService.getMenuRoleScoped(activeLanguageCode, activeRoleId);
        if (Array.isArray(cachedMenu) && cachedMenu.length > 0) {
            this.applyLanguageMenu(cachedMenu);
            return;
        }

        try {
            const { uiLabels, translatedMenu } = await this.fetchLanguageBundleFromApi(activeLanguageCode);
            await this.translationService.applyBackendLanguage(activeLanguageCode, uiLabels);

            if (Array.isArray(translatedMenu) && translatedMenu.length > 0) {
                this.applyLanguageMenu(translatedMenu);
                await this.translationService.saveLanguageMenu(activeLanguageCode, translatedMenu, activeRoleId);
                return;
            }

            // API returned no menu — try the full (plain-key-fallback) cache as graceful degradation
            cachedMenu = await this.translationService.getLanguageMenu(activeLanguageCode, activeRoleId);
            if (Array.isArray(cachedMenu) && cachedMenu.length > 0) {
                this.applyLanguageMenu(cachedMenu);
                return;
            }

            const fallbackMenu = this.getFallbackLoginMenuForCurrentRole();
            if (Array.isArray(fallbackMenu) && fallbackMenu.length > 0) {
                this.applyLanguageMenu(fallbackMenu);
                await this.translationService.saveLanguageMenu(activeLanguageCode, fallbackMenu, activeRoleId);
            }
        } catch (err) {
            console.error('Language hydrate on load failed:', err);
            // API threw — fall back to any IDB cache (plain-key or role-scoped) so the
            // sidebar is never left blank when valid data exists in IndexedDB.
            try {
                const idbFallback = await this.translationService.getLanguageMenu(activeLanguageCode, activeRoleId);
                if (Array.isArray(idbFallback) && idbFallback.length > 0) {
                    this.applyLanguageMenu(idbFallback);
                } else {
                    const baseMenu = this.getFallbackLoginMenuForCurrentRole();
                    if (Array.isArray(baseMenu) && baseMenu.length > 0) {
                        this.applyLanguageMenu(baseMenu);
                    }
                }
            } catch {
                // Non-critical — best-effort fallback only.
            }
        }
    }

    private async fetchLanguageBundleFromApi(
        languageCode: string
    ): Promise<{ uiLabels: unknown; translatedMenu: any[] | null }> {
        const response = await firstValueFrom(
            this.auth.changeLanguage({ langCode: languageCode })
        );

        const apiResponse = response as any;
        const uiLabels = apiResponse?.data?.uiLabels ?? {};
        const translatedMenu = this.extractMenuFromLanguageResponse(apiResponse);

        return { uiLabels, translatedMenu };
    }

    private getActiveRoleId(): string {
        const currentRoleObject = this.roleManagementService.getCurrentRoleObject();
        const loginInfo = this.auth.getLoginInfo();
        return (
            currentRoleObject?.roleId ||
            loginInfo?.userData?.defaultRole?.roleId ||
            ''
        );
    }

    private extractMenuFromLanguageResponse(apiResponse: any): any[] | null {
        const data = apiResponse?.data;
        const candidates = [
            data?.menu,
            data?.roleComponent,
            data?.defaultRole?.roleComponent,
            data?.userData?.defaultRole?.roleComponent
        ];

        for (const candidate of candidates) {
            if (Array.isArray(candidate) && candidate.length > 0) {
                return candidate;
            }
        }

        return null;
    }

    private getFallbackLoginMenuForCurrentRole(): any[] | null {
        // Use pure permissions as the fallback so language switch always merges
        // against the API-sourced access definition, not a potentially stale display.
        const permissionMenu = this.roleManagementService.getPermissionRoleComponent();
        if (Array.isArray(permissionMenu) && permissionMenu.length > 0) {
            return permissionMenu;
        }
        return null;
    }

    /**
     * Listens for cross-tab language change events emitted by TranslationService.
     * When another tab changes the language, this tab re-applies the cached menu
     * from IndexedDB so the sidebar updates without a page reload.
     */
    private subscribeToLanguageSyncChannel(): void {
        this.crossTabLangSub = this.translationService.crossTabLanguageChanged$.subscribe(async (languageCode) => {
            try {
                const activeRoleId = this.getActiveRoleId();
                // Use role-scoped-only fetch to prevent applying another role's menu.
                const cachedMenu = await this.translationService.getMenuRoleScoped(languageCode, activeRoleId);
                if (Array.isArray(cachedMenu) && cachedMenu.length > 0) {
                    this.applyLanguageMenu(cachedMenu);
                }
                this.syncSelectedLanguage(languageCode);
            } catch {
                // Non-critical — other tab sync failure should not affect this tab.
            }
        });
    }

    private applyLanguageMenu(menu: any[]): void {
        // Pass fromApi=true: the language-switch API already embeds correct role permissions,
        // so use the menu directly without merging against _permissionRoleComponent
        // (which would fail for non-English languages where componentName keys differ).
        this.roleManagementService.applyTranslatedMenu(
            menu as import('@/shared/services/role-management.service').Component[],
            true
        );
    }

    financialYear() {
        this.year = this.loginInfo?.financialYear;
        const storedYear = localStorage.getItem('selectedYear');
        const exists = this.year?.some((y: any) => y.code === storedYear);
        if (storedYear && exists) {
            this.selectedYear = storedYear;
        } else {
            const today = new Date();
            const currentFY = this.getFinancialYearCode(today);
            const match = this.year?.find((y: any) => y.code === currentFY);
            if (match) {
                this.selectedYear = match.code;
            } else {
                this.selectedYear = this.year?.[0]?.code || '';
            }
        }
        this.persistFinancialYear(this.selectedYear);
    }

    selectYear(year: any) {
        this.selectedYear = year.code;
        this.persistFinancialYear(this.selectedYear, true); // broadcast to all tabs
    }

    FetchCompany() {
        this.company = this.loginInfo?.userData?.userCompany || [];
        this.clientName = this.loginInfo?.userData?.clientName || [];
        this.userName = this.loginInfo?.userData?.name;

        const loginInfo = this.auth.getLoginInfo();
        this.defaultCompanyId = loginInfo?.userData?.defaultCompanyId || '';
        this.defaultCompanyName = loginInfo?.userData?.defaultCompanyName || '';

        const storedCompanyId = localStorage.getItem('selectCompanyId');
        const storedCompanyName = localStorage.getItem('selectedCompany');

        const companyExists = this.company.some(
            (c: any) => c.companyId === storedCompanyId || c.company?.name === storedCompanyName
        );

        let selectedCompanyObj: any;

        if (storedCompanyId && storedCompanyName && companyExists) {
            this.selectCompany = storedCompanyId;
            this.selectedCompany = storedCompanyName;
            selectedCompanyObj = this.company.find((c: any) => c.companyId === storedCompanyId);
        } else if (this.defaultCompanyId) {
            selectedCompanyObj = this.company.find((c: any) => c.companyId === this.defaultCompanyId);
            this.selectCompany = this.defaultCompanyId;
            this.selectedCompany = selectedCompanyObj?.company?.name || this.defaultCompanyName;
        } else {
            selectedCompanyObj = this.company[0];
            this.selectCompany = selectedCompanyObj?.companyId || '';
            this.selectedCompany = selectedCompanyObj?.company?.name || '';
        }

        this.persistCompanySelection(this.selectCompany || '', this.selectedCompany || '');
        this.filterBranchesByCompany(this.selectCompany);

        this.defaultCompanyId = loginInfo?.userData?.defaultCompanyId || '';
        this.defaultCompanyName = loginInfo?.userData?.defaultCompanyName || '';

        this.resolveCompanyDefaults(selectedCompanyObj);
    }

    fetchBranch() {
        const userCompanies = this.loginInfo?.userData?.userCompany || [];
        let selectedCompanyObj = null;
        if (this.selectCompany) {
            selectedCompanyObj = userCompanies.find((c: any) => c.companyId === this.selectCompany);
        }
        if (!selectedCompanyObj && userCompanies.length > 0) {
            selectedCompanyObj = userCompanies[0];
            this.selectCompany = selectedCompanyObj.companyId;
            this.selectedCompany = selectedCompanyObj.company?.name || '';
        }
        this.branch = selectedCompanyObj?.userBranch || [];
        const storedBranchId = localStorage.getItem('selectBranchId');
        const storedBranchName = localStorage.getItem('selectedBranch');
        let foundBranch = null;
        if (storedBranchId && storedBranchName) {
            foundBranch = this.branch.find(
                (b: any) => b.branchId === storedBranchId || b.branch?.branchCode === storedBranchName
            );
        }
        if (foundBranch) {
            this.selectBranchId = foundBranch.branchId;
            this.selectedBranch = foundBranch.branch?.branchCode || '';
        } else {
            this.selectBranchId = this.branch[0]?.branchId || '';
            this.selectedBranch = this.branch[0]?.branch?.branchCode || '';
            this.sessionCtx.setBranch(this.selectBranchId, this.selectedBranch); // no broadcast (init)
        }
    }

    filterBranchesByCompany(companyId: string) {
        const allBranches = this.loginInfo?.userData?.userBranch || [];
        this.branch = allBranches.filter((b: any) => b.companyId === companyId);

        const storedBranchId = localStorage.getItem('selectBranchId');
        const storedBranch = localStorage.getItem('selectedBranch');
        const branchExists = this.branch.some(
            (b: any) => b.branchId === storedBranchId || b.branch?.branchCode === storedBranch
        );

        if (storedBranchId && storedBranch && branchExists) {
            this.selectBranchId = storedBranchId as string;
            this.selectedBranch = storedBranch as string;
        } else {
            this.selectBranchId = this.branch[0]?.branchId || '';
            this.selectedBranch = this.branch[0]?.branch?.branchCode || '';
        }

        const selectedCompanyObj = this.company.find((c: any) => c.companyId === companyId);
        if (selectedCompanyObj) {
            this.selectedCompany = selectedCompanyObj.company?.name || '';
        }
        this.selectCompany = companyId || '';
        this.persistCompanySelection(this.selectCompany || '', this.selectedCompany || '');
    }

    onBranchSelect(branchCode: string, branchId?: string) {
        this.selectedBranch = branchCode || '';
        if (branchId) {
            this.selectBranchId = branchId;
        } else {
            const match = this.branch?.find((b: any) => b.branch?.branchCode === branchCode);
            this.selectBranchId = match?.branchId || '';
        }
        this.persistBranchSelection(this.selectBranchId || '', this.selectedBranch || '', true); // broadcast
        setTimeout(() => {
            this.router.navigate([this.dashboardUrl]).then(() => {
                window.location.reload();
            });
        }, 100);
    }

    setProfileImage() {
        const uploaded = localStorage.getItem('ProfileImage');
        if (uploaded) {
            this.profileImageUrl = uploaded;
            return;
        }
        const loginDataInfo = localStorage.getItem('loginDataInfo');
        if (loginDataInfo) {
            try {
                const parsed = JSON.parse(loginDataInfo);
                if (parsed?.userData?.profile) {
                    this.profileImageUrl = parsed.userData.profile;
                    return;
                }
            } catch (e) { }
        }
        const loginInfo = localStorage.getItem('loginInfo');
        if (loginInfo) {
            try {
                const parsed = JSON.parse(loginInfo);
                if (parsed?.userData?.profile) {
                    this.profileImageUrl = parsed.userData.profile;
                    return;
                }
            } catch (e) { }
        }
        this.profileImageUrl = this.defaultProfileImage;
    }

    navigateToResetMpin() {
        this.closeUserMenu();
        const loginInfo = this.auth.getLoginInfo();
        const hasMpin = loginInfo?.userData?.hasMpin ?? false;
        this.router.navigate(['/auth/reset-password'], {
            state: { source: 'mpin', hasMpin }
        });
    }

    private resolveCompanyDefaults(companyObj: any): void {
        if (!companyObj) return;

        // ─── Default Branch ───────────────────────────────────────
        const storedBranchId = localStorage.getItem('selectBranchId');
        const storedBranchCode = localStorage.getItem('selectedBranch');

        if (storedBranchId && storedBranchCode) {
            this.selectBranchId = storedBranchId;
            this.selectedBranch = storedBranchCode;
            this.defaultBranchId = companyObj.defaultBranchId || companyObj.userBranch?.[0]?.branchId || '';
            this.defaultBranchName = companyObj.defaultBranchName || companyObj.userBranch?.[0]?.branch?.branchCode || '';
        } else if (companyObj.defaultBranchId) {
            this.defaultBranchId = companyObj.defaultBranchId;
            this.defaultBranchName = companyObj.defaultBranchName || '';
            this.selectBranchId = companyObj.defaultBranchId;
            this.selectedBranch = companyObj.defaultBranchName || '';
            this.persistBranchSelection(this.selectBranchId, this.selectedBranch);
        } else {
            const firstBranch = companyObj.userBranch?.[0];
            this.defaultBranchId = firstBranch?.branchId || '';
            this.defaultBranchName = firstBranch?.branch?.branchCode || '';
            this.selectBranchId = this.defaultBranchId;
            this.selectedBranch = this.defaultBranchName;
            this.persistBranchSelection(this.selectBranchId, this.selectedBranch);
        }

        // ─── Default Role ─────────────────────────────────────────
        const storedRole = localStorage.getItem('selectedRole');
        const storedRoleName = storedRole ? JSON.parse(storedRole).role : null;

        if (storedRoleName) {
            this.currentRole = storedRoleName;
            this.defaultRoleName = companyObj.defaultRoleName || companyObj.userRole?.[0]?.role?.roleName || '';
        } else if (companyObj.defaultRoleName) {
            this.defaultRoleName = companyObj.defaultRoleName;
            this.currentRole = companyObj.defaultRoleName;
        } else {
            const firstRole = companyObj.userRole?.[0]?.role?.roleName || '';
            this.defaultRoleName = firstRole;
            this.currentRole = firstRole;
        }
    }
}