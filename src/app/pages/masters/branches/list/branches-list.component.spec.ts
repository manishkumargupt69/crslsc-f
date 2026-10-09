import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { RoleManagementService } from '@/core/services/role-management.service';
import { SessionStore } from '@/core/session';
import { BranchesListComponent } from './branches-list.component';
import { BranchService } from '../branches.service';

describe('BranchesListComponent', () => {
  let fixture: ComponentFixture<BranchesListComponent>;
  let component: BranchesListComponent;
  let branchServiceMock: {
    getBranches: ReturnType<typeof vi.fn>;
    deleteBranches: ReturnType<typeof vi.fn>;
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
  let roleManagementServiceMock: {
    getPermissionsForComponent: ReturnType<typeof vi.fn>;
  };
  let commonFunctionServiceMock: {
    canEditByClientId: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    branchServiceMock = {
      getBranches: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 'br-1',
              branchCode: 'BR-DEL-01',
              branchName: 'Delhi Central Hub',
              branchType: 'Hub',
              phone: '+91 11 2345 6789',
              email: 'delhi.hub@clsrc.com',
              city: 'New Delhi',
              clientId: 'client-1',
              isActive: true,
            },
          ],
          totalRecords: 1,
          page: 1,
          pageSize: 10,
        }),
      ),
      deleteBranches: vi.fn().mockReturnValue(of({ status: 'success', message: 'Deleted' })),
    };
    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
    };
    confirmationServiceMock = {
      confirm: vi.fn().mockImplementation((options: any) => {
        if (options && options.accept) {
          options.accept();
        }
      }),
    };
    messageServiceMock = {
      add: vi.fn(),
    };
    roleManagementServiceMock = {
      getPermissionsForComponent: vi.fn().mockReturnValue({ read: true, write: true, delete: true }),
    };
    commonFunctionServiceMock = {
      canEditByClientId: vi.fn().mockReturnValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [BranchesListComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        SessionStore,
        TranslationService,
        { provide: BranchService, useValue: branchServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: RoleManagementService, useValue: roleManagementServiceMock },
        { provide: CommonFunctionService, useValue: commonFunctionServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: {},
              queryParams: {},
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BranchesListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and load branches with permission resolution', () => {
    expect(component).toBeTruthy();
    expect(roleManagementServiceMock.getPermissionsForComponent).toHaveBeenCalledWith('admin', 'branch');
    expect(branchServiceMock.getBranches).toHaveBeenCalled();
    expect(component.rowData().length).toBe(1);
    expect(component.totalRecords()).toBe(1);
    expect(component.permissions()).toEqual({ read: true, write: true, delete: true });
  });

  it('should navigate to form on Add when write permission is granted', () => {
    component.onAdd();
    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/masters/global/branch/form'],
      expect.objectContaining({
        state: expect.objectContaining({
          mode: 'add',
          returnUrl: '/masters/global/branch',
        }),
      }),
    );
  });

  it('should NOT navigate on Add when write permission is denied', () => {
    component.permissions.set({ read: true, write: false, delete: true });
    component.onAdd();
    expect(routerMock.navigate).not.toHaveBeenCalled();
  });

  it('should navigate to form on Edit row action when client ownership matches', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(true);
    component.onRowAction({
      action: 'edit',
      data: {
        id: 'br-1',
        branchCode: 'BR-DEL-01',
        branchName: 'Delhi Central Hub',
        clientId: 'client-1',
      },
    });
    expect(commonFunctionServiceMock.canEditByClientId).toHaveBeenCalledWith('client-1');
    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/masters/global/branch/form', 'br-1'],
      expect.objectContaining({
        state: expect.objectContaining({
          mode: 'edit',
          id: 'br-1',
          returnUrl: '/masters/global/branch',
        }),
      }),
    );
  });

  it('should block Edit and show localized error when client ownership check fails', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(false);
    component.onRowAction({
      action: 'edit',
      data: {
        id: 'br-1',
        branchCode: 'BR-DEL-01',
        branchName: 'Delhi Central Hub',
        clientId: 'other-client',
      },
    });
    expect(commonFunctionServiceMock.canEditByClientId).toHaveBeenCalledWith('other-client');
    expect(routerMock.navigate).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });

  it('should navigate to form on View row action when read permission is granted', () => {
    component.onRowAction({
      action: 'view',
      data: {
        id: 'br-1',
        branchCode: 'BR-DEL-01',
      },
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/masters/global/branch/form', 'br-1'],
      expect.objectContaining({
        queryParams: { mode: 'view' },
        state: expect.objectContaining({
          mode: 'view',
          viewOnly: true,
        }),
      }),
    );
  });

  it('should delete branches and refresh list on delete acceptance', () => {
    component.confirmDelete('br-1');
    expect(confirmationServiceMock.confirm).toHaveBeenCalled();
    expect(branchServiceMock.deleteBranches).toHaveBeenCalledWith(['br-1']);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should update search and reload branches', () => {
    component.onSearchChange('Mumbai');
    expect(component.currentSearch()).toBe('Mumbai');
    expect(component.currentPage()).toBe(1);
    expect(branchServiceMock.getBranches).toHaveBeenCalledTimes(2);
  });
});
