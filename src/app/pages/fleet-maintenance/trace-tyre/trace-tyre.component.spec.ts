import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TraceTyreComponent } from './trace-tyre.component';

describe('TraceTyreComponent', () => {
  let component: TraceTyreComponent;
  let fixture: ComponentFixture<TraceTyreComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TraceTyreComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TraceTyreComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
