import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CfrEventComponent } from './cfr-event.component';

describe('CfrEventComponent', () => {
  let component: CfrEventComponent;
  let fixture: ComponentFixture<CfrEventComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CfrEventComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CfrEventComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
