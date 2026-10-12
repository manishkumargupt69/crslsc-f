import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TripExecutionComponent } from './trip-execution.component';

describe('TripExecutionComponent', () => {
  let component: TripExecutionComponent;
  let fixture: ComponentFixture<TripExecutionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripExecutionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TripExecutionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
