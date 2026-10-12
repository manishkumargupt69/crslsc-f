export type Id = string;

export type FormulaTokenType = 'field' | 'operator' | 'number';

export interface FormulaToken {
  type: FormulaTokenType;
  value: string;
  display: string;
}

export interface FormulaMasterRecord {
  id: Id;
  documentTypeId: Id;
  documentTypeLabel: string;
  rateBasis: string;
  tokens: FormulaToken[];
  createdAt: string;
  updatedAt: string;
}

