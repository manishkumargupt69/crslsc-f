import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Step2DriverComplaintsComponent } from './step2-driver-complaints.component';

describe('Step2DriverComplaintsComponent', () => {
  let component: Step2DriverComplaintsComponent;
  let fixture: ComponentFixture<Step2DriverComplaintsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Step2DriverComplaintsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Step2DriverComplaintsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
