import { computed, inject } from '@angular/core';

import { AuthService } from '../../core/auth/auth.service';

/** As páginas legais abrem do cadastro (sem login) e de Mais (com login): o voltar leva ao lugar certo. */
export function legalBackHref() {
  const auth = inject(AuthService);
  return computed(() => (auth.isAuthenticated() ? '/mais' : '/cadastro'));
}
