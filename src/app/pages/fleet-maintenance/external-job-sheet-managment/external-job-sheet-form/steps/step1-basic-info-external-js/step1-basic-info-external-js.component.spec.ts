import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Step1BasicInfoExternalJsComponent } from './step1-basic-info-external-js.component';

describe('Step1BasicInfoExternalJsComponent', () => {
  let component: Step1BasicInfoExternalJsComponent;
  let fixture: ComponentFixture<Step1BasicInfoExternalJsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Step1BasicInfoExternalJsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Step1BasicInfoExternalJsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
