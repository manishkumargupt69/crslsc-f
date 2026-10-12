import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AiDocumentTypeComponent } from './ai-document-type.component';

describe('AiDocumentTypeComponent', () => {
  let component: AiDocumentTypeComponent;
  let fixture: ComponentFixture<AiDocumentTypeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiDocumentTypeComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AiDocumentTypeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
