import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UpsertActivityFormComponent } from './upsert-activity-form.component';

describe('UpsertActivityFormComponent', () => {
  let component: UpsertActivityFormComponent;
  let fixture: ComponentFixture<UpsertActivityFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UpsertActivityFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UpsertActivityFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
