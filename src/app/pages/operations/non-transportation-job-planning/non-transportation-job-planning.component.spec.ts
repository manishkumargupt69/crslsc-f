import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NonTransportationJobPlanningComponent } from './non-transportation-job-planning.component';

describe('NonTransportationJobPlanningComponent', () => {
  let component: NonTransportationJobPlanningComponent;
  let fixture: ComponentFixture<NonTransportationJobPlanningComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NonTransportationJobPlanningComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NonTransportationJobPlanningComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
