import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TripSettementComponent } from './trip-settement.component';

describe('TripSettementComponent', () => {
  let component: TripSettementComponent;
  let fixture: ComponentFixture<TripSettementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripSettementComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TripSettementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
