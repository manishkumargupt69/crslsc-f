import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkEngineLogComponent } from './work-engine-log.component';

describe('WorkEngineLogComponent', () => {
  let component: WorkEngineLogComponent;
  let fixture: ComponentFixture<WorkEngineLogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkEngineLogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkEngineLogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
