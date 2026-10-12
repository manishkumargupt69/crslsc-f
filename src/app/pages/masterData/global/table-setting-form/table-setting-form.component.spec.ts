import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TableSettingFormComponent } from './table-setting-form.component';

describe('TableSettingFormComponent', () => {
  let component: TableSettingFormComponent;
  let fixture: ComponentFixture<TableSettingFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableSettingFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TableSettingFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
