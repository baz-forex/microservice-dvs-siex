import type { Request, Response, NextFunction } from 'express';
import correlator from 'express-correlation-id';
import { randomUUID } from 'node:crypto';

const INTERNAL_CORRELATION_HEADER = 'x-siex-internal-correlation';
const internalCorrelationIds = new WeakMap<object, string>();
const expressCorrelationMiddleware = correlator({ header: INTERNAL_CORRELATION_HEADER });

export const correlationMiddleware = (request: Request, response: Response, next: NextFunction): void => {
  const value = randomUUID();
  internalCorrelationIds.set(request, value);
  request.headers[INTERNAL_CORRELATION_HEADER] = value;
  expressCorrelationMiddleware(request, response, next);
};

export function getInternalCorrelationId(request?: Request): string {
  return (request && internalCorrelationIds.get(request))
    || correlator.getId()
    || randomUUID();
}
