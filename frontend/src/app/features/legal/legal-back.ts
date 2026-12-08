import { computed, inject } from '@angular/core';

import { AuthService } from '../../core/auth/auth.service';

/** As páginas legais abrem do cadastro (sem login) e do Perfil (com login): o voltar leva ao lugar certo. */
export function legalBackHref() {
  const auth = inject(AuthService);
  return computed(() => (auth.isAuthenticated() ? '/inicio/perfil' : '/cadastro'));
}
