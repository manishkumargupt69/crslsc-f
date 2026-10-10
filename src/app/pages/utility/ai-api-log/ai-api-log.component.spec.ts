import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AiApiLogComponent } from './ai-api-log.component';

describe('AiApiLogComponent', () => {
  let component: AiApiLogComponent;
  let fixture: ComponentFixture<AiApiLogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiApiLogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AiApiLogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
