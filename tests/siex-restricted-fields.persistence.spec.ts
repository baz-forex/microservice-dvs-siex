import { describe, expect, it } from 'vitest';
import {
  RestrictionRule,
  type CampoRestringidoSnapshot,
} from '../src/modules/siex-restricted-fields/domain';
import type {
  AuditPort,
  RestrictedFieldsRepository,
  RestrictionMutation,
} from '../src/modules/siex-restricted-fields/application';
import {
  toDocument,
  toDomainSnapshot,
  toQuery,
} from '../src/modules/siex-restricted-fields/infrastructure';
import type { CampoRestringidoDocument } from '../src/modules/siex-restricted-fields/infrastructure';
import {
  AddRestrictionsUseCase,
  RemoveRestrictionsUseCase,
} from '../src/modules/siex-restricted-fields/application';
import {
  RestrictedFieldsAuditAdapter,
} from '../src/modules/siex-restricted-fields/infrastructure';
import { loadConfig } from '../src/config/config';

const document: CampoRestringidoDocument = {
  _id: 'synthetic-field',
  descripcion: 'Synthetic field',
  activo: true,
  empiezaCon: { activo: true, descripcion: 'Starts with', palabras: ['syn-'] },
  terminaCon: { activo: true, descripcion: 'Ends with', palabras: ['-syn'] },
  contiene: { activo: false, descripcion: 'Contains', palabras: ['synthetic'] },
  igualA: { activo: true, descripcion: 'Equals', palabras: ['synthetic-value'] },
};

describe('SIEX persistence mapping and application ports', () => {
  it('round-trips the BSON document without exposing persistence types to domain', () => {
    const snapshot = toDomainSnapshot(document);
    const roundTrip = toDocument(snapshot);

    expect(roundTrip).toEqual(document);
    expect(snapshot).toEqual<CampoRestringidoSnapshot>({
      id: 'synthetic-field',
      descripcion: 'Synthetic field',
      activo: true,
      restricciones: {
        empiezaCon: { activo: true, descripcion: 'Starts with', palabras: ['syn-'] },
        terminaCon: { activo: true, descripcion: 'Ends with', palabras: ['-syn'] },
        contiene: { activo: false, descripcion: 'Contains', palabras: ['synthetic'] },
        igualA: { activo: true, descripcion: 'Equals', palabras: ['synthetic-value'] },
      },
    });
  });

  it('maps the active rule projection without returning the full document', () => {
    expect(toQuery(document, RestrictionRule.IGUAL_A)).toEqual({
      id: 'synthetic-field',
      descripcion: 'Synthetic field',
      regla: RestrictionRule.IGUAL_A,
      restriccion: {
        activo: true,
        descripcion: 'Equals',
        palabras: ['synthetic-value'],
      },
    });
  });

  it('keeps persistence configuration explicit without secret values', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      MICROSERVICE_PORT: '5050',
      SIEX_DATABASE_NAME: 'siex_test',
      SIEX_COLLECTION_NAME: 'catCamposRestringidos',
    });

    expect(config.siexDatabaseName).toBe('siex_test');
    expect(config.siexCollectionName).toBe('catCamposRestringidos');
    expect(config.siexDatabaseUri).toBeUndefined();
  });

  it('preserves partial mutation status and audits only effective changes', async () => {
    const audited: string[] = [];
    const repository = new FakeRepository();
    const audit: AuditPort = {
      async assertReady() {},
      async record(entry) {
        audited.push(`${entry.action}:${entry.fieldId}:${entry.restriction}`);
      },
    };

    const add = new AddRestrictionsUseCase(repository, audit);
    const remove = new RemoveRestrictionsUseCase(repository, audit);

    await expect(add.execute({
      fieldIds: ['existing', 'duplicate', 'missing'],
      rule: RestrictionRule.CONTIENE,
      restriction: 'synthetic-value',
    })).resolves.toEqual([
      { fieldId: 'existing', status: 'updated' },
      { fieldId: 'duplicate', status: 'duplicate' },
      { fieldId: 'missing', status: 'field-not-found' },
    ]);

    await expect(remove.execute({
      fieldIds: ['existing', 'missing'],
      rule: RestrictionRule.CONTIENE,
      restriction: 'synthetic-value',
    })).resolves.toEqual([
      { fieldId: 'existing', status: 'updated' },
      { fieldId: 'missing', status: 'restriction-not-found' },
    ]);

    expect(audited).toEqual([
      'REGISTRAR:existing:synthetic-value',
      'ELIMINAR:existing:synthetic-value',
    ]);
  });

  it('fails closed before SIEX mutation when Bitacora is unavailable', async () => {
    const repository = new FakeRepository();
    const useCase = new AddRestrictionsUseCase(
      repository,
      new RestrictedFieldsAuditAdapter(),
    );

    await expect(useCase.execute({
      fieldIds: ['existing'],
      rule: RestrictionRule.CONTIENE,
      restriction: 'synthetic-value',
    })).rejects.toThrow('Bitacora audit adapter is not configured');
    expect(repository.mutationCalls).toBe(0);
  });
});

class FakeRepository implements RestrictedFieldsRepository {
  mutationCalls = 0;

  async listActive() {
    return [];
  }

  async findActiveByRule() {
    return null;
  }

  async listActiveForExport() {
    return [];
  }

  async addRestriction(command: RestrictionMutation) {
    this.mutationCalls += 1;
    if (command.fieldId === 'missing') return 'field-not-found' as const;
    if (command.fieldId === 'duplicate') return 'duplicate' as const;
    return 'updated' as const;
  }

  async removeRestriction(command: RestrictionMutation) {
    this.mutationCalls += 1;
    if (command.fieldId === 'missing') return 'restriction-not-found' as const;
    return 'updated' as const;
  }
}
