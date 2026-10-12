import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CallLogAgentComponent } from './call-log-agent.component';

describe('CallLogAgentComponent', () => {
  let component: CallLogAgentComponent;
  let fixture: ComponentFixture<CallLogAgentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CallLogAgentComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CallLogAgentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
