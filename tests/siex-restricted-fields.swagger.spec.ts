import 'reflect-metadata';
import { afterEach, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ProxyAuthGuard } from '@gs/proxy';
import { EncryptionInterceptorV2, KeysService } from '@gs/crypto';
import { MetricsSink } from '../src/common/metrics';
import { CorporateKeysGuard } from '../src/common/corporate-keys.guard';
import { DataEncryptionInterceptor } from '../src/common/data-encryption.interceptor';
import {
  ADD_RESTRICTIONS,
  EXPORT_RESTRICTED_FIELDS,
  GET_FIELD_RESTRICTIONS,
  LIST_RESTRICTION_RULES,
  LIST_RESTRICTED_FIELDS,
  REMOVE_RESTRICTIONS,
  RESTRICTED_FIELDS_XLSX,
} from '../src/modules/siex-restricted-fields/tokens';
import {
  CorporateProxyGuard,
  RestrictedFieldsController,
} from '../src/modules/siex-restricted-fields/presentation';
import {
  addConfiguredAuthenticationHeaders,
  SIEX_RESTRICTED_FIELDS_PATH,
} from '../src/common/swagger';

describe('SIEX Swagger HTTP contract', () => {
  let app: Awaited<ReturnType<typeof createSwaggerApp>>;

  afterEach(async () => {
    if (app) await app.close();
  });

  it('documents configurable authentication and optional canonical traceability headers', async () => {
    app = await createSwaggerApp();
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Synthetic SIEX contract')
        .addApiKey(
          { type: 'apiKey', name: 'synthetic-token-header', in: 'header' },
          'proxy-token',
        )
        .addApiKey(
          { type: 'apiKey', name: 'synthetic-access-header', in: 'header' },
          'proxy-access',
        )
        .build(),
    );
    (document.paths as Record<string, unknown>)['/health'] = {
      get: { responses: { '200': { description: 'OK' } } },
    };
    addConfiguredAuthenticationHeaders(document, {
      proxyHeaderName: 'synthetic-token-header',
      securityHeaderName: 'synthetic-access-header',
    }, SIEX_RESTRICTED_FIELDS_PATH);

    expect(document.components?.securitySchemes).toMatchObject({
      'proxy-token': {
        type: 'apiKey',
        name: 'synthetic-token-header',
        in: 'header',
      },
      'proxy-access': {
        type: 'apiKey',
        name: 'synthetic-access-header',
        in: 'header',
      },
    });

    const expectedHeaders = [
      'synthetic-token-header',
      'synthetic-access-header',
      'x-id-correlacion',
      'x-id-solicitud',
      'x-id-traza',
    ];
    const operations = Object.entries(document.paths)
      .filter(([path]) => path === SIEX_RESTRICTED_FIELDS_PATH || path.startsWith(`${SIEX_RESTRICTED_FIELDS_PATH}/`))
      .flatMap(([, path]) => Object.values(path ?? {}))
      .filter(
        (operation): operation is NonNullable<typeof operation> =>
          typeof operation === 'object' && operation !== null && 'responses' in operation,
      );

    expect(operations).toHaveLength(6);
    for (const operation of operations) {
      expect(operation.security).toEqual([
        { 'proxy-token': [], 'proxy-access': [] },
      ]);
      expect(operation.parameters).toEqual(
        expect.arrayContaining(expectedHeaders.map(name => expect.objectContaining({
          in: 'header',
          name,
          required: name.startsWith('x-id-') ? false : true,
        }))),
      );
      expect(operation.security).not.toEqual(
        expect.arrayContaining([
          { 'proxy-token': [] },
          { 'proxy-access': [] },
        ]),
      );
    }
    expect(
      (document.paths as Record<string, Record<string, { parameters?: unknown[] }>>)
        .health?.get?.parameters,
    ).toBeUndefined();
  });
});

async function createSwaggerApp() {
  const moduleRef = await Test.createTestingModule({
    controllers: [RestrictedFieldsController],
    providers: [
      { provide: LIST_RESTRICTED_FIELDS, useValue: {} },
      { provide: LIST_RESTRICTION_RULES, useValue: {} },
      { provide: GET_FIELD_RESTRICTIONS, useValue: {} },
      { provide: ADD_RESTRICTIONS, useValue: {} },
      { provide: REMOVE_RESTRICTIONS, useValue: {} },
      { provide: EXPORT_RESTRICTED_FIELDS, useValue: {} },
      { provide: RESTRICTED_FIELDS_XLSX, useValue: {} },
      { provide: MetricsSink, useValue: {} },
      { provide: ProxyAuthGuard, useValue: {} },
      { provide: KeysService, useValue: {} },
      { provide: EncryptionInterceptorV2, useValue: {} },
      { provide: DataEncryptionInterceptor, useValue: {} },
      CorporateProxyGuard,
      CorporateKeysGuard,
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}
