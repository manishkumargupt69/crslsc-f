import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DepsComponent } from './deps.component';

describe('DepsComponent', () => {
  let component: DepsComponent;
  let fixture: ComponentFixture<DepsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DepsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DepsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
