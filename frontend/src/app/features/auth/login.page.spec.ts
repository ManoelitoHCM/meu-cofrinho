import { toLoginRequest } from './login.page';

describe('toLoginRequest', () => {
  const form = { email: ' ana@exemplo.com ', password: ' senha com espaço ', code: ' 123456 ' };

  it('should send only e-mail and password in the first step', () => {
    expect(toLoginRequest(form, false)).toEqual({ email: 'ana@exemplo.com', password: ' senha com espaço ' });
  });

  it('should add the trimmed code in the second step, keeping the password as typed', () => {
    expect(toLoginRequest(form, true)).toEqual({
      email: 'ana@exemplo.com',
      password: ' senha com espaço ',
      code: '123456',
    });
  });
});
