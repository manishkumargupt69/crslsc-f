import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VendorEquipmentComponent } from './vendor-equipment.component';

describe('VendorEquipmentComponent', () => {
  let component: VendorEquipmentComponent;
  let fixture: ComponentFixture<VendorEquipmentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VendorEquipmentComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VendorEquipmentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
