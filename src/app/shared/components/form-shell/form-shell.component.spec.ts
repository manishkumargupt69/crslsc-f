import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { FormNavigationMode } from '@/core/guards/guard.models';
import { FormShellComponent } from './form-shell.component';

@Component({
  standalone: true,
  imports: [FormShellComponent, ReactiveFormsModule],
  template: `
    <app-form-shell
      [title]="title()"
      [subtitle]="subtitle()"
      [mode]="mode()"
      [loading]="loading()"
      [disabled]="disabled()"
      [formGroup]="testForm"
      [showSubmit]="showSubmit()"
      (save)="onSave()"
      (saveAndExit)="onSaveAndExit()"
      (submit)="onSubmit()"
      (cancel)="onCancel()"
      (reset)="onReset()"
    >
      <div class="test-input">Test Form Body</div>
    </app-form-shell>
  `,
})
class TestHostComponent {
  readonly title = signal('Customer Form');
  readonly subtitle = signal('Manage customer details');
  readonly mode = signal<FormNavigationMode>('add');
  readonly loading = signal(false);
  readonly disabled = signal(false);
  readonly showSubmit = signal(true);

  readonly testForm = new FormGroup({
    name: new FormControl('', Validators.required),
  });

  onSave = vi.fn();
  onSaveAndExit = vi.fn();
  onSubmit = vi.fn();
  onCancel = vi.fn();
  onReset = vi.fn();
}

describe('FormShellComponent', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let routerMock: Partial<Router>;

  beforeEach(async () => {
    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [{ provide: Router, useValue: routerMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render form title, subtitle, and projected content', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.form-title')?.textContent).toContain('Customer Form');
    expect(compiled.querySelector('.form-subtitle')?.textContent).toContain('Manage customer details');
    expect(compiled.querySelector('.test-input')?.textContent).toContain('Test Form Body');
  });

  it('should render correct mode badges for add, edit, and view modes', async () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.mode-badge-pill')?.textContent).toContain('Add');

    host.mode.set('edit');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(compiled.querySelector('.mode-badge-pill')?.textContent).toContain('Edit');

    host.mode.set('view');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(compiled.querySelector('.mode-badge-pill')?.textContent).toContain('View');
  });

  it('should emit submit event when submit button is clicked in edit/add mode', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const submitBtn = compiled.querySelector('.submit-btn button') as HTMLElement;
    expect(submitBtn).toBeTruthy();

    submitBtn.click();
    expect(host.onSubmit).toHaveBeenCalled();
  });

  it('should hide submit button when showSubmit is false', () => {
    host.showSubmit.set(false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const submitBtn = compiled.querySelector('.submit-btn button');
    expect(submitBtn).toBeNull();
  });

  it('should emit save event and saveAndExit event in add mode', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const saveBtn = compiled.querySelector('.save-btn button') as HTMLElement;
    const saveExitBtn = compiled.querySelector('.save-exit-btn button') as HTMLElement;

    expect(saveBtn).toBeTruthy();
    expect(saveExitBtn).toBeTruthy();

    saveBtn.click();
    expect(host.onSave).toHaveBeenCalled();

    saveExitBtn.click();
    expect(host.onSaveAndExit).toHaveBeenCalled();
  });

  it('should hide save button and show update button in edit mode', () => {
    host.mode.set('edit');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const saveBtn = compiled.querySelector('.save-btn button');
    const updateBtn = compiled.querySelector('.save-exit-btn button') as HTMLElement;

    expect(saveBtn).toBeNull();
    expect(updateBtn).toBeTruthy();
  });

  it('should hide submit button in view-only mode and display close button', async () => {
    host.mode.set('view');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const submitBtn = compiled.querySelector('.submit-btn button');
    const closeBtn = compiled.querySelector('.close-btn button');

    expect(submitBtn).toBeNull();
    expect(closeBtn).toBeTruthy();
  });

  it('should implement canDeactivate correctly based on form dirty state and mode', () => {
    const shellDebugEl = fixture.debugElement.query(By.directive(FormShellComponent));
    const shellComponent = shellDebugEl.componentInstance as FormShellComponent;

    expect(shellComponent.canDeactivate()).toBe(true);

    host.testForm.controls.name.markAsDirty();
    expect(shellComponent.canDeactivate()).toBe(false);

    host.mode.set('view');
    fixture.detectChanges();
    expect(shellComponent.canDeactivate()).toBe(true);
  });
});
