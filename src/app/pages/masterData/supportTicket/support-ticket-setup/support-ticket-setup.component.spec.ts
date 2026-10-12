import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SupportTicketSetupComponent } from './support-ticket-setup.component';

describe('SupportTicketSetupComponent', () => {
  let component: SupportTicketSetupComponent;
  let fixture: ComponentFixture<SupportTicketSetupComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupportTicketSetupComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SupportTicketSetupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
