import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TripAdvanceBudgetMatrixComponent } from './trip-advance-budget-matrix.component';

describe('TripAdvanceBudgetMatrixComponent', () => {
  let component: TripAdvanceBudgetMatrixComponent;
  let fixture: ComponentFixture<TripAdvanceBudgetMatrixComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripAdvanceBudgetMatrixComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TripAdvanceBudgetMatrixComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
