import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DriverCounsellingComponent } from './driver-counselling.component';

describe('DriverCounsellingComponent', () => {
  let component: DriverCounsellingComponent;
  let fixture: ComponentFixture<DriverCounsellingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DriverCounsellingComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DriverCounsellingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
