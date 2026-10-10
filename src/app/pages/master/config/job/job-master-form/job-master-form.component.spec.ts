import { ComponentFixture, TestBed } from '@angular/core/testing';

import { JobMasterFormComponent } from './job-master-form.component';

describe('JobMasterFormComponent', () => {
  let component: JobMasterFormComponent;
  let fixture: ComponentFixture<JobMasterFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JobMasterFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(JobMasterFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
