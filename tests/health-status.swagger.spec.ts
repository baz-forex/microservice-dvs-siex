import 'reflect-metadata';
import { afterEach, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { VersioningType } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AllExceptionsFilter } from '../src/common/all-exceptions.filter';
import { correlationMiddleware } from '../src/common/correlation';
import { MetricsInterceptor } from '../src/common/metrics.interceptor';
import { MetricsSink } from '../src/common/metrics';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { SerializerInterceptor } from '../src/common/serializer.interceptor';

describe('Health and status Swagger contract', () => {
  let context: Awaited<ReturnType<typeof createSwaggerApp>>;

  afterEach(async () => {
    if (context) await context.app.close();
  });

  it('documents versioned public operations and their expected results', async () => {
    context = await createSwaggerApp();
    const document = SwaggerModule.createDocument(
      context.app,
      new DocumentBuilder()
        .setTitle('Synthetic health contract')
        .setVersion('1.0')
        .build(),
    );
    const paths = document.paths as Record<string, Record<string, any>>;
    const health = paths['/api/v1/health']?.get;
    const status = paths['/api/v1/status']?.get;

    expect(health).toBeDefined();
    expect(status).toBeDefined();
    expect(health.security).toBeUndefined();
    expect(status.security).toBeUndefined();
    expect(health.responses['200']).toBeDefined();
    expect(status.responses['200']).toBeDefined();

    const schemas = document.components?.schemas as Record<string, Record<string, any>>;
    expect(schemas.HealthResponse.properties.resultado).toMatchObject({
      type: 'string',
      example: 'Ok',
    });
    expect(schemas.StatusResponse.properties.resultado).toMatchObject({
      allOf: [{ $ref: '#/components/schemas/Status' }],
      example: {},
    });
  });
});

async function createSwaggerApp() {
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

  const app = moduleRef.createNestApplication();
  app.use(correlationMiddleware);
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(
    new MetricsInterceptor(moduleRef.get(MetricsSink)),
    new ResponseInterceptor(),
    new SerializerInterceptor(moduleRef.get(Reflector), moduleRef.get(ConfigService)),
  );
  await app.init();
  return { app };
}
