import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DisburseAdvanceRequestViewComponent } from './disburse-advance-request-view.component';

describe('DisburseAdvanceRequestViewComponent', () => {
  let component: DisburseAdvanceRequestViewComponent;
  let fixture: ComponentFixture<DisburseAdvanceRequestViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DisburseAdvanceRequestViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DisburseAdvanceRequestViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
