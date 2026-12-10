import type { Request, Response } from 'express';
import type { FilterRequest, FilterResponse, LoggerOptions } from 'express-winston';
import { getInternalCorrelationId } from './correlation';

const REDACTED_VALUE = '[REDACTED]';
const sensitiveKeyPattern = /authorization|token|password|secret|credential|private.?key|hmac|passphrase|cookie|set-cookie|header|query|body|x-id-acceso|x-id-correlacion|x-id-solicitud|x-id-traza|x-correlation-id|x-request-id|x-trace-id|api.?key|account|card|cvv|clabe|iban|balance|amount|monto|saldo|financial|email|phone|telephone|address|ssn|curp|rfc|^id$|codigoDivisa|idTipoOperacion|limites|resultado|detalles|descripcion/i;

export function sanitizeForLogging(value: unknown, key?: string): unknown {
  if (key && sensitiveKeyPattern.test(key)) return REDACTED_VALUE;
  if (Array.isArray(value)) return value.map(item => sanitizeForLogging(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([entryKey, entryValue]) => [
        entryKey,
        sanitizeForLogging(entryValue, entryKey)
      ])
    );
  }
  return value;
}

function requestFilter(request: FilterRequest, propertyName: string): unknown {
  const value = request[propertyName];
  if ((propertyName === 'url' || propertyName === 'originalUrl') && typeof value === 'string') {
    return new URL(value, 'http://localhost').pathname;
  }
  return sanitizeForLogging(value, propertyName);
}

function responseFilter(response: FilterResponse, propertyName: string): unknown {
  return sanitizeForLogging(response[propertyName], propertyName);
}

export function createLoggerHttpConfig(
  baseConfig: LoggerOptions,
): LoggerOptions {
  return {
    ...baseConfig,
    meta: true,
    requestWhitelist: ['method', 'url', 'httpVersion'],
    responseWhitelist: ['statusCode'],
    requestFilter,
    responseFilter,
    headerBlacklist: [
      'authorization',
      'token',
      'x-id-acceso',
      'x-id-correlacion',
      'x-id-solicitud',
      'x-id-traza',
      'x-correlation-id',
      'x-request-id',
      'cookie',
      'set-cookie',
    ],
    dynamicMeta: (request: Request, _response: Response) => ({
      correlationId: getInternalCorrelationId(request),
    }),
  };
}
