import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { createLoggerHttpConfig, sanitizeForLogging } from '../src/common/http-logger';
import { HPROPAGATE_OPTIONS } from '../src/common/propagation';
import { loadCorporateLogger, loadMonitoringModules } from '../src/common/corporate-logger';
import { EnvironmentValidationError, validateEnv } from '../src/validate-env';
import { getInternalCorrelationId } from '../src/common/correlation';

describe('SIEX corporate observability', () => {
  const originalMonitoring = process.env.AWS_LOG_ENABLED;

  afterEach(() => {
    if (originalMonitoring === undefined) delete process.env.AWS_LOG_ENABLED;
    else process.env.AWS_LOG_ENABLED = originalMonitoring;
    vi.restoreAllMocks();
  });

  it('does not compose monitoring when corporate logging is disabled', () => {
    process.env.AWS_LOG_ENABLED = 'false';
    expect(loadMonitoringModules()).toEqual([]);
    expect(loadCorporateLogger().loggerConfig).toBeDefined();
  });

  it('uses an HTTP allowlist without bodies, queries or complete headers', () => {
    const config = createLoggerHttpConfig({
      transports: [],
      requestWhitelist: ['headers', 'body'],
      responseWhitelist: ['body'],
    });

    expect(config.requestWhitelist).toEqual(['method', 'url', 'httpVersion']);
    expect(config.responseWhitelist).toEqual(['statusCode']);
    expect(config.dynamicMeta?.(
      {
        method: 'GET',
        url: '/health?token=synthetic-token',
        headers: { token: 'synthetic-token' },
      } as never,
      {} as never,
      undefined as never,
    )).toEqual({ correlationId: expect.any(String) });
  });

  it('redacts credentials, tracing headers and sensitive payload fields', () => {
    const sanitized = sanitizeForLogging({
      token: 'synthetic-token',
      'x-id-acceso': 'synthetic-access',
      authorization: 'Bearer synthetic-secret',
      cookie: 'session=synthetic-cookie',
      body: { account: 'synthetic-account' },
      query: { amount: 'synthetic-amount' },
      correlationId: 'internal-correlation',
    });

    expect(JSON.stringify(sanitized)).not.toContain('synthetic-');
    expect(sanitized).toMatchObject({
      token: '[REDACTED]',
      'x-id-acceso': '[REDACTED]',
      authorization: '[REDACTED]',
      cookie: '[REDACTED]',
      body: '[REDACTED]',
      query: '[REDACTED]',
      correlationId: 'internal-correlation',
    });
  });

  it('generates a safe synthetic correlation when request context is unavailable', () => {
    const correlationId = getInternalCorrelationId({} as Request);

    expect(correlationId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('keeps hpropagate restricted to approved tracing headers', () => {
    expect(HPROPAGATE_OPTIONS.setAndPropagateCorrelationId).toBe(false);
    expect(HPROPAGATE_OPTIONS.propagateInResponses).toBe(false);
    expect(HPROPAGATE_OPTIONS.headersToPropagate).toEqual(expect.arrayContaining([
      'traceparent',
      'tracestate',
      'x-b3-traceid',
    ]));
    expect(HPROPAGATE_OPTIONS.headersToPropagate).not.toEqual(expect.arrayContaining([
      'token',
      'x-id-acceso',
      'x-id-correlacion',
      'x-id-solicitud',
      'x-id-traza',
      'x-correlation-id',
      'x-request-id',
    ]));
  });

  it('validates observability flags without exposing environment values', () => {
    expect(validateEnv({
      NODE_ENV: 'test',
      MICROSERVICE_PORT: '5050',
      AWS_LOG_ENABLED: 'false',
      HPROPAGATE_ENABLED: 'true',
    }).HPROPAGATE_ENABLED).toBe('true');

    try {
      validateEnv({
        NODE_ENV: 'test',
        MICROSERVICE_PORT: '5050',
        AWS_LOG_ENABLED: 'false',
        HPROPAGATE_ENABLED: 'synthetic-secret',
      });
      throw new Error('Expected invalid observability configuration');
    } catch (error) {
      expect(error).toBeInstanceOf(EnvironmentValidationError);
      expect((error as Error).message).not.toContain('synthetic-secret');
      expect((error as Error).message).toContain('HPROPAGATE_ENABLED');
    }
  });
});
