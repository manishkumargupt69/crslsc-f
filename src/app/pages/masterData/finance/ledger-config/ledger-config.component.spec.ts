import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LedgerConfigComponent } from './ledger-config.component';

describe('LedgerConfigComponent', () => {
  let component: LedgerConfigComponent;
  let fixture: ComponentFixture<LedgerConfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LedgerConfigComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LedgerConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
