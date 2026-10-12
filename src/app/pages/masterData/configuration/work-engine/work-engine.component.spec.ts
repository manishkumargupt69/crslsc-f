import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkEngineComponent } from './work-engine.component';

describe('WorkEngineComponent', () => {
  let component: WorkEngineComponent;
  let fixture: ComponentFixture<WorkEngineComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkEngineComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkEngineComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
