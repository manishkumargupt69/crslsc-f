import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IstnReceiveComponent } from './istn-receive.component';

describe('IstnReceiveComponent', () => {
  let component: IstnReceiveComponent;
  let fixture: ComponentFixture<IstnReceiveComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IstnReceiveComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IstnReceiveComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
