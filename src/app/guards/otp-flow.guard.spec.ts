import { TestBed } from '@angular/core/testing';
import { CanActivateFn } from '@angular/router';

import { OtpFlowGuard } from './guards/otp-flow.guard';

describe('otpFlowGuard', () => {
  const executeGuard: CanActivateFn = (...guardParameters) => 
      TestBed.runInInjectionContext(() => OtpFlowGuard(...guardParameters));

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('should be created', () => {
    expect(executeGuard).toBeTruthy();
  });
});
