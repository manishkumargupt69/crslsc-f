import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { RolesFormComponent } from './roles-form.component';
import { RolesService } from './roles.service';

describe('RolesFormComponent', () => {
  let fixture: ComponentFixture<RolesFormComponent>;
  let component: RolesFormComponent;
  let rolesServiceMock: {
    getAvailablePermissions: ReturnType<typeof vi.fn>;
    getRoleById: ReturnType<typeof vi.fn>;
    createRole: ReturnType<typeof vi.fn>;
    updateRole: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  const mockPermissions = [
    {
      module: 'Dashboard',
      permissions: [
        {
          id: 'perm-1',
          code: 'DASHBOARD_VIEW',
          name: 'View Dashboard',
          module: 'Dashboard',
        },
      ],
    },
    {
      module: 'Clients',
      permissions: [
        {
          id: 'perm-2',
          code: 'CLIENT_VIEW',
          name: 'View Clients',
          module: 'Clients',
        },
        {
          id: 'perm-3',
          code: 'CLIENT_ADD',
          name: 'Add Client',
          module: 'Clients',
        },
      ],
    },
  ];

  beforeEach(async () => {
    rolesServiceMock = {
      getAvailablePermissions: vi.fn().mockReturnValue(of(mockPermissions)),
      getRoleById: vi.fn().mockReturnValue(of(null)),
      createRole: vi.fn().mockReturnValue(of({ id: 'role-new', roleCode: 'ROLE_NEW' })),
      updateRole: vi.fn().mockReturnValue(of({ id: 'role-1', roleCode: 'ROLE_UPDATED' })),
    };
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          state: {
            mode: 'add',
            returnUrl: '/settings/roles',
            initialValue: null,
          },
        },
      }),
    };
    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [RolesFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: RolesService, useValue: rolesServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RolesFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with add mode and load permission matrix', () => {
    expect(component).toBeTruthy();
    expect(component.mode()).toBe('add');
    expect(component.returnUrl()).toBe('/settings/roles');
    expect(component.permissionGroups().length).toBe(2);
  });

  it('should allow deactivation when form and permissions are pristine', () => {
    expect(component.canDeactivate()).toBe(true);
  });

  it('should toggle individual permission selection', () => {
    expect(component.isPermissionSelected('DASHBOARD_VIEW')).toBe(false);

    component.togglePermission('DASHBOARD_VIEW');
    expect(component.isPermissionSelected('DASHBOARD_VIEW')).toBe(true);
    expect(component.totalSelectedCount()).toBe(1);

    component.togglePermission('DASHBOARD_VIEW');
    expect(component.isPermissionSelected('DASHBOARD_VIEW')).toBe(false);
    expect(component.totalSelectedCount()).toBe(0);
  });

  it('should toggle all module permissions via select all', () => {
    const clientsModule = mockPermissions[1];
    expect(component.isModuleAllSelected(clientsModule)).toBe(false);

    component.toggleModulePermissions(clientsModule);
    expect(component.isModuleAllSelected(clientsModule)).toBe(true);
    expect(component.isPermissionSelected('CLIENT_VIEW')).toBe(true);
    expect(component.isPermissionSelected('CLIENT_ADD')).toBe(true);

    component.toggleModulePermissions(clientsModule);
    expect(component.isModuleAllSelected(clientsModule)).toBe(false);
    expect(component.isPermissionSelected('CLIENT_VIEW')).toBe(false);
  });

  it('should submit role create with selected permissions', () => {
    component.form.patchValue({
      roleCode: 'ROLE_TESTER',
      roleName: 'QA Tester',
      description: 'Test user role',
      isActive: true,
    });
    component.togglePermission('DASHBOARD_VIEW');

    component.onSubmit();

    expect(rolesServiceMock.createRole).toHaveBeenCalledWith(
      expect.objectContaining({
        roleCode: 'ROLE_TESTER',
        roleName: 'QA Tester',
        permissions: ['DASHBOARD_VIEW'],
      }),
    );
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/settings/roles');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });
});
