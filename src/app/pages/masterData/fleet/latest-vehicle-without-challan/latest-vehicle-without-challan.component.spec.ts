import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LatestVehicleWithoutChallanComponent } from './latest-vehicle-without-challan.component';

describe('LatestVehicleWithoutChallanComponent', () => {
  let component: LatestVehicleWithoutChallanComponent;
  let fixture: ComponentFixture<LatestVehicleWithoutChallanComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LatestVehicleWithoutChallanComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LatestVehicleWithoutChallanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
