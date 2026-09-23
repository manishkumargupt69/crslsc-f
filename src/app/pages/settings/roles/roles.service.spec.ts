import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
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
    mockApiClient.get.mockReturnValue(throwError(() => new Error('API offline')));

    let result: any;
    service.getAvailablePermissions().subscribe((res) => {
      result = res;
    });

    expect(result.length).toBeGreaterThan(0);
    expect(result.some((g: any) => g.module === 'Dashboard')).toBe(true);
    expect(result.some((g: any) => g.module === 'Clients Master')).toBe(true);
  });

  it('should fetch roles from API or fallback on error', () => {
    mockApiClient.get.mockReturnValue(
      of({
        items: [{ id: 'role-1', roleCode: 'ROLE_TEST', roleName: 'Tester', isActive: true }],
        totalRecords: 1,
        page: 1,
        pageSize: 10,
      }),
    );

    let result: any;
    service.getRoles({ page: 1, pageSize: 10 }).subscribe((res) => {
      result = res;
    });

    expect(result.items.length).toBe(1);
    expect(result.items[0].roleCode).toBe('ROLE_TEST');
  });

  it('should create role', () => {
    mockApiClient.post.mockReturnValue(throwError(() => new Error('API offline')));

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

    expect(result.id).toBeDefined();
    expect(result.roleCode).toBe('ROLE_DISPATCH');
  });

  it('should update existing role', () => {
    mockApiClient.put.mockReturnValue(throwError(() => new Error('API offline')));

    let result: any;
    service
      .updateRole('role-ops', {
        roleName: 'Senior Operations Specialist',
      })
      .subscribe((res) => {
        result = res;
      });

    expect(result.roleName).toBe('Senior Operations Specialist');
  });

  it('should delete role', () => {
    mockApiClient.delete.mockReturnValue(of(true));

    let result: any;
    service.deleteRole('role-auditor').subscribe((success) => {
      result = success;
    });

    expect(result).toBe(true);
  });
});
