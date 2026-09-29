import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ROLE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { RolesService } from './roles.service';

describe('RolesService', () => {
  let service: RolesService;
  let mockApiClient: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockApiClient = {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        RolesService,
        { provide: ApiClientService, useValue: mockApiClient },
      ],
    });

    service = TestBed.inject(RolesService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should fetch available permissions matrix groups', () => {
    let result: any;
    service.getAvailablePermissions().subscribe((res) => {
      result = res;
    });

    expect(result.length).toBeGreaterThan(0);
    expect(result.some((g: any) => g.module === 'Dashboard')).toBe(true);
    expect(result.some((g: any) => g.module === 'Clients Master')).toBe(true);
  });

  it('should fetch roles from ROLE_ENDPOINTS.GET_ALL', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [{ id: 'role-1', roleCode: 'ROLE_TEST', roleName: 'Tester', isActive: true }],
          total: 1,
        },
      }),
    );

    let result: any;
    service.getRoles({ page: 1, pageSize: 10 }).subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      ROLE_ENDPOINTS.GET_ALL,
      expect.objectContaining({ page: 1, limit: 10 }),
    );
    expect(result.items.length).toBe(1);
    expect(result.items[0].roleCode).toBe('ROLE_TEST');
  });

  it('should fetch role detail via GET_DETAIL', () => {
    mockApiClient.post.mockReturnValue(of({ data: { id: 'role-1', roleCode: 'ROLE_TEST' } }));
    service.getRoleById('role-1').subscribe((res) => {
      expect(res.roleCode).toBe('ROLE_TEST');
    });
    expect(mockApiClient.post).toHaveBeenCalledWith(`${ROLE_ENDPOINTS.GET_DETAIL}/role-1`, {});
  });

  it('should create role via ADD endpoint', () => {
    mockApiClient.post.mockReturnValue(
      of({ status: 'success', data: { id: 'role-new', roleCode: 'ROLE_DISPATCH' } }),
    );

    let result: any;
    service
      .createRole({
        roleCode: 'ROLE_DISPATCH',
        roleName: 'Fleet Dispatcher',
        permissions: ['DASHBOARD_VIEW'],
      })
      .subscribe((res) => {
        result = res;
      });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      ROLE_ENDPOINTS.ADD,
      expect.objectContaining({ roleCode: 'ROLE_DISPATCH' }),
    );
    expect(result.data.roleCode).toBe('ROLE_DISPATCH');
  });

  it('should update existing role via UPDATE endpoint', () => {
    mockApiClient.put.mockReturnValue(of({ status: 'success' }));

    let result: any;
    service
      .updateRole('role-ops', {
        roleName: 'Senior Operations Specialist',
      })
      .subscribe((res) => {
        result = res;
      });

    expect(mockApiClient.put).toHaveBeenCalledWith(
      `${ROLE_ENDPOINTS.UPDATE}/role-ops`,
      { roleName: 'Senior Operations Specialist' },
    );
    expect(result.status).toBe('success');
  });

  it('should delete role via DELETE endpoint', () => {
    mockApiClient.delete.mockReturnValue(of(true));

    let result: any;
    service.deleteRole('role-auditor').subscribe((success) => {
      result = success;
    });

    expect(mockApiClient.delete).toHaveBeenCalledWith(
      ROLE_ENDPOINTS.DELETE,
      'api',
      { body: { ids: ['role-auditor'] } },
    );
    expect(result).toBe(true);
  });

  it('should fetch and save role component mapping', () => {
    mockApiClient.post.mockReturnValue(of({ status: 'success' }));
    service.getRoleComponentMap('role-1').subscribe();
    expect(mockApiClient.post).toHaveBeenCalledWith(
      `${ROLE_ENDPOINTS.GET_ROLE_COMPONENT_MAP}/role-1`,
      {},
    );

    service.saveRoleComponentMap({ roleId: 'role-1', componentIds: ['comp-1'] }).subscribe();
    expect(mockApiClient.post).toHaveBeenCalledWith(
      ROLE_ENDPOINTS.SAVE_ROLE_COMPONENT_MAP,
      { roleId: 'role-1', componentIds: ['comp-1'] },
    );
  });
});
