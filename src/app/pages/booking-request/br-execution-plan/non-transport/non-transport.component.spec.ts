import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NonTransportComponent } from './non-transport.component';

describe('NonTransportComponent', () => {
  let component: NonTransportComponent;
  let fixture: ComponentFixture<NonTransportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NonTransportComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NonTransportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
