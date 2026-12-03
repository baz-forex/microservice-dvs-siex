export enum RestrictionRule {
  EMPIEZA_CON = 'empiezaCon',
  TERMINA_CON = 'terminaCon',
  CONTIENE = 'contiene',
  IGUAL_A = 'igualA',
}

export const RESTRICTION_RULES = [
  RestrictionRule.EMPIEZA_CON,
  RestrictionRule.TERMINA_CON,
  RestrictionRule.CONTIENE,
  RestrictionRule.IGUAL_A,
] as const;

export interface RestrictionRuleCatalogItem {
  id: RestrictionRule;
  descripcion: string;
}

export const RESTRICTION_RULE_CATALOG: readonly RestrictionRuleCatalogItem[] = [
  { id: RestrictionRule.EMPIEZA_CON, descripcion: 'Empieza con' },
  { id: RestrictionRule.TERMINA_CON, descripcion: 'Termina con' },
  { id: RestrictionRule.CONTIENE, descripcion: 'Contiene' },
  { id: RestrictionRule.IGUAL_A, descripcion: 'Es igual' },
];

export function isRestrictionRule(value: string): value is RestrictionRule {
  return Object.values(RestrictionRule).includes(value as RestrictionRule);
}

export function assertRestrictionRule(value: string): asserts value is RestrictionRule {
  if (!isRestrictionRule(value)) {
    throw new Error(`Unsupported restriction rule: ${value}`);
  }
}
