import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LastWorkItemListComponent } from './last-work-item-list.component';

describe('LastWorkItemListComponent', () => {
  let component: LastWorkItemListComponent;
  let fixture: ComponentFixture<LastWorkItemListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LastWorkItemListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LastWorkItemListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
