import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DailyFuelRateComponent } from './daily-fuel-rate.component';

describe('DailyFuelRateComponent', () => {
  let component: DailyFuelRateComponent;
  let fixture: ComponentFixture<DailyFuelRateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DailyFuelRateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DailyFuelRateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
