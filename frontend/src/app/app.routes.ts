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
  {
    path: 'recuperar-senha',
    title: 'Esqueci minha senha',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/forgot-password.page').then((m) => m.ForgotPasswordPage),
  },
  // Sem guarda: o link do e-mail pode ser aberto num aparelho com a conta aberta (D-206).
  {
    path: 'redefinir-senha',
    title: 'Senha nova',
    loadComponent: () => import('./features/auth/reset-password.page').then((m) => m.ResetPasswordPage),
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
    // Ferramenta pública, sem login (D-212): a porta de entrada pela busca
    path: 'melhor-dia-de-compra',
    title: 'Melhor dia de compra no cartão',
    data: {
      description:
        'Calculadora grátis do melhor dia de compra no cartão de crédito: veja qual cartão dá mais prazo para pagar hoje e o melhor dia de cada um.',
    },
    loadComponent: () => import('./features/tools/best-day.page').then((m) => m.BestDayPage),
  },
  {
    // O "Cabe no cartão?" sem conta (D-213)
    path: 'simulador-de-compra-parcelada',
    title: 'Simulador de compra parcelada no cartão',
    data: {
      description:
        'Simulador grátis de compra parcelada no cartão de crédito: o valor de cada parcela, em qual fatura cai e se cabe no limite e no teto do mês.',
    },
    loadComponent: () =>
      import('./features/tools/installment-simulator.page').then((m) => m.InstallmentSimulatorPage),
  },
  {
    // Guia público (D-214): leva às ferramentas e ao app
    path: 'como-controlar-compras-parceladas',
    title: 'Como controlar compras parceladas no cartão',
    data: {
      description:
        'Guia para controlar compras parceladas no cartão de crédito: some as próximas faturas, defina um teto por mês e saiba quanto já está comprometido.',
    },
    loadComponent: () =>
      import('./features/guides/installments-guide.page').then((m) => m.InstallmentsGuidePage),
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
        path: 'inicio/fechamento',
        title: 'Fechamento do mês',
        loadComponent: () => import('./features/report/monthly-report.page').then((m) => m.MonthlyReportPage),
      },
      {
        path: 'inicio/fechamento/:month',
        title: 'Fechamento do mês',
        loadComponent: () => import('./features/report/monthly-report.page').then((m) => m.MonthlyReportPage),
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
      // Perfil e ajustes: pelo ícone no topo do Início. Fica sob /inicio para a aba Início continuar marcada.
      {
        path: 'inicio/perfil',
        title: 'Perfil',
        loadComponent: () => import('./features/profile/profile.page').then((m) => m.ProfilePage),
      },
      {
        path: 'inicio/perfil/conta',
        title: 'Conta e segurança',
        loadComponent: () => import('./features/account/account.page').then((m) => m.AccountPage),
      },
      {
        path: 'inicio/perfil/lembretes',
        title: 'Lembretes',
        loadComponent: () => import('./features/reminders/reminders.page').then((m) => m.RemindersPage),
      },
      {
        path: 'inicio/perfil/categorias',
        title: 'Categorias',
        loadComponent: () => import('./features/categories/categories.page').then((m) => m.CategoriesPage),
      },
      // Aba Cartões, com as seções Cartões e Contas fixas (D-197).
      {
        path: 'cartoes',
        title: 'Cartões',
        loadComponent: () => import('./features/cards/cards.page').then((m) => m.CardsPage),
      },
      {
        path: 'cartoes/contas-fixas',
        title: 'Contas fixas',
        loadComponent: () =>
          import('./features/fixed-expenses/fixed-expenses.page').then((m) => m.FixedExpensesPage),
      },
      // Aba Planejar, com as seções Orçamento, Viagens e Casal (D-197).
      {
        path: 'planejar',
        title: 'Planejamento',
        loadComponent: () => import('./features/planning/planning.page').then((m) => m.PlanningPage),
      },
      {
        path: 'planejar/simulador',
        title: 'Simulador de investimento',
        loadComponent: () =>
          import('./features/planning/investment-simulator.page').then((m) => m.InvestmentSimulatorPage),
      },
      {
        path: 'planejar/viagens',
        title: 'Metas de viagem',
        loadComponent: () => import('./features/travel/travel-goals.page').then((m) => m.TravelGoalsPage),
      },
      {
        path: 'planejar/viagens/:id',
        title: 'Meta de viagem',
        loadComponent: () => import('./features/travel/travel-goal.page').then((m) => m.TravelGoalPage),
      },
      {
        path: 'planejar/casal',
        title: 'Casal',
        loadComponent: () => import('./features/couple/couple.page').then((m) => m.CouplePage),
      },
      {
        path: 'planejar/casal/acerto',
        title: 'Acerto do casal',
        loadComponent: () => import('./features/couple/settlement.page').then((m) => m.SettlementPage),
      },
      {
        path: 'planejar/casal/acerto/:month',
        title: 'Acerto do casal',
        loadComponent: () => import('./features/couple/settlement.page').then((m) => m.SettlementPage),
      },
      // Endereços antigos da aba Mais (links salvos, PWA aberto antes da troca).
      { path: 'mais', redirectTo: 'inicio/perfil', pathMatch: 'full' },
      { path: 'mais/conta', redirectTo: 'inicio/perfil/conta' },
      { path: 'mais/categorias', redirectTo: 'inicio/perfil/categorias' },
      { path: 'mais/contas-fixas', redirectTo: 'cartoes/contas-fixas' },
      { path: 'mais/planejamento', redirectTo: 'planejar' },
      { path: 'mais/simulador', redirectTo: 'planejar/simulador' },
      { path: 'mais/viagens', redirectTo: 'planejar/viagens' },
      { path: 'mais/viagens/:id', redirectTo: 'planejar/viagens/:id' },
      { path: 'mais/casal', redirectTo: 'planejar/casal' },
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
