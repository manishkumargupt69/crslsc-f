import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TyreItemComponent } from './tyre-item.component';

describe('TyreItemComponent', () => {
  let component: TyreItemComponent;
  let fixture: ComponentFixture<TyreItemComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TyreItemComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TyreItemComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
