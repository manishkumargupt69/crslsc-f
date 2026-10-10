import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DisburseAdvanceRequestListComponent } from './disburse-advance-request-list.component';

describe('DisburseAdvanceRequestListComponent', () => {
  let component: DisburseAdvanceRequestListComponent;
  let fixture: ComponentFixture<DisburseAdvanceRequestListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DisburseAdvanceRequestListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DisburseAdvanceRequestListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
