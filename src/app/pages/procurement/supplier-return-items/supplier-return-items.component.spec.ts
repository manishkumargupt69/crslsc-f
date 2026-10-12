import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SupplierReturnItemsComponent } from './supplier-return-items.component';

describe('SupplierReturnItemsComponent', () => {
  let component: SupplierReturnItemsComponent;
  let fixture: ComponentFixture<SupplierReturnItemsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplierReturnItemsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SupplierReturnItemsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
