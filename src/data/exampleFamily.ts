import { FamilyBudgetState, FinancialRow } from '../types/finance';

let rowCounter = 1;

export function createRowId(prefix = 'row'): string {
  rowCounter += 1;
  return `${prefix}-${Date.now()}-${rowCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyRow(prefix = 'row'): FinancialRow {
  return {
    id: createRowId(prefix),
    name: '',
    rawAmount: '',
  };
}

export function getExampleFamilyState(): FamilyBudgetState {
  return {
    familyName: 'Família Frederico e Marcela',
    incomes: [
      { id: createRowId('inc'), name: 'Mãe', rawAmount: '2.396,00' },
      { id: createRowId('inc'), name: 'Kelven', rawAmount: '1.621,00' },
    ],
    monthlyExpenses: [
      { id: createRowId('exp'), name: 'Alimentos', rawAmount: '1.300,00' },
      { id: createRowId('exp'), name: 'Transporte', rawAmount: '150,00' },
      { id: createRowId('exp'), name: 'Energia', rawAmount: '350,00' },
      { id: createRowId('exp'), name: 'Esporte', rawAmount: '100,00' },
      { id: createRowId('exp'), name: 'Lazer', rawAmount: '150,00' },
      { id: createRowId('exp'), name: 'Gás', rawAmount: '120,00' },
      { id: createRowId('exp'), name: 'Compras Onlines', rawAmount: '1.300,00' },
    ],
    annualExpenses: [
      { id: createRowId('ann'), name: 'IPTU', rawAmount: '130,00' },
    ],
  };
}

export function getEmptyFamilyState(): FamilyBudgetState {
  return {
    familyName: 'Nova Família',
    incomes: [],
    monthlyExpenses: [],
    annualExpenses: [],
  };
}
