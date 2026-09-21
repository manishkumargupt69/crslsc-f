import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { By } from '@angular/platform-browser';
import { NotFoundComponent } from './not-found.component';
import { TranslationService } from '@/core/i18n';

describe('NotFoundComponent', () => {
  let fixture: ComponentFixture<NotFoundComponent>;
  let component: NotFoundComponent;
  let mockRouter: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockRouter = {
      navigate: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [NotFoundComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        TranslationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NotFoundComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should render 404 badge and title', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const badge = compiled.querySelector('.badge-code');
    expect(badge?.textContent?.trim()).toBe('404');

    const title = compiled.querySelector('.not-found-title');
    expect(title?.textContent?.trim()).toContain('Page Not Found');
  });

  it('should navigate to dashboard when clicking the home button', () => {
    const pBtn = fixture.debugElement.query(By.css('.home-btn'));
    const btn = pBtn.nativeElement.querySelector('button') || pBtn.nativeElement;
    btn.click();

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});
