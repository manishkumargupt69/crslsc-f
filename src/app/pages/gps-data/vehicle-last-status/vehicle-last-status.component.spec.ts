import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VehicleLastStatusComponent } from './vehicle-last-status.component';

describe('VehicleLastStatusComponent', () => {
  let component: VehicleLastStatusComponent;
  let fixture: ComponentFixture<VehicleLastStatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VehicleLastStatusComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VehicleLastStatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
