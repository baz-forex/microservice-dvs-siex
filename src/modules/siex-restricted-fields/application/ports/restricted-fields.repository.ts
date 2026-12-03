import type {
  CampoRestringidoSnapshot,
  RestrictionRule,
} from '../../domain';

export interface RestrictedFieldSummary {
  id: string;
  descripcion: string;
}

export interface RestrictedFieldQuery {
  id: string;
  descripcion: string;
  regla: RestrictionRule;
  restriccion: {
    activo: boolean;
    descripcion: string;
    palabras: readonly string[];
  };
}

export interface RestrictedFieldExport extends CampoRestringidoSnapshot {}

export type MutationStatus =
  | 'updated'
  | 'field-not-found'
  | 'restriction-not-found'
  | 'duplicate';

export interface RestrictionMutation {
  fieldId: string;
  rule: RestrictionRule;
  restriction: string;
}

export interface RestrictedFieldsRepository {
  listActive(): Promise<readonly RestrictedFieldSummary[]>;
  findActiveByRule(
    fieldId: string,
    rule: RestrictionRule,
  ): Promise<RestrictedFieldQuery | null>;
  listActiveForExport(): Promise<readonly RestrictedFieldExport[]>;
  addRestriction(command: RestrictionMutation): Promise<MutationStatus>;
  removeRestriction(command: RestrictionMutation): Promise<MutationStatus>;
}
