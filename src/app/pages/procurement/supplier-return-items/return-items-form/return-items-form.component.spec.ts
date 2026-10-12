import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReturnItemsFormComponent } from './return-items-form.component';

describe('ReturnItemsFormComponent', () => {
  let component: ReturnItemsFormComponent;
  let fixture: ComponentFixture<ReturnItemsFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnItemsFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReturnItemsFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
