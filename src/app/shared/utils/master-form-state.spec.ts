import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { createMasterFormState } from './master-form-state';

describe('createMasterFormState', () => {
  it('should initialize with default options', () => {
    const state = createMasterFormState();

    expect(state.mode()).toBe('add');
    expect(state.isSubmitting()).toBe(false);
    expect(state.isReadOnly()).toBe(false);
    expect(state.isAddMode()).toBe(true);
    expect(state.isEditMode()).toBe(false);
    expect(state.initialValue()).toBeNull();
  });

  it('should compute isReadOnly reactively when mode changes to view', () => {
    const state = createMasterFormState();

    state.setMode('view');
    expect(state.mode()).toBe('view');
    expect(state.isReadOnly()).toBe(true);
    expect(state.isAddMode()).toBe(false);
    expect(state.isEditMode()).toBe(false);

    state.setMode('edit');
    expect(state.isReadOnly()).toBe(false);
    expect(state.isEditMode()).toBe(true);
  });

  it('should mark all controls touched and block submission on invalid form', async () => {
    const state = createMasterFormState();
    const form = new FormGroup({
      name: new FormControl('', Validators.required),
    });

    const submitHandler = vi.fn();
    const result = await state.validateAndSubmit(form, submitHandler);

    expect(result).toBe(false);
    expect(submitHandler).not.toHaveBeenCalled();
    expect(form.controls.name.touched).toBe(true);
    expect(state.isSubmitting()).toBe(false);
  });

  it('should execute submit handler and manage isSubmitting on valid form', async () => {
    const state = createMasterFormState();
    const form = new FormGroup({
      name: new FormControl('Valid Name', Validators.required),
    });

    let executingSubmittingState = false;
    const submitHandler = vi.fn(async () => {
      executingSubmittingState = state.isSubmitting();
    });

    const result = await state.validateAndSubmit(form, submitHandler);

    expect(result).toBe(true);
    expect(submitHandler).toHaveBeenCalled();
    expect(executingSubmittingState).toBe(true);
    expect(state.isSubmitting()).toBe(false);
  });

  it('should initialize mode and initialValue from router navigation extras', () => {
    const state = createMasterFormState();
    const routerMock = {
      getCurrentNavigation: () => ({
        extras: {
          info: {
            mode: 'edit',
            initialValue: { id: 101, name: 'Sample Item' },
          },
        },
      }),
    } as unknown as Router;

    const nav = state.initFromNavigation(routerMock);

    expect(nav).toBeTruthy();
    expect(state.mode()).toBe('edit');
    expect(state.initialValue()).toEqual({ id: 101, name: 'Sample Item' });
    expect(state.isEditMode()).toBe(true);
  });
});
