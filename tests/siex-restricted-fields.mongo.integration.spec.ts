import { MongoClient } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  RestrictionRule,
} from '../src/modules/siex-restricted-fields/domain';
import {
  MongoRestrictedFieldsRepository,
} from '../src/modules/siex-restricted-fields/infrastructure';

const uri = process.env.SIEX_TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017';
const databaseName = 'siex_migration_test';
const collectionName = 'catCamposRestringidos';

describe('SIEX MongoDB integration', () => {
  const client = new MongoClient(uri);
  const repository = new MongoRestrictedFieldsRepository({
    uri,
    database: databaseName,
    collection: collectionName,
  });

  beforeAll(async () => {
    await client.connect();
    await client.db(databaseName).collection(collectionName).insertMany([
      {
        _id: 'synthetic-active',
        descripcion: 'Synthetic active field',
        activo: true,
        empiezaCon: { activo: true, descripcion: 'Starts with', palabras: ['syn-'] },
        terminaCon: { activo: true, descripcion: 'Ends with', palabras: [] },
        contiene: { activo: true, descripcion: 'Contains', palabras: [] },
        igualA: { activo: true, descripcion: 'Equals', palabras: [] },
      },
      {
        _id: 'synthetic-inactive',
        descripcion: 'Synthetic inactive field',
        activo: false,
        empiezaCon: { activo: true, descripcion: 'Starts with', palabras: [] },
        terminaCon: { activo: true, descripcion: 'Ends with', palabras: [] },
        contiene: { activo: true, descripcion: 'Contains', palabras: [] },
        igualA: { activo: true, descripcion: 'Equals', palabras: [] },
      },
    ]);
  });

  afterAll(async () => {
    await repository.close();
    await client.db(databaseName).dropDatabase();
    await client.close();
  });

  it('lists active fields and projects a single active rule', async () => {
    await expect(repository.listActive()).resolves.toEqual([
      { id: 'synthetic-active', descripcion: 'Synthetic active field' },
    ]);

    await expect(repository.findActiveByRule(
      'synthetic-active',
      RestrictionRule.EMPIEZA_CON,
    )).resolves.toEqual({
      id: 'synthetic-active',
      descripcion: 'Synthetic active field',
      regla: RestrictionRule.EMPIEZA_CON,
      restriccion: {
        activo: true,
        descripcion: 'Starts with',
        palabras: ['syn-'],
      },
    });

    await expect(repository.findActiveByRule(
      'synthetic-inactive',
      RestrictionRule.EMPIEZA_CON,
    )).resolves.toBeNull();
  });

  it('uses atomic addToSet and pull semantics for duplicates and missing values', async () => {
    const first = await repository.addRestriction({
      fieldId: 'synthetic-active',
      rule: RestrictionRule.CONTIENE,
      restriction: 'synthetic-value',
    });
    const duplicate = await repository.addRestriction({
      fieldId: 'synthetic-active',
      rule: RestrictionRule.CONTIENE,
      restriction: 'synthetic-value',
    });
    const missingField = await repository.addRestriction({
      fieldId: 'does-not-exist',
      rule: RestrictionRule.CONTIENE,
      restriction: 'synthetic-value',
    });

    expect(first).toBe('updated');
    expect(duplicate).toBe('duplicate');
    expect(missingField).toBe('field-not-found');

    expect(await repository.removeRestriction({
      fieldId: 'synthetic-active',
      rule: RestrictionRule.CONTIENE,
      restriction: 'synthetic-value',
    })).toBe('updated');
    expect(await repository.removeRestriction({
      fieldId: 'synthetic-active',
      rule: RestrictionRule.CONTIENE,
      restriction: 'synthetic-value',
    })).toBe('restriction-not-found');
  });

  it('keeps concurrent adds physically unique through addToSet', async () => {
    const results = await Promise.all(
      Array.from({ length: 4 }, () => repository.addRestriction({
        fieldId: 'synthetic-active',
        rule: RestrictionRule.TERMINA_CON,
        restriction: 'concurrent-value',
      })),
    );

    expect(results.filter(result => result === 'updated')).toHaveLength(1);
    expect(results.filter(result => result === 'duplicate')).toHaveLength(3);

    const document = await client
      .db(databaseName)
      .collection(collectionName)
      .findOne({ _id: 'synthetic-active' });
    expect(document?.terminaCon.palabras).toEqual(['concurrent-value']);
  });

  it('keeps the observed _id_ index without creating schema changes', async () => {
    const indexes = await client
      .db(databaseName)
      .collection(collectionName)
      .listIndexes()
      .toArray();
    expect(indexes.map(index => index.name)).toContain('_id_');

    const explanation = await client
      .db(databaseName)
      .collection(collectionName)
      .find({ _id: 'synthetic-active' })
      .explain('executionStats');
    expect(explanation).toBeDefined();
  });
});
