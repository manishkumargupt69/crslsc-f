import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { TranslationService } from '@/core/i18n';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { SessionStore } from '@/core/session';
import { DepartmentsListComponent } from './departments-list.component';
import { DepartmentsService } from '../departments.service';

describe('DepartmentsListComponent', () => {
  let component: DepartmentsListComponent;
  let fixture: ComponentFixture<DepartmentsListComponent>;
  let departmentsServiceMock: any;
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
    url: string;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };
  let confirmationServiceMock: {
    confirm: ReturnType<typeof vi.fn>;
  };
  let roleManagementServiceMock: any;
  let commonFunctionServiceMock: any;

  beforeEach(async () => {
    departmentsServiceMock = {
      getDepartments: vi.fn().mockReturnValue(
        of({
          data: [
            {
              id: 'dept-1',
              name: 'Operations',
              description: 'Operations Team',
              hodId: 'emp-1',
              hod: { id: 'emp-1', nameCode: 'EMP001' },
              clientId: 'client-1',
            },
          ],
          totalRecords: 1,
        }),
      ),
      deleteDepartments: vi.fn().mockReturnValue(of({ status: 'success' })),
    };

    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
      url: '/masters/global/departments',
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    confirmationServiceMock = {
      confirm: vi.fn(),
    };

    roleManagementServiceMock = {
      getPermissionsForComponent: vi.fn().mockReturnValue({
        read: true,
        write: true,
        delete: true,
      }),
    };

    commonFunctionServiceMock = {
      canEditByClientId: vi.fn().mockReturnValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [DepartmentsListComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: DepartmentsService, useValue: departmentsServiceMock },
        { provide: Router, useValue: routerMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParams: { module: 'global', component: 'department' },
            },
          },
        },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: RoleManagementService, useValue: roleManagementServiceMock },
        { provide: CommonFunctionService, useValue: commonFunctionServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DepartmentsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and load initial departments list', () => {
    expect(component).toBeTruthy();
    expect(departmentsServiceMock.getDepartments).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        limit: 25,
        include: { hod: { select: { nameCode: true } } },
      }),
    );
    expect(component.rowData().length).toBe(1);
    expect(component.totalRecords()).toBe(1);
  });

  it('should resolve permissions from RoleManagementService', () => {
    expect(roleManagementServiceMock.getPermissionsForComponent).toHaveBeenCalledWith(
      'global',
      'department',
    );
    expect(component.permissions()).toEqual({
      read: true,
      write: true,
      delete: true,
    });
  });

  it('should search with mapped name filter', () => {
    component.onSearch('Logistics');
    expect(component.currentSearch()).toBe('Logistics');
    expect(component.currentPage()).toBe(1);
    expect(departmentsServiceMock.getDepartments).toHaveBeenCalledWith(
      expect.objectContaining({
        search: { name: 'Logistics' },
      }),
    );
  });

  it('should navigate to add form with router state', () => {
    component.onAdd();
    expect(routerMock.navigate).toHaveBeenCalledWith(
      [ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.FORM],
      {
        state: {
          info: {
            master: 'department',
            initialValue: {},
            returnUrl: '/masters/global/departments',
          },
        },
      },
    );
  });

  it('should deny edit navigation when client ownership check fails', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(false);
    const row = { id: 'dept-foreign', name: 'Foreign Dept', clientId: 'other-client' } as any;

    component.onEdit(row);

    expect(commonFunctionServiceMock.canEditByClientId).toHaveBeenCalledWith('other-client');
    expect(routerMock.navigate).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });

  it('should allow edit navigation when client ownership check passes', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(true);
    const row = { id: 'dept-1', name: 'Operations', clientId: 'client-1' } as any;

    component.onEdit(row);

    expect(commonFunctionServiceMock.canEditByClientId).toHaveBeenCalledWith('client-1');
    expect(routerMock.navigate).toHaveBeenCalledWith(
      [ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.EDIT('dept-1')],
      {
        state: {
          info: {
            master: 'department',
            initialValue: row,
            returnUrl: '/masters/global/departments',
          },
        },
      },
    );
  });

  it('should navigate to view mode without client ownership check', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(false);
    const row = { id: 'dept-1', name: 'Operations', clientId: 'other-client' } as any;

    component.onView(row);

    // View should navigate with viewOnly: true and mode: view
    expect(routerMock.navigate).toHaveBeenCalledWith(
      [ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.EDIT('dept-1')],
      expect.objectContaining({
        queryParams: { mode: 'view' },
        state: expect.objectContaining({
          info: expect.objectContaining({
            master: 'department',
            viewOnly: true,
          }),
        }),
      }),
    );
  });

  it('should prompt confirmation and delete departments on accept', () => {
    const row = { id: 'dept-1', name: 'Operations' } as any;

    confirmationServiceMock.confirm.mockImplementation((opts: any) => {
      opts.accept();
    });

    component.onDelete(row);

    expect(confirmationServiceMock.confirm).toHaveBeenCalled();
    expect(departmentsServiceMock.deleteDepartments).toHaveBeenCalledWith(['dept-1']);
  });
});
