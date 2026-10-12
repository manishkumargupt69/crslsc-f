import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VehicleEventComponent } from './vehicle-event.component';

describe('VehicleEventComponent', () => {
  let component: VehicleEventComponent;
  let fixture: ComponentFixture<VehicleEventComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VehicleEventComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VehicleEventComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
