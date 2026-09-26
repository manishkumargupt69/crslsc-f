import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionStore } from '@/core/session';
import { LayoutService } from '../../layout.service';
import { SidebarComponent } from './sidebar.component';

describe('SidebarComponent', () => {
  let fixture: ComponentFixture<SidebarComponent>;
  let component: SidebarComponent;
  let layoutService: LayoutService;
  let sessionStore: SessionStore;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [LayoutService, SessionStore, provideRouter([])],
    }).compileComponents();

    layoutService = TestBed.inject(LayoutService);
    sessionStore = TestBed.inject(SessionStore);

    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and render public items by default', () => {
    expect(component).toBeTruthy();
    const groups = component.filteredMenuGroups();
    expect(groups.length).toBeGreaterThan(0);

    const dashboardGroup = groups.find((g) => g.groupKey === 'main');
    expect(dashboardGroup?.items[0]?.id).toBe('dashboard');
  });

  it('should filter out permission-gated items when user lacks permissions', () => {
    sessionStore.setPermissions([]);
    fixture.detectChanges();

    const groups = component.filteredMenuGroups();
    const globalGroup = groups.find((g) => g.groupKey === 'global');
    expect(globalGroup).toBeTruthy();
    // Gated items requiring permissions like QUICK_CODE_VIEW should not be in the list
    const quickCodesItem = globalGroup?.items.find((i) => i.id === 'quick-codes');
    expect(quickCodesItem).toBeUndefined();
  });

  it('should include items when user has matching permissions in SessionStore', () => {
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
