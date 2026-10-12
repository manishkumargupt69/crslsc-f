import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TyreJobsheetComponent } from './tyre-jobsheet.component';

describe('TyreJobsheetComponent', () => {
  let component: TyreJobsheetComponent;
  let fixture: ComponentFixture<TyreJobsheetComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TyreJobsheetComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TyreJobsheetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
