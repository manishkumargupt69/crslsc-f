import { ComponentFixture, TestBed } from '@angular/core/testing';

import { JobSheetManagmentComponent } from './job-sheet-managment.component';

describe('JobSheetManagmentComponent', () => {
  let component: JobSheetManagmentComponent;
  let fixture: ComponentFixture<JobSheetManagmentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JobSheetManagmentComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(JobSheetManagmentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
