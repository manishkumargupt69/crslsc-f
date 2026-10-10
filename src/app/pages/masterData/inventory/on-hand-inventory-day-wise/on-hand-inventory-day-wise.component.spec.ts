import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OnHandInventoryDayWiseComponent } from './on-hand-inventory-day-wise.component';

describe('OnHandInventoryDayWiseComponent', () => {
  let component: OnHandInventoryDayWiseComponent;
  let fixture: ComponentFixture<OnHandInventoryDayWiseComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OnHandInventoryDayWiseComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(OnHandInventoryDayWiseComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
