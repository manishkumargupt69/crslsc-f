import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FleetTrafficComponent } from './fleet-traffic.component';

describe('FleetTrafficComponent', () => {
  let component: FleetTrafficComponent;
  let fixture: ComponentFixture<FleetTrafficComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FleetTrafficComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FleetTrafficComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
