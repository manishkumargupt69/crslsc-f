import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HappayMasterComponent } from './happay-master.component';

describe('HappayMasterComponent', () => {
  let component: HappayMasterComponent;
  let fixture: ComponentFixture<HappayMasterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HappayMasterComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HappayMasterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
