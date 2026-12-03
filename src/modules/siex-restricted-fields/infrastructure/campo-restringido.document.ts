import type { RestrictionRule } from '../domain';

export interface RestrictionDocument {
  activo: boolean;
  descripcion: string;
  palabras: string[];
}

export interface CampoRestringidoDocument {
  _id: string;
  descripcion: string;
  activo: boolean;
  empiezaCon: RestrictionDocument;
  terminaCon: RestrictionDocument;
  contiene: RestrictionDocument;
  igualA: RestrictionDocument;
}

export function rulePath(rule: RestrictionRule): `${RestrictionRule}.palabras` {
  return `${rule}.palabras` as `${RestrictionRule}.palabras`;
}
