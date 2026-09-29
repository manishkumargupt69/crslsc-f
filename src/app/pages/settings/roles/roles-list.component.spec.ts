import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { RolesListComponent } from './roles-list.component';
import { RolesService } from './roles.service';

describe('RolesListComponent', () => {
  let fixture: ComponentFixture<RolesListComponent>;
  let component: RolesListComponent;
  let rolesServiceMock: {
    getRoles: ReturnType<typeof vi.fn>;
    deleteRole: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
  };
  let confirmationServiceMock: {
    confirm: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    rolesServiceMock = {
      getRoles: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 'role-1',
              roleCode: 'ROLE_ADMIN',
              roleName: 'System Administrator',
              description: 'Superuser',
              permissions: ['DASHBOARD_VIEW'],
              isSystemRole: true,
              isActive: true,
            },
            {
              id: 'role-2',
              roleCode: 'ROLE_OPERATIONS',
              roleName: 'Operations Specialist',
              description: 'Coordinator',
              permissions: ['DASHBOARD_VIEW', 'CLIENT_VIEW'],
              isSystemRole: false,
              isActive: true,
            },
          ],
          totalRecords: 2,
          page: 1,
          pageSize: 10,
        }),
      ),
      deleteRole: vi.fn().mockReturnValue(of(true)),
    };
    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
    };
    confirmationServiceMock = {
      confirm: vi.fn(),
    };
    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [RolesListComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        SessionStore,
        TranslationService,
        { provide: RolesService, useValue: rolesServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RolesListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and load roles', () => {
    expect(component).toBeTruthy();
    expect(rolesServiceMock.getRoles).toHaveBeenCalled();
    expect(component.rowData().length).toBe(2);
    expect(component.totalRecords()).toBe(2);
  });

  it('should navigate to form on Add', () => {
    component.onAdd();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/settings/roles/form'], {
      state: {
        mode: 'add',
        returnUrl: '/settings/roles',
      },
    });
  });

  it('should navigate to form on Edit row action', () => {
    component.onRowAction({
      action: 'edit',
      data: {
        id: 'role-2',
        roleCode: 'ROLE_OPERATIONS',
        roleName: 'Operations Specialist',
      },
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(['/settings/roles/form'], {
      state: {
        mode: 'edit',
        id: 'role-2',
        initialValue: {
          id: 'role-2',
          roleCode: 'ROLE_OPERATIONS',
          roleName: 'Operations Specialist',
        },
        returnUrl: '/settings/roles',
      },
    });
  });

  it('should prevent deleting system roles and show warning', () => {
    component.onRowAction({
      action: 'delete',
      data: {
        id: 'role-1',
        roleCode: 'ROLE_ADMIN',
        isSystemRole: true,
      },
    });
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warn' }),
    );
    expect(confirmationServiceMock.confirm).not.toHaveBeenCalled();
  });
});
