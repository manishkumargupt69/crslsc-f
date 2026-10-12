import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChargeHierarchyComponent } from './charge-hierarchy.component';

describe('ChargeHierarchyComponent', () => {
  let component: ChargeHierarchyComponent;
  let fixture: ComponentFixture<ChargeHierarchyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChargeHierarchyComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ChargeHierarchyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
