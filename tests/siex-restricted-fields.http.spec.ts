import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import {
  ValidationPipe,
  VersioningType,
  type CanActivate,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { ProxyAuthGuard } from '@gs/proxy';
import { UnauthorizedCustomException } from '@gs/errors';
import { EncryptionInterceptorV2, KeysService } from '@gs/crypto';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { AllExceptionsFilter } from '../src/common/all-exceptions.filter';
import { correlationMiddleware } from '../src/common/correlation';
import { CorporateKeysGuard } from '../src/common/corporate-keys.guard';
import { DataEncryptionInterceptor } from '../src/common/data-encryption.interceptor';
import { MetricsSink } from '../src/common/metrics';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { createValidationException } from '../src/common/validation';
import {
  AddRestrictionsUseCase,
  ExportRestrictedFieldsUseCase,
  GetFieldRestrictionsUseCase,
  ListRestrictionRulesUseCase,
  ListRestrictedFieldsUseCase,
  RemoveRestrictionsUseCase,
  type AuditPort,
  type RestrictedFieldsRepository,
  type RestrictedFieldExport,
  type RestrictedFieldQuery,
  type RestrictedFieldSummary,
  type RestrictionMutation,
} from '../src/modules/siex-restricted-fields/application';
import {
  RestrictedFieldsXlsxExporter,
} from '../src/modules/siex-restricted-fields/infrastructure';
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
import { RestrictionRule } from '../src/modules/siex-restricted-fields/domain';

describe('SIEX restricted fields HTTP contract', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>;
  let repository: HttpRepository;
  let proxy: ProxyDouble;
  let metrics: MetricsSink;

  beforeEach(async () => {
    repository = new HttpRepository();
    proxy = new ProxyDouble();
    metrics = new MetricsSink();
    app = await createTestApp(repository, proxy, metrics);
  });

  afterEach(async () => {
    await app.close();
  });

  it('exposes the six Java/OpenAPI routes with the SIEX envelope and selective encryption', async () => {
    const list = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos')
      .set('x-id-correlacion', 'synthetic-correlation');

    expect(list.status).toBe(200);
    expect(list.headers['x-id-correlacion']).toBe('synthetic-correlation');
    expect(list.headers['x-id-solicitud']).toBe('synthetic-correlation');
    expect(list.headers['x-correlation-id']).toBeUndefined();
    expect(list.headers['x-request-id']).toBeUndefined();
    expect(list.body).toMatchObject({
      mensaje: 'Operación exitosa.',
      folio: 'synthetic-correlation',
      resultado: [{
        id: Buffer.from('cipher:synthetic-field').toString('base64'),
        descripcion: Buffer.from('cipher:Synthetic field').toString('base64'),
      }],
    });
    expect(list.body).not.toHaveProperty('codigo');

    const rules = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos/reglas');
    expect(rules.status).toBe(200);
    expect(rules.body.resultado).toEqual([
      {
        id: Buffer.from('cipher:empiezaCon').toString('base64'),
        descripcion: Buffer.from('cipher:Empieza con').toString('base64'),
      },
      {
        id: Buffer.from('cipher:terminaCon').toString('base64'),
        descripcion: Buffer.from('cipher:Termina con').toString('base64'),
      },
      {
        id: Buffer.from('cipher:contiene').toString('base64'),
        descripcion: Buffer.from('cipher:Contiene').toString('base64'),
      },
      {
        id: Buffer.from('cipher:igualA').toString('base64'),
        descripcion: Buffer.from('cipher:Es igual').toString('base64'),
      },
    ]);

    const field = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos/synthetic-field/contiene');
    expect(field.status).toBe(200);
    expect(field.body.resultado).toMatchObject({
      id: Buffer.from('cipher:synthetic-field').toString('base64'),
      regla: 'contiene',
      restriccion: { activo: true, palabras: ['synthetic-value'] },
    });

    const added = await request(app.getHttpServer())
      .put('/api/v1/api/siex/configuraciones/campos-restringidos')
      .set('x-id-solicitud', 'synthetic-request')
      .set('x-id-traza', 'synthetic-trace')
      .send({
        idsCampos: ['synthetic-field'],
        idRegla: 'contiene',
        restriccion: 'synthetic-ciphertext',
      });
    expect(added.status).toBe(200);
    expect(added.headers['x-id-correlacion']).toBe('synthetic-request');
    expect(added.headers['x-id-solicitud']).toBe('synthetic-request');
    expect(added.body.folio).toBe('synthetic-request');

    const removed = await request(app.getHttpServer())
      .delete('/api/v1/api/siex/configuraciones/campos-restringidos')
      .send({
        idsCampos: ['synthetic-field'],
        idRegla: 'contiene',
        restriccion: 'synthetic-ciphertext',
      });
    expect(removed.status).toBe(200);
    expect(metrics.snapshot()).toContainEqual(expect.objectContaining({
      operation: 'PUT /api/v1/api/siex/configuraciones/campos-restringidos',
      outcome: 'success',
      partial: false,
      duplicateCount: 0,
      requestId: 'synthetic-request',
      correlationId: 'synthetic-request',
      traceId: 'synthetic-trace',
    }));

    const download = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos/descarga')
      .buffer(true)
      .parse(binaryParser);
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toContain('application/vnd.ms-excel');
    expect(download.headers['content-disposition']).toBe(
      'attachment; filename="CamposRestringidosSIEX.xlsx"',
    );
    expect(Buffer.isBuffer(download.body)).toBe(true);
    expect(download.body.subarray(0, 2).toString()).toBe('PK');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(download.body);
    expect(workbook.worksheets).toHaveLength(1);
    expect(workbook.worksheets[0]?.name).toBe('Synthetic field');
    expect(workbook.worksheets[0]?.getRow(1).values).toEqual([
      undefined,
      'empiezaCon',
      'terminaCon',
      'contiene',
      'igualA',
    ]);
  });

  it('returns public 400, 404 and 500 envelopes without internal details', async () => {
    repository.mode = 'empty';
    const empty = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos');
    expect(empty.status).toBe(404);
    expect(empty.body).toMatchObject({
      codigo: '404.Portal-Divisas-Configuraciones-Siex.404404',
      folio: expect.any(String),
      detalles: ['No existe información.'],
    });

    const invalidRule = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos/synthetic-field/not-a-rule');
    expect(invalidRule.status).toBe(400);
    expect(invalidRule.body.codigo).toBe('400.Portal-Divisas-Configuraciones-Siex.400400');
    expect(JSON.stringify(invalidRule.body)).not.toContain('Mongo');

    repository.mode = 'error';
    const internal = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos');
    expect(internal.status).toBe(500);
    expect(internal.body).toMatchObject({
      codigo: '500.Portal-Divisas-Configuraciones-Siex.500500',
      detalles: ['Error no controlado.'],
    });
    expect(JSON.stringify(internal.body)).not.toContain('synthetic persistence failure');
  });

  it('generates and propagates a canonical correlation when no correlation header is provided', async () => {
    const generated = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos/reglas');

    expect(generated.status).toBe(200);
    expect(generated.body.folio).toEqual(generated.headers['x-id-correlacion']);
    expect(generated.body.folio).toEqual(generated.headers['x-id-solicitud']);
    expect(generated.body.folio).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(generated.headers['x-correlation-id']).toBeUndefined();
    expect(generated.headers['x-request-id']).toBeUndefined();
  });

  it('ignores legacy traceability headers and does not create persistence side effects', async () => {
    const legacy = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos')
      .set('x-correlation-id', 'legacy-correlation')
      .set('x-request-id', 'legacy-request')
      .set('x-trace-id', 'legacy-trace');

    expect(legacy.status).toBe(200);
    expect(legacy.body.folio).not.toBe('legacy-correlation');
    expect(legacy.body.folio).not.toBe('legacy-request');
    expect(legacy.headers['x-id-correlacion']).toBe(legacy.body.folio);
    expect(legacy.headers['x-id-solicitud']).toBe(legacy.body.folio);
    expect(legacy.headers['x-correlation-id']).toBeUndefined();
    expect(legacy.headers['x-request-id']).toBeUndefined();
    expect(legacy.headers['x-trace-id']).toBeUndefined();
    expect(repository.mutationCalls).toBe(0);
  });

  it('rejects invalid mutation payloads before reaching the repository', async () => {
    const invalid = await request(app.getHttpServer())
      .put('/api/v1/api/siex/configuraciones/campos-restringidos')
      .send({
        idsCampos: [],
        idRegla: 'not-a-rule',
        restriccion: '',
      });

    expect(invalid.status).toBe(400);
    expect(invalid.body.codigo).toBe('400.Portal-Divisas-Configuraciones-Siex.400400');
    expect(repository.mutationCalls).toBe(0);
  });

  it('reports duplicate and partial mutation metrics without hiding field results', async () => {
    const partial = await request(app.getHttpServer())
      .put('/api/v1/api/siex/configuraciones/campos-restringidos')
      .send({
        idsCampos: ['synthetic-field', 'synthetic-duplicate'],
        idRegla: 'contiene',
        restriccion: 'synthetic-ciphertext',
      });

    expect(partial.status).toBe(400);
    expect(partial.body.codigo).toBe('400.Portal-Divisas-Configuraciones-Siex.400400');
    expect(partial.body.detalles).toContain('synthetic-duplicate: duplicate');
    expect(metrics.snapshot()).toContainEqual(expect.objectContaining({
      outcome: 'error',
      partial: true,
      duplicateCount: 1,
    }));
  });

  it('distinguishes missing credentials from insufficient authorization', async () => {
    proxy.mode = 'unauthorized';
    const unauthorized = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos');
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.body.codigo).toBe('401.Portal-Divisas-Configuraciones-Siex.401401');

    proxy.mode = 'forbidden';
    const forbidden = await request(app.getHttpServer())
      .get('/api/v1/api/siex/configuraciones/campos-restringidos');
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.codigo).toBe('403.Portal-Divisas-Configuraciones-Siex.403403');
    expect(repository.readCalls).toBe(0);
  });

  it('redacts sensitive values from structured HTTP log payloads', async () => {
    const { sanitizeForLogging } = await import('../src/common/http-logger');
    expect(sanitizeForLogging({
      token: 'synthetic-token',
      'x-id-acceso': 'synthetic-access',
      password: 'synthetic-password',
      resultado: ['synthetic-value'],
      status: 200,
    })).toEqual({
      token: '[REDACTED]',
      'x-id-acceso': '[REDACTED]',
      password: '[REDACTED]',
      resultado: '[REDACTED]',
      status: 200,
    });
  });
});

async function createTestApp(
  repository: HttpRepository,
  proxy: ProxyDouble,
  metrics: MetricsSink,
) {
  const list = new ListRestrictedFieldsUseCase(repository);
  const rules = new ListRestrictionRulesUseCase();
  const get = new GetFieldRestrictionsUseCase(repository);
  const audit: AuditPort = {
    async assertReady() {},
    async record() {},
  };
  const add = new AddRestrictionsUseCase(repository, audit);
  const remove = new RemoveRestrictionsUseCase(repository, audit);
  const exportUseCase = new ExportRestrictedFieldsUseCase(repository);
  const syntheticEncryption = new EncryptionInterceptorV2(
    new Reflector(),
    {
      encrypt: vi.fn((_key: string, value: string) => Buffer.from(`cipher:${value}`)),
    } as never,
    {} as never,
    {
      decrypt: vi.fn((_key: string, value: string) => `plain:${value}`),
    } as never,
    {} as never,
    new ConfigService(),
  );

  const module = await Test.createTestingModule({
    controllers: [RestrictedFieldsController],
    providers: [
      { provide: LIST_RESTRICTED_FIELDS, useValue: list },
      { provide: LIST_RESTRICTION_RULES, useValue: rules },
      { provide: GET_FIELD_RESTRICTIONS, useValue: get },
      { provide: ADD_RESTRICTIONS, useValue: add },
      { provide: REMOVE_RESTRICTIONS, useValue: remove },
      { provide: EXPORT_RESTRICTED_FIELDS, useValue: exportUseCase },
      { provide: RESTRICTED_FIELDS_XLSX, useClass: RestrictedFieldsXlsxExporter },
      { provide: ProxyAuthGuard, useValue: proxy },
      CorporateProxyGuard,
      {
        provide: KeysService,
        useValue: {
          getKeys: vi.fn().mockResolvedValue({
            privateKey: 'synthetic-private-key',
            publicKey: 'synthetic-public-key',
            symmetricKey: 'synthetic-symmetric-key',
            hmacKey: 'synthetic-hmac-key',
          }),
        },
      },
      { provide: EncryptionInterceptorV2, useValue: syntheticEncryption },
      {
        provide: CorporateKeysGuard,
        useClass: CorporateKeysGuard,
      },
      { provide: DataEncryptionInterceptor, useClass: DataEncryptionInterceptor },
      { provide: MetricsSink, useValue: metrics },
    ],
  }).compile();

  const application = module.createNestApplication();
  application.setGlobalPrefix('api');
  application.use(correlationMiddleware);
  application.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  application.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    validationError: { target: false, value: false },
    exceptionFactory: createValidationException,
  }));
  application.useGlobalFilters(new AllExceptionsFilter());
  application.useGlobalInterceptors(new ResponseInterceptor());
  await application.init();
  return application;
}

function binaryParser(
  response: { setEncoding(encoding: string): void },
  callback: (error: Error | null, body?: Buffer) => void,
) {
  const chunks: Buffer[] = [];
  response.setEncoding('binary');
  (response as unknown as { on(event: string, listener: (chunk: string) => void): void })
    .on('data', (chunk: string) => chunks.push(Buffer.from(chunk, 'binary')))
    .on('end', () => callback(null, Buffer.concat(chunks)));
}

class ProxyDouble implements CanActivate {
  mode: 'allow' | 'unauthorized' | 'forbidden' = 'allow';

  async canActivate() {
    if (this.mode === 'unauthorized') {
      throw new UnauthorizedCustomException();
    }
    if (this.mode === 'forbidden') return false;
    return true;
  }
}

class HttpRepository implements RestrictedFieldsRepository {
  mode: 'active' | 'empty' | 'error' = 'active';
  mutationCalls = 0;
  readCalls = 0;

  private readonly summary: RestrictedFieldSummary = {
    id: 'synthetic-field',
    descripcion: 'Synthetic field',
  };

  private readonly query: RestrictedFieldQuery = {
    id: 'synthetic-field',
    descripcion: 'Synthetic field',
    regla: RestrictionRule.CONTIENE,
    restriccion: {
      activo: true,
      descripcion: 'Contains',
      palabras: ['synthetic-value'],
    },
  };

  private readonly export: RestrictedFieldExport = {
    id: 'synthetic-field',
    descripcion: 'Synthetic field',
    activo: true,
    restricciones: {
      empiezaCon: { activo: true, descripcion: 'Starts with', palabras: ['syn-'] },
      terminaCon: { activo: true, descripcion: 'Ends with', palabras: [] },
      contiene: { activo: true, descripcion: 'Contains', palabras: ['synthetic-value'] },
      igualA: { activo: true, descripcion: 'Equals', palabras: [] },
    },
  };

  async listActive() {
    this.readCalls += 1;
    if (this.mode === 'error') throw new Error('synthetic persistence failure');
    return this.mode === 'empty' ? [] : [this.summary];
  }

  async findActiveByRule(_fieldId: string, _rule: RestrictionRule) {
    this.readCalls += 1;
    return this.mode === 'active' ? this.query : null;
  }

  async listActiveForExport() {
    return this.mode === 'active' ? [this.export] : [];
  }

  async addRestriction(command: RestrictionMutation) {
    this.mutationCalls += 1;
    if (command.fieldId === 'synthetic-duplicate') return 'duplicate' as const;
    return command.fieldId === 'synthetic-field' ? 'updated' as const : 'field-not-found' as const;
  }

  async removeRestriction(command: RestrictionMutation) {
    this.mutationCalls += 1;
    return command.fieldId === 'synthetic-field' ? 'updated' as const : 'field-not-found' as const;
  }
}
