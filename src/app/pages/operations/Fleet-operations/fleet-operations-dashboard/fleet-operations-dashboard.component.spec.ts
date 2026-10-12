import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FleetOperationsDashboardComponent } from './fleet-operations-dashboard.component';

describe('FleetOperationsDashboardComponent', () => {
  let component: FleetOperationsDashboardComponent;
  let fixture: ComponentFixture<FleetOperationsDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FleetOperationsDashboardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FleetOperationsDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
