import type { AuditEntry, AuditPort } from '../application';

export class AuditUnavailableError extends Error {
  constructor() {
    super('Bitacora audit adapter is not configured');
    this.name = 'AuditUnavailableError';
  }
}

/**
 * Fail-closed adapter used until the approved corporate Bitacora contract is
 * composed. It never writes, retries, logs credentials, or silently bypasses
 * audit-required mutations.
 */
export class RestrictedFieldsAuditAdapter implements AuditPort {
  assertReady(): Promise<void> {
    return Promise.reject(new AuditUnavailableError());
  }

  record(_entry: AuditEntry): Promise<void> {
    return Promise.reject(new AuditUnavailableError());
  }
}
