import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProcessLevelFormComponent } from './process-level-form.component';

describe('ProcessLevelFormComponent', () => {
  let component: ProcessLevelFormComponent;
  let fixture: ComponentFixture<ProcessLevelFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProcessLevelFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProcessLevelFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
