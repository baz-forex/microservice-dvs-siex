import http from 'node:http';
import { afterAll, describe, expect, it } from 'vitest';
import { initializeHeaderPropagation } from '../src/common/propagation';

describe('controlled HTTP propagation', () => {
  initializeHeaderPropagation();

  const servers: http.Server[] = [];

  afterAll(async () => {
    await Promise.all(servers.map(server => new Promise<void>(resolve => server.close(() => resolve()))));
  });

  it('propagates only approved tracing headers to a local destination', async () => {
    let receivedHeaders: http.IncomingHttpHeaders | undefined;
    const destination = http.createServer((request, response) => {
      receivedHeaders = request.headers;
      response.end('ok');
    });
    servers.push(destination);
    await listen(destination);

    const source = http.createServer((request, response) => {
      const outbound = http.request({
        hostname: '127.0.0.1',
        port: address(destination).port,
        path: '/synthetic-destination',
        method: 'GET',
      }, downstream => {
        downstream.resume();
        downstream.on('end', () => response.end('ok'));
      });
      outbound.on('error', () => response.statusCode = 500);
      outbound.end();
    });
    servers.push(source);
    await listen(source);

    await request(source, {
      traceparent: '00-synthetic-trace',
      token: 'synthetic-token',
      'x-id-acceso': 'synthetic-access',
      'x-id-correlacion': 'synthetic-correlation',
      'x-id-solicitud': 'synthetic-request',
      'x-id-traza': 'synthetic-trace',
      'x-correlation-id': 'synthetic-legacy-correlation',
      'x-request-id': 'synthetic-legacy-request',
    });

    expect(receivedHeaders?.traceparent).toBe('00-synthetic-trace');
    expect(receivedHeaders?.token).toBeUndefined();
    expect(receivedHeaders?.['x-id-acceso']).toBeUndefined();
    expect(receivedHeaders?.['x-id-correlacion']).toBeUndefined();
    expect(receivedHeaders?.['x-id-solicitud']).toBeUndefined();
    expect(receivedHeaders?.['x-id-traza']).toBeUndefined();
    expect(receivedHeaders?.['x-correlation-id']).toBeUndefined();
    expect(receivedHeaders?.['x-request-id']).toBeUndefined();
  });
});

function address(server: http.Server): { port: number } {
  const value = server.address();
  if (!value || typeof value === 'string') throw new Error('Synthetic server is not listening');
  return value;
}

function listen(server: http.Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
}

function request(server: http.Server, headers: Record<string, string>): Promise<void> {
  return new Promise((resolve, reject) => {
    const outbound = http.request({
      hostname: '127.0.0.1',
      port: address(server).port,
      path: '/synthetic-source',
      method: 'GET',
      headers,
    }, response => {
      response.resume();
      response.on('end', resolve);
    });
    outbound.on('error', reject);
    outbound.end();
  });
}
