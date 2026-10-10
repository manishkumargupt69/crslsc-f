import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AccountLedgerTransactionComponent } from './account-ledger-transaction.component';

describe('AccountLedgerTransactionComponent', () => {
  let component: AccountLedgerTransactionComponent;
  let fixture: ComponentFixture<AccountLedgerTransactionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountLedgerTransactionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AccountLedgerTransactionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
