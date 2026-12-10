import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import request from 'supertest';
import { AllExceptionsFilter } from '../src/common/all-exceptions.filter';
import { correlationMiddleware } from '../src/common/correlation';
import { MetricsInterceptor } from '../src/common/metrics.interceptor';
import { MetricsSink } from '../src/common/metrics';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { SerializerInterceptor } from '../src/common/serializer.interceptor';
import { createValidationException } from '../src/common/validation';

describe('Health and status HTTP contract', () => {
  let context: Awaited<ReturnType<typeof createHealthStatusApp>>;

  beforeEach(async () => {
    context = await createHealthStatusApp();
  });

  afterEach(async () => {
    await context.app.close();
  });

  it('registers versioned health and status routes through HealthModule', async () => {
    const health = await request(context.app.getHttpServer()).get('/api/v1/health');
    const status = await request(context.app.getHttpServer()).get('/api/v1/status');

    expect(health.status).toBe(200);
    expect(status.status).toBe(200);
    expect(Reflect.getMetadata('controllers', context.HealthModule) ?? []).toEqual([]);
    expect(Reflect.getMetadata('imports', context.HealthModule)).toBeDefined();
  });

  it('returns the public health envelope without proxy credentials', async () => {
    const result = await request(context.app.getHttpServer())
      .get('/api/v1/health');

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      mensaje: 'Operación exitosa.',
      folio: expect.any(String),
      resultado: 'Ok',
    });
    expect(result.body).not.toHaveProperty('codigo');
  });

  it('returns the public status envelope without proxy credentials', async () => {
    const result = await request(context.app.getHttpServer())
      .get('/api/v1/status');

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      mensaje: 'Operación exitosa.',
      folio: expect.any(String),
      resultado: {},
    });
    expect(result.body).not.toHaveProperty('codigo');
  });

  it('preserves, falls back, and generates canonical correlation identifiers', async () => {
    const received = await request(context.app.getHttpServer())
      .get('/api/v1/health')
      .set('x-id-correlacion', 'synthetic-correlation');
    expect(received.body.folio).toBe('synthetic-correlation');
    expect(received.headers['x-id-correlacion']).toBe('synthetic-correlation');
    expect(received.headers['x-id-solicitud']).toBe('synthetic-correlation');

    const fallback = await request(context.app.getHttpServer())
      .get('/api/v1/status')
      .set('x-id-solicitud', 'synthetic-request');
    expect(fallback.body.folio).toBe('synthetic-request');
    expect(fallback.headers['x-id-correlacion']).toBe('synthetic-request');
    expect(fallback.headers['x-id-solicitud']).toBe('synthetic-request');

    const generated = await request(context.app.getHttpServer())
      .get('/api/v1/health');
    expect(generated.body.folio).toEqual(generated.headers['x-id-correlacion']);
    expect(generated.body.folio).toEqual(generated.headers['x-id-solicitud']);
    expect(generated.body.folio).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});

async function createHealthStatusApp() {
  process.env.MICROSERVICE_VERSION = '1';
  const { HealthModule } = await import('@gs/health');
  const moduleRef = await Test.createTestingModule({
    imports: [
      HealthModule,
      ConfigModule.forRoot({
        isGlobal: true,
        cache: true,
        ignoreEnvFile: true,
        load: [() => ({
          serializer: {
            excludePrefixes: ['_'],
            enableCircularCheck: true,
            excludeExtraneousValues: true,
            exposeDefaultValues: true,
          },
        })],
      }),
    ],
    providers: [MetricsSink],
  }).compile();

  const metrics = moduleRef.get(MetricsSink);
  const app = moduleRef.createNestApplication();
  app.use(correlationMiddleware);
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    validationError: { target: false, value: false },
    exceptionFactory: createValidationException,
  }));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(
    new MetricsInterceptor(metrics),
    new ResponseInterceptor(),
    new SerializerInterceptor(moduleRef.get(Reflector), moduleRef.get(ConfigService)),
  );
  await app.init();
  return { app, HealthModule };
}
