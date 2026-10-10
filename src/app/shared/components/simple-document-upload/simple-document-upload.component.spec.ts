import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SimpleDocumentUploadComponent } from './simple-document-upload.component';

describe('SimpleDocumentUploadComponent', () => {
  let component: SimpleDocumentUploadComponent;
  let fixture: ComponentFixture<SimpleDocumentUploadComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SimpleDocumentUploadComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SimpleDocumentUploadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
