import { TestBed } from '@angular/core/testing';

import { AiUtilityService } from './aiUtility.service';

describe('UtilityService', () => {
  let service: AiUtilityService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AiUtilityService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
