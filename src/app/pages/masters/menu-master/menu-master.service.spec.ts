import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { COMPONENT_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { getComponentTypeMappingRules } from './menu-master.models';
import { MenuMasterService } from './menu-master.service';

describe('MenuMasterService & Domain Rules', () => {
  let service: MenuMasterService;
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
        MenuMasterService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(MenuMasterService);
  });

  describe('Component Type Mapping Rules', () => {
    it('should configure Module rules correctly', () => {
      const rules = getComponentTypeMappingRules('Module');
      expect(rules.hasParent).toBe(false);
      expect(rules.hasRoute).toBe(false);
      expect(rules.moduleCodeType).toBe('Module');
      expect(rules.componentCodeType).toBe('Module');
      expect(rules.parentComponentType).toBe('');
    });

    it('should configure Sub-Module rules correctly', () => {
      const rules = getComponentTypeMappingRules('Sub-Module');
      expect(rules.hasParent).toBe(true);
      expect(rules.hasRoute).toBe(true);
      expect(rules.moduleCodeType).toBe('Module');
      expect(rules.componentCodeType).toBe('Sub-Module');
      expect(rules.parentComponentType).toBe('Module');
    });

    it('should configure Component rules correctly', () => {
      const rules = getComponentTypeMappingRules('Component');
      expect(rules.hasParent).toBe(true);
      expect(rules.hasRoute).toBe(true);
      expect(rules.moduleCodeType).toBe('Sub-Module');
      expect(rules.componentCodeType).toBe('Component');
      expect(rules.parentComponentType).toBe('Sub-Module');
    });

    it('should configure Sub-Component rules correctly', () => {
      const rules = getComponentTypeMappingRules('Sub-Component');
      expect(rules.hasParent).toBe(true);
      expect(rules.hasRoute).toBe(true);
      expect(rules.moduleCodeType).toBe('Component');
      expect(rules.componentCodeType).toBe('Sub-Component');
      expect(rules.parentComponentType).toBe('Component');
    });
  });

  describe('API Service Methods', () => {
    it('should search components with include parent relation', () => {
      apiClientMock.post.mockReturnValue(
        of({
          data: {
            data: [
              {
                id: 'comp-1',
                componentName: 'Quick Codes',
                componentType: 'Component',
                moduleName: 'Global',
                orderNo: 1,
              },
            ],
            totalRecords: 1,
          },
        }),
      );

      const query = {
        page: 1,
        limit: 10,
        search: { name: 'Quick' },
        include: { parent: { select: { componentName: true } } },
      };

      service.getMenuMaster(query).subscribe((res) => {
        expect(res.items.length).toBe(1);
        expect(res.totalRecords).toBe(1);
        expect(res.items[0].componentName).toBe('Quick Codes');
      });

      expect(apiClientMock.post).toHaveBeenCalledWith(COMPONENT_ENDPOINTS.GET_ALL, query);
    });

    it('should fetch component details by ID with parent relation', () => {
      apiClientMock.post.mockReturnValue(
        of({
          data: {
            data: {
              id: 'comp-10',
              componentName: 'Dashboard',
              componentType: 'Module',
              orderNo: 0,
            },
          },
        }),
      );

      service.getMenuMasterDetail('comp-10').subscribe((res) => {
        expect(res.id).toBe('comp-10');
      });

      expect(apiClientMock.post).toHaveBeenCalledWith(
        `${COMPONENT_ENDPOINTS.GET_DETAIL}/comp-10`,
        { include: { parent: { select: { componentName: true } } } },
      );
    });

    it('should add component via POST to ADD endpoint', () => {
      apiClientMock.post.mockReturnValue(of({ message: 'Component created successfully', data: { id: 'c1' } }));

      const payload = {
        componentName: 'NewComp',
        componentType: 'Module',
        moduleName: 'Global',
        orderNo: 1,
        icon: 'pi pi-cog',
        description: 'New module',
        web: true,
        mobile: false,
        bulkUpload: false,
      };

      service.addMenuMaster(payload).subscribe((res) => {
        expect(res.message).toBe('Component created successfully');
      });

      expect(apiClientMock.post).toHaveBeenCalledWith(COMPONENT_ENDPOINTS.ADD, payload);
    });

    it('should update component via PUT to UPDATE endpoint', () => {
      apiClientMock.put.mockReturnValue(of({ message: 'Component updated successfully' }));

      service.updateMenuMaster('c1', { orderNo: 5 }).subscribe((res) => {
        expect(res.message).toBe('Component updated successfully');
      });

      expect(apiClientMock.put).toHaveBeenCalledWith(`${COMPONENT_ENDPOINTS.UPDATE}/c1`, {
        orderNo: 5,
      });
    });

    it('should delete components via DELETE endpoint with { ids } in body', () => {
      apiClientMock.delete.mockReturnValue(of({ message: 'Deleted' }));

      service.deleteMenuMaster(['c1', 'c2']).subscribe((res) => {
        expect(res.message).toBe('Deleted');
      });

      expect(apiClientMock.delete).toHaveBeenCalledWith(COMPONENT_ENDPOINTS.DELETE, 'api', {
        body: { ids: ['c1', 'c2'] },
      });
    });

    it('should search general codes with codeType filter and codeValue ascending sort', () => {
      apiClientMock.post.mockReturnValue(of({ data: { data: [{ codeValue: 'Module' }] } }));

      service.searchGeneralCodes('ComponentType', 'Mod').subscribe((options) => {
        expect(options.length).toBe(1);
        expect(options[0].value).toBe('Module');
      });

      expect(apiClientMock.post).toHaveBeenCalledWith(
        'quick/search-generalCode',
        expect.objectContaining({
          filters: { codeType: 'ComponentType', codeValue: { contains: 'Mod', mode: 'insensitive' } },
          sort: [{ field: 'codeValue', order: 1 }],
        }),
      );
    });

    it('should search parent components with componentType filter and componentName ascending sort', () => {
      apiClientMock.post.mockReturnValue(of({ data: { data: [{ id: 'p1', componentName: 'ParentMod' }] } }));

      service.searchParentComponents('Module', 'Par').subscribe((options) => {
        expect(options.length).toBe(1);
        expect(options[0].value).toBe('p1');
        expect(options[0].label).toBe('ParentMod');
      });

      expect(apiClientMock.post).toHaveBeenCalledWith(
        COMPONENT_ENDPOINTS.GET_ALL,
        expect.objectContaining({
          filters: { componentType: 'Module', componentName: { contains: 'Par', mode: 'insensitive' } },
          sort: [{ field: 'componentName', order: 1 }],
        }),
      );
    });
  });
});
