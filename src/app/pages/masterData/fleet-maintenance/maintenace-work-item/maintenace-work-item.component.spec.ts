import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MaintenaceWorkItemComponent } from './maintenace-work-item.component';

describe('MaintenaceWorkItemComponent', () => {
  let component: MaintenaceWorkItemComponent;
  let fixture: ComponentFixture<MaintenaceWorkItemComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MaintenaceWorkItemComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MaintenaceWorkItemComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
