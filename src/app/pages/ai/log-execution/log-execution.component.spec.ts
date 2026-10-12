import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LogExecutionComponent } from './log-execution.component';

describe('LogExecutionComponent', () => {
  let component: LogExecutionComponent;
  let fixture: ComponentFixture<LogExecutionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LogExecutionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LogExecutionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
