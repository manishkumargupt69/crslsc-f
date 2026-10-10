import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DepsFormComponent } from './deps-form.component';

describe('DepsFormComponent', () => {
  let component: DepsFormComponent;
  let fixture: ComponentFixture<DepsFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DepsFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DepsFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
