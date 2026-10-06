import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionStore } from '@/core/session';
import { RoleManagementService } from '@/core/services/role-management.service';
import { LayoutService, MenuService } from '@layout';
import { SidebarComponent } from './sidebar.component';

describe('SidebarComponent', () => {
  let fixture: ComponentFixture<SidebarComponent>;
  let component: SidebarComponent;
  let layoutService: LayoutService;
  let sessionStore: SessionStore;
  let menuService: MenuService;
  let roleManagementService: RoleManagementService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [
        LayoutService,
        SessionStore,
        RoleManagementService,
        MenuService,
        provideRouter([]),
      ],
    }).compileComponents();

    layoutService = TestBed.inject(LayoutService);
    sessionStore = TestBed.inject(SessionStore);
    menuService = TestBed.inject(MenuService);
    roleManagementService = TestBed.inject(RoleManagementService);

    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with empty menu by default when no role is active (no hardcoded static menu)', () => {
    expect(component).toBeTruthy();
    expect(component.filteredMenuGroups()).toEqual([]);
  });

  it('should render items provided by MenuService for active role', () => {
    menuService.setMenuGroups([
      {
        groupKey: 'main',
        items: [
          { id: 'dashboard', labelKey: 'navbar.dashboard', routerLink: '/dashboard' },
        ],
      },
    ]);
    fixture.detectChanges();

    const groups = component.filteredMenuGroups();
    expect(groups.length).toBe(1);
    expect(groups[0].items[0].id).toBe('dashboard');
  });

  it('should filter out permission-gated items when user lacks permissions', () => {
    menuService.setMenuGroups([
      {
        groupKey: 'global',
        items: [
          { id: 'quick-codes', labelKey: 'navbar.quickCodes', routerLink: '/masters/global/quick-codes', permission: 'QUICK_CODE_VIEW' },
        ],
      },
    ]);
    sessionStore.setPermissions([]);
    fixture.detectChanges();

    const groups = component.filteredMenuGroups();
    const globalGroup = groups.find((g) => g.groupKey === 'global');
    // When all items in a group are filtered out, the group is not in filteredMenuGroups
    const quickCodesItem = globalGroup?.items.find((i) => i.id === 'quick-codes');
    expect(quickCodesItem).toBeUndefined();
  });

  it('should include items when user has matching permissions in SessionStore or RoleManagementService', () => {
    menuService.setMenuGroups([
      {
        groupKey: 'global',
        items: [
          { id: 'quick-codes', labelKey: 'navbar.quickCodes', routerLink: '/masters/global/quick-codes', permission: 'QUICK_CODE_VIEW' },
          { id: 'clients', labelKey: 'navbar.clientMaster', routerLink: '/masters/clients', permission: 'CLIENT_VIEW' },
        ],
      },
    ]);
    sessionStore.setPermissions(['QUICK_CODE_VIEW', 'CLIENT_VIEW']);
    fixture.detectChanges();

    const groups = component.filteredMenuGroups();
    const globalGroup = groups.find((g) => g.groupKey === 'global');
    expect(globalGroup).toBeTruthy();
    const quickCodesItem = globalGroup?.items.find((i) => i.id === 'quick-codes');
    const clientsItem = globalGroup?.items.find((i) => i.id === 'clients');
    expect(quickCodesItem).toBeTruthy();
    expect(clientsItem).toBeTruthy();
  });

  it('should close mobile sidebar on item click or backdrop click', () => {
    layoutService.mobileSidebarOpen.set(true);

    component.onItemClick({ id: 'test', labelKey: 'test' });
    expect(layoutService.mobileSidebarOpen()).toBe(false);

    layoutService.mobileSidebarOpen.set(true);
    component.onBackdropClick();
    expect(layoutService.mobileSidebarOpen()).toBe(false);
  });
});
