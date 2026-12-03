import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth/auth.guards';

/**
 * Cada tela é carregada sob demanda (loadComponent): o primeiro carregamento do app fica
 * menor, e o PreloadAllModules baixa o resto em segundo plano.
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'cadastro',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/tabs.page').then((m) => m.TabsPage),
    children: [
      { path: 'inicio', loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage) },
      {
        path: 'inicio/fatura/:cardId',
        loadComponent: () => import('./features/invoices/invoice.page').then((m) => m.InvoicePage),
      },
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
      // Fica sob /mais para a aba "Mais" continuar marcada.
      {
        path: 'mais/categorias',
        loadComponent: () => import('./features/categories/categories.page').then((m) => m.CategoriesPage),
      },
      {
        path: 'mais/contas-fixas',
        loadComponent: () =>
          import('./features/fixed-expenses/fixed-expenses.page').then((m) => m.FixedExpensesPage),
      },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: '' },
];
