import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubAdvanceTypeFormComponent } from './sub-advance-type-form.component';

describe('SubAdvanceTypeFormComponent', () => {
  let component: SubAdvanceTypeFormComponent;
  let fixture: ComponentFixture<SubAdvanceTypeFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubAdvanceTypeFormComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(SubAdvanceTypeFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
