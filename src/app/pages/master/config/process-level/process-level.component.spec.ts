import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProcessLevelComponent } from './process-level.component';

describe('ProcessLevelComponent', () => {
  let component: ProcessLevelComponent;
  let fixture: ComponentFixture<ProcessLevelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProcessLevelComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProcessLevelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
