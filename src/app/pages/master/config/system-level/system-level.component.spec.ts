import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SystemLevelComponent } from './system-level.component';

describe('SystemLevelComponent', () => {
  let component: SystemLevelComponent;
  let fixture: ComponentFixture<SystemLevelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemLevelComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SystemLevelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
