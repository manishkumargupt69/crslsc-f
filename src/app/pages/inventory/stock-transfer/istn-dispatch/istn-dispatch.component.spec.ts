import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IstnDispatchComponent } from './istn-dispatch.component';

describe('IstnDispatchComponent', () => {
  let component: IstnDispatchComponent;
  let fixture: ComponentFixture<IstnDispatchComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IstnDispatchComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IstnDispatchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
