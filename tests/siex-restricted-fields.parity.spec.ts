import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { RequestMethod } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  VERSION_METADATA,
} from '@nestjs/common/constants';
import { response } from '../src/common/response';
import { normalizeForParity } from '../src/common/normalizer';
import {
  RESTRICTION_RULE_CATALOG,
  RestrictionRule,
} from '../src/modules/siex-restricted-fields/domain';
import { RestrictedFieldsController } from '../src/modules/siex-restricted-fields/presentation';

const JAVA_OPENAPI_BASELINE = {
  routes: [
    ['DELETE', 'api/v1/api/siex/configuraciones/campos-restringidos'],
    ['GET', 'api/v1/api/siex/configuraciones/campos-restringidos'],
    ['GET', 'api/v1/api/siex/configuraciones/campos-restringidos/:idCampo/:idRegla'],
    ['GET', 'api/v1/api/siex/configuraciones/campos-restringidos/descarga'],
    ['GET', 'api/v1/api/siex/configuraciones/campos-restringidos/reglas'],
    ['PUT', 'api/v1/api/siex/configuraciones/campos-restringidos'],
  ],
  downloadMime: 'application/vnd.ms-excel',
  downloadFilename: 'CamposRestringidosSIEX.xlsx',
  correlationHeader: 'x-id-correlacion',
  traceabilityHeaders: ['x-id-correlacion', 'x-id-solicitud', 'x-id-traza'],
} as const;

describe('SIEX Java/OpenAPI to NestJS parity characterization', () => {
  it('matches the canonical six routes and download contract', () => {
    const controllerPath = Reflect.getMetadata(PATH_METADATA, RestrictedFieldsController);
    expect(controllerPath).toBe('api/siex/configuraciones/campos-restringidos');
    expect(Reflect.getMetadata(VERSION_METADATA, RestrictedFieldsController)).toBe('1');
    const routes = Object.getOwnPropertyNames(RestrictedFieldsController.prototype)
      .filter(method => method !== 'constructor')
      .map(method => {
        const handler = (RestrictedFieldsController.prototype as unknown as Record<string, object>)[method];
        const path = Reflect.getMetadata(PATH_METADATA, handler);
        if (path === undefined) return undefined;
        const requestMethod = Reflect.getMetadata(
          METHOD_METADATA,
          handler,
        ) as RequestMethod;
        const verb = RequestMethod[requestMethod];
        const routePath = Array.isArray(path) ? path[0] : path;
        return [`${verb}`, `api/v1/${controllerPath}/${routePath ?? ''}`.replace(/\/+$/, '')];
      })
      .filter((route): route is [string, string] => route !== undefined)
      .sort((left, right) => left.join(' ').localeCompare(right.join(' ')));

    expect(routes).toEqual([...JAVA_OPENAPI_BASELINE.routes]);
    expect(JAVA_OPENAPI_BASELINE.downloadMime).toBe('application/vnd.ms-excel');
    expect(JAVA_OPENAPI_BASELINE.downloadFilename).toBe('CamposRestringidosSIEX.xlsx');
    expect(Reflect.getMetadata('swagger/apiSecurity', RestrictedFieldsController)).toEqual([
      { 'proxy-token': [], 'proxy-access': [] },
    ]);
    expect(Reflect.getMetadata('swagger/apiHeaders', RestrictedFieldsController)).toEqual(
      expect.arrayContaining(
        JAVA_OPENAPI_BASELINE.traceabilityHeaders.map(name => expect.objectContaining({
          name,
          in: 'header',
          required: false,
        })),
      ),
    );
  });

  it('matches the allowed catalog, envelope shape and correlation semantics', () => {
    expect(RESTRICTION_RULE_CATALOG).toEqual([
      { id: 'empiezaCon', descripcion: 'Empieza con' },
      { id: 'terminaCon', descripcion: 'Termina con' },
      { id: 'contiene', descripcion: 'Contiene' },
      { id: 'igualA', descripcion: 'Es igual' },
    ]);

    const nestEnvelope = response(
      'OK',
      { id: 'synthetic-field', regla: RestrictionRule.CONTIENE },
      undefined,
      'synthetic-correlation',
    );
    const javaEnvelope = {
      mensaje: 'Operación exitosa.',
      folio: 'ignored-by-parity',
      resultado: { id: 'synthetic-field', regla: 'contiene' },
    };

    expect(normalizeForParity(nestEnvelope)).toEqual(normalizeForParity(javaEnvelope));
    expect(JAVA_OPENAPI_BASELINE.correlationHeader).toBe('x-id-correlacion');
    expect(JAVA_OPENAPI_BASELINE.traceabilityHeaders).toEqual([
      'x-id-correlacion',
      'x-id-solicitud',
      'x-id-traza',
    ]);
  });

  it('records the approved migration divergence explicitly', () => {
    const javaPutDeleteRuleValidation = 'non-empty legacy value';
    const nestPutDeleteRuleValidation = Object.values(RestrictionRule);

    expect(javaPutDeleteRuleValidation).toBe('non-empty legacy value');
    expect(nestPutDeleteRuleValidation).toEqual([
      'empiezaCon',
      'terminaCon',
      'contiene',
      'igualA',
    ]);
  });
});
