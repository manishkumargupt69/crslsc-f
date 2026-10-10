import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoleBasedDataSecurityComponent } from './role-based-data-security.component';

describe('RoleBasedDataSecurityComponent', () => {
  let component: RoleBasedDataSecurityComponent;
  let fixture: ComponentFixture<RoleBasedDataSecurityComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoleBasedDataSecurityComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoleBasedDataSecurityComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
