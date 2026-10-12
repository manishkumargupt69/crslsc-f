import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PreventiveScheduleComponent } from './preventive-schedule.component';

describe('PreventiveScheduleComponent', () => {
  let component: PreventiveScheduleComponent;
  let fixture: ComponentFixture<PreventiveScheduleComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PreventiveScheduleComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PreventiveScheduleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
