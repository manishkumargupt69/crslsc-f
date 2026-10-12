import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TripAdvanceRequestFormComponent } from './trip-advance-request-form.component';

describe('TripAdvanceRequestFormComponent', () => {
  let component: TripAdvanceRequestFormComponent;
  let fixture: ComponentFixture<TripAdvanceRequestFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripAdvanceRequestFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TripAdvanceRequestFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
