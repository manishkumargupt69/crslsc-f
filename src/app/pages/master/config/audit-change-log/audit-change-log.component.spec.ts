import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AuditChangeLogComponent } from './audit-change-log.component';

describe('AuditChangeLogComponent', () => {
  let component: AuditChangeLogComponent;
  let fixture: ComponentFixture<AuditChangeLogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuditChangeLogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AuditChangeLogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
