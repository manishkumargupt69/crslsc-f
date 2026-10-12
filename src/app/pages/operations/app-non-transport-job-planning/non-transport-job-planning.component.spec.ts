import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NonTransportJobPlanningComponent } from './non-transport-job-planning.component';

describe('NonTransportJobPlanningComponent', () => {
  let component: NonTransportJobPlanningComponent;
  let fixture: ComponentFixture<NonTransportJobPlanningComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NonTransportJobPlanningComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NonTransportJobPlanningComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
