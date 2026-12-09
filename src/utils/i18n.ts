import { LocaleRegion, WorkspaceTab } from '../types/finance';

export interface RegionUiStrings {
  appName: string;
  exportCsv: string;
  hideValues: string;
  showValues: string;
  bottomNavLabel: string;
  tabs: Record<
    WorkspaceTab,
    {
      label: string;
      shortLabel: string;
      hint: string;
    }
  >;
  footerTagline: string;
  footerCsv: string;
}

const UI_STRINGS: Record<LocaleRegion, RegionUiStrings> = {
  'pt-BR': {
    appName: 'Controle Financeiro Familiar',
    exportCsv: 'Exportar relatório',
    hideValues: 'Ocultar valores',
    showValues: 'Mostrar valores',
    bottomNavLabel: 'Navegação inferior do aplicativo',
    tabs: {
      dashboard: {
        label: 'Início',
        shortLabel: 'Início',
        hint: 'Visão rápida de quanto entra, quanto sai e quanto sobra no mês.',
      },
      spreadsheet: {
        label: 'Gastos e Rendas',
        shortLabel: 'Gastos e Rendas',
        hint: 'Organize ganhos da família, gastos mensais e contas anuais com gráficos.',
      },
      bills: {
        label: 'Contas a Pagar',
        shortLabel: 'Contas',
        hint: 'Acompanhe boletos e vencimentos para manter tudo em dia.',
      },
      goals: {
        label: 'Metas Financeiras',
        shortLabel: 'Metas',
        hint: 'Defina objetivos da família e registre cada valor guardado.',
      },
      history: {
        label: 'Histórico Financeiro',
        shortLabel: 'Histórico',
        hint: 'Compare meses anteriores e consulte todos os lançamentos.',
      },
    },
    footerTagline: 'Controle Financeiro Familiar · Gestão Completa',
    footerCsv: 'Exportar relatório em Excel, Google Sheets ou PDF',
  },
  'pt-PT': {
    appName: 'Controlo Financeiro Familiar',
    exportCsv: 'Exportar relatório',
    hideValues: 'Ocultar valores',
    showValues: 'Mostrar valores',
    bottomNavLabel: 'Navegação inferior da aplicação',
    tabs: {
      dashboard: {
        label: 'Início',
        shortLabel: 'Início',
        hint: 'Visão rápida de receitas, despesas e saldo mensal da família.',
      },
      spreadsheet: {
        label: 'Gastos e Rendas',
        shortLabel: 'Gastos e Rendas',
        hint: 'Organize rendimentos, despesas mensais e gastos anuais com gráficos.',
      },
      bills: {
        label: 'Contas a Pagar',
        shortLabel: 'Contas',
        hint: 'Controle faturas e vencimentos para evitar atrasos.',
      },
      goals: {
        label: 'Metas Financeiras',
        shortLabel: 'Metas',
        hint: 'Defina objetivos familiares e acompanhe as poupanças.',
      },
      history: {
        label: 'Histórico Financeiro',
        shortLabel: 'Histórico',
        hint: 'Compare meses anteriores e consulte todos os registos.',
      },
    },
    footerTagline: 'Controlo Financeiro Familiar · Gestão Completa',
    footerCsv: 'Exportar relatório em Excel, Google Sheets ou PDF',
  },
  'en-US': {
    appName: 'Family Finance Control',
    exportCsv: 'Export Report',
    hideValues: 'Hide values',
    showValues: 'Show values',
    bottomNavLabel: 'Bottom application navigation',
    tabs: {
      dashboard: {
        label: 'Home',
        shortLabel: 'Home',
        hint: 'Quick overview of monthly income, expenses, and available balance.',
      },
      spreadsheet: {
        label: 'Income & Expenses',
        shortLabel: 'Budget',
        hint: 'Manage family income, monthly bills, and annual costs with charts.',
      },
      bills: {
        label: 'Bills Payable',
        shortLabel: 'Bills',
        hint: 'Track due dates and mark payments as settled in one click.',
      },
      goals: {
        label: 'Financial Goals',
        shortLabel: 'Goals',
        hint: 'Create family savings goals and track monthly progress.',
      },
      history: {
        label: 'Financial History',
        shortLabel: 'History',
        hint: 'Compare saved monthly snapshots and review every transaction.',
      },
    },
    footerTagline: 'Family Finance Control · Complete Management',
    footerCsv: 'Export report as Excel, Google Sheets, or PDF',
  },
  'es-ES': {
    appName: 'Control Financiero Familiar',
    exportCsv: 'Exportar informe',
    hideValues: 'Ocultar valores',
    showValues: 'Mostrar valores',
    bottomNavLabel: 'Navegación inferior de la aplicación',
    tabs: {
      dashboard: {
        label: 'Inicio',
        shortLabel: 'Inicio',
        hint: 'Vista rápida de ingresos, gastos y saldo disponible del mes.',
      },
      spreadsheet: {
        label: 'Gastos e Ingresos',
        shortLabel: 'Gastos e Ingresos',
        hint: 'Organiza ingresos familiares, gastos mensuales y anuales con gráficos.',
      },
      bills: {
        label: 'Cuentas por Pagar',
        shortLabel: 'Cuentas',
        hint: 'Controla vencimientos y pagos pendientes fácilmente.',
      },
      goals: {
        label: 'Metas Financieras',
        shortLabel: 'Metas',
        hint: 'Crea objetivos de ahorro y sigue el progreso mensual.',
      },
      history: {
        label: 'Historial Financiero',
        shortLabel: 'Historial',
        hint: 'Compara meses anteriores y consulta todos los movimientos.',
      },
    },
    footerTagline: 'Control Financiero Familiar · Gestión Completa',
    footerCsv: 'Exportar informe en Excel, Google Sheets o PDF',
  },
};

export function getRegionUiStrings(region: LocaleRegion): RegionUiStrings {
  return UI_STRINGS[region] ?? UI_STRINGS['pt-BR'];
}
