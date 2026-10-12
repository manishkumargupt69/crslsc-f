import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BidCompletedComponent } from './bid-completed.component';

describe('BidCompletedComponent', () => {
  let component: BidCompletedComponent;
  let fixture: ComponentFixture<BidCompletedComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BidCompletedComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BidCompletedComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
