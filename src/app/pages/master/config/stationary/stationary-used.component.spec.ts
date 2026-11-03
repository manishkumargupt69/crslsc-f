import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { StationaryUsedComponent } from './stationary-used.component';

describe('StationaryUsedComponent', () => {
  let component: StationaryUsedComponent;
  let fixture: ComponentFixture<StationaryUsedComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StationaryUsedComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({})
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(StationaryUsedComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should default to unused filter', () => {
    expect(component.statusFilter).toBe('unused');
    const payload = component.buildPayload();
    expect(payload.filters.status).toEqual({ codeValue: { not: 'Used' } });
  });

  it('should switch to used filter on onFilterUsed and reload data', () => {
    spyOn(component, 'getData');
    component.onFilterUsed();
    expect(component.statusFilter).toBe('used');
    expect(component.lastPayload.page).toBe(1);
    expect(component.getData).toHaveBeenCalledWith(component.lastPayload);

    const payload = component.buildPayload();
    expect(payload.filters.status).toEqual({ codeValue: 'Used' });
  });

  it('should switch to unused filter on onFilterUnused and reload data', () => {
    component.statusFilter = 'used';
    spyOn(component, 'getData');
    component.onFilterUnused();
    expect(component.statusFilter).toBe('unused');
    expect(component.lastPayload.page).toBe(1);
    expect(component.getData).toHaveBeenCalledWith(component.lastPayload);

    const payload = component.buildPayload();
    expect(payload.filters.status).toEqual({ codeValue: { not: 'Used' } });
  });
});
