import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TyreManagementComponent } from './tyre-management.component';

describe('TyreManagementComponent', () => {
  let component: TyreManagementComponent;
  let fixture: ComponentFixture<TyreManagementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TyreManagementComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TyreManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
