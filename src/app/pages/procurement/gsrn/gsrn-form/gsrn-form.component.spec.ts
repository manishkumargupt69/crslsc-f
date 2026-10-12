import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GsrnFormComponent } from './gsrn-form.component';

describe('GsrnFormComponent', () => {
  let component: GsrnFormComponent;
  let fixture: ComponentFixture<GsrnFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GsrnFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GsrnFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
