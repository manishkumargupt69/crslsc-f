import { Directive, Input, TemplateRef, ViewContainerRef, OnInit, OnDestroy } from '@angular/core';
import { RoleManagementService } from '../services/role-management.service';
import { Subscription } from 'rxjs';

@Directive({
  selector: '[appAccessControl]',
  standalone: true
})
export class AccessControlDirective implements OnInit, OnDestroy {
  @Input() appAccessControlModule: string = '';
  @Input() appAccessControlComponent: string = '';
  @Input() appAccessControlPermission: string = '';
  @Input() appAccessControlPermissions: string[] = [];
  @Input() appAccessControlType: 'any' | 'all' = 'any';

  private subscription: Subscription = new Subscription();
  private hasView = false;

  constructor(
    private templateRef: TemplateRef<any>,
    private viewContainer: ViewContainerRef,
    private roleManagementService: RoleManagementService
  ) {}

  ngOnInit() {
    this.subscription.add(
      this.roleManagementService.accessControl$.subscribe(() => {
        this.updateView();
      })
    );
    this.updateView();
  }

  ngOnDestroy() {
    this.subscription.unsubscribe();
  }

  private updateView() {
    let hasAccess = false;

    if (this.appAccessControlModule && this.appAccessControlComponent) {
      if (this.appAccessControlPermission) {
        // Check single permission
        hasAccess = this.roleManagementService.hasPermission(
          this.appAccessControlModule,
          this.appAccessControlComponent,
          this.appAccessControlPermission
        );
      } else if (this.appAccessControlPermissions.length > 0) {
        // Check multiple permissions
        if (this.appAccessControlType === 'all') {
          hasAccess = this.roleManagementService.hasAllPermissions(
            this.appAccessControlModule,
            this.appAccessControlComponent,
            this.appAccessControlPermissions
          );
        } else {
          hasAccess = this.roleManagementService.hasAnyPermission(
            this.appAccessControlModule,
            this.appAccessControlComponent,
            this.appAccessControlPermissions
          );
        }
      } else {
        // Check component access
        hasAccess = this.roleManagementService.hasComponentAccess(
          this.appAccessControlModule,
          this.appAccessControlComponent
        );
      }
    } else if (this.appAccessControlModule) {
      // Check module access
      hasAccess = this.roleManagementService.hasModuleAccess(this.appAccessControlModule);
    }

    if (hasAccess && !this.hasView) {
      this.viewContainer.createEmbeddedView(this.templateRef);
      this.hasView = true;
    } else if (!hasAccess && this.hasView) {
      this.viewContainer.clear();
      this.hasView = false;
    }
  }
} 