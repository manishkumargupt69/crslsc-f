import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CusGHUMapComponent } from './cus-ghumap.component';

describe('CusGHUMapComponent', () => {
  let component: CusGHUMapComponent;
  let fixture: ComponentFixture<CusGHUMapComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CusGHUMapComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CusGHUMapComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
