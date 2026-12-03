import { Injector, ResourceRef } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom } from 'rxjs';

/**
 * Recarrega um resource() e só resolve quando a carga termina.
 * Serve ao "puxar para atualizar": o indicador fica girando até os dados novos chegarem.
 */
export function reloadAndWait(ref: ResourceRef<unknown>, injector: Injector): Promise<unknown> {
  ref.reload();
  return firstValueFrom(toObservable(ref.isLoading, { injector }).pipe(filter((loading) => !loading)));
}
