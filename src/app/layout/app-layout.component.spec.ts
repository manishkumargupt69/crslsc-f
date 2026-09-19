import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { SessionStore } from '@/core/session';
import { AppLayoutComponent } from './app-layout.component';
import { LayoutService } from './layout.service';

describe('AppLayoutComponent', () => {
  let fixture: ComponentFixture<AppLayoutComponent>;
  let component: AppLayoutComponent;
  let layoutService: LayoutService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppLayoutComponent],
      providers: [
        LayoutService,
        SessionStore,
        MessageService,
        ConfirmationService,
        provideRouter([]),
      ],
    }).compileComponents();

    layoutService = TestBed.inject(LayoutService);
    fixture = TestBed.createComponent(AppLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and render layout shell', () => {
    expect(component).toBeTruthy();
    expect(component.isSidebarOpen()).toBe(true);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-topbar')).toBeTruthy();
    expect(el.querySelector('app-sidebar')).toBeTruthy();
    expect(el.querySelector('app-breadcrumb')).toBeTruthy();
    expect(el.querySelector('app-footer')).toBeTruthy();
    expect(el.querySelector('p-toast')).toBeTruthy();
    expect(el.querySelector('p-confirmdialog')).toBeTruthy();
  });

  it('should toggle collapsed class on layout container when sidebar state changes', () => {
    layoutService.sidebarOpen.set(false);
    fixture.detectChanges();

    const layoutDiv = fixture.nativeElement.querySelector('.app-layout');
    expect(layoutDiv.classList.contains('layout-sidebar-collapsed')).toBe(true);

    layoutService.sidebarOpen.set(true);
    fixture.detectChanges();
    expect(layoutDiv.classList.contains('layout-sidebar-collapsed')).toBe(false);
  });
});
