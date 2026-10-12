import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VoiceCallLogComponent } from './voice-call-log.component';

describe('VoiceCallLogComponent', () => {
  let component: VoiceCallLogComponent;
  let fixture: ComponentFixture<VoiceCallLogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VoiceCallLogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VoiceCallLogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
