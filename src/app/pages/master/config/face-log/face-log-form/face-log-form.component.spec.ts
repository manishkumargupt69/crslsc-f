import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FaceLogFormComponent } from './face-log-form.component';

describe('FaceLogFormComponent', () => {
  let component: FaceLogFormComponent;
  let fixture: ComponentFixture<FaceLogFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FaceLogFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FaceLogFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
