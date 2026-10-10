import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChangeLogConfigurationComponent } from './change-log-configuration.component';

describe('ChangeLogConfigurationComponent', () => {
  let component: ChangeLogConfigurationComponent;
  let fixture: ComponentFixture<ChangeLogConfigurationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChangeLogConfigurationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ChangeLogConfigurationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
