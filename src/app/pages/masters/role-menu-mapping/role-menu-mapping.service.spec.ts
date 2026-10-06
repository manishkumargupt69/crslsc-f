import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ROLE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { RoleMenuMappingService } from './role-menu-mapping.service';
import { RoleMenuMappingPayload } from './role-menu-mapping.models';

describe('RoleMenuMappingService', () => {
  let service: RoleMenuMappingService;
  let apiClientMock: {
    post: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    apiClientMock = {
      post: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        RoleMenuMappingService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(RoleMenuMappingService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getRoles', () => {
    it('should call search-role endpoint without custom headers when headers not provided', () => {
      const payload = { page: 1, limit: 100 };
      const expectedResponse = { data: { data: [{ id: 'role-1', roleName: 'Super Admin' }] } };
      apiClientMock.post.mockReturnValue(of(expectedResponse));

      let result: any;
      service.getRoles(payload).subscribe((res) => {
        result = res;
      });

      expect(apiClientMock.post).toHaveBeenCalledWith(
        ROLE_ENDPOINTS.GET_ALL,
        payload,
        'api',
        undefined,
      );
      expect(result).toEqual(expectedResponse);
    });

    it('should pass custom headers (e.g. company context) to search-role', () => {
      const payload = { page: 1, limit: 100 };
      const headers = { company: '1001' };
      apiClientMock.post.mockReturnValue(of({ data: [] }));

      service.getRoles(payload, headers).subscribe();

      expect(apiClientMock.post).toHaveBeenCalledWith(
        ROLE_ENDPOINTS.GET_ALL,
        payload,
        'api',
        { headers },
      );
    });
  });

  describe('getRoleComponentMap', () => {
    it('should call get roleComponent map with role ID embedded in url and empty body', () => {
      const roleId = 'role-123';
      const mockComponents = [
        {
          id: 1,
          componentName: 'Dashboard',
          hasAccess: true,
          assignedActions: ['READ'],
          availableActions: ['READ', 'WRITE'],
        },
      ];
      apiClientMock.post.mockReturnValue(of({ data: mockComponents }));

      let result: any;
      service.getRoleComponentMap(roleId).subscribe((res) => {
        result = res;
      });

      expect(apiClientMock.post).toHaveBeenCalledWith(
        `${ROLE_ENDPOINTS.GET_ROLE_COMPONENT_MAP}/${roleId}`,
        {},
      );
      expect(result).toEqual(mockComponents);
    });

    it('should handle unnested data response', () => {
      const roleId = 42;
      const mockComponents = [{ id: 2, componentName: 'Clients' }];
      apiClientMock.post.mockReturnValue(of(mockComponents));

      let result: any;
      service.getRoleComponentMap(roleId).subscribe((res) => {
        result = res;
      });

      expect(apiClientMock.post).toHaveBeenCalledWith(
        `${ROLE_ENDPOINTS.GET_ROLE_COMPONENT_MAP}/42`,
        {},
      );
      expect(result).toEqual(mockComponents);
    });
  });

  describe('saveRoleComponentMap', () => {
    it('should call save-roleComponent with roleId and compact components payload', () => {
      const payload: RoleMenuMappingPayload = {
        roleId: 'role-123',
        components: [
          { componentId: 10, actions: ['READ', 'WRITE'] },
          { componentId: 20, actions: ['READ'] },
        ],
      };
      const mockResponse = { status: 'success', message: 'Mapping saved successfully' };
      apiClientMock.post.mockReturnValue(of(mockResponse));

      let result: any;
      service.saveRoleComponentMap(payload).subscribe((res) => {
        result = res;
      });

      expect(apiClientMock.post).toHaveBeenCalledWith(
        ROLE_ENDPOINTS.SAVE_ROLE_COMPONENT_MAP,
        payload,
      );
      expect(result).toEqual(mockResponse);
    });
  });
});
