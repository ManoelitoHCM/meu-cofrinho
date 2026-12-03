import { Routes } from '@angular/router';

/**
 * Cada tela é carregada sob demanda (loadComponent): o primeiro carregamento do app fica
 * menor, e o PreloadAllModules baixa o resto em segundo plano.
 */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout/tabs.page').then((m) => m.TabsPage),
    children: [
      { path: 'inicio', loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage) },
      {
        path: 'compras',
        loadComponent: () => import('./features/purchases/purchases.page').then((m) => m.PurchasesPage),
      },
      {
        path: 'projecao',
        loadComponent: () => import('./features/projection/projection.page').then((m) => m.ProjectionPage),
      },
      { path: 'cartoes', loadComponent: () => import('./features/cards/cards.page').then((m) => m.CardsPage) },
      { path: 'mais', loadComponent: () => import('./features/more/more.page').then((m) => m.MorePage) },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: '' },
];
