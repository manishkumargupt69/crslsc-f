import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { LayoutService } from '@/layout';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let fixture: ComponentFixture<HomeComponent>;
  let component: HomeComponent;
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        LayoutService,
        SessionStore,
        TranslationService,
        { provide: Router, useValue: routerMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and render landing showcase', () => {
    expect(component).toBeTruthy();
    expect(component.hubs.length).toBe(6);
    expect(component.activeHub()).toBe('DEL');
  });

  it('should navigate to login on navigateToLogin()', () => {
    component.navigateToLogin();
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/auth/login');
  });

  it('should update active hub on onSelectHub()', () => {
    component.onSelectHub('BOM');
    expect(component.activeHub()).toBe('BOM');
    expect(component.activeHubData().name).toBe('Mumbai Sea Gateway');
  });

  it('should toggle truck telemetry popover', () => {
    expect(component.showTruckTelemetry()).toBe(false);
    component.toggleTruckTelemetry();
    expect(component.showTruckTelemetry()).toBe(true);
  });
});
