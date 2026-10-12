import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AutoMailConfigComponent } from './auto-mail-config.component';

describe('AutoMailConfigComponent', () => {
  let component: AutoMailConfigComponent;
  let fixture: ComponentFixture<AutoMailConfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AutoMailConfigComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AutoMailConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
