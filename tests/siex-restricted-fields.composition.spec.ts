import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { CryptoModule, getEncryptionMethod } from '@gs/crypto';
import { ProxyAuthGuard, ProxyModule } from '@gs/proxy';
import { CommonModule } from '../src/modules/common';
import { DataEncryptionInterceptor } from '../src/common/data-encryption.interceptor';
import { CorporateKeysGuard } from '../src/common/corporate-keys.guard';
import {
  CorporateProxyGuard,
  RestrictedFieldsController,
  SiexRequestEncryption,
  SiexResponseEncryption,
} from '../src/modules/siex-restricted-fields/presentation';

describe('SIEX restricted fields composition', () => {
  it('composes the real proxy provider through the local guard adapter', async () => {
    const module = await Test.createTestingModule({
      imports: [CommonModule],
      providers: [CorporateProxyGuard],
    }).compile();

    const proxyAuthGuard = module.get(ProxyAuthGuard);
    const guard = module.get(CorporateProxyGuard);
    const context = {
      switchToHttp: vi.fn(),
    } as never;
    vi.spyOn(proxyAuthGuard, 'canActivate').mockResolvedValue(true);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(proxyAuthGuard.canActivate).toHaveBeenCalledWith(context);
    const imports = Reflect.getMetadata('imports', CommonModule) as unknown[];
    expect(imports).toEqual(expect.arrayContaining([ProxyModule, CryptoModule]));
  });

  it('keeps the proxy guard at controller level and keys/encryption at JSON routes', () => {
    expect(Reflect.getMetadata('__guards__', RestrictedFieldsController)).toEqual([
      CorporateProxyGuard,
    ]);

    const jsonHandlers = [
      RestrictedFieldsController.prototype.list,
      RestrictedFieldsController.prototype.rules,
      RestrictedFieldsController.prototype.get,
      RestrictedFieldsController.prototype.add,
      RestrictedFieldsController.prototype.remove,
    ];

    for (const handler of jsonHandlers) {
      expect(Reflect.getMetadata('__guards__', handler)).toEqual([CorporateKeysGuard]);
      expect(Reflect.getMetadata('__interceptors__', handler)).toEqual([
        DataEncryptionInterceptor,
      ]);
      expect(Reflect.getMetadata('decryptionClass', handler)).toBe(SiexRequestEncryption);
      expect(Reflect.getMetadata('encryptionClass', handler)).toBe(SiexResponseEncryption);
    }

    expect(Reflect.getMetadata('__guards__', RestrictedFieldsController.prototype.download))
      .toBeUndefined();
    expect(Reflect.getMetadata('__interceptors__', RestrictedFieldsController.prototype.download))
      .toBeUndefined();
  });

  it('does not declare encryption metadata for envelope or control fields', () => {
    const request = new SiexRequestEncryption();
    const response = new SiexResponseEncryption();

    expect(getEncryptionMethod(request, 'restriccion')).toBe('AES_GCM');
    expect(getEncryptionMethod(response, 'id')).toBe('RSA_OAEP');
    expect(getEncryptionMethod(response, 'mensaje')).toBeUndefined();
    expect(getEncryptionMethod(response, 'status')).toBeUndefined();
  });
});
