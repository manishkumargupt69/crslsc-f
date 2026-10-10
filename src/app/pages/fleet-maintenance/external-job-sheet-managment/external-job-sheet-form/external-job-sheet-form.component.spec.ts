import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExternalJobSheetFormComponent } from './external-job-sheet-form.component';

describe('ExternalJobSheetFormComponent', () => {
  let component: ExternalJobSheetFormComponent;
  let fixture: ComponentFixture<ExternalJobSheetFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExternalJobSheetFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExternalJobSheetFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
