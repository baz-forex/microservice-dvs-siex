import { describe, expect, it } from 'vitest';
import {
  CampoRestringido,
  RestrictionRule,
} from '../src/modules/siex-restricted-fields/domain';

function field(active = true): CampoRestringido {
  return CampoRestringido.rehydrate({
    id: 'synthetic-field',
    descripcion: 'Synthetic field',
    activo: active,
    restricciones: {
      empiezaCon: { activo: true, descripcion: 'Starts with', palabras: [] },
      terminaCon: { activo: true, descripcion: 'Ends with', palabras: [] },
      contiene: { activo: true, descripcion: 'Contains', palabras: [] },
      igualA: { activo: true, descripcion: 'Equals', palabras: [] },
    },
  });
}

describe('CampoRestringido', () => {
  it('adds a restriction once and reports duplicates', () => {
    const aggregate = field();

    expect(aggregate.addRestriction(RestrictionRule.CONTIENE, 'synthetic-value')).toBe('added');
    expect(aggregate.addRestriction(RestrictionRule.CONTIENE, 'synthetic-value')).toBe('duplicate');
    expect(aggregate.getRestriction(RestrictionRule.CONTIENE).palabras).toEqual(['synthetic-value']);
  });

  it('removes an existing restriction and reports missing values', () => {
    const aggregate = field();
    aggregate.addRestriction(RestrictionRule.IGUAL_A, 'synthetic-value');

    expect(aggregate.removeRestriction(RestrictionRule.IGUAL_A, 'synthetic-value')).toBe('removed');
    expect(aggregate.removeRestriction(RestrictionRule.IGUAL_A, 'synthetic-value')).toBe('missing');
  });

  it('rejects modifications to inactive fields', () => {
    const aggregate = field(false);

    expect(() => aggregate.addRestriction(RestrictionRule.CONTIENE, 'synthetic-value')).toThrow(
      'Inactive field cannot be modified',
    );
  });

  it('rejects invalid structural values during rehydration', () => {
    expect(() => CampoRestringido.rehydrate({
      id: '',
      descripcion: 'Synthetic field',
      activo: true,
      restricciones: {
        empiezaCon: { activo: true, descripcion: 'Starts with', palabras: [] },
        terminaCon: { activo: true, descripcion: 'Ends with', palabras: [] },
        contiene: { activo: true, descripcion: 'Contains', palabras: [] },
        igualA: { activo: true, descripcion: 'Equals', palabras: [] },
      },
    })).toThrow('Field id must not be empty');
  });
});
