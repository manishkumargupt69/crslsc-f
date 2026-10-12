import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GpsPovComponent } from './gps-pov.component';

describe('GpsPovComponent', () => {
  let component: GpsPovComponent;
  let fixture: ComponentFixture<GpsPovComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GpsPovComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GpsPovComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
