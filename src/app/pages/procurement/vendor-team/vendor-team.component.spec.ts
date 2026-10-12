import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VendorTeamComponent } from './vendor-team.component';

describe('VendorTeamComponent', () => {
  let component: VendorTeamComponent;
  let fixture: ComponentFixture<VendorTeamComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VendorTeamComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VendorTeamComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
