import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VendorEquipmentFormComponent } from './vendor-equipment-form.component';

describe('VendorEquipmentFormComponent', () => {
  let component: VendorEquipmentFormComponent;
  let fixture: ComponentFixture<VendorEquipmentFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VendorEquipmentFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VendorEquipmentFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
