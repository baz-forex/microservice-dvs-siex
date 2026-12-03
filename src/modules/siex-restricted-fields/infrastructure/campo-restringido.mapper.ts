import type {
  RestrictedFieldExport,
  RestrictedFieldQuery,
  RestrictedFieldSummary,
} from '../application';
import {
  RestrictionRule,
  type CampoRestringidoSnapshot,
} from '../domain';
import type {
  CampoRestringidoDocument,
  RestrictionDocument,
} from './campo-restringido.document';

function restrictionSnapshot(document: RestrictionDocument) {
  return {
    activo: document.activo,
    descripcion: document.descripcion,
    palabras: [...document.palabras],
  };
}

export function toDomainSnapshot(
  document: CampoRestringidoDocument,
): CampoRestringidoSnapshot {
  return {
    id: document._id,
    descripcion: document.descripcion,
    activo: document.activo,
    restricciones: {
      empiezaCon: restrictionSnapshot(document.empiezaCon),
      terminaCon: restrictionSnapshot(document.terminaCon),
      contiene: restrictionSnapshot(document.contiene),
      igualA: restrictionSnapshot(document.igualA),
    },
  };
}

export function toDocument(
  snapshot: CampoRestringidoSnapshot,
): CampoRestringidoDocument {
  const toDocumentRestriction = (restriction: {
    activo: boolean;
    descripcion: string;
    palabras: readonly string[];
  }): RestrictionDocument => ({
    activo: restriction.activo,
    descripcion: restriction.descripcion,
    palabras: [...restriction.palabras],
  });

  return {
    _id: snapshot.id,
    descripcion: snapshot.descripcion,
    activo: snapshot.activo,
    empiezaCon: toDocumentRestriction(snapshot.restricciones.empiezaCon),
    terminaCon: toDocumentRestriction(snapshot.restricciones.terminaCon),
    contiene: toDocumentRestriction(snapshot.restricciones.contiene),
    igualA: toDocumentRestriction(snapshot.restricciones.igualA),
  };
}

export function toSummary(
  document: Pick<CampoRestringidoDocument, '_id' | 'descripcion'>,
): RestrictedFieldSummary {
  return { id: document._id, descripcion: document.descripcion };
}

export function toQuery(
  document: CampoRestringidoDocument,
  rule: RestrictionRule,
): RestrictedFieldQuery {
  const restrictions = {
    [RestrictionRule.EMPIEZA_CON]: document.empiezaCon,
    [RestrictionRule.TERMINA_CON]: document.terminaCon,
    [RestrictionRule.CONTIENE]: document.contiene,
    [RestrictionRule.IGUAL_A]: document.igualA,
  };
  const selected = restrictions[rule];

  return {
    id: document._id,
    descripcion: document.descripcion,
    regla: rule,
    restriccion: restrictionSnapshot(selected),
  };
}

export function toExport(
  document: CampoRestringidoDocument,
): RestrictedFieldExport {
  return toDomainSnapshot(document);
}
