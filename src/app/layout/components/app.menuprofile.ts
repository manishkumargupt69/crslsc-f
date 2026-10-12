import { Component, computed, effect, ElementRef, inject, OnDestroy, Renderer2 } from '@angular/core';
import { animate, style, transition, trigger } from '@angular/animations';
import { LayoutService } from '@/layout/service/layout.service';
import { TooltipModule } from 'primeng/tooltip';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Subscription, BehaviorSubject } from "rxjs";
import { HttpClient } from '@angular/common/http';
import { AuthService } from '@/pages/auth/auth.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TranslationService } from '@/core/i18n/translation.service';


@Component({
    selector: '[app-menu-profile]',
    standalone: true,
    imports: [CommonModule, TooltipModule, ButtonModule, RouterModule],
    template: `
    <button (click)="toggleMenu()" [pTooltip]="tr('navbar.profile', 'Profile')" [tooltipDisabled]="isTooltipDisabled()">
            <img [src]="profileImageUrl" (error)="onProfileImageError()" alt="avatar" style="width: 32px; height: 32px;" />
            <span class="text-start">
                <strong>{{userData?.name}}</strong>
                <small>{{ role }}</small>
            </span>
            <i class="layout-menu-profile-toggler pi pi-fw" [ngClass]="{ 'pi-angle-down': menuProfilePosition() === 'start' || isHorizontal(), 'pi-angle-up': menuProfilePosition() === 'end' && !isHorizontal() }"></i>
        </button>

        <ul *ngIf="menuProfileActive()" [@menu]="isHorizontal() ? 'overlay' : 'inline'">
          
            <li [pTooltip]="tr('navbar.profile', 'Profile')" [tooltipDisabled]="isTooltipDisabled()">
                <button [routerLink]="['/profile']">
                    <i class="pi pi-user pi-fw"></i>
                    <span>{{ tr('navbar.profile', 'Profile') }}</span>
                </button>
            </li>
            
            <li [pTooltip]="tr('dialogs.logout', 'Logout')" [tooltipDisabled]="isTooltipDisabled()" [routerLink]="['auth/login']">
                <button class="w-full text-left p-link cursor-pointer flex items-center hover:bg-gray-200 px-4 py-2"
                        (click)="logout()" pRipple>
                    <i class="pi pi-power-off mr-2"></i>
                    <span>{{ tr('dialogs.logout', 'Logout') }}</span>
                </button>
            </li>
        </ul>`,
    animations: [
        trigger('menu', [
            transition('void => inline', [style({ height: 0 }), animate('400ms cubic-bezier(0.86, 0, 0.07, 1)', style({ opacity: 1, height: '*' }))]),
            transition('inline => void', [animate('400ms cubic-bezier(0.86, 0, 0.07, 1)', style({ opacity: 0, height: '0' }))]),
            transition('void => overlay', [style({ opacity: 0, transform: 'scaleY(0.8)' }), animate('.12s cubic-bezier(0, 0, 0.2, 1)')]),
            transition('overlay => void', [animate('.1s linear', style({ opacity: 0 }))])
        ])
    ],
    host: {
        class: 'layout-menu-profile'
    }
})
export class AppMenuProfile implements OnDestroy {
    readonly defaultProfileImage = '/images/default-image.png';
    layoutService = inject(LayoutService);
    renderer = inject(Renderer2);
    auth = inject(AuthService);
    translation = inject(TranslationService);
    el = inject(ElementRef);

    isHorizontal = computed(() => this.layoutService.isHorizontal() && this.layoutService.isDesktop());

    menuProfileActive = computed(() => this.layoutService.layoutState().menuProfileActive);

    menuProfilePosition = computed(() => this.layoutService.layoutConfig().menuProfilePosition);

    isTooltipDisabled = computed(() => !this.layoutService.isSlim());

    subscription!: Subscription;

    outsideClickListener: any;
    loginInfo: any;
    userData: any;
    role: any;
    profileImageUrl: string = this.defaultProfileImage;
    private hasTriedProfileImageRefresh = false;

    constructor(
        private http: HttpClient,
        private router: Router,
        private authService: AuthService,
        private commonService: CommonFunctionService,
    ) {
        this.subscription = this.layoutService.overlayOpen$.subscribe(() => {
            if (this.isHorizontal() && this.menuProfileActive()) {
                this.layoutService.layoutState.update(value => ({ ...value, menuProfileActive: false }))
            }
        })

        effect(() => {
            if (this.isHorizontal() && this.menuProfileActive() && !this.outsideClickListener) {
                this.bindOutsideClickListener();
            }

            if (!this.menuProfileActive() && this.isHorizontal()) {
                this.unbindOutsideClickListener();
            }
        })
        this.setUserData();
        this.setProfileImage();
        this.commonService.profileImage$.subscribe(url => {
            this.profileImageUrl = url;
            this.hasTriedProfileImageRefresh = false;
        });
        // Subscribe to a new BehaviorSubject for user data changes
        if (this.commonService.profileUserData$) {
            this.commonService.profileUserData$.subscribe(userData => {
                if (userData) {
                    this.userData = userData;
                }
            });
        }
        // Apply selectedRole from localStorage in role
        const selectedRole = JSON.parse(localStorage.getItem('selectedRole')!!);
        if (selectedRole) {
            this.role = selectedRole?.role;
        }
        this.auth.selectedRole$.subscribe(selectedRole => {
            if (selectedRole) {
                this.role = selectedRole?.role;
                localStorage.setItem('selectedRole', JSON.stringify({
                    role:this.role,
                    roleId:selectedRole?.roleId
                  }));
            }
        });
    }

    bindOutsideClickListener() {
        if (this.isHorizontal()) {
            this.outsideClickListener = this.renderer.listen(document, 'click', (event: MouseEvent) => {
                if (this.menuProfileActive()) {
                    const isOutsideClicked = !(this.el.nativeElement.isSameNode(event.target) || this.el.nativeElement.contains(event.target))
                    if (isOutsideClicked) {
                        this.layoutService.layoutState.update(value => ({ ...value, menuProfileActive: false }))
                    }
                }
            })
        }
    }

    unbindOutsideClickListener() {
        if (this.outsideClickListener) {
            this.outsideClickListener();
            this.outsideClickListener = null;
        }
    }

    ngOnDestroy() {
        this.subscription.unsubscribe();
        this.unbindOutsideClickListener();
    }

    toggleMenu() {
        this.layoutService.onMenuProfileToggle();
    }

    logout() {
        this.auth.logoutFunction();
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

    setProfileImage() {
        // 1. Check for uploaded profile image
        const uploaded = localStorage.getItem('ProfileImage');
        if (uploaded) {
            this.profileImageUrl = uploaded;
            return;
        }
        // 2. Check for login profile image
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
        const loginData = localStorage.getItem('loginData');
        if (loginData) {
            try {
                const parsed = JSON.parse(loginData);
                if (parsed?.userData?.profile) {
                    this.profileImageUrl = parsed.userData.profile;
                    return;
                }
            } catch (e) { }
        }
        // 3. Fallback to default avatar
        this.profileImageUrl = this.defaultProfileImage;
    }

    setUserData() {
        const loginInfo = this.authService.getLoginInfo();
        this.userData = loginInfo?.userData;
    }

    tr(key: string, fallback?: string): string {
        return this.translation.translate(key, fallback ?? key);
    }
}
