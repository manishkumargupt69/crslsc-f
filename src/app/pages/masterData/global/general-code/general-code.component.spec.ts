import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GeneralCodeComponent } from './general-code.component';

describe('GeneralCodeComponent', () => {
  let component: GeneralCodeComponent;
  let fixture: ComponentFixture<GeneralCodeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GeneralCodeComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GeneralCodeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
