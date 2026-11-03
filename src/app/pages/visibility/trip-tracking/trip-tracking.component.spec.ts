import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TripTrackingComponent } from './trip-tracking.component';

describe('TripTrackingComponent', () => {
  let component: TripTrackingComponent;
  let fixture: ComponentFixture<TripTrackingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripTrackingComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TripTrackingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
