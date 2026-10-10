import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { UtilityService } from '@/layout/service/utility.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { GlobalService } from '@/pages/masterData/global/global.service';
import { ConfigService } from '../config.service';
import { TranslationService } from '@/core/i18n/translation.service';

interface RoleOption {
  id: string | number;
  roleName: string;
  displayLabel: string;
}

interface TableOption {
  label: string;
  value: string;
}

interface AccessManagementInitialValue {
  id?: string;
  tableName?: string | null;
  roleId?: string | null;
  roleName?: string | null;
  clientId?: number | null;
  settings?: Array<{ field: string; headerName: string; hide?: boolean;[key: string]: any }>;
  Role?: {
    id?: string;
    roleName?: string;
  };
}

@Component({
  selector: 'app-access-management',
  standalone: true,
  imports: [CommonModule, FormsModule, DropdownModule],
  templateUrl: './acess-management.component.html',
  styleUrl: './acess-management.component.scss'
})
export class AccessManagementComponent implements OnInit {
  selectedTable: string | null = null;
  selectedRoleId: string | number | null = null;
  initialValue: AccessManagementInitialValue | null = null;
  isEditMode = false;

  tableFilterTouched: boolean = false;

  roleDropdownOptions: RoleOption[] = [];
  roleFilterTouched: boolean = false;
  tableDropdownOptions: TableOption[] = [];

  columns: Array<{ field: string; headerName: string; selected: boolean }> = [];

  loadingTables = false;
  loadingRoles = false;
  loadingColumns = false;
  loadingSave = false;

  columnsError = false;
  private configService = inject(ConfigService);
  private utilityService = inject(UtilityService);
  private router = inject(Router);
  private globalService = inject(GlobalService);
  private commonFunctionService = inject(CommonFunctionService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  constructor() {
    this.readNavigationState();
    this.seedInitialEditValues();
  }

  goBack() {
    this.router.navigate(['/master/config/access-management-table']);
  }

  ngOnInit(): void {
    this.fetchRoles();
  }

  private readNavigationState() {
    const currentNavigation = this.router.getCurrentNavigation();
    const navigationInfo = currentNavigation?.extras?.info as { initialValue?: AccessManagementInitialValue } | undefined;
    const historyInfo = window.history.state?.info as { initialValue?: AccessManagementInitialValue } | undefined;
    const initialValue = navigationInfo?.initialValue || historyInfo?.initialValue;

    if (initialValue && Object.keys(initialValue).length) {
      this.initialValue = initialValue as AccessManagementInitialValue;
      this.isEditMode = true;
    }
  }

  private seedInitialEditValues() {
    if (!this.initialValue || !this.isEditMode) {
      return;
    }

    this.selectedRoleId = this.initialValue.roleId || this.initialValue.Role?.id || null;
    this.selectedTable = this.initialValue.tableName || null;

    if (this.selectedTable) {
      this.ensureInitialTableOption(this.selectedTable);
    }

    this.applyInitialColumns();
  }

  fetchRoles() {
    this.loadingRoles = true;
    const payload: any = {
      sortBy: 'roleName',
      sortOrder: 'asc',
      include: { company: { select: { name: true } } }
    };

    if (this.commonFunctionService.getCurrentUserClientId() === 1000) {
      payload.filters = {
        roleName: 'Client Admin'
      };
    }

    this.globalService.getRole(payload).subscribe({
      next: (res: any) => {
        this.loadingRoles = false;
        this.roleDropdownOptions = (res?.data?.data || []).map((role: any) => ({
          id: role.id,
          roleName: role.roleName,
          displayLabel: role.company?.name ? `${role.roleName} (${role.company.name})` : role.roleName
        }));

        this.ensureInitialRoleOption();
        this.applyInitialSelection();
      },
      error: (err: any) => {
        this.loadingRoles = false;
        this.utilityService.showError(err?.error?.message || 'Failed to load roles.');
      }
    });
  }

  private applyInitialSelection() {
    if (!this.initialValue || !this.isEditMode) {
      return;
    }

    const prefilledRoleId = this.initialValue.roleId || this.initialValue.Role?.id || null;
    const prefilledTableName = this.initialValue.tableName || null;

    if (prefilledRoleId) {
      this.selectedRoleId = prefilledRoleId;
      this.roleFilterTouched = false;
      this.fetchTableNamesByRole(prefilledRoleId, {
        preselectTableName: prefilledTableName,
        useInitialSettings: true
      });
      return;
    }

    if (prefilledTableName) {
      this.selectedTable = prefilledTableName;
      this.ensureInitialTableOption(prefilledTableName);
      this.applyInitialColumns();
    }
  }

  private ensureInitialRoleOption() {
    if (!this.initialValue) {
      return;
    }

    const roleId = this.initialValue.roleId || this.initialValue.Role?.id;
    const roleName = this.initialValue.roleName || this.initialValue.Role?.roleName;

    if (!roleId || !roleName) {
      return;
    }

    const exists = this.roleDropdownOptions.some(role => String(role.id) === String(roleId));
    if (!exists) {
      this.roleDropdownOptions = [
        {
          id: roleId,
          roleName,
          displayLabel: roleName
        },
        ...this.roleDropdownOptions
      ];
    }
  }

  private ensureInitialTableOption(tableName: string) {
    const exists = this.tableDropdownOptions.some(option => option.value === tableName);
    if (!exists) {
      this.tableDropdownOptions = [
        ...this.tableDropdownOptions,
        { label: tableName, value: tableName }
      ];
    }
  }

  onRoleChange() {
    this.roleFilterTouched = true;
    this.selectedTable = null;
    this.tableFilterTouched = false;
    this.tableDropdownOptions = [];
    this.columns = [];

    if (!this.selectedRoleId) {
      return;
    }

    this.fetchTableNamesByRole(this.selectedRoleId);
  }

  fetchTableNamesByRole(
    roleId: string | number,
    options?: { preselectTableName?: string | null; useInitialSettings?: boolean }
  ) {
    this.loadingTables = true;
    const payload: any = {
      page: 1,
      limit: 1000000,
      sortBy: 'tableName',
      sortOrder: 'asc',
      clientId: this.commonFunctionService.getCurrentUserClientId(),
      filters: { targetRoleId: roleId },
      select: { tableName: true }
    };

    this.configService.searchTableSettings(payload).subscribe({
      next: (res: any) => {
        this.loadingTables = false;
        const data = res?.data?.data || [];
        const tableNames = data
          .map((item: any) => item?.tableName as string | null | undefined)
          .filter((tableName: string | null | undefined): tableName is string => !!tableName);
        const uniqueTables = [...new Set<string>(tableNames)];

        this.tableDropdownOptions = uniqueTables.map((tableName: string) => ({
          label: tableName,
          value: tableName
        }));

        const preselectTableName = options?.preselectTableName || null;
        if (preselectTableName) {
          this.ensureInitialTableOption(preselectTableName);
          this.selectedTable = preselectTableName;

          if (options?.useInitialSettings) {
            this.applyInitialColumns();
          } else {
            this.onTableChange();
          }
        }
      },
      error: (err: any) => {
        this.loadingTables = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadTables', 'Failed to load tables.'));
      }
    });
  }

  onTableChange() {
    this.tableFilterTouched = true;

    if (!this.selectedTable || !this.selectedRoleId) {
      this.columns = [];
      return;
    }

    this.columnsError = false;
    this.loadingColumns = true;
    this.columns = [];

    if (this.isEditMode && this.shouldUseInitialSettings()) {
      this.loadingColumns = false;
      this.applyInitialColumns();
      return;
    }

    const payload = {
      tableName: this.selectedTable,
      clientId: this.commonFunctionService.getCurrentUserClientId(),
      targetRoleId: this.selectedRoleId
    };

    this.configService.getEffectiveSettingByTableName(payload).subscribe({
      next: (res: any) => {
        this.loadingColumns = false;
        const settings = res?.data?.settings || [];
        this.columns = settings.map((column: any) => ({
          ...column,
          selected: column?.hide === false
        }));
      },
      error: (err: any) => {
        this.loadingColumns = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToLoadTableColumns', 'Failed to load table columns.'));
      }
    });
  }

  private shouldUseInitialSettings(): boolean {
    return !!(
      this.initialValue?.settings?.length &&
      this.initialValue?.tableName === this.selectedTable &&
      String(this.initialValue?.roleId || this.initialValue?.Role?.id || '') === String(this.selectedRoleId || '')
    );
  }

  private applyInitialColumns() {
    const settings = this.initialValue?.settings || [];
    this.columns = settings.map((column: any) => ({
      ...column,
      selected: column?.hide === false
    }));
    this.columnsError = false;
  }

  validateColumns() {
    this.columnsError = !this.hasSelectedColumns();
  }

  hasSelectedColumns() {
    return this.columns.some(col => col.selected);
  }

  onSave() {
    this.columnsError = !this.hasSelectedColumns();

    if (!this.selectedTable || !this.selectedRoleId || this.columnsError) {
      this.utilityService.showWarn(this.t('errorMessages.fillMandatoryAndSelectColumn', 'Please fill all mandatory fields and select at least one column.'));
      return;
    }

    const selectedFields = new Set(
      this.columns
        .filter(col => col.selected)
        .map(col => col.field)
    );

    const settings = this.columns.map(col => {
      const { selected, ...rest } = col;
      return {
        ...rest,
        hide: !selectedFields.has(col.field)
      };
    });

    const payload = {
      tableName: this.selectedTable,
      clientId: this.commonFunctionService.getCurrentUserClientId(),
      settings,
      targetRoleId: this.selectedRoleId
    };

    this.loadingSave = true;
    this.configService.saveTableSetting(payload).subscribe({
      next: (res: any) => {
        this.loadingSave = false;
        this.utilityService.showSuccess(res.message);

        // Reset all fields after success
        this.selectedTable = null;
        this.tableFilterTouched = false;
        this.selectedRoleId = null;
        this.roleFilterTouched = false;
        this.tableDropdownOptions = [];

        this.columns = [];
        this.columnsError = false;

        // Redirect to main component after a short delay so snackbar is visible
        setTimeout(() => {
          this.goBack();
        },);
      },
      error: (err: any) => {
        this.loadingSave = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToSaveSettings', 'Failed to save settings. Please try again.'));
      }
    });
  }


  // Check if all columns are selected
  areAllColumnsSelected(): boolean {
    return this.columns.length > 0 && this.columns.every(col => col.selected);
  }
  // Toggle select/deselect all columns
  toggleSelectAllColumns(event: Event) {
    const input = event.target as HTMLInputElement;
    const checked = input.checked;
    this.columns.forEach(col => (col.selected = checked));
    this.validateColumns();
  }


}
