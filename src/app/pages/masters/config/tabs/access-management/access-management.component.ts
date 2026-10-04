import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Subject, takeUntil } from 'rxjs';
import { ROLE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { ConfigService } from '../../services/config.service';

interface RoleOption {
  id: string | number;
  roleName: string;
  displayLabel: string;
}

interface TableOption {
  label: string;
  value: string;
}

@Component({
  selector: 'app-access-management',
  standalone: true,
  imports: [CommonModule, FormsModule, SelectModule, TableModule, CheckboxModule, ButtonModule],
  templateUrl: './access-management.component.html',
  styleUrl: './access-management.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessManagementComponent implements OnInit, OnDestroy {
  private readonly configService = inject(ConfigService);
  private readonly apiClient = inject(ApiClientService);
  private readonly messageService = inject(MessageService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  selectedTable: string | null = null;
  selectedRoleId: string | number | null = null;
  initialValue: any = null;
  isEditMode = false;

  roleDropdownOptions: RoleOption[] = [];
  tableDropdownOptions: TableOption[] = [];
  columns: Array<{ field: string; headerName: string; selected: boolean }> = [];

  loadingRoles = false;
  loadingTables = false;
  loadingColumns = false;
  loadingSave = false;

  ngOnInit(): void {
    this.readNavigationState();
    this.fetchRoles();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private readNavigationState(): void {
    const currentNav = this.router.getCurrentNavigation();
    const navInfo = currentNav?.extras?.info as { initialValue?: any } | undefined;
    const historyState = window.history.state?.info as { initialValue?: any } | undefined;
    const initial = navInfo?.initialValue || historyState?.initialValue || window.history.state?.initialValue;

    if (initial && Object.keys(initial).length) {
      this.initialValue = initial;
      this.isEditMode = true;
      this.selectedRoleId = initial.roleId || initial.Role?.id || null;
      this.selectedTable = initial.tableName || null;
    }
  }

  fetchRoles(): void {
    this.loadingRoles = true;
    const payload: any = {
      sortBy: 'roleName',
      sortOrder: 'asc',
      include: { company: { select: { name: true } } },
    };

    if (this.commonFunctionService.getCurrentUserClientId() === 1000) {
      payload.filters = { roleName: 'Client Admin' };
    }

    this.apiClient
      .post<any>(ROLE_ENDPOINTS.GET_ALL, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.loadingRoles = false;
          this.roleDropdownOptions = (res?.data?.data || []).map((role: any) => ({
            id: role.id,
            roleName: role.roleName,
            displayLabel: role.company?.name
              ? `${role.roleName} (${role.company.name})`
              : role.roleName,
          }));

          if (this.selectedRoleId) {
            this.fetchTableNamesByRole(this.selectedRoleId);
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.loadingRoles = false;
          this.cdr.markForCheck();
        },
      });
  }

  onRoleChange(): void {
    this.selectedTable = null;
    this.tableDropdownOptions = [];
    this.columns = [];

    if (this.selectedRoleId) {
      this.fetchTableNamesByRole(this.selectedRoleId);
    }
    this.cdr.markForCheck();
  }

  fetchTableNamesByRole(roleId: string | number): void {
    this.loadingTables = true;
    const payload: any = {
      page: 1,
      limit: 1000,
      sortBy: 'tableName',
      sortOrder: 'asc',
      clientId: this.commonFunctionService.getCurrentUserClientId(),
      filters: { targetRoleId: roleId },
      select: { tableName: true },
    };

    this.configService
      .searchTableSettings(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.loadingTables = false;
          const data = res?.data?.data || [];
          const tableNames = Array.from(new Set(data.map((item: any) => item?.tableName))).filter(
            Boolean,
          ) as string[];

          this.tableDropdownOptions = tableNames.map((name) => ({ label: name, value: name }));

          if (this.selectedTable) {
            if (!this.tableDropdownOptions.some((o) => o.value === this.selectedTable)) {
              this.tableDropdownOptions.push({
                label: this.selectedTable,
                value: this.selectedTable,
              });
            }
            this.onTableChange();
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.loadingTables = false;
          this.cdr.markForCheck();
        },
      });
  }

  onTableChange(): void {
    if (!this.selectedTable || !this.selectedRoleId) {
      this.columns = [];
      return;
    }

    if (this.isEditMode && this.initialValue?.settings?.length && this.initialValue.tableName === this.selectedTable) {
      this.columns = this.initialValue.settings.map((col: any) => ({
        field: col.field,
        headerName: col.headerName || col.field,
        selected: col.hide === false,
      }));
      this.cdr.markForCheck();
      return;
    }

    this.loadingColumns = true;
    const payload = {
      tableName: this.selectedTable,
      clientId: this.commonFunctionService.getCurrentUserClientId(),
      targetRoleId: this.selectedRoleId,
    };

    this.configService
      .getEffectiveSettingByTableName(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.loadingColumns = false;
          const settings = res?.data?.settings || [];
          this.columns = settings.map((col: any) => ({
            field: col.field,
            headerName: col.headerName || col.field,
            selected: col.hide === false,
          }));
          this.cdr.markForCheck();
        },
        error: () => {
          this.loadingColumns = false;
          this.columns = [];
          this.cdr.markForCheck();
        },
      });
  }

  areAllColumnsSelected(): boolean {
    return this.columns.length > 0 && this.columns.every((c) => c.selected);
  }

  toggleSelectAll(checked: boolean): void {
    this.columns.forEach((c) => (c.selected = checked));
    this.cdr.markForCheck();
  }

  onSave(): void {
    if (!this.selectedTable || !this.selectedRoleId) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select a role and a table.',
      });
      return;
    }

    if (!this.columns.some((c) => c.selected)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select at least one column to display.',
      });
      return;
    }

    const settings = this.columns.map((col) => ({
      field: col.field,
      headerName: col.headerName,
      hide: !col.selected,
    }));

    const payload = {
      tableName: this.selectedTable,
      clientId: this.commonFunctionService.getCurrentUserClientId(),
      settings,
      targetRoleId: this.selectedRoleId,
    };

    this.loadingSave = true;
    this.configService
      .saveTableSetting(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.loadingSave = false;
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res?.message || 'Access settings saved successfully',
          });
          this.goBack();
        },
        error: (err: any) => {
          this.loadingSave = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to save access settings',
          });
          this.cdr.markForCheck();
        },
      });
  }

  goBack(): void {
    this.router.navigate([ROUTE_ENDPOINTS.MASTERS.CONFIG.MASTER_CONFIGS]);
  }
}
