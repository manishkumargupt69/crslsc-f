import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { MenuMasterFormComponent } from './menu-master-form.component';
import { MenuMasterService } from '../menu-master.service';
import { ComponentItem } from '../menu-master.models';

describe('MenuMasterFormComponent', () => {
  let fixture: ComponentFixture<MenuMasterFormComponent>;
  let component: MenuMasterFormComponent;

  let menuMasterServiceMock: {
    getMenuMasterDetail: ReturnType<typeof vi.fn>;
    addMenuMaster: ReturnType<typeof vi.fn>;
    updateMenuMaster: ReturnType<typeof vi.fn>;
    searchGeneralCodes: ReturnType<typeof vi.fn>;
    searchParentComponents: ReturnType<typeof vi.fn>;
  };

  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };

  let activatedRouteMock: {
    snapshot: {
      paramMap: {
        get: ReturnType<typeof vi.fn>;
      };
      queryParamMap: {
        get: ReturnType<typeof vi.fn>;
      };
    };
  };

  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    menuMasterServiceMock = {
      getMenuMasterDetail: vi.fn().mockReturnValue(of({ data: { data: {} } })),
      addMenuMaster: vi.fn().mockReturnValue(of({ message: 'Saved' })),
      updateMenuMaster: vi.fn().mockReturnValue(of({ message: 'Updated' })),
      searchGeneralCodes: vi.fn().mockReturnValue(of([])),
      searchParentComponents: vi.fn().mockReturnValue(of([])),
    };

    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          info: {
            master: 'component',
            initialValue: {},
            returnUrl: '/masters/global/menu-master',
            mode: 'add',
          },
          state: {
            row: {},
          },
        },
      }),
    };

    activatedRouteMock = {
      snapshot: {
        paramMap: {
          get: vi.fn().mockReturnValue(null),
        },
        queryParamMap: {
          get: vi.fn().mockReturnValue(null),
        },
      },
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [MenuMasterFormComponent],
      providers: [
        TranslationService,
        { provide: MenuMasterService, useValue: menuMasterServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MenuMasterFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with default add mode and valid base controls', () => {
    expect(component).toBeTruthy();
    expect(component.mode()).toBe('add');
    expect(component.isReadOnly()).toBe(false);
    expect(component.form.controls['web'].value).toBe(true);
    expect(component.form.controls['mobile'].value).toBe(false);
    expect(component.form.controls['bulkUpload'].value).toBe(false);
    expect(component.form.controls['routeLink'].value).toBe('');
    expect(component.form.controls['mobileRouteLink'].value).toBe('');
  });

  describe('Component Type Dependent Hierarchy & Route Validation', () => {
    it('should configure Module with hasParent=false, hasRoute=false, and unconstrained routeLink', () => {
      component.form.controls['componentType'].setValue('Module');
      expect(component.hasParent()).toBe(false);
      expect(component.hasRoute()).toBe(false);
      expect(component.form.controls['parentId'].validator).toBeNull();
      expect(component.form.controls['routeLink'].validator).toBeNull();
      expect(component.form.controls['routeLink'].valid).toBe(true);
    });

    it('should configure Sub-Module with hasParent=true, hasRoute=true, and required routeLink', () => {
      component.form.controls['componentType'].setValue('Sub-Module');
      expect(component.hasParent()).toBe(true);
      expect(component.hasRoute()).toBe(true);

      component.form.controls['routeLink'].setValue('');
      expect(component.form.controls['routeLink'].hasError('required')).toBe(true);

      component.form.controls['routeLink'].setValue('/masters/global/sub-mod');
      expect(component.form.controls['routeLink'].hasError('required')).toBe(false);
    });

    it('should configure Component with hasParent=true, hasRoute=true, and required routeLink', () => {
      component.form.controls['componentType'].setValue('Component');
      expect(component.hasParent()).toBe(true);
      expect(component.hasRoute()).toBe(true);

      component.form.controls['parentId'].setValue(null);
      component.form.controls['routeLink'].setValue('');
      expect(component.form.controls['parentId'].hasError('required')).toBe(true);
      expect(component.form.controls['routeLink'].hasError('required')).toBe(true);

      component.form.controls['routeLink'].setValue('/masters/global/quick-codes');
      expect(component.form.controls['routeLink'].hasError('required')).toBe(false);
    });

    it('should configure Sub-Component with hasParent=true, hasRoute=true, and required routeLink', () => {
      component.form.controls['componentType'].setValue('Sub-Component');
      expect(component.hasParent()).toBe(true);
      expect(component.hasRoute()).toBe(true);

      component.form.controls['routeLink'].setValue('');
      expect(component.form.controls['routeLink'].hasError('required')).toBe(true);

      component.form.controls['routeLink'].setValue('/masters/global/sub-component-route');
      expect(component.form.controls['routeLink'].hasError('required')).toBe(false);
    });

    it('should reset routeLink and mobileRouteLink when switching from route-bearing type to Module', () => {
      component.form.controls['componentType'].setValue('Component');
      component.form.controls['routeLink'].setValue('/masters/quick-codes');
      component.form.controls['mobile'].setValue(true);
      component.form.controls['mobileRouteLink'].setValue('/mobile/quick-codes');

      // Switch to Module
      component.form.controls['componentType'].setValue('Module');

      expect(component.hasRoute()).toBe(false);
      expect(component.form.controls['routeLink'].value).toBe('');
      expect(component.form.controls['mobileRouteLink'].value).toBe('');
      expect(component.form.controls['routeLink'].validator).toBeNull();
    });

    it('should clear dependent fields (moduleName, componentName, parentId) on componentType change', () => {
      component.form.controls['componentType'].setValue('Component');
      component.form.controls['moduleName'].setValue('Operations');
      component.form.controls['componentName'].setValue('Shipments');
      component.form.controls['parentId'].setValue('p-123');

      // Change componentType to Sub-Component
      component.form.controls['componentType'].setValue('Sub-Component');

      expect(component.form.controls['moduleName'].value).toBeNull();
      expect(component.form.controls['componentName'].value).toBeNull();
      expect(component.form.controls['parentId'].value).toBeNull();
    });
  });

  describe('Mobile Field Conditional Validation', () => {
    it('should require mobileIcon when mobile is true', () => {
      component.form.controls['componentType'].setValue('Module');
      component.form.controls['mobile'].setValue(true);
      expect(component.isMobileEnabled()).toBe(true);

      component.form.controls['mobileIcon'].setValue('');
      expect(component.form.controls['mobileIcon'].hasError('required')).toBe(true);

      component.form.controls['mobileIcon'].setValue('pi pi-home');
      expect(component.form.controls['mobileIcon'].hasError('required')).toBe(false);
    });

    it('should NOT require mobileRouteLink for Module even if mobile is true', () => {
      component.form.controls['componentType'].setValue('Module');
      component.form.controls['mobile'].setValue(true);

      expect(component.hasRoute()).toBe(false);
      expect(component.form.controls['mobileRouteLink'].validator).toBeNull();
    });

    it('should require mobileRouteLink for Component when mobile is true', () => {
      component.form.controls['componentType'].setValue('Component');
      component.form.controls['mobile'].setValue(true);

      expect(component.hasRoute()).toBe(true);
      component.form.controls['mobileRouteLink'].setValue('');
      expect(component.form.controls['mobileRouteLink'].hasError('required')).toBe(true);

      component.form.controls['mobileRouteLink'].setValue('/mobile/shipments');
      expect(component.form.controls['mobileRouteLink'].hasError('required')).toBe(false);
    });

    it('should clear mobile fields when mobile is toggled from true to false', () => {
      component.form.controls['componentType'].setValue('Component');
      component.form.controls['mobile'].setValue(true);
      component.form.controls['mobileIcon'].setValue('pi pi-home');
      component.form.controls['mobileRouteLink'].setValue('/mobile/home');

      component.form.controls['mobile'].setValue(false);

      expect(component.form.controls['mobileIcon'].value).toBe('');
      expect(component.form.controls['mobileRouteLink'].value).toBe('');
    });
  });

  describe('Payload Compaction & Route Property Submission', () => {
    it('should retain numeric 0 and boolean false, but omit null, undefined, and empty string', () => {
      const raw = {
        componentType: 'Component',
        moduleName: 'Global',
        componentName: 'QuickCodes',
        orderNo: 0,
        parentId: null,
        routeLink: '/masters/quick-codes',
        icon: 'pi pi-bolt',
        description: '',
        mobile: false,
        mobileRouteLink: undefined,
        web: true,
        bulkUpload: false,
      };

      const cleaned = component.cleanPayload(raw);

      expect(cleaned['orderNo']).toBe(0);
      expect(cleaned['mobile']).toBe(false);
      expect(cleaned['bulkUpload']).toBe(false);
      expect(cleaned['web']).toBe(true);
      expect(cleaned['componentType']).toBe('Component');

      expect('parentId' in cleaned).toBe(false);
      expect('description' in cleaned).toBe(false);
      expect('mobileRouteLink' in cleaned).toBe(false);
    });

    it('should submit routeLink and mobileRouteLink in addMenuMaster payload when route-bearing and mobile are active', () => {
      component.form.patchValue({
        componentType: 'Component',
        moduleName: 'Global',
        componentName: 'QuickCodes',
        orderNo: 1,
        parentId: 5,
        routeLink: '/masters/global/quick-codes',
        icon: 'pi pi-bolt',
        description: 'Manage quick codes',
        mobile: true,
        mobileRouteLink: '/mobile/quick-codes',
        mobileIcon: 'pi pi-bolt',
        web: true,
        bulkUpload: false,
      });

      component.onSubmit();

      expect(menuMasterServiceMock.addMenuMaster).toHaveBeenCalledTimes(1);
      const payload = menuMasterServiceMock.addMenuMaster.mock.calls[0][0];
      expect(payload.routeLink).toBe('/masters/global/quick-codes');
      expect(payload.mobileRouteLink).toBe('/mobile/quick-codes');
      expect(payload.componentType).toBe('Component');
    });

    it('should submit routeLink in updateMenuMaster payload in edit mode', () => {
      component.mode.set('edit');
      component.menuId.set('101');

      component.form.patchValue({
        componentType: 'Sub-Module',
        moduleName: 'Global',
        componentName: 'Masters',
        orderNo: 2,
        parentId: 1,
        routeLink: '/masters/global',
        icon: 'pi pi-folder',
        description: 'Global master folder',
        mobile: false,
        mobileRouteLink: '',
        mobileIcon: '',
        web: true,
        bulkUpload: false,
      });

      component.onSubmit();

      expect(menuMasterServiceMock.updateMenuMaster).toHaveBeenCalledWith(
        '101',
        expect.objectContaining({
          routeLink: '/masters/global',
          componentType: 'Sub-Module',
        }),
      );
    });

    it('should purge routeLink and mobileRouteLink from payload if componentType is Module', () => {
      component.form.patchValue({
        componentType: 'Module',
        moduleName: 'Global',
        componentName: 'Global',
        orderNo: 1,
        routeLink: '/should-be-omitted',
        icon: 'pi pi-globe',
        description: 'Global Module',
        mobile: false,
        web: true,
        bulkUpload: false,
      });

      component.onSubmit();

      expect(menuMasterServiceMock.addMenuMaster).toHaveBeenCalledTimes(1);
      const payload = menuMasterServiceMock.addMenuMaster.mock.calls[0][0];
      expect('routeLink' in payload).toBe(false);
      expect('mobileRouteLink' in payload).toBe(false);
      expect('parentId' in payload).toBe(false);
    });
  });

  describe('Edit Value Mapping and Reset Preservation', () => {
    it('should map saved routeLink and mobileRouteLink during populateForm', () => {
      const mockDetail: ComponentItem = {
        id: 99,
        componentType: 'Component',
        moduleName: 'Settings',
        componentName: 'MenuMaster',
        orderNo: 3,
        parentId: 10,
        routeLink: '/settings/menu-master',
        icon: 'pi pi-bars',
        description: 'Menu master screen',
        mobile: true,
        mobileRouteLink: '/mobile/menu-master',
        mobileIcon: 'pi pi-bars',
        web: true,
        bulkUpload: false,
      };

      component.populateForm(mockDetail);

      expect(component.componentType()).toBe('Component');
      expect(component.hasRoute()).toBe(true);
      expect(component.form.controls['routeLink'].value).toBe('/settings/menu-master');
      expect(component.form.controls['mobileRouteLink'].value).toBe('/mobile/menu-master');
    });

    it('should preserve original routeLink when onReset() is called in edit mode', () => {
      const originalDetail: ComponentItem = {
        id: 55,
        componentType: 'Component',
        moduleName: 'Global',
        componentName: 'OriginalComp',
        orderNo: 1,
        parentId: 2,
        routeLink: '/original-route',
        icon: 'pi pi-star',
        description: 'Original description',
        mobile: false,
        mobileRouteLink: '',
        mobileIcon: '',
        web: true,
        bulkUpload: false,
      };

      component.mode.set('edit');
      component.menuId.set('55');
      component.populateForm(originalDetail);

      // User alters routeLink
      component.form.controls['routeLink'].setValue('/altered-route');
      expect(component.form.controls['routeLink'].value).toBe('/altered-route');

      // User clicks Reset
      component.onReset();

      expect(component.form.controls['routeLink'].value).toBe('/original-route');
      expect(component.form.controls['componentName'].value).toBe('OriginalComp');
    });

    it('should reset routeLink to empty string on add form reset', () => {
      component.mode.set('add');
      component.form.controls['componentType'].setValue('Component');
      component.form.controls['routeLink'].setValue('/temp-route');

      component.onReset();

      expect(component.form.controls['routeLink'].value).toBe('');
      expect(component.form.controls['componentType'].value).toBeNull();
    });
  });

  describe('Read-Only View Mode', () => {
    it('should disable the form and all controls including routeLink in view mode', () => {
      const mockDetail: ComponentItem = {
        id: 88,
        componentType: 'Component',
        moduleName: 'Global',
        componentName: 'ViewOnlyComponent',
        orderNo: 4,
        parentId: 12,
        routeLink: '/view-route',
        icon: 'pi pi-eye',
        description: 'View only component',
        mobile: false,
        mobileRouteLink: '',
        mobileIcon: '',
        web: true,
        bulkUpload: false,
      };

      component.mode.set('view');
      expect(component.isReadOnly()).toBe(true);

      component.populateForm(mockDetail);

      expect(component.form.disabled).toBe(true);
      expect(component.form.controls['routeLink'].disabled).toBe(true);
    });

    it('should not call add or update API on submit when in read-only view mode', () => {
      component.mode.set('view');
      component.onSubmit();

      expect(menuMasterServiceMock.addMenuMaster).not.toHaveBeenCalled();
      expect(menuMasterServiceMock.updateMenuMaster).not.toHaveBeenCalled();
    });

    it('should navigate to returnUrl on cancel', () => {
      component.onCancel();
      expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/global/menu-master');
    });
  });
});
