import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { environment } from 'src/environment/environment';
import { AdminService } from '../admin.service';
import { UserService } from './user.service';

@Component({
  selector: 'app-user',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule],
  templateUrl: './user.component.html',
  styleUrl: './user.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class UserComponent implements OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private adminService = inject(AdminService);
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private userService = inject(UserService);
  private destroy$ = new Subject<void>();
  private commonFunctionService = inject(CommonFunctionService)
  private fb = inject(FormBuilder);
  translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  moduleName = '';
  componentName = '';
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };

  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showResetPassword = false;
  selectedRowForStatus: any = null;
  showToggleStatus = false;
  toggleStatusDialogVisible = false;
  toggleStatusSubmitting = false;
  toggleStatusTarget: any | null = null;
  toggleStatusForm = this.fb.nonNullable.group({
    reason: ['', [Validators.required]],
    remark: ['']
  });

  resetPasswordDialogVisible = false;
  resetPasswordSubmitting = false;
  resetPasswordTarget: any | null = null;
  showResetPasswordValue = false;
  resetPasswordForm = this.fb.nonNullable.group({
    newPassword: ['', [Validators.required]]
  });
  columnDefs = [];
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true
  };

  // theme = themeQuartz.withParams({ accentColor: 'blue' });
  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  exportFn = (payload: any) => this.adminService.getUser(this.buildPayload(payload));
  constructor(private route: ActivatedRoute) { }

  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        // Store in session storage for persistence
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        // If no query params, try to get from session storage
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });
    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }
  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.showResetPassword = permissions.includes('write') && this.commonFunctionService.isCurrentUserClientAdmin();
    this.showToggleStatus = permissions.includes('write');
  }

  getData(payload: any) {
    this.adminService.getUser(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...extra,
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        vendorTeam: { select: { id: true, nameCode: true } },
        company: { select: { nameCode: true } },
        postalCode: { select: { code: true } },
        state: { select: { nameCode: true } },
        employee: { select: { id: true, employeeCode: true } },
        city: { select: { name: true } },
        activeInactiveHistory: true,
        department: { select: { nameCode: true } },
        userVendor: { select: { vendorId: true, vendor: { select: { nameCode: true, id: true } } } },
        userCustomer: { select: { customerId: true, customer: { select: { nameCode: true, id: true } } } },
        userCompany: {
          select: {
            companyId: true,
            company: {
              select: {
                name: true,
                email: true,
                legalName: true,
                nameCode: true
              }
            },
            userBranch: {
              select: {
                id: true,
                branchId: true,
                branch: {
                  select: {
                    id: true,
                    branchName: true,
                    branchCode: true,
                    nameCode: true
                  },
                },
              },
            },
            userRole: {
              select: {
                roleId: true,
                role: {
                  select: {
                    id: true,
                    roleName: true,
                    nameCode: true,
                    roleComponent: {
                      select: {
                        componentId: true,
                        action: true,
                        hasAccess: true,
                        component: {
                          select: {
                            id: true,
                            moduleName: true,
                            componentName: true,
                            componentType: true,
                            description: true,
                            parentId: true,
                            routeLink: true,
                            icon: true,
                            orderNo: true,
                          },
                        },
                      },
                    },
                  },
                },
              }
            },
          },
        }
      }
    };
  }

  async addData() {
    this.router.navigate(['/masterData/admin/user/user-form'], {
      info: {
        master: 'user',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    // Before navigating, resolve your options:
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/admin/user/user-form'], {
      info: {
        master: 'user',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }
  viewData(row: any) {
    if (!row) {
      this.adminService.getUser(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      }); return;
    }
    // Before navigating, resolve your options:
    const selected = Array.isArray(row) ? row[0] : row;

    // Map userCompany to companyIds for dynamic form multi-select
    const processed = {
      ...selected,
      companyIds: Array.isArray(selected.userCompany)
        ? selected.userCompany.map((c: any) => c.companyId)
        : []
    };

    this.router.navigate(['/masterData/admin/user/user-form'], {
      info: {
        master: 'user',
        initialValue: processed,
        returnUrl: this.router.url,
        viewOnly: true

      }
    });
  }


  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item)
      ? item.map((row: any) => row.id || row).filter((id: any) => !!id)
      : typeof item === 'string'
        ? [item]
        : item && typeof item === 'object' && item.id
          ? [item.id]
          : [];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', `Are you sure you want to delete ${idArray.length} record(s)?`, { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.adminService.deleteUser(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }


  openResetPasswordDialog(row: any) {
    const rows = Array.isArray(row) ? row : row ? [row] : [];
    if (rows.length !== 1) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectExactlyOneUser', 'Please select exactly one user to reset password.')
      );
      return;
    }

    this.resetPasswordTarget = rows[0];
    this.resetPasswordForm.reset({ newPassword: '' });
    this.resetPasswordForm.markAsPristine();
    this.resetPasswordForm.markAsUntouched();
    this.showResetPasswordValue = false;
    this.resetPasswordDialogVisible = true;
  }

  onResetPasswordDialogHide() {
    if (this.resetPasswordSubmitting) return;
    this.resetPasswordDialogVisible = false;
    this.resetPasswordTarget = null;
    this.resetPasswordForm.reset({ newPassword: '' });
    this.resetPasswordForm.markAsPristine();
    this.resetPasswordForm.markAsUntouched();
    this.showResetPasswordValue = false;
  }

  submitResetPassword() {
    if (this.resetPasswordSubmitting) return;

    if (!this.resetPasswordTarget?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectUserToResetPassword', 'Please select a user to reset password.')
      );
      return;
    }

    if (this.resetPasswordForm.invalid) {
      this.resetPasswordForm.markAllAsTouched();
      return;
    }

    const rawNewPassword = this.resetPasswordForm.controls.newPassword.value;
    const ciphertext = this.commonFunctionService.getSecretKey(environment?.secretKey, rawNewPassword);
    const payload = {
      id: String(this.resetPasswordTarget.id),
      newPassword: ciphertext.password,
      iv: ciphertext.ivBase64
    };

    this.resetPasswordSubmitting = true;
    this.userService.adminResetUserPassword(payload).subscribe({
      next: (res: any) => {
        this.resetPasswordSubmitting = false;
        this.utilityService.showSuccess(
          res?.message || this.t('newPassword.passwordResetSuccess', 'Password reset successfully.')
        );
        this.onResetPasswordDialogHide();
      },
      error: (err: any) => {
        this.resetPasswordSubmitting = false;
        this.utilityService.showError(err?.error?.message || err?.message);
      }
    });
  }

  get toggleButtonLabel(): string {
    return this.selectedRowForStatus?.isActive
      ? this.t('buttons.deactivate', 'Deactivate')
      : this.t('buttons.activate', 'Activate');
  }

  get toggleButtonIcon(): string {
    return this.selectedRowForStatus?.isActive
      ? 'pi pi-ban'
      : 'pi pi-check-circle';
  }

  onSelectionChange(row: any) {
    this.selectedRowForStatus = Array.isArray(row) ? row[0] : row;
  }

  toggleActiveStatus(row: any): void {
    const rawUserData = localStorage.getItem('userData');
    const userData = rawUserData ? JSON.parse(rawUserData) : null;
    if (!userData?.isAdmin) {
      this.utilityService.showWarn(this.t('errorMessages.noPermissionAction', 'You do not have permission to perform this task.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected?.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectRow', 'Please select a row.'));
      return;
    }

    this.toggleStatusTarget = selected;
    this.toggleStatusForm.reset({ reason: '', remark: '' });
    this.toggleStatusForm.markAsPristine();
    this.toggleStatusForm.markAsUntouched();
    this.toggleStatusDialogVisible = true;
  }

  onToggleStatusDialogHide() {
    if (this.toggleStatusSubmitting) return;
    this.toggleStatusDialogVisible = false;
    this.toggleStatusTarget = null;
    this.toggleStatusForm.reset({ reason: '', remark: '' });
    this.toggleStatusForm.markAsPristine();
    this.toggleStatusForm.markAsUntouched();
  }

  submitToggleStatus() {
    if (this.toggleStatusSubmitting) return;

    if (this.toggleStatusForm.invalid) {
      this.toggleStatusForm.markAllAsTouched();
      return;
    }

    const selected = this.toggleStatusTarget;
    const newStatus = !selected.isActive;
    const actionLabel = newStatus ? 'activate' : 'deactivate';
    const userName = selected?.name || 'this user';

    // ── Confirmation popup ────────────────────────────────────
    this.confirmationService.confirm({
      message: this.t(
        newStatus ? 'dialogs.activateEmployee' : 'dialogs.deactivateEmployee',
        `Are you sure you want to ${actionLabel} ${userName}?`
      ),
      header: this.t(
        newStatus ? 'dialogs.activateEmployee' : 'dialogs.deactivateEmployee',
        `${newStatus ? 'Activate' : 'Deactivate'} Confirmation`
      ),
      icon: newStatus ? 'pi pi-check-circle' : 'pi pi-ban',
      accept: () => {
        const { reason, remark } = this.toggleStatusForm.getRawValue();
        this.toggleStatusSubmitting = true;
        this.userService.updateUserStatus(selected.id, {
          isActive: newStatus,
          reason,
          remark
        }).subscribe({
          next: () => {
            this.toggleStatusSubmitting = false;
            this.getData(this.lastPayload);
            this.selectedRowForStatus = null;
            this.onToggleStatusDialogHide();
          },
          error: () => {
            this.toggleStatusSubmitting = false;
          }
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}



