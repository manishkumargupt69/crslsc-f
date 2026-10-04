import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Observable, of } from 'rxjs';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { TranslationService } from '@/core/i18n';
import { ApiClientService } from '@/core/api/api-client.service';
import { MenuMasterListComponent } from './menu-master-list.component';
import { MenuMasterService } from '../menu-master.service';

describe('MenuMasterListComponent', () => {
  let fixture: ComponentFixture<MenuMasterListComponent>;
  let component: MenuMasterListComponent;

  let menuMasterServiceMock: {
    getMenuMaster: ReturnType<typeof vi.fn>;
    deleteMenuMaster: ReturnType<typeof vi.fn>;
  };

  let commonFunctionServiceMock: {
    canEditByClientId: ReturnType<typeof vi.fn>;
  };

  let roleManagementServiceMock: {
    getPermissionsForComponent: ReturnType<typeof vi.fn>;
  };

  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    url: string;
  };

  let activatedRouteMock: {
    queryParams: Observable<Record<string, string>>;
  };

  let confirmationServiceMock: {
    confirm: ReturnType<typeof vi.fn>;
  };

  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  let apiClientMock: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
  };

  const sampleComponents = [
    {
      id: 'comp-1',
      componentName: 'Quick Codes',
      componentType: 'Component',
      moduleName: 'Global',
      orderNo: 1,
      clientId: 'client-100',
    },
    {
      id: 'comp-2',
      componentName: 'Roles',
      componentType: 'Component',
      moduleName: 'Global',
      orderNo: 2,
      clientId: 'client-200',
    },
  ];

  beforeEach(async () => {
    menuMasterServiceMock = {
      getMenuMaster: vi.fn().mockReturnValue(
        of({
          items: sampleComponents,
          totalRecords: 2,
        }),
      ),
      deleteMenuMaster: vi.fn().mockReturnValue(of({ message: 'Deleted successfully' })),
    };

    commonFunctionServiceMock = {
      canEditByClientId: vi.fn().mockReturnValue(true),
    };

    roleManagementServiceMock = {
      getPermissionsForComponent: vi.fn().mockReturnValue({ read: true, write: true, delete: true }),
    };

    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      url: '/masters/global/menu-master',
    };

    activatedRouteMock = {
      queryParams: of({ moduleName: 'global', componentName: 'menu-master' }),
    };

    confirmationServiceMock = {
      confirm: vi.fn(),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    apiClientMock = {
      get: vi.fn().mockReturnValue(of({ data: [] })),
      post: vi.fn().mockReturnValue(of({ data: [] })),
    };

    await TestBed.configureTestingModule({
      imports: [MenuMasterListComponent],
      providers: [
        TranslationService,
        { provide: MenuMasterService, useValue: menuMasterServiceMock },
        { provide: CommonFunctionService, useValue: commonFunctionServiceMock },
        { provide: RoleManagementService, useValue: roleManagementServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MenuMasterListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and load component records', () => {
    expect(component).toBeTruthy();
    expect(menuMasterServiceMock.getMenuMaster).toHaveBeenCalled();
    expect(component.rowData().length).toBe(2);
    expect(component.totalRecords()).toBe(2);
  });

  describe('Search & Query Payload Contract', () => {
    it('should format search filter as { name: search } and include parent relation', () => {
      component.currentSearch.set('Quick');
      const payload = component.buildPayload();

      expect(payload.search).toEqual({ name: 'Quick' });
      expect(payload.include).toEqual({ parent: { select: { componentName: true } } });
      expect(payload.sort).toEqual({ createdAt: 'desc' });
    });
  });

  describe('Permissions & Client Ownership on Edit', () => {
    it('should deny edit and show warning if canEditByClientId returns false', () => {
      commonFunctionServiceMock.canEditByClientId.mockReturnValue(false);

      component.onEdit(sampleComponents[0]);

      expect(commonFunctionServiceMock.canEditByClientId).toHaveBeenCalledWith('client-100');
      expect(messageServiceMock.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'warn' }),
      );
      expect(routerMock.navigateByUrl).not.toHaveBeenCalled();
    });

    it('should allow edit and navigate when canEditByClientId returns true', () => {
      commonFunctionServiceMock.canEditByClientId.mockReturnValue(true);

      component.onEdit(sampleComponents[0]);

      expect(routerMock.navigateByUrl).toHaveBeenCalledWith(
        '/masters/global/menu-master/form/comp-1',
        expect.objectContaining({
          state: expect.objectContaining({
            info: expect.objectContaining({
              master: 'component',
              mode: 'edit',
              id: 'comp-1',
            }),
          }),
        }),
      );
    });

    it('should navigate to view mode without checking canEditByClientId', () => {
      commonFunctionServiceMock.canEditByClientId.mockReturnValue(false);

      component.onView(sampleComponents[0]);

      expect(commonFunctionServiceMock.canEditByClientId).not.toHaveBeenCalled();
      expect(routerMock.navigateByUrl).toHaveBeenCalledWith(
        '/masters/global/menu-master/form/comp-1?mode=view',
        expect.objectContaining({
          state: expect.objectContaining({
            info: expect.objectContaining({
              viewOnly: true,
              mode: 'view',
            }),
          }),
        }),
      );
    });
  });

  describe('Delete Action with Confirmation', () => {
    it('should prompt confirmation with count and call delete on accept', () => {
      component.onDelete([sampleComponents[0], sampleComponents[1]]);

      expect(confirmationServiceMock.confirm).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('2'),
          accept: expect.any(Function),
        }),
      );

      // Execute accept callback
      const confirmCall = confirmationServiceMock.confirm.mock.calls[0][0];
      confirmCall.accept();

      expect(menuMasterServiceMock.deleteMenuMaster).toHaveBeenCalledWith(['comp-1', 'comp-2']);
      expect(messageServiceMock.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      );
    });
  });
});
