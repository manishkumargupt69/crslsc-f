import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { BookingTrackingComponent } from './booking-tracking.component';

describe('BookingTrackingComponent', () => {
  let component: BookingTrackingComponent;
  let fixture: ComponentFixture<BookingTrackingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookingTrackingComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BookingTrackingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
