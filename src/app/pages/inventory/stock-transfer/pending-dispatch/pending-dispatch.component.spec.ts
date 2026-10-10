import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PendingDispatchComponent } from './pending-dispatch.component';

describe('PendingDispatchComponent', () => {
  let component: PendingDispatchComponent;
  let fixture: ComponentFixture<PendingDispatchComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PendingDispatchComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PendingDispatchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
