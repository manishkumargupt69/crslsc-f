import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { CommonFunctionService } from '@/core/services';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { RoleMenuMappingComponent } from './role-menu-mapping.component';
import { RoleComponentNodeItem } from './role-menu-mapping.models';
import { RoleMenuMappingService } from './role-menu-mapping.service';

describe('RoleMenuMappingComponent', () => {
  let fixture: ComponentFixture<RoleMenuMappingComponent>;
  let component: RoleMenuMappingComponent;

  let roleMenuMappingServiceMock: {
    getRoles: ReturnType<typeof vi.fn>;
    getRoleComponentMap: ReturnType<typeof vi.fn>;
    saveRoleComponentMap: ReturnType<typeof vi.fn>;
  };
  let commonFunctionServiceMock: {
    getCurrentUserClientId: ReturnType<typeof vi.fn>;
    isCurrentUserClientAdmin: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };
  let translationServiceMock: {
    translate: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
  };
  let activatedRouteMock: {
    snapshot: {
      queryParamMap: {
        get: ReturnType<typeof vi.fn>;
      };
    };
  };

  const mockTreeData: RoleComponentNodeItem[] = [
    {
      id: 1,
      componentName: 'Masters',
      icon: 'pi pi-folder',
      hasAccess: false,
      availableActions: ['READ', 'WRITE'],
      assignedActions: [],
      children: [
        {
          id: 11,
          componentName: 'Roles',
          icon: 'pi pi-file',
          hasAccess: false,
          availableActions: ['READ', 'WRITE', 'DELETE'],
          assignedActions: [],
        },
        {
          id: 12,
          componentName: 'Quick Codes',
          icon: 'pi pi-file',
          hasAccess: false,
          availableActions: ['READ', 'WRITE'],
          assignedActions: [],
        },
      ],
    },
    {
      id: 2,
      componentName: 'Settings',
      icon: 'pi pi-cog',
      hasAccess: false,
      availableActions: ['READ'],
      assignedActions: [],
    },
  ];

  beforeEach(async () => {
    roleMenuMappingServiceMock = {
      getRoles: vi.fn().mockReturnValue(
        of({
          data: {
            data: [
              { id: 'role-1', roleName: 'Super Admin', companyName: 'HQ' },
              { id: 'role-2', roleName: 'Client Admin', companyName: 'Branch 1' },
            ],
          },
        }),
      ),
      getRoleComponentMap: vi.fn().mockReturnValue(of(JSON.parse(JSON.stringify(mockTreeData)))),
      saveRoleComponentMap: vi.fn().mockReturnValue(of({ status: 'success', message: 'Saved successfully' })),
    };

    commonFunctionServiceMock = {
      getCurrentUserClientId: vi.fn().mockReturnValue(1000),
      isCurrentUserClientAdmin: vi.fn().mockReturnValue(false),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    translationServiceMock = {
      translate: vi.fn((key: string, fallback?: string) => fallback || key),
    };

    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
    };

    activatedRouteMock = {
      snapshot: {
        queryParamMap: {
          get: vi.fn().mockReturnValue(null),
        },
      },
    };

    await TestBed.configureTestingModule({
      imports: [RoleMenuMappingComponent],
      providers: [
        { provide: RoleMenuMappingService, useValue: roleMenuMappingServiceMock },
        { provide: CommonFunctionService, useValue: commonFunctionServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: TranslationService, useValue: translationServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleMenuMappingComponent);
    component = fixture.componentInstance;
  });

  it('should create component', () => {
    expect(component).toBeTruthy();
  });

  describe('Permission Visibility & Query Params', () => {
    it('should show role dropdown when current client ID is 1000', () => {
      commonFunctionServiceMock.getCurrentUserClientId.mockReturnValue(1000);
      commonFunctionServiceMock.isCurrentUserClientAdmin.mockReturnValue(false);

      fixture.detectChanges();

      expect(component.showRoleDropdown()).toBe(true);
    });

    it('should show role dropdown when current user is client admin', () => {
      commonFunctionServiceMock.getCurrentUserClientId.mockReturnValue(2005);
      commonFunctionServiceMock.isCurrentUserClientAdmin.mockReturnValue(true);

      fixture.detectChanges();

      expect(component.showRoleDropdown()).toBe(true);
    });

    it('should hide role dropdown when client is not 1000 and not client admin', () => {
      commonFunctionServiceMock.getCurrentUserClientId.mockReturnValue(2005);
      commonFunctionServiceMock.isCurrentUserClientAdmin.mockReturnValue(false);

      fixture.detectChanges();

      expect(component.showRoleDropdown()).toBe(false);
    });

    it('should extract moduleName and componentName from query parameters into sessionStorage', () => {
      const setItemSpy = vi.spyOn(sessionStorage, 'setItem');
      activatedRouteMock.snapshot.queryParamMap.get.mockImplementation((param: string) => {
        if (param === 'moduleName') return 'Masters';
        if (param === 'componentName') return 'RoleMenuMapping';
        return null;
      });

      fixture.detectChanges();

      expect(setItemSpy).toHaveBeenCalledWith('moduleName', 'Masters');
      expect(setItemSpy).toHaveBeenCalledWith('componentName', 'RoleMenuMapping');
    });
  });

  describe('Role Lookup Filters & Header Context', () => {
    it('should filter by Super Admin when client ID is 1000 and not client add page', () => {
      commonFunctionServiceMock.getCurrentUserClientId.mockReturnValue(1000);

      fixture.detectChanges();

      expect(roleMenuMappingServiceMock.getRoles).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: [{ field: 'roleName', order: 1 }],
          filters: expect.objectContaining({
            roleName: 'Super Admin',
          }),
        }),
        undefined,
      );
    });

    it('should filter by Client Admin when client ID is 1000 and isClientAddPage is true', () => {
      commonFunctionServiceMock.getCurrentUserClientId.mockReturnValue(1000);
      fixture.componentRef.setInput('isClientAddPage', true);

      fixture.detectChanges();

      expect(roleMenuMappingServiceMock.getRoles).toHaveBeenCalledWith(
        expect.objectContaining({
          filters: expect.objectContaining({
            roleName: 'Client Admin',
          }),
        }),
        undefined,
      );
    });

    it('should filter by specific roleId when selectedRoleId is passed', () => {
      commonFunctionServiceMock.getCurrentUserClientId.mockReturnValue(2005);
      fixture.componentRef.setInput('selectedRoleId', 'role-spec-99');

      fixture.detectChanges();

      expect(roleMenuMappingServiceMock.getRoles).toHaveBeenCalledWith(
        expect.objectContaining({
          filters: expect.objectContaining({
            id: 'role-spec-99',
          }),
        }),
        undefined,
      );
    });

    it('should send company header when selectedClient has an id', () => {
      fixture.componentRef.setInput('selectedClient', { id: 8888, name: 'Target Client' });

      fixture.detectChanges();

      expect(roleMenuMappingServiceMock.getRoles).toHaveBeenCalledWith(
        expect.anything(),
        { company: '8888' },
      );
    });

    it('should apply case-insensitive contains filter on typeahead search >= 2 chars', () => {
      fixture.detectChanges();

      component.onRoleSearch({ filter: 'adm' });

      expect(roleMenuMappingServiceMock.getRoles).toHaveBeenCalledWith(
        expect.objectContaining({
          filters: expect.objectContaining({
            roleName: { contains: 'adm', mode: 'insensitive' },
          }),
        }),
        undefined,
      );
    });

    it('should auto-select matching selectedRoleId in embedMode', () => {
      fixture.componentRef.setInput('embedMode', true);
      fixture.componentRef.setInput('selectedRoleId', 'role-2');

      fixture.detectChanges();

      expect(component.roleControl.value).toBe('role-2');
    });
  });

  describe('Tree Transformation & Selection Propagation', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.roleControl.setValue('role-1');
    });

    it('should transform tree nodes and expand by default', () => {
      expect(roleMenuMappingServiceMock.getRoleComponentMap).toHaveBeenCalledWith('role-1');
      const nodes = component.treeNodes();
      expect(nodes.length).toBe(2);
      expect(nodes[0].label).toBe('Masters');
      expect(nodes[0].expanded).toBe(true);
      expect(nodes[0].children?.length).toBe(2);
    });

    it('selecting a node with children force-selects all descendants and assigns all available actions', () => {
      const parentNode = component.treeNodes()[0]; // 'Masters'
      expect(parentNode.data.hasAccess).toBe(false);

      component.handleCheckboxSelection(parentNode, true);

      expect(parentNode.data.hasAccess).toBe(true);
      expect(parentNode.data.assignedActions).toEqual(['READ', 'WRITE']);

      const child1 = parentNode.children![0]; // 'Roles'
      expect(child1.data.hasAccess).toBe(true);
      expect(child1.data.assignedActions).toEqual(['READ', 'WRITE', 'DELETE']);

      const child2 = parentNode.children![1]; // 'Quick Codes'
      expect(child2.data.hasAccess).toBe(true);
      expect(child2.data.assignedActions).toEqual(['READ', 'WRITE']);
    });

    it('deselecting a node deselects all descendants and clears assigned actions', () => {
      const parentNode = component.treeNodes()[0];
      component.handleCheckboxSelection(parentNode, true);
      expect(parentNode.data.hasAccess).toBe(true);

      component.handleCheckboxSelection(parentNode, false);

      expect(parentNode.data.hasAccess).toBe(false);
      expect(parentNode.data.assignedActions).toEqual([]);

      const child1 = parentNode.children![0];
      expect(child1.data.hasAccess).toBe(false);
      expect(child1.data.assignedActions).toEqual([]);
    });

    it('ancestor becomes selected ONLY when all descendants are fully selected with all available actions', () => {
      const parentNode = component.treeNodes()[0];
      const child1 = parentNode.children![0];
      const child2 = parentNode.children![1];

      // Select child1 fully
      component.handleCheckboxSelection(child1, true);
      expect(child1.data.hasAccess).toBe(true);
      // Parent should NOT be selected yet because child2 is not selected
      expect(parentNode.data.hasAccess).toBe(false);

      // Select child2 fully
      component.handleCheckboxSelection(child2, true);
      // Now both children are fully selected with all actions, so parent should be auto-selected
      expect(parentNode.data.hasAccess).toBe(true);
      expect(parentNode.data.assignedActions).toEqual(['READ', 'WRITE']);

      // Remove an action from child1: parent should lose access
      component.onActionsChange(child1, ['READ']);
      expect(parentNode.data.hasAccess).toBe(false);
      expect(parentNode.data.assignedActions).toEqual([]);
    });

    it('selecting a leaf preserves existing actions or prefills from available actions', () => {
      const leafNode = component.treeNodes()[1]; // 'Settings'
      expect(leafNode.data.assignedActions).toEqual([]);

      component.handleCheckboxSelection(leafNode, true);

      expect(leafNode.data.hasAccess).toBe(true);
      expect(leafNode.data.assignedActions).toEqual(['READ']);
    });

    it('onActionsChange projects parent actions down to descendants when parent is selected', () => {
      const parentNode = component.treeNodes()[0];
      component.handleCheckboxSelection(parentNode, true);

      // Parent actions currently: ['READ', 'WRITE']
      // Change parent actions to only ['READ']
      component.onActionsChange(parentNode, ['READ']);

      expect(parentNode.data.assignedActions).toEqual(['READ']);
      const child1 = parentNode.children![0];
      expect(child1.data.assignedActions).toEqual(['READ']);
    });
  });

  describe('Compact Payload Generation', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.roleControl.setValue('role-1');
    });

    it('should compact the payload by omitting descendants when parent is selected', () => {
      const parentNode = component.treeNodes()[0]; // 'Masters'
      component.handleCheckboxSelection(parentNode, true);

      const payloadComponents = component.buildPayloadComponents(component.treeNodes());

      // Only parent 'Masters' (id: 1) should be in components, NOT child 11 and 12
      expect(payloadComponents.length).toBe(1);
      expect(payloadComponents[0]).toEqual({
        componentId: 1,
        actions: ['READ', 'WRITE'],
      });
    });

    it('should emit child components individually when parent is not selected', () => {
      const parentNode = component.treeNodes()[0];
      const child1 = parentNode.children![0]; // 'Roles'

      // Only select child1
      component.handleCheckboxSelection(child1, true);

      const payloadComponents = component.buildPayloadComponents(component.treeNodes());

      expect(payloadComponents.length).toBe(1);
      expect(payloadComponents[0]).toEqual({
        componentId: 11,
        actions: ['READ', 'WRITE', 'DELETE'],
      });
    });
  });

  describe('Reset and Submit Flow', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.roleControl.setValue('role-1');
    });

    it('onReset clears roleControl, treeNodes, and caches', () => {
      expect(component.treeNodes().length).toBe(2);

      component.onReset();

      expect(component.roleControl.value).toBeNull();
      expect(component.treeNodes().length).toBe(0);
      expect(component.selectedNodes().length).toBe(0);
    });

    it('submitForm warns if roleId is missing', () => {
      component.roleControl.setValue(null);

      component.submitForm();

      expect(messageServiceMock.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'warn',
          detail: 'errorMessages.pleaseSelectRole',
        }),
      );
      expect(roleMenuMappingServiceMock.saveRoleComponentMap).not.toHaveBeenCalled();
    });

    it('submitForm warns if no menu components are selected', () => {
      // Tree is loaded but nothing is selected
      component.submitForm();

      expect(messageServiceMock.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'warn',
          detail: 'errorMessages.selectAtLeastOneMenu',
        }),
      );
      expect(roleMenuMappingServiceMock.saveRoleComponentMap).not.toHaveBeenCalled();
    });

    it('standalone submitForm calls saveRoleComponentMap, shows success and navigates', () => {
      const leafNode = component.treeNodes()[1];
      component.handleCheckboxSelection(leafNode, true);

      component.submitForm();

      expect(roleMenuMappingServiceMock.saveRoleComponentMap).toHaveBeenCalledWith({
        roleId: 'role-1',
        components: [{ componentId: 2, actions: ['READ'] }],
      });
      expect(messageServiceMock.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      );
      expect(routerMock.navigateByUrl).toHaveBeenCalledWith(ROUTE_ENDPOINTS.MAIN.DASHBOARD);
    });

    it('standalone submitForm handles error and displays error toast', () => {
      roleMenuMappingServiceMock.saveRoleComponentMap.mockReturnValue(
        throwError(() => ({ error: { message: 'Server persistence failed' } })),
      );

      const leafNode = component.treeNodes()[1];
      component.handleCheckboxSelection(leafNode, true);

      component.submitForm();

      expect(messageServiceMock.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          detail: 'Server persistence failed',
        }),
      );
    });

    it('in embedMode, submitForm emits payloadSelected without calling save API', () => {
      fixture.componentRef.setInput('embedMode', true);
      const payloadSpy = vi.fn();
      component.payloadSelected.subscribe(payloadSpy);

      const leafNode = component.treeNodes()[1];
      component.handleCheckboxSelection(leafNode, true);

      component.submitForm();

      expect(payloadSpy).toHaveBeenCalledWith({
        roleId: 'role-1',
        components: [{ componentId: 2, actions: ['READ'] }],
      });
      expect(roleMenuMappingServiceMock.saveRoleComponentMap).not.toHaveBeenCalled();
    });

    it('in embedMode, onCancel emits cancel output', () => {
      fixture.componentRef.setInput('embedMode', true);
      const cancelSpy = vi.fn();
      component.cancel.subscribe(cancelSpy);

      component.onCancel();

      expect(cancelSpy).toHaveBeenCalled();
    });
  });

  describe('Computed Statistics & Bulk Actions', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.roleControl.setValue('role-1');
    });

    it('should calculate totalCount and initial selectedCount correctly', () => {
      // 1 (Masters) + 2 (Roles, Quick Codes) + 1 (Settings) = 4
      expect(component.totalCount()).toBe(4);
      expect(component.selectedCount()).toBe(0);
      expect(component.totalActionsCount()).toBe(0);
      expect(component.activeRoleLabel()).toContain('Super Admin');
    });

    it('should update selectedCount and totalActionsCount reactively on selection', () => {
      const leafNode = component.treeNodes()[1]; // Settings with 1 action
      component.handleCheckboxSelection(leafNode, true);

      expect(component.selectedCount()).toBe(1);
      expect(component.totalActionsCount()).toBe(1);
    });

    it('expandAll and collapseAll should toggle node expanded state across tree', () => {
      component.collapseAll();
      expect(component.treeNodes()[0].expanded).toBe(false);

      component.expandAll();
      expect(component.treeNodes()[0].expanded).toBe(true);
    });

    it('selectAll should grant access and select all components', () => {
      component.selectAll();
      expect(component.selectedCount()).toBe(4);
      expect(component.totalActionsCount()).toBe(7); // 2 + 3 + 2 = 7
    });

    it('deselectAll should clear access on all components', () => {
      component.selectAll();
      expect(component.selectedCount()).toBe(4);

      component.deselectAll();
      expect(component.selectedCount()).toBe(0);
      expect(component.totalActionsCount()).toBe(0);
    });

    it('onSelectionChange should update selectedNodes signal', () => {
      const sampleNode = component.treeNodes()[0];
      component.onSelectionChange([sampleNode]);
      expect(component.selectedNodes()).toEqual([sampleNode]);

      component.onSelectionChange(sampleNode);
      expect(component.selectedNodes()).toEqual([sampleNode]);

      component.onSelectionChange(null);
      expect(component.selectedNodes()).toEqual([]);
    });
  });
});
