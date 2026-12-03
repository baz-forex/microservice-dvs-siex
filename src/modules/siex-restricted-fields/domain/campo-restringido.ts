import {
  assertRestrictionRule,
  type RestrictionRule,
} from './restriction-rule';
import { Restriccion, type RestriccionSnapshot } from './restriccion';

export interface CampoRestringidoSnapshot {
  id: string;
  descripcion: string;
  activo: boolean;
  restricciones: Record<RestrictionRule, RestriccionSnapshot>;
}

export class CampoRestringido {
  private readonly restrictions: Record<RestrictionRule, Restriccion>;

  private constructor(
    private readonly id: string,
    private readonly descripcion: string,
    private readonly activo: boolean,
    restrictions: Record<RestrictionRule, Restriccion>,
  ) {
    this.restrictions = restrictions;
  }

  static rehydrate(snapshot: CampoRestringidoSnapshot): CampoRestringido {
    if (!snapshot.id.trim()) throw new Error('Field id must not be empty');
    if (!snapshot.descripcion.trim()) {
      throw new Error('Field description must not be empty');
    }

    const restrictions = Object.fromEntries(
      Object.entries(snapshot.restricciones).map(([rule, value]) => {
        assertRestrictionRule(rule);
        return [rule, Restriccion.rehydrate(value)];
      }),
    ) as Record<RestrictionRule, Restriccion>;

    return new CampoRestringido(
      snapshot.id,
      snapshot.descripcion,
      snapshot.activo,
      restrictions,
    );
  }

  get fieldId(): string {
    return this.id;
  }

  get description(): string {
    return this.descripcion;
  }

  get isActive(): boolean {
    return this.activo;
  }

  getRestriction(rule: RestrictionRule): Restriccion {
    const restriction = this.restrictions[rule];
    if (!restriction) throw new Error(`Restriction rule not found: ${rule}`);
    return restriction;
  }

  addRestriction(rule: RestrictionRule, word: string): 'added' | 'duplicate' {
    if (!this.activo) throw new Error('Inactive field cannot be modified');
    return this.getRestriction(rule).add(word);
  }

  removeRestriction(rule: RestrictionRule, word: string): 'removed' | 'missing' {
    if (!this.activo) throw new Error('Inactive field cannot be modified');
    return this.getRestriction(rule).remove(word);
  }

  snapshot(): CampoRestringidoSnapshot {
    return {
      id: this.id,
      descripcion: this.descripcion,
      activo: this.activo,
      restricciones: {
        empiezaCon: this.restrictions.empiezaCon.snapshot(),
        terminaCon: this.restrictions.terminaCon.snapshot(),
        contiene: this.restrictions.contiene.snapshot(),
        igualA: this.restrictions.igualA.snapshot(),
      },
    };
  }
}
