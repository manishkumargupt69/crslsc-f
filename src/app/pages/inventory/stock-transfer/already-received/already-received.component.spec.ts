import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AlreadyReceivedComponent } from './already-received.component';

describe('AlreadyReceivedComponent', () => {
  let component: AlreadyReceivedComponent;
  let fixture: ComponentFixture<AlreadyReceivedComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlreadyReceivedComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AlreadyReceivedComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
