import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BayTransferListComponent } from './baytransfer.component';

describe('BaytransferComponent', () => {
  let component: BayTransferListComponent;
  let fixture: ComponentFixture<BayTransferListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BayTransferListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BayTransferListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
