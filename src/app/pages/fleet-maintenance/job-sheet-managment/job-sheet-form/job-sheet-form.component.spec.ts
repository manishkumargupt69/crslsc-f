import { ComponentFixture, TestBed } from '@angular/core/testing';

import { JobSheetFormComponent } from './job-sheet-form.component';

describe('JobSheetFormComponent', () => {
  let component: JobSheetFormComponent;
  let fixture: ComponentFixture<JobSheetFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JobSheetFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(JobSheetFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
