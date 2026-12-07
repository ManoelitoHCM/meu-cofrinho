import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth/auth.guards';

/**
 * Cada tela é carregada sob demanda (loadComponent): o primeiro carregamento do app fica
 * menor, e o PreloadAllModules baixa o resto em segundo plano.
 *
 * title: nome da tela na aba do navegador ("Compras · Meu Cofrinho"), montado pelo PageTitleStrategy.
 */
export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'cadastro',
    title: 'Criar conta',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
  },
  // Públicas: quem vai criar a conta lê antes, e a Play Store exige o link da política.
  {
    path: 'privacidade',
    title: 'Política de privacidade',
    loadComponent: () => import('./features/legal/privacy.page').then((m) => m.PrivacyPage),
  },
  {
    path: 'termos',
    title: 'Termos de uso',
    loadComponent: () => import('./features/legal/terms.page').then((m) => m.TermsPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/tabs.page').then((m) => m.TabsPage),
    children: [
      {
        path: 'inicio',
        title: 'Início',
        loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
      },
      {
        path: 'inicio/fatura/:cardId',
        title: 'Fatura',
        loadComponent: () => import('./features/invoices/invoice.page').then((m) => m.InvoicePage),
      },
      {
        path: 'compras',
        title: 'Compras',
        loadComponent: () => import('./features/purchases/purchases.page').then((m) => m.PurchasesPage),
      },
      {
        path: 'projecao',
        title: 'Projeção',
        loadComponent: () => import('./features/projection/projection.page').then((m) => m.ProjectionPage),
      },
      {
        path: 'projecao/:month',
        title: 'Mês da projeção',
        loadComponent: () =>
          import('./features/projection/projection-month.page').then((m) => m.ProjectionMonthPage),
      },
      {
        path: 'cartoes',
        title: 'Cartões',
        loadComponent: () => import('./features/cards/cards.page').then((m) => m.CardsPage),
      },
      { path: 'mais', title: 'Mais', loadComponent: () => import('./features/more/more.page').then((m) => m.MorePage) },
      // Ficam sob /mais para a aba "Mais" continuar marcada.
      {
        path: 'mais/categorias',
        title: 'Categorias',
        loadComponent: () => import('./features/categories/categories.page').then((m) => m.CategoriesPage),
      },
      {
        path: 'mais/contas-fixas',
        title: 'Contas fixas',
        loadComponent: () =>
          import('./features/fixed-expenses/fixed-expenses.page').then((m) => m.FixedExpensesPage),
      },
      {
        path: 'mais/planejamento',
        title: 'Planejamento',
        loadComponent: () => import('./features/planning/planning.page').then((m) => m.PlanningPage),
      },
      {
        path: 'mais/simulador',
        title: 'Simulador de investimento',
        loadComponent: () =>
          import('./features/planning/investment-simulator.page').then((m) => m.InvestmentSimulatorPage),
      },
      {
        path: 'mais/viagens',
        title: 'Metas de viagem',
        loadComponent: () => import('./features/travel/travel-goals.page').then((m) => m.TravelGoalsPage),
      },
      {
        path: 'mais/viagens/:id',
        title: 'Meta de viagem',
        loadComponent: () => import('./features/travel/travel-goal.page').then((m) => m.TravelGoalPage),
      },
      {
        path: 'mais/casal',
        title: 'Casal',
        loadComponent: () => import('./features/couple/couple.page').then((m) => m.CouplePage),
      },
      {
        path: 'mais/conta',
        title: 'Conta e segurança',
        loadComponent: () => import('./features/account/account.page').then((m) => m.AccountPage),
      },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
    ],
  },
  // Endereço desconhecido: página 404, sem exigir login.
  {
    path: '**',
    title: 'Página não encontrada',
    loadComponent: () => import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
