import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ROLE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { RoleService } from './role.service';

describe('RoleService', () => {
  let service: RoleService;
  let apiClientMock: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    apiClientMock = {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        RoleService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(RoleService);
  });

  it('should fetch roles with search and pagination payload', () => {
    const apiResponse = {
      status: 'success',
      data: {
        data: [
          {
            id: 'role-1',
            code: 'R-0001',
            roleName: 'Admin',
            admin: true,
          },
        ],
        totalRecords: 1,
      },
    };
    apiClientMock.post.mockReturnValue(of(apiResponse));

    let result: any;
    service.getRoles({ page: 1, limit: 25, search: 'Admin' }).subscribe((res) => {
      result = res;
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(
      ROLE_ENDPOINTS.GET_ALL,
      expect.objectContaining({
        page: 1,
        limit: 25,
        search: { name: 'Admin' },
        sort: { createdAt: 'desc' },
      }),
    );
    expect(result.items.length).toBe(1);
    expect(result.items[0].roleName).toBe('Admin');
    expect(result.totalRecords).toBe(1);
  });

  it('should fetch role detail by ID', () => {
    const apiResponse = {
      status: 'success',
      data: {
        data: {
          id: 'role-1',
          code: 'R-0001',
          roleName: 'Dispatcher',
          admin: false,
        },
      },
    };
    apiClientMock.post.mockReturnValue(of(apiResponse));

    let result: any;
    service.getRoleById('role-1').subscribe((res) => {
      result = res;
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(
      `${ROLE_ENDPOINTS.GET_DETAIL}/role-1`,
      {},
    );
    expect(result.roleName).toBe('Dispatcher');
  });

  it('should post createRole payload to ADD endpoint', () => {
    apiClientMock.post.mockReturnValue(of({ status: 'success' }));

    service.createRole({ roleName: 'Finance Manager', admin: false }).subscribe();

    expect(apiClientMock.post).toHaveBeenCalledWith(
      ROLE_ENDPOINTS.ADD,
      {
        roleName: 'Finance Manager',
        admin: false,
      },
    );
  });

  it('should put updateRole payload to UPDATE endpoint with id', () => {
    apiClientMock.put.mockReturnValue(of({ status: 'success' }));

    service.updateRole('role-1', { roleName: 'Super Admin', admin: true }).subscribe();

    expect(apiClientMock.put).toHaveBeenCalledWith(
      `${ROLE_ENDPOINTS.UPDATE}/role-1`,
      {
        roleName: 'Super Admin',
        admin: true,
      },
    );
  });

  it('should send deleteRole with ids in body', () => {
    apiClientMock.delete.mockReturnValue(of({ status: 'success' }));

    service.deleteRole(['role-1', 'role-2']).subscribe();

    expect(apiClientMock.delete).toHaveBeenCalledWith(
      ROLE_ENDPOINTS.DELETE,
      'api',
      {
        body: { ids: ['role-1', 'role-2'] },
      },
    );
  });
});
