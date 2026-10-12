import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GsrnComponent } from './gsrn.component';

describe('GsrnComponent', () => {
  let component: GsrnComponent;
  let fixture: ComponentFixture<GsrnComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GsrnComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GsrnComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
