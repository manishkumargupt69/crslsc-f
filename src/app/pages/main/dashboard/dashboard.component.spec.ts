import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let component: DashboardComponent;
  let sessionStore: SessionStore;
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: Router, useValue: routerMock },
      ],
    }).compileComponents();

    sessionStore = TestBed.inject(SessionStore);
    sessionStore.setUser({
      id: 'usr-1',
      name: 'Alex Mercer',
      email: 'alex@clsrc.com',
      role: 'Operations Director',
    });
    sessionStore.setActiveCompany({ id: 'comp-1', name: 'Global Logistics' });
    sessionStore.setActiveBranch({ id: 'br-1', name: 'Central Depot' });

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    sessionStore.clearSession();
  });

  it('should initialize and render dashboard welcome banner with user name', () => {
    expect(component).toBeTruthy();
    expect(component.welcomeName()).toBe('Alex Mercer');
    expect(component.activeCompany()?.name).toBe('Global Logistics');
    expect(component.activeBranch()?.name).toBe('Central Depot');
  });

  it('should render all dashboard metrics', () => {
    const metrics = component.metrics();
    expect(metrics.length).toBe(4);
    expect(metrics[0].id).toBe('shipments-total');
    expect(metrics[2].value).toBe('98.4%');
  });

  it('should navigate when quick action is clicked', () => {
    component.onNavigate('/masters/quick-codes');
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/quick-codes');
  });
});
