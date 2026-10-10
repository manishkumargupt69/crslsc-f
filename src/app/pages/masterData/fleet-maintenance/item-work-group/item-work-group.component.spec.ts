import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ItemWorkGroupComponent } from './item-work-group.component';

describe('ItemWorkGroupComponent', () => {
  let component: ItemWorkGroupComponent;
  let fixture: ComponentFixture<ItemWorkGroupComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ItemWorkGroupComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ItemWorkGroupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
