import 'reflect-metadata';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, of } from 'rxjs';
import {
  EncryptionInterceptorV2,
  getEncryptionMethod,
  KeysService,
} from '@gs/crypto';
import { UnauthorizedCustomException } from '@gs/errors';
import { FailedProxyAuthException, ProxyAuthGuard } from '@gs/proxy';
import { DataEncryptionInterceptor } from '../src/common/data-encryption.interceptor';
import { CorporateKeysGuard } from '../src/common/corporate-keys.guard';
import {
  SiexRequestEncryption,
  SiexResponseEncryption,
  RestrictedFieldsController,
} from '../src/modules/siex-restricted-fields/presentation';

describe('SIEX restricted fields security boundary', () => {
  it('uses the real proxy guard for synthetic missing, invalid and valid credentials', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const secret = publicKey
      .replace('-----BEGIN PUBLIC KEY-----', '')
      .replace('-----END PUBLIC KEY-----', '')
      .replace(/\s/g, '');
    const guard = new ProxyAuthGuard(new ConfigService({
      proxy: { header: 'token', secret },
    }) as never);
    const validToken = createSyntheticToken(privateKey);
    const contextFor = (token?: string) => ({
      switchToHttp: () => ({
        getRequest: () => ({ headers: token ? { token } : {} }),
      }),
    }) as never;

    await expect(guard.canActivate(contextFor())).rejects.toBeInstanceOf(FailedProxyAuthException);
    await expect(guard.canActivate(contextFor('synthetic-invalid-token')))
      .rejects.toBeInstanceOf(FailedProxyAuthException);
    await expect(guard.canActivate(contextFor(validToken))).resolves.toBe(true);
  });

  it('decrypts restriccion and encrypts only id/descripcion in resultado', async () => {
    const asymmetric = {
      encrypt: vi.fn((_key: string, value: string) => Buffer.from(`cipher:${value}`)),
    };
    const symmetricGCM = {
      decrypt: vi.fn((_key: string, value: string, _hmac: string, key: string) =>
        key === 'restriccion' ? `plain:${value}` : value),
    };
    const interceptor = new DataEncryptionInterceptor(new EncryptionInterceptorV2(
      new Reflector(),
      asymmetric as never,
      {} as never,
      symmetricGCM as never,
      {} as never,
      new ConfigService(),
    ));
    const request = {
      body: {
        idsCampos: ['synthetic-field'],
        idRegla: 'contiene',
        restriccion: 'synthetic-ciphertext',
      },
      query: {},
      params: {},
      privateKey: 'synthetic-private-key',
      publicKey: 'synthetic-public-key',
      symmetricKey: 'synthetic-symmetric-key',
      hmacKey: 'synthetic-hmac-key',
    };
    const context = {
      getHandler: () => RestrictedFieldsController.prototype.add,
      switchToHttp: () => ({ getRequest: () => request }),
    };
    const next = {
      handle: () => of({
        codigo: '400.Portal-Divisas-Configuraciones-Siex.400400',
        mensaje: 'Petición no válida.',
        folio: 'synthetic-folio',
        info: 'https://baz-developer.bancoazteca.com.mx/info#400.Portal-Divisas-Configuraciones-Siex.400400',
        detalles: ['synthetic detail'],
        resultado: [{
          id: 'synthetic-field',
          descripcion: 'Synthetic field',
          status: 'updated',
          activo: true,
          idRegla: 'contiene',
        }],
      }),
    };

    const result = await firstValueFrom(await interceptor.intercept(context as never, next));

    expect(request.body.restriccion).toBe('plain:synthetic-ciphertext');
    expect(result).toEqual({
      codigo: '400.Portal-Divisas-Configuraciones-Siex.400400',
      mensaje: 'Petición no válida.',
      folio: 'synthetic-folio',
      info: 'https://baz-developer.bancoazteca.com.mx/info#400.Portal-Divisas-Configuraciones-Siex.400400',
      detalles: ['synthetic detail'],
      resultado: [{
        id: Buffer.from('cipher:synthetic-field').toString('base64'),
        descripcion: Buffer.from('cipher:Synthetic field').toString('base64'),
        status: 'updated',
        activo: true,
        idRegla: 'contiene',
      }],
    });
    expect(asymmetric.encrypt).toHaveBeenCalledTimes(2);
    expect(getEncryptionMethod(new SiexRequestEncryption(), 'restriccion')).toBe('AES_GCM');
    expect(getEncryptionMethod(new SiexResponseEncryption(), 'id')).toBe('RSA_OAEP');
    expect(getEncryptionMethod(new SiexResponseEncryption(), 'status')).toBeUndefined();
  });

  it('rejects incomplete key material before the use case', async () => {
    const execute = vi.fn();
    const guard = new CorporateKeysGuard({
      getKeys: vi.fn().mockResolvedValue({
        privateKey: undefined,
        publicKey: 'synthetic-public-key',
        symmetricKey: 'synthetic-symmetric-key',
        hmacKey: 'synthetic-hmac-key',
      }),
    } as unknown as KeysService);
    const request: Record<string, unknown> = {};

    await expect(guard.canActivate({
      switchToHttp: () => ({ getRequest: () => request }),
    } as never)).rejects.toSatisfy((error: unknown) => {
      expect(error).toBeInstanceOf(UnauthorizedCustomException);
      expect((error as UnauthorizedCustomException).details).toEqual([
        'Ocurrió un error al consultar las llaves.',
      ]);
      expect(execute).not.toHaveBeenCalled();
      return true;
    });
  });

  it('rejects invalid ciphertext before invoking the use case', async () => {
    const execute = vi.fn();
    const interceptor = new DataEncryptionInterceptor(new EncryptionInterceptorV2(
      new Reflector(),
      {} as never,
      {} as never,
      {
        decrypt: vi.fn(() => {
          throw new Error('synthetic crypto failure');
        }),
      } as never,
      {} as never,
      new ConfigService(),
    ));
    const request = {
      body: { restriccion: 'invalid-ciphertext' },
      query: {},
      params: {},
      privateKey: 'synthetic-private-key',
      publicKey: 'synthetic-public-key',
      symmetricKey: 'synthetic-symmetric-key',
      hmacKey: 'synthetic-hmac-key',
    };

    await expect(interceptor.intercept({
      getHandler: () => RestrictedFieldsController.prototype.add,
      switchToHttp: () => ({ getRequest: () => request }),
    } as never, {
      handle: () => {
        execute();
        return of([]);
      },
    })).rejects.toBeDefined();
    expect(execute).not.toHaveBeenCalled();
  });
});

function createSyntheticToken(privateKey: string): string {
  const encode = (value: object): string => Buffer.from(JSON.stringify(value))
    .toString('base64url');
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ sub: 'synthetic-proxy' })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(privateKey, 'base64url');
  return `${unsigned}.${signature}`;
}
