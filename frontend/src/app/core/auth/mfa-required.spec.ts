import { HttpErrorResponse } from '@angular/common/http';

import { MFA_REQUIRED_TYPE, isMfaRequired } from './mfa-required';

describe('isMfaRequired', () => {
  it('should recognize the API answer that asks for the authenticator code', () => {
    const error = new HttpErrorResponse({ status: 401, error: { type: MFA_REQUIRED_TYPE, detail: 'Digite o código.' } });

    expect(isMfaRequired(error)).toBe(true);
  });

  it('should not confuse it with a wrong password, which is also 401', () => {
    const error = new HttpErrorResponse({ status: 401, error: { type: 'about:blank', detail: 'E-mail ou senha inválidos.' } });

    expect(isMfaRequired(error)).toBe(false);
  });
});
