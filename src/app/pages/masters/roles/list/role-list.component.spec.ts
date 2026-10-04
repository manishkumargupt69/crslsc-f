import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { TranslationService } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { RoleListComponent } from './role-list.component';
import { RoleService } from '../role.service';

describe('RoleListComponent', () => {
  let fixture: ComponentFixture<RoleListComponent>;
  let component: RoleListComponent;

  let roleServiceMock: {
    getRoles: ReturnType<typeof vi.fn>;
    deleteRole: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
    navigateByUrl: ReturnType<typeof vi.fn>;
    url: string;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };
  let confirmationServiceMock: {
    confirm: ReturnType<typeof vi.fn>;
  };
  let commonFunctionServiceMock: {
    canEditByClientId: ReturnType<typeof vi.fn>;
  };
  let roleManagementServiceMock: {
    getPermissionsForComponent: ReturnType<typeof vi.fn>;
  };

  const sampleRoles = [
    {
      id: 'role-1',
      code: 'R-0001',
      roleName: 'Admin',
      admin: true,
      clientId: 'client-1',
    },
    {
      id: 'role-2',
      code: 'R-0002',
      roleName: 'Dispatcher',
      admin: false,
      clientId: 'client-2',
    },
  ];

  beforeEach(async () => {
    sessionStorage.clear();

    roleServiceMock = {
      getRoles: vi.fn().mockReturnValue(
        of({
          items: sampleRoles,
          totalRecords: 2,
        }),
      ),
      deleteRole: vi.fn().mockReturnValue(of({ status: 'success' })),
    };

    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
      navigateByUrl: vi.fn().mockResolvedValue(true),
      url: '/masters/global/roles',
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    confirmationServiceMock = {
      confirm: vi.fn(),
    };

    commonFunctionServiceMock = {
      canEditByClientId: vi.fn().mockReturnValue(true),
    };

    roleManagementServiceMock = {
      getPermissionsForComponent: vi.fn().mockReturnValue({
        read: true,
        write: true,
        delete: true,
      }),
    };

    await TestBed.configureTestingModule({
      imports: [RoleListComponent],
      providers: [
        TranslationService,
        { provide: RoleService, useValue: roleServiceMock },
        { provide: Router, useValue: routerMock },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({ moduleName: 'global', componentName: 'role' }),
            snapshot: { queryParams: {} },
          },
        },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: CommonFunctionService, useValue: commonFunctionServiceMock },
        { provide: RoleManagementService, useValue: roleManagementServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and load data on init', () => {
    expect(component).toBeTruthy();
    expect(roleServiceMock.getRoles).toHaveBeenCalled();
    expect(component.rowData().length).toBe(2);
    expect(component.totalRecords()).toBe(2);
  });

  it('should resolve permissions from RoleManagementService and sync with sessionStorage', () => {
    expect(roleManagementServiceMock.getPermissionsForComponent).toHaveBeenCalledWith(
      'global',
      'role',
    );
    expect(sessionStorage.getItem('currentModule')).toBe('global');
    expect(sessionStorage.getItem('currentComponent')).toBe('role');
    expect(component.permissions()).toEqual({
      read: true,
      write: true,
      delete: true,
    });
  });

  it('should navigate to form route onAdd with correct state', () => {
    component.onAdd();

    expect(routerMock.navigate).toHaveBeenCalledWith(
      [ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.FORM],
      {
        state: {
          info: {
            master: 'role',
            initialValue: {},
            returnUrl: '/masters/global/roles',
            mode: 'add',
          },
        },
      },
    );
  });

  it('should navigate to view route onView with viewOnly flag', () => {
    component.onView(sampleRoles[0]);

    expect(routerMock.navigateByUrl).toHaveBeenCalledWith(
      ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.VIEW('role-1'),
      {
        state: {
          info: {
            master: 'role',
            initialValue: sampleRoles[0],
            returnUrl: '/masters/global/roles',
            viewOnly: true,
            mode: 'view',
            id: 'role-1',
          },
        },
      },
    );
  });

  it('should check canEditByClientId on onEdit and warn if not allowed', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(false);

    component.onEdit(sampleRoles[1]);

    expect(commonFunctionServiceMock.canEditByClientId).toHaveBeenCalledWith('client-2');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'warn',
      }),
    );
    expect(routerMock.navigateByUrl).not.toHaveBeenCalled();
  });

  it('should navigate on onEdit when canEditByClientId returns true', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(true);

    component.onEdit(sampleRoles[0]);

    expect(commonFunctionServiceMock.canEditByClientId).toHaveBeenCalledWith('client-1');
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith(
      ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.EDIT('role-1'),
      {
        state: {
          info: {
            master: 'role',
            initialValue: sampleRoles[0],
            returnUrl: '/masters/global/roles',
            mode: 'edit',
            id: 'role-1',
          },
        },
      },
    );
  });

  it('should prompt confirmation with count of selected roles on onDelete and execute deletion on accept', () => {
    component.selectedRows.set(sampleRoles);

    component.onDelete();

    expect(confirmationServiceMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining('2'),
      }),
    );

    // Verify accept callback deletes roles without ownership check
    const confirmConfig = confirmationServiceMock.confirm.mock.calls[0][0];
    confirmConfig.accept();

    expect(roleServiceMock.deleteRole).toHaveBeenCalledWith(['role-1', 'role-2']);
    expect(commonFunctionServiceMock.canEditByClientId).not.toHaveBeenCalled();
  });

  it('should warn on onDelete when no row is selected', () => {
    component.selectedRows.set([]);
    component.selectedRow.set(null);

    component.onDelete();

    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'warn',
      }),
    );
    expect(confirmationServiceMock.confirm).not.toHaveBeenCalled();
  });
});
