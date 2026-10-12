import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrderBillFormComponent } from './order-bill-form.component';

describe('OrderBillFormComponent', () => {
  let component: OrderBillFormComponent;
  let fixture: ComponentFixture<OrderBillFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderBillFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(OrderBillFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
