import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HubManagementComponent } from './hub-management.component';

describe('HubManagementComponent', () => {
  let component: HubManagementComponent;
  let fixture: ComponentFixture<HubManagementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HubManagementComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HubManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
