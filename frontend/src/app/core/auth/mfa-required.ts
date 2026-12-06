import { problemType } from '../api/problem-message';

/**
 * "type" do ProblemDetail que a API devolve quando e-mail e senha estão certos, mas a conta tem
 * verificação em duas etapas e o login veio sem o código (AuthController.MFA_REQUIRED_TYPE no backend).
 */
export const MFA_REQUIRED_TYPE = 'urn:meu-cofrinho:problem:mfa-required';

export function isMfaRequired(error: unknown): boolean {
  return problemType(error) === MFA_REQUIRED_TYPE;
}
