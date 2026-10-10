import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VendorTeamFormComponent } from './vendor-team-form.component';

describe('VendorTeamFormComponent', () => {
  let component: VendorTeamFormComponent;
  let fixture: ComponentFixture<VendorTeamFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VendorTeamFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VendorTeamFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
