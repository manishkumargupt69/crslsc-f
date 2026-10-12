import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MaterialAgainstJobsheetFormComponent } from './material-against-jobsheet-form.component';

describe('MaterialAgainstJobsheetFormComponent', () => {
  let component: MaterialAgainstJobsheetFormComponent;
  let fixture: ComponentFixture<MaterialAgainstJobsheetFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MaterialAgainstJobsheetFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MaterialAgainstJobsheetFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
