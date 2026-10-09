import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { SessionStore } from '@/core/session';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { EmployeeItem } from '../employee.models';
import { EmployeeService } from '../employee.service';
import { EmployeeListComponent } from './employee-list.component';

describe('EmployeeListComponent', () => {
  let component: EmployeeListComponent;
  let fixture: ComponentFixture<EmployeeListComponent>;
  let employeeServiceMock: {
    getEmployees: ReturnType<typeof vi.fn>;
    activeInactiveEmployee: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };
  let roleManagementServiceMock: {
    getPermissionsForComponent: ReturnType<typeof vi.fn>;
  };
  let commonFunctionServiceMock: {
    canEditByClientId: ReturnType<typeof vi.fn>;
  };

  const mockEmployeeItem: EmployeeItem = {
    id: 'emp-101',
    employeeCode: 'EMP101',
    firstName: 'Arun',
    lastName: 'Kumar',
    fullName: 'Arun Kumar',
    email: 'arun@clsrc.com',
    phoneNumber: '9876543210',
    departmentId: 'dept-1',
    department: { id: 'dept-1', nameCode: 'Operations' },
    roleId: 'role-1',
    role: { id: 'role-1', nameCode: 'Supervisor' },
    designationId: 'des-1',
    designation: { id: 'des-1', codeValue: 'Fleet Lead' },
    clientId: 'client-10',
    isActive: true,
  };

  beforeEach(async () => {
    employeeServiceMock = {
      getEmployees: vi.fn().mockReturnValue(
        of({
          items: [mockEmployeeItem],
          totalRecords: 1,
          page: 1,
          pageSize: 25,
        }),
      ),
      activeInactiveEmployee: vi.fn().mockReturnValue(
        of({ status: 'success', message: 'Employee status updated successfully' }),
      ),
    };

    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    roleManagementServiceMock = {
      getPermissionsForComponent: vi.fn().mockReturnValue({
        read: true,
        write: true,
      }),
    };

    commonFunctionServiceMock = {
      canEditByClientId: vi.fn().mockReturnValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [EmployeeListComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: EmployeeService, useValue: employeeServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: RoleManagementService, useValue: roleManagementServiceMock },
        { provide: CommonFunctionService, useValue: commonFunctionServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EmployeeListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and load employee list', () => {
    expect(component).toBeTruthy();
    expect(employeeServiceMock.getEmployees).toHaveBeenCalledWith({
      search: undefined,
      page: 1,
      pageSize: 25,
    });
    expect(component.rowData().length).toBe(1);
    expect(component.totalRecords()).toBe(1);
  });

  it('should set toolbar permissions and keep delete explicitly false', () => {
    expect(roleManagementServiceMock.getPermissionsForComponent).toHaveBeenCalledWith(
      'config',
      'employee',
    );
    expect(component.permissions().read).toBe(true);
    expect(component.permissions().write).toBe(true);
    expect(component.permissions().delete).toBe(false);
  });

  it('should trigger search and reload data from page 1', () => {
    component.onSearch('Arun');

    expect(component.currentSearch()).toBe('Arun');
    expect(component.currentPage()).toBe(1);
    expect(employeeServiceMock.getEmployees).toHaveBeenCalledWith({
      search: 'Arun',
      page: 1,
      pageSize: 25,
    });
  });

  it('should handle pagination changes', () => {
    component.onPageChange({ page: 1, rows: 50, first: 50 });

    expect(component.currentPage()).toBe(2);
    expect(component.pageSize()).toBe(50);
    expect(employeeServiceMock.getEmployees).toHaveBeenCalledWith({
      search: undefined,
      page: 2,
      pageSize: 50,
    });
  });

  it('should navigate to form on Add using ROUTE_ENDPOINTS', () => {
    component.onAdd();

    expect(routerMock.navigate).toHaveBeenCalledWith(
      [ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.FORM],
      {
        state: {
          info: {
            master: 'employee',
            initialValue: {},
            returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST,
          },
        },
      },
    );
  });

  it('should navigate to form on View with viewOnly state and ROUTE_ENDPOINTS', () => {
    component.onView(mockEmployeeItem);

    expect(routerMock.navigate).toHaveBeenCalledWith(
      [ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.FORM, 'emp-101'],
      {
        queryParams: { mode: 'view' },
        state: {
          info: {
            master: 'employee',
            initialValue: mockEmployeeItem,
            returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST,
            viewOnly: true,
          },
        },
      },
    );
  });

  it('should navigate to form on Edit when client ownership matches', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(true);

    component.onEdit(mockEmployeeItem);

    expect(commonFunctionServiceMock.canEditByClientId).toHaveBeenCalledWith('client-10');
    expect(routerMock.navigate).toHaveBeenCalledWith(
      [ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.FORM, 'emp-101'],
      {
        state: {
          info: {
            master: 'employee',
            initialValue: mockEmployeeItem,
            returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST,
          },
        },
      },
    );
  });

  it('should block Edit navigation and show error toast when client ownership fails', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(false);

    component.onEdit(mockEmployeeItem);

    expect(routerMock.navigate).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
      }),
    );
  });

  it('should handle API errors gracefully during loadData', () => {
    employeeServiceMock.getEmployees.mockReturnValue(throwError(() => new Error('Server error')));

    component.loadData();

    expect(component.loading()).toBe(false);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
      }),
    );
  });

  // ── Activate / Deactivate Tests ─────────────────────────────────────────────

  it('should dynamically update customActions based on selected row active status', () => {
    // When no row is selected
    component.selectedRow.set(null);
    let actions = component.customActions();
    expect(actions.length).toBe(1);
    expect(actions[0].id).toBe('toggleStatus');
    expect(actions[0].label).toBe('label.changeStatus');

    // When an active row is selected -> option to Deactivate
    component.selectedRow.set(mockEmployeeItem);
    actions = component.customActions();
    expect(actions[0].label).toBe('buttons.deactivate');
    expect(actions[0].icon).toBe('pi pi-ban');
    expect(actions[0].severity).toBe('warn');

    // When an inactive row is selected -> option to Activate
    component.selectedRow.set({ ...mockEmployeeItem, isActive: false });
    actions = component.customActions();
    expect(actions[0].label).toBe('buttons.activate');
    expect(actions[0].icon).toBe('pi pi-check-circle');
    expect(actions[0].severity).toBe('success');
  });

  it('should not show customActions or row action when write permission is false', () => {
    component.permissions.set({ read: true, write: false, delete: false });

    expect(component.customActions().length).toBe(0);
    expect(component.rowActions().some((a) => a.action === 'toggleStatus')).toBe(false);
  });

  it('should show warning toast when custom action is clicked with no row selected', () => {
    component.selectedRow.set(null);

    component.onCustomActionClick({
      action: { id: 'toggleStatus', icon: 'pi pi-sync' },
      row: null,
    });

    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'warn',
        summary: expect.any(String),
      }),
    );
    expect(component.showStatusDialog()).toBe(false);
  });

  it('should open status dialog when custom action is clicked with a selected row', () => {
    component.selectedRow.set(mockEmployeeItem);

    component.onCustomActionClick({
      action: { id: 'toggleStatus', icon: 'pi pi-ban' },
      row: mockEmployeeItem,
    });

    expect(component.showStatusDialog()).toBe(true);
    expect(component.selectedRowForStatus()).toEqual(mockEmployeeItem);
    expect(component.statusForm.get('reason')?.value).toBe('');
    expect(component.statusForm.get('remark')?.value).toBe('');
  });

  it('should open status dialog when row action toggleStatus is clicked', () => {
    component.onRowActionClick({
      action: 'toggleStatus',
      data: mockEmployeeItem,
    });

    expect(component.showStatusDialog()).toBe(true);
    expect(component.selectedRowForStatus()).toEqual(mockEmployeeItem);
  });

  it('should not submit toggle status when form is invalid (reason is required)', () => {
    component.openToggleStatusDialog(mockEmployeeItem);
    component.statusForm.patchValue({ reason: '', remark: '' });

    component.submitToggleStatus();

    expect(component.statusForm.invalid).toBe(true);
    expect(component.statusForm.get('reason')?.touched).toBe(true);
    expect(employeeServiceMock.activeInactiveEmployee).not.toHaveBeenCalled();
    expect(component.isSubmittingStatus()).toBe(false);
  });

  it('should submit toggle status with inverted isActive boolean and payload', () => {
    component.openToggleStatusDialog(mockEmployeeItem); // mockEmployeeItem.isActive is true
    component.statusForm.patchValue({
      reason: 'Relocated to branch office',
      remark: 'Requested by HR',
    });

    component.submitToggleStatus();

    expect(employeeServiceMock.activeInactiveEmployee).toHaveBeenCalledWith(
      'emp-101',
      {
        isActive: false, // Inverted from true
        reason: 'Relocated to branch office',
        remark: 'Requested by HR',
      },
    );
    expect(component.showStatusDialog()).toBe(false);
    expect(component.selectedRowForStatus()).toBeNull();
    expect(component.selectedRow()).toBeNull();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
      }),
    );
    expect(employeeServiceMock.getEmployees).toHaveBeenCalled();
  });

  it('should correctly normalize string "true" and "false" status values', () => {
    expect(component.normalizeIsActive(true)).toBe(true);
    expect(component.normalizeIsActive('true')).toBe(true);
    expect(component.normalizeIsActive('True')).toBe(true);
    expect(component.normalizeIsActive(false)).toBe(false);
    expect(component.normalizeIsActive('false')).toBe(false);
    expect(component.normalizeIsActive(null)).toBe(false);
    expect(component.normalizeIsActive(undefined)).toBe(false);

    // Test with string 'false' status row
    const inactiveRow = { ...mockEmployeeItem, isActive: 'false' as any };
    component.openToggleStatusDialog(inactiveRow);
    component.statusForm.patchValue({ reason: 'Reinstating active employee' });

    component.submitToggleStatus();

    expect(employeeServiceMock.activeInactiveEmployee).toHaveBeenCalledWith(
      'emp-101',
      {
        isActive: true, // Inverted from string 'false' -> false -> true
        reason: 'Reinstating active employee',
      },
    );
  });

  it('should handle API errors during status toggle submission', () => {
    employeeServiceMock.activeInactiveEmployee.mockReturnValue(
      throwError(() => ({ error: { message: 'Failed to update employee status' } })),
    );

    component.openToggleStatusDialog(mockEmployeeItem);
    component.statusForm.patchValue({ reason: 'Disciplinary suspension' });

    component.submitToggleStatus();

    expect(component.isSubmittingStatus()).toBe(false);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'Failed to update employee status',
      }),
    );
  });

  it('should not expose delete action or call delete on EmployeeListComponent', () => {
    expect((component as any).onDelete).toBeUndefined();
    expect(component.permissions().delete).toBe(false);
    expect(component.rowActions().some((a) => a.action === 'delete')).toBe(false);
  });
});
