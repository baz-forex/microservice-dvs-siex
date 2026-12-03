import type { RestrictionRule } from '../../domain';

export type AuditAction = 'REGISTRAR' | 'ELIMINAR';

export interface AuditEntry {
  action: AuditAction;
  fieldId: string;
  rule: RestrictionRule;
  restriction: string;
  correlationId?: string;
}

export interface AuditPort {
  assertReady(): Promise<void>;
  record(entry: AuditEntry): Promise<void>;
}
