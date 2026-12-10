import type { Request, Response, NextFunction } from 'express';
import correlator from 'express-correlation-id';
import { randomUUID } from 'node:crypto';

const CORRELATION_HEADER = 'x-id-correlacion';
const REQUEST_HEADER = 'x-id-solicitud';
const expressCorrelationMiddleware = correlator({ header: CORRELATION_HEADER });

export const correlationMiddleware = (request: Request, response: Response, next: NextFunction): void => {
  const value = request.header(CORRELATION_HEADER)
    || request.header(REQUEST_HEADER)
    || randomUUID();
  request.headers[CORRELATION_HEADER] = value;
  request.headers[REQUEST_HEADER] = value;
  response.setHeader(CORRELATION_HEADER, value);
  response.setHeader(REQUEST_HEADER, value);
  expressCorrelationMiddleware(request, response, next);
};
