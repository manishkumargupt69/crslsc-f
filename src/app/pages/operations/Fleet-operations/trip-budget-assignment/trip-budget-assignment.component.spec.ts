import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TripBudgetAssignmentComponent } from './trip-budget-assignment.component';

describe('TripBudgetAssignmentComponent', () => {
  let component: TripBudgetAssignmentComponent;
  let fixture: ComponentFixture<TripBudgetAssignmentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripBudgetAssignmentComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TripBudgetAssignmentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
