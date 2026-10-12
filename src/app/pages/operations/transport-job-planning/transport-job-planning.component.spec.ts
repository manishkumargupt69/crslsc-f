import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TransportJobPlanningComponent } from './transport-job-planning.component';

describe('TransportJobPlanningComponent', () => {
  let component: TransportJobPlanningComponent;
  let fixture: ComponentFixture<TransportJobPlanningComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransportJobPlanningComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TransportJobPlanningComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
