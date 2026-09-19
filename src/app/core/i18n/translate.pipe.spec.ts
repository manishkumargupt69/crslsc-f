import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionStore } from '@/core/session';
import { IndexedDbStoreService } from './indexeddb-store.service';
import { TranslatePipe } from './translate.pipe';
import { TranslationService } from './translation.service';

describe('TranslatePipe', () => {
  let pipe: TranslatePipe;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        TranslatePipe,
        TranslationService,
        SessionStore,
        IndexedDbStoreService,
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    pipe = TestBed.inject(TranslatePipe);
  });

  it('should translate a standard key', () => {
    expect(pipe.transform('common.save')).toBe('Save');
    expect(pipe.transform('buttons.cancel')).toBe('Cancel');
  });

  it('should interpolate dynamic parameters in template usage', () => {
    const output = pipe.transform('errorMessages.required', undefined, {
      field: 'Email',
    });
    expect(output).toBe('Email is required');
  });

  it('should return fallback text when key is missing', () => {
    expect(pipe.transform('unknown.key', 'My Custom Fallback')).toBe('My Custom Fallback');
  });
});
