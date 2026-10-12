import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ItemSubGroupFormComponent } from './item-sub-group-form.component';

describe('ItemSubGroupFormComponent', () => {
  let component: ItemSubGroupFormComponent;
  let fixture: ComponentFixture<ItemSubGroupFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ItemSubGroupFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ItemSubGroupFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
