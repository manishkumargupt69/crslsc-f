import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { StandardTempComponent } from './standard-temp.component';

describe('StandardTempComponent', () => {
  let component: StandardTempComponent;
  let fixture: ComponentFixture<StandardTempComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StandardTempComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        ConfirmationService,
        MessageService
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StandardTempComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should configure toolbar strictly with edit only and no add or delete', () => {
    expect(component.showAdd).toBeFalse();
    expect(component.showDelete).toBeFalse();
    expect(component.showView).toBeFalse();
  });

  it('should update selectedRows on selectionChange', () => {
    const mockRow = { id: 'rec-1', payload: { test: true } };
    component.onSelectionChange([mockRow]);
    expect(component.selectedRows.length).toBe(1);
    expect(component.selectedRows[0].id).toBe('rec-1');
  });

  it('should warn if resubmit is clicked with no row selected', () => {
    const utilityService = TestBed.inject((component as any).utilityService.constructor);
    spyOn(utilityService, 'showWarn');

    component.selectedRows = [];
    component.onResubmitSelected();

    expect(utilityService.showWarn).toHaveBeenCalled();
  });
});
