import 'reflect-metadata';
import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';

describe('corporate observability bootstrap', () => {
  const previous = {
    nodeEnv: process.env.NODE_ENV,
    port: process.env.MICROSERVICE_PORT,
    logging: process.env.AWS_LOG_ENABLED,
    propagation: process.env.HPROPAGATE_ENABLED,
  };

  afterEach(() => {
    restore('NODE_ENV', previous.nodeEnv);
    restore('MICROSERVICE_PORT', previous.port);
    restore('AWS_LOG_ENABLED', previous.logging);
    restore('HPROPAGATE_ENABLED', previous.propagation);
  });

  it('uses the corporate Nest logger and exactly one HTTP logger middleware', async () => {
    process.env.NODE_ENV = 'test';
    process.env.MICROSERVICE_PORT = '5050';
    process.env.AWS_LOG_ENABLED = 'false';
    process.env.HPROPAGATE_ENABLED = 'false';

    const { createApplication } = await import('../src/main');
    const context = await createApplication();
    try {
      const expressApp = context.app.getHttpAdapter().getInstance() as {
        _router?: { stack?: Array<{ handle?: (...args: never[]) => unknown }> };
        router?: { stack?: Array<{ handle?: (...args: never[]) => unknown }> };
      };
      const loggerMiddleware = (expressApp._router?.stack ?? expressApp.router?.stack ?? [])
        .filter(layer => layer.handle?.toString().includes('req._startTime'));
      expect(loggerMiddleware).toHaveLength(1);

      const logger = Reflect.get(context.app, 'logger') as object;
      const localLogger = Reflect.get(logger, 'localInstance') as {
        constructor?: { name?: string };
      };
      expect(localLogger.constructor?.name).toBe('WinstonLogger');

      const response = await request(context.app.getHttpServer())
        .get(`${context.config.microservicePath}/swagger`);
      expect(response.status).toBe(200);
      expect(response.headers['x-id-correlacion']).toBeUndefined();
      expect(response.headers['x-id-solicitud']).toBeUndefined();
    } finally {
      await context.app.close();
    }
  }, 15000);
});

function restore(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
