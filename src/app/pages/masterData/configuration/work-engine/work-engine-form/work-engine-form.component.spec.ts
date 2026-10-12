import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkEngineFormComponent } from './work-engine-form.component';

describe('WorkEngineFormComponent', () => {
  let component: WorkEngineFormComponent;
  let fixture: ComponentFixture<WorkEngineFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkEngineFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkEngineFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
