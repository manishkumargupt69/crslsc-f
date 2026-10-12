import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VehicleWithoutChallanComponent } from './vehicle-without-challan.component';

describe('VehicleWithoutChallanComponent', () => {
  let component: VehicleWithoutChallanComponent;
  let fixture: ComponentFixture<VehicleWithoutChallanComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VehicleWithoutChallanComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VehicleWithoutChallanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
