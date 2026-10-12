import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RepairOrderManagementComponent } from './repair-order-management.component';

describe('RepairOrderManagementComponent', () => {
  let component: RepairOrderManagementComponent;
  let fixture: ComponentFixture<RepairOrderManagementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RepairOrderManagementComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RepairOrderManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
